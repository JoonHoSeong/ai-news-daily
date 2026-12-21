import { publicArticle } from '@ai-news/shared/publication';
import { topics, topicKeys, countryTerms } from '@ai-news/shared/news';
// =============================================================================
// AI News Daily - Article Data Fetching (실제 DB 연동)
// =============================================================================

import { prisma } from './db';
import { ArticleSummary, Category, Perspective, ReactionSummary } from '@ai-news/shared/types';
import { CATEGORY_CONFIGS } from '@ai-news/shared/types';

/**
 * HTML 엔티티 디코딩 (레거시 기사 제목의 이중 이스케이프 수정용)
 * 예: &amp;#x27; → &#x27; → ' (순차 디코딩)
 */
function decodeEntities(text: string | null | undefined): string | undefined {
  if (!text) return undefined;
  let decoded = text;
  // 최대 3회 순차 디코딩 (&amp;amp; 같은 다중 이스케이프 대응)
  for (let i = 0; i < 3; i++) {
    const prev = decoded;
    decoded = decoded
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#x27;/g, "'")
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'");
    if (decoded === prev) break; // 더 이상 변경 없으면 종료
  }
  return decoded;
}

/**
 * Prisma Article → ArticleSummary 매핑
 */
function mapArticle(article: any): ArticleSummary {
  return {
    id: article.id,
    slug: article.slug,
    date: article.date,
    sequence: article.sequence,
    // 제목/태그는 plain text: 엔티티 디코딩 (React가 다시 안전하게 이스케이프)
    titleKo: decodeEntities(article.titleKo) || article.titleKo,
    titleEn: decodeEntities(article.titleEn) ?? undefined,
    summaryKo: article.summaryKo,
    summaryEn: article.summaryEn ?? undefined,
    category: article.category as Category,
    tags: (article.tags || []).map((t: string) => decodeEntities(t) || t),
    sourceType: article.sourceType,
    primarySourceUrl: article.primarySourceUrl,
    primarySourcePlatform: article.primarySourcePlatform ?? undefined,
    primarySourceAuthor: article.primarySourceAuthor ?? undefined,
    primarySourceAuthorUrl: article.primarySourceAuthorUrl ?? undefined,
    engagementLikes: article.engagementLikes,
    engagementRetweets: article.engagementRetweets,
    engagementViews: article.engagementViews,
    engagementComments: article.engagementComments,
    sentimentScore: article.sentimentScore ? Number(article.sentimentScore) : undefined,
    ogImageUrl: article.ogImageUrl ?? undefined,
    status: article.status,
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
    perspective: (article.perspective || 'NEUTRAL') as Perspective,
    storyId: article.storyId ?? undefined,
    perspectiveCount: article.perspectiveCount ?? undefined,
    sources: (article.sources || []).map((s: any) => ({
      url: s.url,
      platform: s.platform,
      author: s.author ?? undefined,
      authorUrl: s.authorUrl ?? undefined,
      title: s.title ?? undefined,
      publishedAt: s.publishedAt ?? undefined,
      engagement: {
        likes: s.engagementLikes,
        retweets: s.engagementRetweets,
        views: s.engagementViews,
        comments: s.engagementReplies,
      },
      language: s.language,
    })),
    reactions: (article.reactions || []).map((r: any): ReactionSummary => ({
      author: r.author,
      authorHandle: r.authorHandle ?? undefined,
      authorUrl: r.authorUrl ?? undefined,
      text: r.text,
      likes: r.likes,
      publishedAt: r.publishedAt ?? undefined,
      sourceUrl: r.sourceUrl ?? undefined,
    })),
    relatedArticles: (article.relatedArticles || []).map((ra: any) => ({
      title: ra.title,
      url: ra.url,
      source: ra.source ?? undefined,
      type: (ra.type as any) ?? undefined,
    })),
  };
}

/**
 * 카테고리별 기사 조회 (홈페이지용)
 * - 목록에는 중립(NEUTRAL) 기사만 표시 (같은 스토리의 진보/보수 버전 제외)
 * - 관점이 없는 구기사(perspective=null)도 포함
 */
export async function getArticlesByCategory(category: Category, locale: 'ko' | 'en', date: Date): Promise<ArticleSummary[]> {
  const config = CATEGORY_CONFIGS[category];

  const articles = await prisma.article.findMany({
    where: {
      category,
      ...publicArticle,
      // 목록에서는 중립 관점만 (레거시는 default NEUTRAL)
      perspective: 'NEUTRAL',
    },
    // 목록 화면은 가벼운 조회 (YOUTUBE는 조회수순, 나머지는 최신순)
    orderBy: category === 'YOUTUBE' ? [{ engagementViews: 'desc' }] : [{ publishedAt: 'desc' }],
    take: config.maxItems,
  });

  // 각 스토리의 관점 수 조회 (배지 표시용)
  const storyIds = articles.map(a => a.storyId).filter(Boolean) as string[];
  const counts = storyIds.length > 0
    ? await prisma.article.groupBy({
        by: ['storyId'],
        where: { ...publicArticle, storyId: { in: storyIds } },
        _count: { _all: true },
      })
    : [];
  const countMap = new Map(counts.map(c => [c.storyId, c._count._all]));

  return articles.map(a => ({
    ...mapArticle(a),
    perspectiveCount: a.storyId ? countMap.get(a.storyId) : undefined,
  }));
}

/**
 * slug로 기사 조회
 */
export async function getArticleBySlug(locale: 'ko' | 'en', date: string, sequence: number): Promise<ArticleSummary | null> {
  const slug = `${date}/${sequence}`;

  const article = await prisma.article.findUnique({
    where: { slug, ...publicArticle },
    include: {
      sources: { orderBy: { sortOrder: 'asc' } },
      reactions: { orderBy: { sortOrder: 'asc' } },
      relatedArticles: { orderBy: { sortOrder: 'asc' } },
    },
  });

  return article ? mapArticle(article) : null;
}

/**
 * 같은 스토리의 모든 관점 기사 조회 (다중 관점 UI용)
 * @returns 관점별 기사 배열 (NEUTRAL → PROGRESSIVE → CONSERVATIVE 순)
 */
export async function getStoryPerspectives(storyId: string | undefined): Promise<ArticleSummary[]> {
  if (!storyId) return [];

  const articles = await prisma.article.findMany({
    where: { storyId, ...publicArticle },
    include: {
      sources: { orderBy: { sortOrder: 'asc' } },
      reactions: { orderBy: { sortOrder: 'asc' } },
      relatedArticles: { orderBy: { sortOrder: 'asc' } },
    },
  });

  // 관점 순서 정렬: NEUTRAL → PROGRESSIVE → CONSERVATIVE
  const order: Record<string, number> = { NEUTRAL: 0, PROGRESSIVE: 1, CONSERVATIVE: 2 };
  return articles
    .map(mapArticle)
    .sort((a, b) => (order[a.perspective] ?? 9) - (order[b.perspective] ?? 9));
}

/**
 * 같은 날 다른 기사 조회
 */
export async function getSameDayArticles(locale: 'ko' | 'en', date: string, sequence: number): Promise<ArticleSummary[]> {
  const articles = await prisma.article.findMany({
    where: {
      slug: { startsWith: `${date}/` },
      ...publicArticle,
      NOT: { slug: `${date}/${sequence}` },
      // 같은 스토리의 관점 기사 제외 (목록 cleanliness)
      perspective: 'NEUTRAL',
    },
    include: {
      sources: { orderBy: { sortOrder: 'asc' } },
      reactions: { orderBy: { sortOrder: 'asc' } },
      relatedArticles: { orderBy: { sortOrder: 'asc' } },
    },
    orderBy: { sequence: 'desc' },
    take: 5,
  });

  return articles.map(mapArticle);
}

/**
 * 이전/다음 기사 조회
 */
export async function getPrevNextArticles(locale: 'ko' | 'en', date: string, sequence: number): Promise<{ prev: ArticleSummary | undefined; next: ArticleSummary | undefined }> {
  const [prev, next] = await Promise.all([
    prisma.article.findFirst({
      where: { ...publicArticle, slug: { startsWith: `${date}/` }, sequence: { lt: sequence } },
      orderBy: { sequence: 'desc' },
      include: { sources: true, reactions: true, relatedArticles: true },
    }),
    prisma.article.findFirst({
      where: { ...publicArticle, slug: { startsWith: `${date}/` }, sequence: { gt: sequence } },
      orderBy: { sequence: 'asc' },
      include: { sources: true, reactions: true, relatedArticles: true },
    }),
  ]);

  return {
    prev: prev ? mapArticle(prev) : undefined,
    next: next ? mapArticle(next) : undefined,
  };
}

export async function getAllCategories(): Promise<Category[]> {
  return Object.keys(CATEGORY_CONFIGS) as Category[];
}

/**
 * 전체 기사 조회 (실시간 업데이트 페이지용, 페이지네이션)
 * - 목록에는 중립(NEUTRAL) 기사만 표시
 * - 최신순 정렬
 */
export async function getRecentArticles(
  locale: 'ko' | 'en',
  page: number = 1,
  pageSize: number = 50,
  category?: Category,
  selected?: typeof topics
): Promise<{ articles: ArticleSummary[]; total: number; page: number; totalPages: number }> {
  const safePage = Math.max(1, page);
  const safePageSize = Math.min(100, Math.max(10, pageSize));
  const countries = Object.entries(countryTerms)
    .filter(([id]) => selected?.some(t => t.id === id))
    .flatMap(([, terms]) => terms);
  const where = {
    ...publicArticle,
    perspective: 'NEUTRAL' as const,
    ...(category ? { category } : {}),
    ...(selected && { OR: [
      { tags: { hasSome: selected.flatMap(topicKeys) } },
      ...countries.map(term => ({ titleKo: { contains: term } })),
      { category: { in: selected.flatMap(t => t.categories) },
        NOT: { tags: { hasSome: topics.flatMap(topicKeys) } } },
    ] }),
  };

  const [articles, total] = await Promise.all([
    prisma.article.findMany({
      where,
      // 목록 화면은 가벼운 조회 (sources/reactions/relatedArticles 불필요)
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      skip: (safePage - 1) * safePageSize,
      take: safePageSize,
    }),
    prisma.article.count({
      where,
    }),
  ]);

  // 각 스토리의 관점 수 (배지 표시용)
  const storyIds = articles.map(a => a.storyId).filter(Boolean) as string[];
  const counts = storyIds.length > 0
    ? await prisma.article.groupBy({
        by: ['storyId'],
        where: { ...publicArticle, storyId: { in: storyIds } },
        _count: { _all: true },
      })
    : [];
  const countMap = new Map(counts.map(c => [c.storyId, c._count._all]));

  return {
    articles: articles.map(a => ({
      ...mapArticle(a),
      perspectiveCount: a.storyId ? countMap.get(a.storyId) : undefined,
    })),
    total,
    page: safePage,
    totalPages: Math.max(1, Math.ceil(total / safePageSize)),
  };
}

export function getCategoryConfig(category: Category) {
  return CATEGORY_CONFIGS[category];
}