// =============================================================================
// AI News Daily - RSS Generator
// =============================================================================

import { getEnv } from '@ai-news/shared/config';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';

export class RssGenerator {
  private baseUrl: string;

  constructor() {
    const env = getEnv();
    this.baseUrl = env.APP_URL;
  }

  async generate(date: Date, articles: any[]): Promise<void> {
    const dateStr = date.toISOString().split('T')[0];
    const localeArticles = articles.filter(a => a.status === 'PUBLISHED');

    for (const locale of ['ko', 'en'] as const) {
      const filtered = localeArticles.filter(a => locale === 'ko' || a.titleEn);
      const rss = this.buildRss(locale, dateStr, filtered);
      const outputDir = join(process.cwd(), 'public', locale, 'feed.xml');
      await mkdir(join(process.cwd(), 'public', locale), { recursive: true });
      await writeFile(outputDir, rss, 'utf-8');
    }
  }

  private buildRss(locale: 'ko' | 'en', dateStr: string, articles: any[]): string {
    const title = locale === 'ko' ? 'AI 뉴스 데일리 — 뉴스가 되기 전에, 타임라인에서 먼저' : 'AI News Daily — On the timeline, before it\'s news';
    const description = locale === 'ko'
      ? 'AI를 쓰는 사람이 알아야 할 소식을 Hacker News·arXiv·GitHub·주요 언론·유튜브에서 골라 소식 하나씩 전합니다. 매일 올라옵니다. 요약과 발행은 자동화 에이전트가 맡습니다.'
      : 'Daily AI news curated from Hacker News, arXiv, GitHub, major publications, and YouTube. Summarized and published by an automated agent.';

    const items = articles
      .map(a => this.buildItem(locale, a))
      .join('\n');

    const lastBuildDate = new Date().toUTCString();

    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${this.escapeXml(title)}</title>
    <link>${this.baseUrl}/${locale}</link>
    <atom:link href="${this.baseUrl}/${locale}/feed.xml" rel="self" type="application/rss+xml"/>
    <description>${this.escapeXml(description)}</description>
    <language>${locale === 'ko' ? 'ko' : 'en'}</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    ${items}
  </channel>
</rss>`;
  }

  private buildItem(locale: 'ko' | 'en', article: any): string {
    const title = locale === 'ko' ? article.titleKo : (article.titleEn || article.titleKo);
    const summary = locale === 'ko' ? article.summaryKo : (article.summaryEn || article.summaryKo);
    const link = `${this.baseUrl}/${locale}/d/${article.slug}`;
    const guid = `${article.slug.replace('/', '-')}-${title.slice(0, 50)}`;
    const pubDate = article.publishedAt?.toUTCString() || new Date().toUTCString();

    return `
    <item>
      <title>${this.escapeXml(title)}</title>
      <link>${link}</link>
      <guid isPermaLink="false">${this.escapeXml(guid)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description><![CDATA[${summary}]]></description>
    </item>`;
  }

  private escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}