// =============================================================================
// AI News Daily - Backfill Perspectives
// 기존 중립 기사만 있는 스토리에 진보/보수 관점 기사 추가
//
// 사용법: npx tsx scripts/backfill-perspectives.ts
// =============================================================================

import { PrismaClient, Perspective, ArticleStatus } from '@prisma/client';
import { SummarizationService } from '../packages/processor/src/pipeline/summarization';
import { Category } from '@ai-news/shared/types';

const prisma = new PrismaClient();

async function main() {
  const summarizer = new SummarizationService();

  // storyId는 있지만 진보/보수 관점이 없는 중립 기사 조회
  const neutralArticles = await prisma.article.findMany({
    where: { perspective: 'NEUTRAL', storyId: { not: null } },
    include: { sources: true },
    orderBy: { sequence: 'asc' },
  });

  console.log(`🔍 중립 기사 ${neutralArticles.length}건 확인\n`);

  let created = 0;

  for (const article of neutralArticles) {
    // 이미 다른 관점이 있으면 스킵
    const siblingCount = await prisma.article.count({
      where: { storyId: article.storyId, perspective: { not: 'NEUTRAL' } },
    });
    if (siblingCount > 0) {
      console.log(`⏭️  ${article.slug}: 이미 ${siblingCount}개 관점 존재`);
      continue;
    }

    // 원문 RawItem 재구성 (sources의 URL로 매칭)
    const urls = article.sources.map(s => s.url);
    const rawItems = await prisma.rawItem.findMany({
      where: { url: { in: urls } },
    });

    if (rawItems.length === 0) {
      console.log(`⚠️  ${article.slug}: RawItem 없음, 스킵`);
      continue;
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

    console.log(`\n🎭 ${article.slug}: 진보/보수 관점 생성 중...`);

    const [progressive, conservative] = await Promise.all([
      summarizer.summarizeFromPerspective(cluster as any, 'PROGRESSIVE', neutralSummary as any),
      summarizer.summarizeFromPerspective(cluster as any, 'CONSERVATIVE', neutralSummary as any),
    ]);

    // 각 관점 기사 저장
    for (const [perspective, summary] of [
      ['PROGRESSIVE', progressive],
      ['CONSERVATIVE', conservative],
    ] as const) {
      if (!summary) continue;

      const lastArticle = await prisma.article.findFirst({
        where: { slug: { startsWith: `${article.date.toISOString().split('T')[0]}/` } },
        orderBy: { sequence: 'desc' },
        select: { sequence: true },
      });
      const sequence = (lastArticle?.sequence || 0) + 1;
      const slug = `${article.date.toISOString().split('T')[0]}/${sequence}`;

      await prisma.article.create({
        data: {
          slug,
          date: article.date,
          sequence,
          titleKo: summary.titleKo,
          titleEn: summary.titleEn,
          summaryKo: summary.summaryKo,
          summaryEn: summary.summaryEn,
          category: article.category,
          tags: summary.tags,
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
          publishedAt: new Date(),
          storyId: article.storyId,
          perspective: perspective as Perspective,
          generatedBy: `agent-${perspective.toLowerCase()}-v1.0.0-backfill`,
          promptVersion: 'summarize-v4-perspective',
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

      console.log(`  ✅ [${perspective}] ${slug} - "${summary.titleKo.slice(0, 55)}"`);
      created++;
    }
  }

  console.log(`\n🎉 백필 완료: ${created}개 관점 기사 추가 생성`);
  await prisma.$disconnect();
  process.exit(0);
}

main().catch(e => {
  console.error('💥 실패:', e);
  process.exit(1);
});