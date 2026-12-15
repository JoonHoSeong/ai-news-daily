// =============================================================================
// AI News Daily - Slack Distributor
// =============================================================================

import { WebClient } from '@slack/web-api';
import { PrismaClient } from '@prisma/client';
import { getEnv } from '@ai-news/shared/config';

const prisma = new PrismaClient();

export class SlackDistributor {
  private client: WebClient;
  private logRepo: any;
  private dailyChannel: string;
  private breakingChannel: string;

  constructor() {
    const env = getEnv();
    this.client = new WebClient(env.SLACK_BOT_TOKEN);
    this.dailyChannel = env.SLACK_CHANNEL_DAILY!;
    this.breakingChannel = env.SLACK_CHANNEL_BREAKING!;
    this.logRepo = prisma.distributionLog;
  }

  async sendDailyEdition(date: Date, articles: any[]): Promise<void> {
    const categorized = this.categorize(articles);

    // 헤더 블록
    const blocks = [
      {
        type: 'header',
        text: { type: 'plain_text', text: '📰 AI 뉴스 데일리', emoji: true },
      },
      {
        type: 'context',
        elements: [{ type: 'mrkdwn', text: date.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' }) }],
      },
      { type: 'divider' },
    ];

    // 카테고리별 섹션
    for (const [cat, items] of Object.entries(categorized)) {
      if (items.length === 0) continue;

      const config = this.getCategoryConfig(cat);
      blocks.push({
        type: 'section',
        text: { type: 'mrkdwn', text: `*${config.label.ko}* (${items.length}건)` },
      });

      for (const article of items.slice(0, 3)) { // 슬랙엔 상위 3개만
        blocks.push(this.buildArticleBlock(article));
      }

      blocks.push({ type: 'divider' });
    }

    // 푸터
    blocks.push({
      type: 'section',
      text: { type: 'mrkdwn', text: `<${getEnv().APP_URL}/ko|전체 보기> · *이 페이지의 요약과 발행은 자동화 에이전트가 수행합니다.*` },
    });

    await this.postMessage(this.dailyChannel, blocks, 'daily');
  }

  async sendBreaking(article: any): Promise<void> {
    const blocks = [
      { type: 'header', text: { type: 'plain_text', text: '🚨 속보', emoji: true } },
      this.buildArticleBlock(article, true),
      { type: 'context', elements: [{ type: 'mrkdwn', text: '*이 페이지의 요약과 발행은 자동화 에이전트가 수행합니다.*' }] },
    ];

    await this.postMessage(this.breakingChannel, blocks, 'breaking');
  }

  private buildArticleBlock(article: any, isBreaking = false): any {
    const engagement = [];
    if (article.engagementLikes) engagement.push(`♥ ${this.formatNumber(article.engagementLikes)}`);
    if (article.engagementRetweets) engagement.push(`↗ ${this.formatNumber(article.engagementRetweets)}`);
    if (article.engagementViews) engagement.push(`👁 ${this.formatNumber(article.engagementViews)}`);

    const sourceText = article.primarySourceAuthor
      ? `@${article.primarySourceAuthor} · ${engagement.join(' · ')}`
      : engagement.join(' · ');

    return {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*<${getEnv().APP_URL}/ko/d/${article.slug}|${article.titleKo}>*\n${article.summaryKo.replace(/<[^>]+>/g, '').slice(0, 200)}...\n_${sourceText}_`,
      },
      accessory: article.ogImageUrl ? {
        type: 'image',
        image_url: article.ogImageUrl,
        alt_text: article.titleKo,
      } : undefined,
    };
  }

  private async postMessage(channel: string, blocks: any[], type: 'daily' | 'breaking'): Promise<void> {
    try {
      const result = await this.client.chat.postMessage({
        channel,
        blocks,
        text: 'AI 뉴스 데일리 새 소식', // 폴백 텍스트
        unfurl_links: false,
        unfurl_media: false,
      });

      await this.logRepo.create({
        data: {
          channel: 'slack',
          targetId: channel,
          status: 'sent',
          metadata: { ts: result.ts, type },
        },
      });
    } catch (error) {
      await this.logRepo.create({
        data: {
          channel: 'slack',
          targetId: channel,
          status: 'failed',
          error: String(error),
          metadata: { type },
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