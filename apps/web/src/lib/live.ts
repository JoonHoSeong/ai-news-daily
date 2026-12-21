import { unstable_cache } from 'next/cache';
import { prisma } from './db';
import { topics } from '@ai-news/shared/news';
import { publisherSummary } from '@ai-news/shared/publication';

export const livePage = unstable_cache(async (ids: string[], page: number, size: number) => {
  const now = Date.now();
  const where = {
    sourcePlatform: 'RSS' as const,
    sourceId: { startsWith: 'index:' },
    url: { startsWith: 'https://news.google.com/rss/articles/' },
    publishedAt: { gte: new Date(now - 86400000), lte: new Date(now) },
    ...(ids.length && { OR: ids.map(id => ({
      rawData: { path: ['topics'], array_contains: [id] },
    })) }),
  };
  const [total, items] = await Promise.all([
    prisma.rawItem.count({ where }),
    prisma.rawItem.findMany({
      where, orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * size, take: size,
      select: { id: true, title: true, authorName: true, url: true, publishedAt: true, rawData: true, summaryHint: true },
    }),
  ]);
  return {
    total, pages: Math.ceil(total / size),
    items: items.map(row => ({
      id: row.id, title: row.title, source: row.authorName, url: row.url,
      summary: publisherSummary(row.url, row.summaryHint),
      date: row.publishedAt.toISOString(),
      topic: topics.find(t => t.id === (row.rawData as { topic?: string } | null)?.topic)?.id,
    })),
  };
}, ['news-index-v1'], { revalidate: 45 });
