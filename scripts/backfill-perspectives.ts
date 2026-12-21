// =============================================================================
// AI News Daily - Backfill Perspectives
// 공개 허용(publicArticle) 중립 기사 중 진보/보수 관점이 빠진 스토리를 병렬 보완
//
// 사용법:
//   node --env-file=.env.local --import tsx scripts/backfill-perspectives.ts --since=2026-12-21 --limit=3 --concurrency=2
// =============================================================================

import { PrismaClient, Perspective, ArticleStatus } from '@prisma/client';
import { SummarizationService } from '../packages/processor/src/pipeline/summarization';
import { publicArticle } from '../packages/shared/src/publication';
import { Category } from '@ai-news/shared/types';

const prisma = new PrismaClient();

function parseArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const hit = process.argv.find(arg => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

// Serialize DB sequence/slug allocation so parallel workers never collide.
let slugLock: Promise<unknown> = Promise.resolve();
function withSlugLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = slugLock.then(fn, fn);
  slugLock = next.catch(() => {});
  return next;
}

async function main() {
  const sinceArg = parseArg('since');
  const limitArg = Number(parseArg('limit') || 0);
  const concurrencyArg = Number(parseArg('concurrency') || 2);
  const concurrency = Math.max(1, Math.min(4, Number.isFinite(concurrencyArg) ? concurrencyArg : 2));
  const sinceDate = sinceArg ? new Date(`${sinceArg}T00:00:00+09:00`) : undefined;

  const summarizer = new SummarizationService();

  const neutralArticles = await prisma.article.findMany({
    where: {
      ...publicArticle,
      perspective: 'NEUTRAL',
      storyId: { not: null },
      ...(sinceDate && Number.isFinite(sinceDate.getTime()) ? { publishedAt: { gte: sinceDate } } : {}),
    },
    include: { sources: true },
    orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
  });

  const storyIds = neutralArticles.map(a => a.storyId!).filter(Boolean);
  const siblings = storyIds.length
    ? await prisma.article.findMany({
        where: { storyId: { in: storyIds }, perspective: { in: ['PROGRESSIVE', 'CONSERVATIVE'] } },
        select: { storyId: true, perspective: true },
      })
    : [];

  const existingByStory = new Map<string, Set<string>>();
  for (const s of siblings) {
    if (!s.storyId) continue;
    const set = existingByStory.get(s.storyId) ?? new Set<string>();
    set.add(s.perspective);
    existingByStory.set(s.storyId, set);
  }

  let targets = neutralArticles
    .map(article => {
      const existing = existingByStory.get(article.storyId!) ?? new Set<string>();
      const missing: Array<'PROGRESSIVE' | 'CONSERVATIVE'> = [];
      if (!existing.has('PROGRESSIVE')) missing.push('PROGRESSIVE');
      if (!existing.has('CONSERVATIVE')) missing.push('CONSERVATIVE');
      return { article, missing };
    })
    .filter(t => t.missing.length > 0);

  if (limitArg > 0) targets = targets.slice(0, limitArg);

  console.log(
    `🔍 대상 중립 기사 ${neutralArticles.length}건 중 백필 필요 ${targets.length}건 (concurrency=${concurrency})`
  );

  let created = 0;
  let failed = 0;
  let cursor = 0;

  async function processOne(target: { article: (typeof neutralArticles)[number]; missing: Array<'PROGRESSIVE' | 'CONSERVATIVE'> }) {
    const { article, missing } = target;
    const urls = article.sources.map(s => s.url);
    const rawItems = await prisma.rawItem.findMany({
      where: { url: { in: urls } },
    });

    if (rawItems.length === 0) {
      console.log(`⚠️  ${article.slug}: RawItem 없음, 스킵`);
      return;
    }

    const cluster = {
      items: rawItems.map(r => ({
        id: r.id,
        sourcePlatform: r.sourcePlatform,
        sourceId: r.sourceId,
        url: r.url,
        authorName: r.authorName ?? undefined,
        title: r.title ?? undefined,
        content: r.content,
        publishedAt: r.publishedAt,
        engagement: {
          likes: r.engagementLikes,
          retweets: r.engagementRetweets,
          views: r.engagementViews,
          comments: r.engagementComments,
        },
        language: r.language,
      })),
      topic: article.titleKo,
      keywords: article.tags,
    };

    const neutralSummary = {
      titleKo: article.titleKo,
      titleEn: article.titleEn ?? undefined,
      summaryKo: article.summaryKo,
      summaryEn: article.summaryEn ?? undefined,
      category: article.category as Category,
      tags: article.tags,
      keyFacts: [],
    };

    const start = Date.now();
    const results = await Promise.all(
      missing.map(async perspective => {
        const summary = await summarizer.summarizeFromPerspective(cluster as any, perspective, neutralSummary as any);
        return { perspective, summary };
      })
    );

    const deskTags = article.tags.filter(t => t.startsWith('분야/'));
    const datePrefix = article.date.toISOString().split('T')[0];

    for (const { perspective, summary } of results) {
      if (!summary) {
        failed++;
        continue;
      }

      const mergedTags = Array.from(new Set([...summary.tags.filter(t => !t.startsWith('분야/')), ...deskTags]));

      const slug = await withSlugLock(async () => {
        const lastArticle = await prisma.article.findFirst({
          where: { slug: { startsWith: `${datePrefix}/` } },
          orderBy: { sequence: 'desc' },
          select: { sequence: true },
        });
        const sequence = (lastArticle?.sequence || 0) + 1;
        const nextSlug = `${datePrefix}/${sequence}`;

        await prisma.article.create({
          data: {
            slug: nextSlug,
            date: article.date,
            sequence,
            titleKo: summary.titleKo,
            titleEn: summary.titleEn,
            summaryKo: summary.summaryKo,
            summaryEn: summary.summaryEn,
            category: article.category,
            section: article.section,
            tags: mergedTags,
            sourceType: article.sourceType,
            primarySourceUrl: article.primarySourceUrl,
            primarySourcePlatform: article.primarySourcePlatform,
            primarySourceAuthor: article.primarySourceAuthor,
            primarySourceAuthorUrl: article.primarySourceAuthorUrl,
            engagementLikes: article.engagementLikes,
            engagementRetweets: article.engagementRetweets,
            engagementViews: article.engagementViews,
            engagementComments: article.engagementComments,
            status: ArticleStatus.PUBLISHED,
            publishedAt: article.publishedAt,
            storyId: article.storyId,
            perspective: perspective as Perspective,
            generatedBy: `agent-${perspective.toLowerCase()}-v1.0.0-backfill`,
            promptVersion: 'rights-reviewed-v1',
            factCheckRequired: true,
            humanReviewed: false,
            sources: {
              create: article.sources.map((s, i) => ({
                url: s.url,
                platform: s.platform,
                author: s.author,
                authorUrl: s.authorUrl,
                title: s.title,
                publishedAt: s.publishedAt,
                engagementLikes: s.engagementLikes,
                engagementRetweets: s.engagementRetweets,
                engagementReplies: s.engagementReplies,
                engagementViews: s.engagementViews,
                language: s.language,
                sortOrder: i,
              })),
            },
          },
        });
        return nextSlug;
      });

      created++;
      console.log(`✅ [${perspective}] ${article.slug} → ${slug} (${((Date.now() - start) / 1000).toFixed(1)}s) "${summary.titleKo.slice(0, 45)}"`);
    }
  }

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= targets.length) break;
      try {
        await processOne(targets[idx]);
      } catch (err) {
        failed++;
        console.error(`❌ ${targets[idx].article.slug}:`, err instanceof Error ? err.message : err);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  console.log(`\n🎉 백필 완료: 추가 ${created}건 | 실패 ${failed}건`);
  await prisma.$disconnect();
}

main().catch(e => {
  console.error('💥 실패:', e);
  process.exit(1);
});
