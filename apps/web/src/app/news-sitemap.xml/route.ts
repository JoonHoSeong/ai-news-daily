import { NextResponse } from 'next/server';
import { publicArticle } from '@ai-news/shared/publication';
import { publicSite } from '@ai-news/shared/public-site';
import { prisma } from '@/lib/db';

// Google News 사이트맵은 최근 48시간(2일) 이내 기사만 대상이며 최대 1,000개 URL 제한이 있습니다.
// 정적 프리렌더(PRERENDER) 시 48시간이 지난 기사가 반환되는 문제를 막기 위해 동적 렌더링을 사용합니다.
// 참조: https://developers.google.com/search/docs/crawling-indexing/sitemaps/news-sitemap
export const dynamic = 'force-dynamic';

const PUBLICATION_NAME = {
  ko: 'AI 뉴스 데일리',
  en: 'AI News Daily',
} as const;
const NEWS_WINDOW_HOURS = 48;
// ko + en 2개 로케일로 URL이 생성되므로 기사 500건 = 최대 1,000 URL (Google News 상한 준수)
const MAX_ARTICLES = 500;

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Google News는 ISO 8601 + 타임존 오프셋 형식의 publication_date를 요구합니다. */
function formatPublicationDate(date: Date): string {
  const iso = date.toISOString();
  return `${iso.slice(0, 19)}Z`;
}

export async function GET() {
  const since = new Date(Date.now() - NEWS_WINDOW_HOURS * 60 * 60 * 1000);

  let articles: {
    slug: string;
    titleKo: string;
    titleEn: string | null;
    publishedAt: Date | null;
  }[] = [];

  try {
    articles = await prisma.article.findMany({
      where: {
        ...publicArticle,
        perspective: 'NEUTRAL',
        publishedAt: { gte: since },
      },
      orderBy: { publishedAt: 'desc' },
      take: MAX_ARTICLES,
      select: { slug: true, titleKo: true, titleEn: true, publishedAt: true },
    });
  } catch (err) {
    console.warn('[news-sitemap] Article query failed:', err instanceof Error ? err.message : err);
  }

  const urls: string[] = [];

  for (const article of articles) {
    const publishedAt = article.publishedAt ?? new Date();
    const publicationDate = formatPublicationDate(publishedAt);

    for (const locale of ['ko', 'en'] as const) {
      const title = locale === 'ko' ? article.titleKo : article.titleEn || article.titleKo;
      if (!title) continue;

      urls.push(`  <url>
    <loc>${escapeXml(`${publicSite}/${locale}/d/${article.slug}`)}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(PUBLICATION_NAME[locale])}</news:name>
        <news:language>${locale}</news:language>
      </news:publication>
      <news:publication_date>${publicationDate}</news:publication_date>
      <news:title>${escapeXml(title)}</news:title>
    </news:news>
  </url>`);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls.join('\n')}
</urlset>`;

  // content-length를 명시해야 일부 크롤러가 chunked 응답을 무시하지 않습니다.
  const body = new TextEncoder().encode(xml);

  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Content-Length': String(body.byteLength),
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    },
  });
}
