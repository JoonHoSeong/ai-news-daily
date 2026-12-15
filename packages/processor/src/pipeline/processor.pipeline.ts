// =============================================================================
// AI News Daily - Processing Pipeline
// =============================================================================

import { PrismaClient, SourcePlatform, Category } from '@prisma/client';
import { DeduplicationService } from './deduplication';
import { ClusteringService } from './clustering';
import { SummarizationService } from './summarization';
import { CategorizationService } from './categorization';
import { EnrichmentService } from './enrichment';
import { ReactionCollectionService } from './reactions';
import { RelatedContentService } from './related';
import { RawItem, Cluster, ProcessingResult } from '../types';

const prisma = new PrismaClient();

export class ProcessingPipeline {
  private dedupe: DeduplicationService;
  private cluster: ClusteringService;
  private summarize: SummarizationService;
  private categorize: CategorizationService;
  private enrich: EnrichmentService;
  private reactions: ReactionCollectionService;
  private related: RelatedContentService;

  constructor() {
    this.dedupe = new DeduplicationService();
    this.cluster = new ClusteringService();
    this.summarize = new SummarizationService();
    this.categorize = new CategorizationService();
    this.enrich = new EnrichmentService();
    this.reactions = new ReactionCollectionService();
    this.related = new RelatedContentService();
  }

  async run(date?: Date): Promise<ProcessingResult> {
    const targetDate = date || new Date();
    const startTime = Date.now();

    try {
      // 1. 미처리 원본 아이템 조회
      const rawItems = await this.getUnprocessedItems(targetDate);
      console.log(`[Processor] Found ${rawItems.length} unprocessed items`);

      // 2. 중복 제거
      const stage1Start = Date.now();
      const uniqueItems = await this.dedupe.removeDuplicates(rawItems);
      await this.logStage('dedupe', rawItems.length, uniqueItems.length, Date.now() - stage1Start);
      console.log(`[Processor] After dedupe: ${uniqueItems.length} items`);

      // 3. 클러스터링 (관련 글 그룹화)
      const stage2Start = Date.now();
      const clusters = await this.cluster.groupRelated(uniqueItems);
      await this.logStage('cluster', uniqueItems.length, clusters.length, Date.now() - stage2Start);
      console.log(`[Processor] Created ${clusters.length} clusters`);

      // 4. 각 클러스터 → 기사 생성
      const articles = [];
      for (const cluster of clusters) {
        const article = await this.processCluster(cluster, targetDate);
        if (article) articles.push(article);
      }

      // 5. 반응 수집 (X 기반 기사에 대해)
      const stage5Start = Date.now();
      await this.reactions.attachReactions(articles);
      await this.logStage('reactions', articles.length, articles.length, Date.now() - stage5Start);

      // 6. 관련 콘텐츠 링크
      const stage6Start = Date.now();
      await this.related.linkRelatedContent(articles);
      await this.logStage('related', articles.length, articles.length, Date.now() - stage6Start);

      // 7. DB 저장
      const saved = await this.saveArticles(articles);

      return {
        success: true,
        inputCount: rawItems.length,
        clustersCount: clusters.length,
        articlesCount: saved.length,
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

  private async getUnprocessedItems(date: Date): Promise<RawItem[]> {
    // TODO: Implement actual database query
    // For now, return mock data for development
    console.log(`[Processor] Getting unprocessed items for ${date.toISOString().split('T')[0]}`);
    return [];
  }

  private async processCluster(cluster: Cluster, date: Date): Promise<any | null> {
    const primary = cluster.items[0];
    const sources = cluster.items.map(item => ({
      url: item.url,
      platform: item.sourcePlatform,
      author: item.authorName || item.authorId,
      authorUrl: item.authorUrl,
      title: item.title,
      publishedAt: item.publishedAt,
      engagement: item.engagement,
      language: item.language,
      rawData: item.rawData,
    }));

    // LLM 요약
    const summary = await this.summarize.summarizeCluster(cluster);
    if (!summary) return null;

    // 카테고리 결정
    const category = await this.categorize.determineCategory(cluster, summary);

    // 팩트 추출 및 보강
    const enriched = await this.enrich.enrichArticle(summary, sources);

    // 슬러그 생성 (날짜 + 시퀀스)
    const sequence = await this.getNextSequence(date);
    const slug = `${date.toISOString().split('T')[0]}/${sequence}`;

    return {
      titleKo: enriched.titleKo,
      titleEn: enriched.titleEn,
      summaryKo: enriched.summaryKo,
      summaryEn: enriched.summaryEn,
      category,
      tags: enriched.tags,
      primarySourceUrl: primary.url,
      primarySourcePlatform: primary.sourcePlatform,
      primarySourceAuthor: primary.authorName,
      primarySourceAuthorUrl: primary.authorUrl,
      engagement: this.aggregateEngagement(sources),
      sources,
      reactions: [], // 나중에 채워짐
      relatedArticles: [], // 나중에 채워짐
    };
  }

  private aggregateEngagement(sources: any[]): any {
    return sources.reduce(
      (acc, s) => ({
        likes: acc.likes + s.engagement.likes,
        retweets: acc.retweets + s.engagement.retweets,
        views: (acc.views || 0) + (s.engagement.views || 0),
        comments: acc.comments + s.engagement.comments,
      }),
      { likes: 0, retweets: 0, views: 0, comments: 0 }
    );
  }

  private async getNextSequence(date: Date): Promise<number> {
    const dateStr = date.toISOString().split('T')[0];
    const count = await prisma.article.count({
      where: {
        date: new Date(dateStr),
      },
    });
    return count + 1;
  }

  private async saveArticles(articles: any[]): Promise<any[]> {
    const saved = [];
    for (const article of articles) {
      const created = await prisma.article.create({
        data: {
          ...article,
          status: 'PUBLISHED',
          publishedAt: new Date(),
          generatedBy: 'agent-v1.0.0',
          promptVersion: 'summarize-v3',
          factCheckRequired: true,
          humanReviewed: false,
        },
      });
      saved.push(created);
    }
    return saved;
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