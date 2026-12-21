// =============================================================================
// AI News Daily - Discord Distributor
// =============================================================================

import { PrismaClient } from '@prisma/client';
import { getEnv } from '@ai-news/shared/config';
import { articleLink } from '../../../shared/src/public-site';

const prisma = new PrismaClient();

export class DiscordDistributor {
  private logRepo: any;
  private dailyChannel: string;
  private breakingChannel: string;

  constructor() {
    const env = getEnv();
    this.dailyChannel = env.DISCORD_CHANNEL_DAILY!;
    this.breakingChannel = env.DISCORD_CHANNEL_BREAKING!;
    this.logRepo = prisma.distributionLog;
  }

  async sendDailyEdition(date: Date, articles: any[]): Promise<void> {
    const categorized = this.categorize(articles);

    // 디스코드 웹훅으로 전송
    for (const [cat, items] of Object.entries(categorized)) {
      if (items.length === 0) continue;

      const config = this.getCategoryConfig(cat);
      const embeds = items.slice(0, 5).map(article => this.buildEmbed(article, config.label.ko));

      await this.sendToWebhook(this.dailyChannel, {
        content: `**${config.label.ko}** (${items.length}건)`,
        embeds,
      });
    }
  }

  async sendBreaking(article: any): Promise<void> {
    const embed = this.buildEmbed(article, '🚨 속보');

    await this.sendToWebhook(this.breakingChannel, {
      content: '@everyone',
      embeds: [embed],
    });
  }

  private buildEmbed(article: any, categoryLabel: string): any {
    const engagement = [];
    if (article.engagementLikes) engagement.push(`♥ ${this.formatNumber(article.engagementLikes)}`);
    if (article.engagementRetweets) engagement.push(`↗ ${this.formatNumber(article.engagementRetweets)}`);
    if (article.engagementViews) engagement.push(`👁 ${this.formatNumber(article.engagementViews)}`);

    return {
      title: article.titleKo,
      url: articleLink(article.slug),
      description: article.summaryKo.replace(/<[^>]+>/g, '').slice(0, 200) + '...',
      color: 0x5865F2, // Discord blurple
      fields: [
        {
          name: '출처',
          value: article.primarySourceAuthor ? `@${article.primarySourceAuthor} · ${engagement.join(' · ')}` : engagement.join(' · '),
          inline: true,
        },
        {
          name: '카테고리',
          value: categoryLabel,
          inline: true,
        },
      ],
      footer: {
        text: 'AI 뉴스 데일리 · 자동화 에이전트 발행',
      },
      timestamp: article.publishedAt?.toISOString(),
    };
  }

  private async sendToWebhook(channelId: string, payload: any): Promise<void> {
    const env = getEnv();
    if (!env.DISCORD_BOT_TOKEN) {
      console.warn('[DiscordDistributor] DISCORD_BOT_TOKEN not set, skipping');
      return;
    }

    try {
      // TODO: Implement actual Discord API call
      // For now, just log
      console.log(`[DiscordDistributor] Sending to ${channelId}:`, payload.content);

      await this.logRepo.create({
        data: {
          channel: 'discord',
          targetId: channelId,
          status: 'sent',
          metadata: payload,
        },
      });
    } catch (error) {
      await this.logRepo.create({
        data: {
          channel: 'discord',
          targetId: channelId,
          status: 'failed',
          error: String(error),
          metadata: payload,
        },
      });
      throw error;
    }
  }

  private formatNumber(n: number): string {
    if (n >= 10000) return (n / 10000).toFixed(1) + '만';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'k';
    return String(n);
  }

  private categorize(articles: any[]): Record<string, any[]> {
    const result: Record<string, any[]> = {};
    for (const cat of ['TODAY', 'YOUTUBE', 'FEATURES', 'MARKETS', 'OTHER', 'BREAKING', 'INSIGHTS']) {
      result[cat] = articles.filter(a => a.category === cat);
    }
    return result;
  }

  private getCategoryConfig(category: string): { label: { ko: string; en: string } } {
    const configs: Record<string, { label: { ko: string; en: string } }> = {
      TODAY: { label: { ko: '오늘 소식', en: "Today's Stories" } },
      YOUTUBE: { label: { ko: '유튜브에서 화제', en: 'Trending on YouTube' } },
      FEATURES: { label: { ko: '특집', en: 'Features' } },
      MARKETS: { label: { ko: '경제와 AI', en: 'AI & Markets' } },
      OTHER: { label: { ko: '그 밖의 AI 뉴스', en: 'Other AI News' } },
      BREAKING: { label: { ko: '실시간 업데이트', en: 'Live Updates' } },
      INSIGHTS: { label: { ko: 'AI 인사이트', en: 'AI Insights' } },
    };
    return configs[category] || { label: { ko: category, en: category } };
  }
}