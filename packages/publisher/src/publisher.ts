// =============================================================================
// AI News Daily - Publisher Engine
// =============================================================================

import { PrismaClient, ArticleStatus } from '@prisma/client';
import { getEnv } from '@ai-news/shared/config';
import { RssGenerator } from './generators/rss.generator';
import { SitemapGenerator } from './generators/sitemap.generator';
import { HomepageGenerator } from './generators/homepage.generator';
import { BreakingPublisher } from './breaking.publisher';

const prisma = new PrismaClient();

export class Publisher {
  private rssGen: RssGenerator;
  private sitemapGen: SitemapGenerator;
  private homepageGen: HomepageGenerator;
  private breakingPub: BreakingPublisher;

  constructor() {
    this.rssGen = new RssGenerator();
    this.sitemapGen = new SitemapGenerator();
    this.homepageGen = new HomepageGenerator();
    this.breakingPub = new BreakingPublisher();
  }

  /** 일일판 발행 (매일 07:00 KST) */
  async publishDailyEdition(date: Date): Promise<PublishResult> {
    const startTime = Date.now();

    try {
      // 1. 오늘 기사 조회 (카테고리별 정렬)
      const articles = await this.getArticlesByDate(date);
      const categorized = this.categorizeForEdition(articles);

      // 2. 상태 변경: DRAFT → PUBLISHED
      await this.updateArticleStatus(articles.map(a => a.id), ArticleStatus.PUBLISHED, date);

      // 3. 홈페이지 정적 생성 (ISR용)
      await this.homepageGen.generate(date, categorized);

      // 4. RSS 피드 생성
      await this.rssGen.generate(date, articles);

      // 5. 사이트맵 업데이트
      await this.sitemapGen.update(date, articles);

      // 6. 캐시 무효화 (Vercel/Cloudflare)
      await this.purgeCache(date);

      return {
        success: true,
        publishedCount: articles.length,
        durationMs: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        publishedCount: 0,
        durationMs: Date.now() - startTime,
        error: String(error),
      };
    }
  }

  /** 속보 발행 (실시간 트리거) */
  async publishBreaking(articleId: string): Promise<PublishResult> {
    const article = await prisma.article.findUnique({ where: { id: articleId } });
    if (!article) {
      return { success: false, publishedCount: 0, durationMs: 0, error: 'Article not found' };
    }

    return this.breakingPub.publish(article);
  }

  /** 주간 인사이트 발행 */
  async publishWeeklyInsights(weekStart: Date): Promise<PublishResult> {
    // 구현 예정
    return { success: true, publishedCount: 0, durationMs: 0 };
  }

  private async getArticlesByDate(date: Date): Promise<any[]> {
    return prisma.article.findMany({
      where: {
        date: new Date(date.toISOString().split('T')[0]),
        status: { in: [ArticleStatus.DRAFT, ArticleStatus.PENDING_REVIEW] },
      },
      include: {
        sources: true,
        reactions: true,
        relatedArticles: true,
      },
    });
  }

  private categorizeForEdition(articles: any[]): Record<string, any[]> {
    const cats = ['TODAY', 'YOUTUBE', 'FEATURES', 'MARKETS', 'OTHER', 'BREAKING', 'INSIGHTS'];
    const result: Record<string, any[]> = {};

    for (const cat of cats) {
      result[cat] = articles
        .filter(a => a.category === cat)
        .sort((a, b) => (b.engagementLikes + b.engagementRetweets) - (a.engagementLikes + a.engagementRetweets))
        .slice(0, this.getCategoryLimit(cat));
    }

    return result;
  }

  private getCategoryLimit(cat: string): number {
    const limits: Record<string, number> = {
      TODAY: 8,
      YOUTUBE: 5,
      FEATURES: 3,
      MARKETS: 5,
      OTHER: 10,
      BREAKING: 100,
      INSIGHTS: 10,
    };
    return limits[cat] || 10;
  }

  private async updateArticleStatus(ids: string[], status: ArticleStatus, date: Date): Promise<void> {
    await prisma.article.updateMany({
      where: { id: { in: ids } },
      data: {
        status,
        publishedAt: new Date(),
      },
    });
  }

  private async purgeCache(date: Date): Promise<void> {
    const env = getEnv();
    // Vercel: POST /api/purge with secret
    // Cloudflare: API call to purge by tags
    console.log(`[Publisher] Cache purge for ${date.toISOString().split('T')[0]}`);
  }
}

interface PublishResult {
  success: boolean;
  publishedCount: number;
  durationMs: number;
  error?: string;
}