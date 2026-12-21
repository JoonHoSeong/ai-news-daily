import { approvedUrlFilter } from '../../../shared/src/publication';
import { topics, newsTags } from '../../../shared/src/news';
// =============================================================================
// AI News Daily - Processing Pipeline (실제 DB 연동 완성판)
// =============================================================================

import { PrismaClient, SourcePlatform, Category, ArticleStatus, Perspective } from '@prisma/client';
import { randomUUID } from 'crypto';
import { DeduplicationService } from './deduplication';
import { ClusteringService } from './clustering';
import { SummarizationService } from './summarization';
import { CategorizationService } from './categorization';
import { RawItemRepository } from '@ai-news/collector/repositories/raw-item.repository';
import { RawItem, Cluster, ProcessingResult } from '../types';

const prisma = new PrismaClient();

// Serialize DB sequence/slug allocation so parallel cluster workers never collide.
let slugLock: Promise<unknown> = Promise.resolve();
function withSlugLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = slugLock.then(fn, fn);
  slugLock = next.catch(() => {});
  return next;
}

function newsTopic(item: RawItem) {
  const data = item.rawData as { topic?: string } | null;
  return item.sourcePlatform === 'RSS' ? topics.find(t => t.id === data?.topic) : undefined;
}

export class ProcessingPipeline {
  private dedupe: DeduplicationService;
  private cluster: ClusteringService;
  private summarize: SummarizationService;
  private categorization: CategorizationService;
  private repo: RawItemRepository;

  constructor() {
    this.dedupe = new DeduplicationService();
    this.cluster = new ClusteringService();
    this.summarize = new SummarizationService();
    this.categorization = new CategorizationService();
    this.repo = new RawItemRepository();
  }

  async run(options: { maxArticles?: number } = {}): Promise<ProcessingResult> {
    const startTime = Date.now();
    const maxArticles = options.maxArticles || 10;

    try {
      const rawItems = await prisma.rawItem.findMany({
        where: { status: 'PENDING', ...approvedUrlFilter('url') },
        orderBy: { publishedAt: 'desc' },
        take: 400,
      });
      console.log(`[Processor] Found ${rawItems.length} unprocessed items`);

      if (rawItems.length === 0) {
        return {
          success: true,
          inputCount: 0,
          clustersCount: 0,
          articlesCount: 0,
          durationMs: Date.now() - startTime,
        };
      }

      // 2. 중복 제거 (유사 제목/내용)
      const stage1Start = Date.now();
      const uniqueItems = await this.dedupe.removeDuplicates(rawItems.map(item => ({
        ...item,
        title: item.title ?? undefined,
        authorName: item.authorName ?? undefined,
        engagement: {
          likes: item.engagementLikes,
          retweets: item.engagementRetweets,
          views: item.engagementViews,
          comments: item.engagementComments,
        },
      })));
      await this.logStage('dedupe', rawItems.length, uniqueItems.length, Date.now() - stage1Start);
      console.log(`[Processor] After dedupe: ${uniqueItems.length} items`);

      // 3. 상위 N개만 클러스터링 (비용 절제)
      const seen = new Set<string>();
      const candidates = uniqueItems.filter(item => {
        const desk = (item.rawData as { desk?: string } | null)?.desk;
        if (!desk || !newsTopic(item) || seen.has(desk)) return false;
        seen.add(desk);
        return true;
      });
      // Rotate desks so low-volume sections are not permanently outranked by breaking stories.
      const offset = Math.floor(Date.now() / 60000) % Math.max(1, candidates.length);
      const priority = [...candidates.slice(offset), ...candidates.slice(0, offset)]
        .slice(0, Math.ceil(maxArticles * 0.75));
      const topItems = [...priority, ...uniqueItems.filter(item => !priority.includes(item))]
        .slice(0, maxArticles * 5);

      // 4. 클러스터링 (관련 글 그룹화)
      const stage2Start = Date.now();
      const clusters = await this.cluster.groupRelated(topItems as RawItem[]);
      await this.logStage('cluster', topItems.length, clusters.length, Date.now() - stage2Start);
      console.log(`[Processor] Created ${clusters.length} clusters`);

      // 5. 각 클러스터 → 기사 생성 (LLM 요약)
      const processedIds: string[] = [];
      const articleIds: string[] = [];
      clusters.sort((a, b) => Number(b.items.some(item => priority.includes(item))) -
        Number(a.items.some(item => priority.includes(item))));

      const targetClusters = clusters.slice(0, maxArticles);
      const concurrency = 2;
      let cursor = 0;

      const runWorker = async () => {
        while (true) {
          const idx = cursor++;
          if (idx >= targetClusters.length) break;
          const cluster = targetClusters[idx];
          try {
            const articleId = await this.processCluster(cluster);
            if (articleId) {
              articleIds.push(articleId);
              processedIds.push(...cluster.items.map(i => i.id));
            }
          } catch (e) {
            console.error('[Processor] Cluster processing failed:', e);
          }
        }
      };

      await Promise.all(Array.from({ length: Math.min(concurrency, targetClusters.length) }, () => runWorker()));

      // 6. 처리된 아이템 표시
      await this.repo.markProcessed(processedIds);

      return {
        success: true,
        inputCount: rawItems.length,
        clustersCount: clusters.length,
        articlesCount: articleIds.length,
        articleIds,
        durationMs: Date.now() - startTime,
      };
    } catch (error) {
      console.error('[Processor] Pipeline failed:', error);
      return {
        success: false,
        inputCount: 0,
        clustersCount: 0,
        articlesCount: 0,
        durationMs: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * 클러스터 → 다중 관점 기사 생성 (차별화 핵심)
   * 1. 중립 기자 요약 (항상) + 정치적 쟁점 감지
   * 2. 쟁점 있으면 → 진보 기자 + 보수 기자 병렬 생성
   * 3. 같은 storyId로 묶어서 저장
   */
  private async processCluster(cluster: Cluster): Promise<string | null> {
    const primary = cluster.items[0];

    // YouTube 원본의 썸네일 추출 (카드 이미지용)
    const extractThumbnail = (): string | undefined => {
      if (!primary.rawData || typeof primary.rawData !== 'object') return undefined;
      const raw = primary.rawData as { thumbnails?: Record<string, { url?: string }> };
      return raw.thumbnails?.maxres?.url || raw.thumbnails?.high?.url || raw.thumbnails?.medium?.url;
    };
    const ogImageUrl = primary.sourcePlatform === 'YOUTUBE' ? extractThumbnail() : undefined;

    // STEP 1: 1회 LLM 호출로 3개 관점(사실만/진보/보수) + 한/영 동시 생성 우선 시도
    let perspectiveSummaries = await this.summarize.summarizeClusterAllPerspectives(cluster);
    let neutralSummary = perspectiveSummaries?.[0]?.summary ?? null;

    if (perspectiveSummaries && neutralSummary) {
      console.log(`[Processor] ⚡ 1-shot 3관점 생성 완료 (${perspectiveSummaries.length}개)`);
    } else {
      // 폴백: 기존 개별 호출 (중립 → 진보/보수 병렬)
      neutralSummary = await this.summarize.summarizeCluster(cluster);
      if (!neutralSummary) {
        console.log('[Processor] Summarization returned null, skipping cluster');
        return null;
      }

      perspectiveSummaries = [{ perspective: 'NEUTRAL', summary: neutralSummary }];

      if (neutralSummary.politicalAngle && neutralSummary.controversyPoints && neutralSummary.controversyPoints.length > 0) {
        console.log(`[Processor] 🎭 정치적 쟁점 감지! 진보/보수 관점 생성: ${neutralSummary.controversyPoints.join(' / ').slice(0, 80)}`);
      } else {
        console.log('[Processor] 🎭 분야별 3인 기자 병렬 생성 (사실만/진보/보수)');
      }

      const [progressive, conservative] = await Promise.all([
        this.summarize.summarizeFromPerspective(cluster, 'PROGRESSIVE', neutralSummary),
        this.summarize.summarizeFromPerspective(cluster, 'CONSERVATIVE', neutralSummary),
      ]);

      if (progressive) perspectiveSummaries.push({ perspective: 'PROGRESSIVE', summary: progressive });
      if (conservative) perspectiveSummaries.push({ perspective: 'CONSERVATIVE', summary: conservative });
    }

    // YouTube 소스 클러스터는 무조건 YOUTUBE 카테고리로 ("유튜브에서 화제" 탭 일관성)
    if (primary.sourcePlatform === 'YOUTUBE') {
      neutralSummary.category = 'YOUTUBE';
      for (const item of perspectiveSummaries) item.summary.category = 'YOUTUBE';
    }

    const storyId = randomUUID();
    const now = new Date();

    // Engagement 집계 (모든 관점이 동일 소스 공유)
    const engagement = cluster.items.reduce(
      (acc, item) => ({
        likes: acc.likes + (item.engagement?.likes || 0),
        retweets: acc.retweets + (item.engagement?.retweets || 0),
        views: acc.views + (item.engagement?.views || 0),
        comments: acc.comments + (item.engagement?.comments || 0),
      }),
      { likes: 0, retweets: 0, views: 0, comments: 0 }
    );

    // STEP 3: 각 관점마다 기사 저장 (같은 storyId, 시퀀스 공유 안 함)
    let firstArticleId: string | null = null;

    const topic = newsTopic(primary);
    const category = topic ? (primary.rawData as { category: Category }).category : neutralSummary.category;
    const sectionTags = newsTags(topic?.id, neutralSummary.titleKo, category);
    for (const { perspective, summary } of perspectiveSummaries) {
      const dateStr = now.toISOString().split('T')[0];

      const { article, slug } = await withSlugLock(async () => {
        const sequence = await this.getNextSequence(now);
        const nextSlug = `${dateStr}/${sequence}`;
        const created = await prisma.article.create({
          data: {
            slug: nextSlug,
            date: now,
            sequence,
            titleKo: summary.titleKo,
            titleEn: summary.titleEn,
            summaryKo: summary.summaryKo,
            summaryEn: summary.summaryEn,
            category,
            section: this.categorization.determineSection(category),
            tags: [...summary.tags.filter(tag => !tag.startsWith('분야/')), ...sectionTags],
            sourceType: this.mapSourceType(primary.sourcePlatform),
            primarySourceUrl: primary.url,
            primarySourcePlatform: this.mapSourceType(primary.sourcePlatform),
            primarySourceAuthor: primary.authorName || undefined,
            engagementLikes: engagement.likes,
            engagementRetweets: engagement.retweets,
            engagementViews: engagement.views,
            engagementComments: engagement.comments,
            status: ArticleStatus.PUBLISHED,
            publishedAt: now,
            ogImageUrl: ogImageUrl,
            storyId,
            perspective,
            generatedBy: `agent-${perspective.toLowerCase()}-v1.0.0`,
            promptVersion: 'rights-reviewed-v1',
            factCheckRequired: true,
            humanReviewed: false,
            sources: {
              create: cluster.items.map((item, index) => ({
                url: item.url,
                platform: this.mapSourceType(item.sourcePlatform),
                author: item.authorName || undefined,
                title: item.title || undefined,
                publishedAt: item.publishedAt,
                engagementLikes: item.engagement?.likes || 0,
                engagementRetweets: item.engagement?.retweets || 0,
                engagementReplies: item.engagement?.comments || 0,
                engagementViews: item.engagement?.views || 0,
                language: item.language || 'en',
                sortOrder: index,
              })),
            },
          },
        });
        return { article: created, slug: nextSlug };
      });

      if (!firstArticleId) firstArticleId = article.id;
      console.log(`[Processor] ✅ [${perspective}] ${slug} - "${summary.titleKo.slice(0, 50)}"`);
    }

    return firstArticleId;
  }

  private mapSourceType(platform: string): SourcePlatform {
    const mapping: Record<string, SourcePlatform> = {
      X: SourcePlatform.X,
      THREADS: SourcePlatform.THREADS,
      YOUTUBE: SourcePlatform.YOUTUBE,
      WEB: SourcePlatform.WEB,
      RSS: SourcePlatform.RSS,
      WEBHOOK: SourcePlatform.WEBHOOK,
    };
    return mapping[platform] || SourcePlatform.WEB;
  }

  private async getNextSequence(date: Date): Promise<number> {
    // slug 프리픽스 기준으로 시퀀스 계산 (date 컬럼 타임존 문제 회피)
    const dateStr = date.toISOString().split('T')[0];
    const lastArticle = await prisma.article.findFirst({
      where: { slug: { startsWith: `${dateStr}/` } },
      orderBy: { sequence: 'desc' },
      select: { sequence: true },
    });
    return (lastArticle?.sequence || 0) + 1;
  }

  private async logStage(stage: string, input: number, output: number, durationMs: number): Promise<void> {
    await prisma.processingLog.create({
      data: {
        stage,
        inputCount: input,
        outputCount: output,
        durationMs,
      },
    });
  }
}