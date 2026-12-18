// =============================================================================
// AI News Daily - RSS Feed Generation
// =============================================================================

import { NextResponse } from 'next/server';
import { getArticlesByCategory, getAllCategories } from '@/lib/articles';
import { Category } from '@ai-news/shared/types';

export async function GET(
  request: Request,
  { params }: { params: { locale: string } }
) {
  const locale = params.locale as 'ko' | 'en';
  const baseUrl = process.env.APP_URL || 'https://ailetter.ai.kr';

  try {
    // 모든 카테고리의 기사 가져오기 (최근 30일)
    const categories = await getAllCategories();
    const allArticles = await Promise.all(
      categories.map(cat => getArticlesByCategory(cat as Category, locale, new Date()))
    );

    // 평탄화 및 정렬 (최신순)
    const articles = allArticles
      .flat()
      .filter(a => a.status === 'PUBLISHED')
      .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
      .slice(0, 50); // 최근 50개만

    const title = locale === 'ko'
      ? 'AI 뉴스 데일리 — 뉴스가 되기 전에, 타임라인에서 먼저'
      : 'AI News Daily — On the timeline, before it\'s news';

    const description = locale === 'ko'
      ? 'AI를 쓰는 사람이 알아야 할 소식을 Hacker News·arXiv·GitHub·주요 언론·유튜브에서 골라 소식 하나씩 전합니다. 매일 올라옵니다. 요약과 발행은 자동화 에이전트가 맡습니다.'
      : 'Daily AI news curated from Hacker News, arXiv, GitHub, major publications, and YouTube. Summarized and published by an automated agent.';

    const lastBuildDate = new Date().toUTCString();

    const items = articles.map(article => {
      const link = `${baseUrl}/${locale}/d/${article.slug}`;
      const guid = `${article.slug.replace('/', '-')}-${article.titleKo.slice(0, 50)}`;
      const pubDate = article.publishedAt.toUTCString();
      const summary = locale === 'ko' ? article.summaryKo : (article.summaryEn || article.summaryKo);

      return `
    <item>
      <title>${escapeXml(article.titleKo)}</title>
      <link>${link}</link>
      <guid isPermaLink="false">${escapeXml(guid)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description><![CDATA[${summary}]]></description>
    </item>`;
    }).join('\n');

    const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${baseUrl}/${locale}</link>
    <atom:link href="${baseUrl}/${locale}/feed.xml" rel="self" type="application/rss+xml"/>
    <description>${escapeXml(description)}</description>
    <language>${locale === 'ko' ? 'ko' : 'en'}</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    ${items}
  </channel>
</rss>`;

    return new NextResponse(rss, {
      headers: {
        'Content-Type': 'application/rss+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      },
    });
  } catch (error) {
    console.error('RSS generation error:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}