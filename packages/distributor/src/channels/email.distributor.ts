// =============================================================================
// AI News Daily - Email Distributor (Resend)
// =============================================================================

import { Resend } from 'resend';
import { PrismaClient } from '@prisma/client';
import { getEnv } from '@ai-news/shared/config';
import { publicSite } from '../../../shared/src/public-site';

const prisma = new PrismaClient();

export class EmailDistributor {
  private resend: Resend;
  private subscriberRepo: any;
  private articleRepo: any;
  private emailLogRepo: any;

  constructor() {
    const env = getEnv();
    this.resend = new Resend(env.RESEND_API_KEY);
    this.subscriberRepo = prisma.subscriber;
    this.articleRepo = prisma.article;
    this.emailLogRepo = prisma.emailLog;
  }

  async sendDailyDigest(date: Date): Promise<DistributionResult> {
    const subscribers = await this.subscriberRepo.findMany({
      where: {
        status: 'CONFIRMED',
        frequency: 'DAILY',
      },
    });

    const articles = await this.articleRepo.findMany({
      where: {
        date: new Date(date.toISOString().split('T')[0]),
        status: 'PUBLISHED',
      },
      include: {
        sources: true,
        reactions: true,
      },
    });

    const categorized = this.categorize(articles);

    let sent = 0, failed = 0;

    for (const subscriber of subscribers) {
      try {
        const html = this.buildDailyEmailHtml(subscriber, date, categorized);

        const { data, error } = await this.resend.emails.send({
          from: getEnv().EMAIL_FROM,
          to: subscriber.email,
          subject: this.buildSubject(subscriber.locale, date, categorized),
          html,
          tags: [{ name: 'type', value: 'daily' }],
        });

        await this.emailLogRepo.create({
          data: {
            subscriberId: subscriber.id,
            email: subscriber.email,
            type: 'daily',
            subject: this.buildSubject(subscriber.locale, date, categorized),
            status: error ? 'failed' : 'sent',
            messageId: data?.id,
            error: error?.message,
          },
        });

        if (error) failed++; else sent++;
      } catch (e) {
        await this.emailLogRepo.create({
          data: {
            subscriberId: subscriber.id,
            email: subscriber.email,
            type: 'daily',
            subject: this.buildSubject(subscriber.locale, date, categorized),
            status: 'failed',
            error: String(e),
          },
        });
        failed++;
      }
    }

    return { sent, failed, total: subscribers.length };
  }

  async sendWeeklyInsights(weekStart: Date): Promise<DistributionResult> {
    const subscribers = await this.subscriberRepo.findMany({
      where: {
        status: 'CONFIRMED',
        frequency: 'WEEKLY',
      },
    });

    // TODO: Implement weekly insights email
    return { sent: 0, failed: 0, total: subscribers.length };
  }

  async sendBreakingAlert(articleId: string): Promise<DistributionResult> {
    const subscribers = await this.subscriberRepo.findMany({
      where: {
        status: 'CONFIRMED',
        frequency: 'BREAKING',
      },
    });

    const article = await this.articleRepo.findUnique({
      where: { id: articleId },
      include: { sources: true },
    });

    if (!article) {
      return { sent: 0, failed: 0, total: subscribers.length, error: 'Article not found' };
    }

    let sent = 0, failed = 0;

    for (const subscriber of subscribers) {
      try {
        const html = this.buildBreakingEmailHtml(subscriber, article);

        const { data, error } = await this.resend.emails.send({
          from: getEnv().EMAIL_FROM,
          to: subscriber.email,
          subject: `🚨 속보: ${article.titleKo}`,
          html,
          tags: [{ name: 'type', value: 'breaking' }],
        });

        await this.emailLogRepo.create({
          data: {
            subscriberId: subscriber.id,
            email: subscriber.email,
            type: 'breaking',
            subject: `🚨 속보: ${article.titleKo}`,
            status: error ? 'failed' : 'sent',
            messageId: data?.id,
            error: error?.message,
          },
        });

        if (error) failed++; else sent++;
      } catch (e) {
        failed++;
      }
    }

    return { sent, failed, total: subscribers.length };
  }

  private buildDailyEmailHtml(subscriber: any, date: Date, categorized: Record<string, any[]>): string {
    const locale = subscriber.locale as 'ko' | 'en';
    const dateStr = date.toLocaleDateString(locale === 'ko' ? 'ko-KR' : 'en-US', {
      year: 'numeric', month: 'long', day: 'numeric', weekday: 'long',
    });

    let html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>AI 뉴스 데일리</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
  <header style="text-align: center; margin-bottom: 30px;">
    <h1 style="color: #4F46E5; margin: 0;">AI 뉴스 데일리</h1>
    <p style="color: #6B7280; margin: 5px 0;">${dateStr}</p>
  </header>
`;

    for (const [category, articles] of Object.entries(categorized)) {
      if (articles.length === 0) continue;

      const config = this.getCategoryConfig(category);
      html += `
  <section style="margin-bottom: 30px;">
    <h2 style="color: #1F2937; border-bottom: 2px solid #4F46E5; padding-bottom: 10px;">${config.label[locale]}</h2>
`;

      for (const article of articles.slice(0, 3)) {
        const title = locale === 'ko' ? article.titleKo : (article.titleEn || article.titleKo);
        const summary = locale === 'ko' ? article.summaryKo : (article.summaryEn || article.summaryKo);
        const link = `${publicSite}/${locale}/d/${article.slug}`;

        html += `
    <article style="margin-bottom: 20px; padding: 15px; background: #F9FAFB; border-radius: 8px;">
      <h3 style="margin: 0 0 10px 0;"><a href="${link}" style="color: #1F2937; text-decoration: none;">${title}</a></h3>
      <p style="color: #6B7280; margin: 0; font-size: 14px;">${summary.replace(/<[^>]+>/g, '').slice(0, 150)}...</p>
    </article>
`;
      }

      html += `
  </section>
`;
    }

    html += `
  <footer style="text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #E5E7EB;">
    <p style="color: #9CA3AF; font-size: 12px;">
      이 페이지의 요약과 발행은 자동화 에이전트가 수행합니다. 사실 확인은 원문 링크에서 해주세요.
    </p>
    <p style="color: #9CA3AF; font-size: 12px;">
      <a href="${publicSite}/${locale}/unsubscribe?email=${encodeURIComponent(subscriber.email)}" style="color: #6B7280;">구독 취소</a>
    </p>
  </footer>
</body>
</html>`;

    return html;
  }

  private buildBreakingEmailHtml(subscriber: any, article: any): string {
    const locale = subscriber.locale as 'ko' | 'en';
    const title = locale === 'ko' ? article.titleKo : (article.titleEn || article.titleKo);
    const summary = locale === 'ko' ? article.summaryKo : (article.summaryEn || article.summaryKo);
    const link = `${publicSite}/${locale}/d/${article.slug}`;

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>🚨 속보</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
  <header style="text-align: center; margin-bottom: 30px;">
    <h1 style="color: #DC2626; margin: 0;">🚨 속보</h1>
  </header>
  <article style="padding: 20px; background: #FEF2F2; border-radius: 8px; border-left: 4px solid #DC2626;">
    <h2 style="margin: 0 0 15px 0;"><a href="${link}" style="color: #1F2937; text-decoration: none;">${title}</a></h2>
    <p style="color: #6B7280; margin: 0;">${summary.replace(/<[^>]+>/g, '').slice(0, 200)}...</p>
  </article>
  <footer style="text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #E5E7EB;">
    <p style="color: #9CA3AF; font-size: 12px;">
      <a href="${publicSite}/${locale}/unsubscribe?email=${encodeURIComponent(subscriber.email)}" style="color: #6B7280;">구독 취소</a>
    </p>
  </footer>
</body>
</html>`;
  }

  private buildSubject(locale: string, date: Date, categorized: Record<string, any[]>): string {
    const dateStr = date.toLocaleDateString(locale === 'ko' ? 'ko-KR' : 'en-US', {
      month: 'long', day: 'numeric', weekday: 'short',
    });
    const todayCount = categorized.TODAY?.length || 0;

    return locale === 'ko'
      ? `[AI 뉴스 데일리] ${dateStr} - 오늘의 AI 소식 ${todayCount}개`
      : `[AI News Daily] ${dateStr} - Today's AI Stories ${todayCount}`;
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

interface DistributionResult {
  sent: number;
  failed: number;
  total: number;
  error?: string;
}