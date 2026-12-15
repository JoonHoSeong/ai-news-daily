// =============================================================================
// AI News Daily - Sitemap Generator
// =============================================================================

import { getEnv } from '@ai-news/shared/config';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';

export class SitemapGenerator {
  private baseUrl: string;

  constructor() {
    const env = getEnv();
    this.baseUrl = env.APP_URL;
  }

  async update(date: Date, articles: any[]): Promise<void> {
    const dateStr = date.toISOString().split('T')[0];

    // 사이트맵 생성
    const urls = [
      { loc: `${this.baseUrl}/ko`, lastmod: dateStr, changefreq: 'daily', priority: '1.0' },
      { loc: `${this.baseUrl}/en`, lastmod: dateStr, changefreq: 'daily', priority: '1.0' },
      { loc: `${this.baseUrl}/ko/feed.xml`, lastmod: dateStr, changefreq: 'daily', priority: '0.8' },
      { loc: `${this.baseUrl}/en/feed.xml`, lastmod: dateStr, changefreq: 'daily', priority: '0.8' },
    ];

    // 기사별 URL 추가
    for (const article of articles) {
      urls.push({
        loc: `${this.baseUrl}/ko/d/${article.slug}`,
        lastmod: dateStr,
        changefreq: 'never',
        priority: '0.7',
      });
      if (article.titleEn) {
        urls.push({
          loc: `${this.baseUrl}/en/d/${article.slug}`,
          lastmod: dateStr,
          changefreq: 'never',
          priority: '0.7',
        });
      }
    }

    const sitemap = this.buildSitemap(urls);
    const outputDir = join(process.cwd(), 'public', 'sitemap.xml');
    await mkdir(join(process.cwd(), 'public'), { recursive: true });
    await writeFile(outputDir, sitemap, 'utf-8');
  }

  private buildSitemap(urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }>): string {
    const urlEntries = urls
      .map(url => `  <url>
    <loc>${this.escapeXml(url.loc)}</loc>
    <lastmod>${url.lastmod}</lastmod>
    <changefreq>${url.changefreq}</changefreq>
    <priority>${url.priority}</priority>
  </url>`)
      .join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>`;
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