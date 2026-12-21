// =============================================================================
// AI News Daily - Chrome Extension Distributor
// =============================================================================

import { PrismaClient } from '@prisma/client';
import { getEnv } from '@ai-news/shared/config';
import { articleLink, publicSite } from '../../../shared/src/public-site';

const prisma = new PrismaClient();

export class ChromeExtensionDistributor {
  private logRepo: any;

  constructor() {
    this.logRepo = prisma.distributionLog;
  }

  async updateNewTabContent(date: Date, articles: any[]): Promise<void> {
    const env = getEnv();
    if (!env.ENABLE_CHROME_EXT) {
      console.log('[ChromeExtensionDistributor] Chrome extension disabled, skipping');
      return;
    }

    // TODO: Implement Chrome extension content update
    // This would typically involve:
    // 1. Updating a hosted JSON endpoint that the extension fetches
    // 2. Or using Chrome's push messaging API

    console.log(`[ChromeExtensionDistributor] Updating new tab content for ${date.toISOString().split('T')[0]}`);

    await this.logRepo.create({
      data: {
        channel: 'chrome',
        targetId: 'new-tab',
        status: 'sent',
        metadata: { date: date.toISOString(), articleCount: articles.length },
      },
    });
  }

  async publishBreaking(article: any): Promise<void> {
    const env = getEnv();
    if (!env.ENABLE_CHROME_EXT) {
      return;
    }

    // TODO: Implement breaking news push to Chrome extension
    console.log(`[ChromeExtensionDistributor] Publishing breaking: ${article.slug}`);
  }

  private buildNewTabPayload(articles: any[]): any {
    const heroArticle = articles[0]; // Top story
    const quickLinks = articles.slice(1, 6).map(a => ({
      title: a.titleKo,
      url: articleLink(a.slug),
      category: a.category,
    }));

    return {
      hero: {
        title: heroArticle?.titleKo,
        summary: heroArticle?.summaryKo?.replace(/<[^>]+>/g, '').slice(0, 150),
        url: heroArticle ? articleLink(heroArticle.slug) : null,
        imageUrl: heroArticle?.ogImageUrl,
      },
      quickLinks,
      subscribeCta: {
        email: `${publicSite}/ko/subscribe`,
        slack: 'https://slack.com',
        discord: 'https://discord.com',
      },
      updatedAt: new Date().toISOString(),
    };
  }
}