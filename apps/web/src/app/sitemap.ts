import type { MetadataRoute } from 'next';
import { desks } from '@ai-news/shared/news';
import { publicArticle } from '@ai-news/shared/publication';
import { publicSite } from '@ai-news/shared/public-site';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of ['ko', 'en'] as const) {
    entries.push(
      { url: `${publicSite}/${locale}`, lastModified: now, changeFrequency: 'hourly', priority: 1.0 },
      { url: `${publicSite}/${locale}?tab=ai`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
      { url: `${publicSite}/${locale}/subscribe`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    );
    for (const desk of desks) {
      entries.push({
        url: `${publicSite}/${locale}?desk=${desk.id}`,
        lastModified: now,
        changeFrequency: 'hourly',
        priority: 0.8,
      });
    }
  }

  try {
    const articles = await prisma.article.findMany({
      where: { ...publicArticle, perspective: 'NEUTRAL' },
      orderBy: { publishedAt: 'desc' },
      take: 500,
      select: { slug: true, updatedAt: true, publishedAt: true },
    });

    for (const article of articles) {
      const lastModified = article.updatedAt || article.publishedAt || now;
      entries.push(
        { url: `${publicSite}/ko/d/${article.slug}`, lastModified, changeFrequency: 'daily', priority: 0.7 },
        { url: `${publicSite}/en/d/${article.slug}`, lastModified, changeFrequency: 'daily', priority: 0.6 },
      );
    }
  } catch (err) {
    console.warn('[sitemap] Article query skipped:', err instanceof Error ? err.message : err);
  }

  return entries;
}
