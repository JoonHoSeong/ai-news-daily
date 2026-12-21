/**
 * 기존 게시 기사에서 중국어·일본어 문자를 제거하는 1회성 정리 스크립트.
 *
 * 배경: LLM이 한국어 단어 뒤에 중국어 동의어를 중복 출력하는 버그가 있어
 *       공개 기사의 8.7%(657/7542)에 한자가 섞여 있었다.
 *       생성 단계는 summarization.ts의 stripForeignScripts()로 막았고,
 *       이 스크립트는 이미 게시된 데이터를 소급 정리한다.
 *
 * 사용법:
 *   npx tsx --env-file=.env.local scripts/fix-language-contamination.ts          #dry-run
 *   npx tsx --env-file=.env.local scripts/fix-language-contamination.ts --apply  #실제 반영
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const FOREIGN = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3040-\u30FF]+/g;

/** 괄호 안의 한자는 한국어 표기법(반(半)지도학습)이므로 보존한다. */
function stripForeignScripts(text: string): string {
  return text
    .replace(/(\([^()]*\)|（[^（）]*）)|([^()（）]+)/g, (match, paren, plain) =>
      paren ? paren : plain.replace(FOREIGN, '')
    )
    .replace(/[ \t]{2,}/g, ' ');
}

const hasForeign = (text: string): boolean =>
  FOREIGN.test(stripParen(text).replace(FOREIGN, (m) => m)) &&
  /[^\u0000-\u007F\uac00-\ud7a3\u1100-\u11ff\u3130-\u318f\u3000-\u303f\uff00-\uffef\s]/
    .test(stripParen(text));

function stripParen(text: string): string {
  return text.replace(/\([^()]*\)/g, '');
}

async function main() {
  const apply = process.argv.includes('--apply');
  console.log(apply ? '=== APPLY 모드: 실제로 수정합니다 ===' : '=== DRY-RUN: 변경 없음 ===\n');

  const articles = await prisma.article.findMany({
    select: {
      id: true,
      slug: true,
      perspective: true,
      titleKo: true,
      titleEn: true,
      summaryKo: true,
      summaryEn: true,
      contentKo: true,
      contentEn: true,
      seoTitleKo: true,
      seoDescriptionKo: true,
      tags: true,
    },
  });

  let scanned = 0;
  let dirty = 0;
  const changes: Array<{ slug: string; field: string; before: string; after: string }> = [];

  for (const a of articles) {
    scanned++;
    const patch: Record<string, string> = {};

    for (const field of [
      'titleKo',
      'titleEn',
      'summaryKo',
      'summaryEn',
      'contentKo',
      'contentEn',
      'seoTitleKo',
      'seoDescriptionKo',
    ] as const) {
      const original = a[field];
      if (!original) continue;
      if (!FOREIGN.test(stripParen(original))) continue;

      const cleaned = stripForeignScripts(original);
      if (cleaned === original) continue;

      patch[field] = cleaned;
      if (changes.length < 12) {
        changes.push({ slug: a.slug, field, before: original.slice(0, 70), after: cleaned.slice(0, 70) });
      }
    }

    // tags는 배열이라 별도 처리 (예: "强化학습GRPO" → "학습GRPO")
    const cleanedTags = a.tags
      .map(t => stripForeignScripts(t).trim())
      .filter(t => t.length > 0);
    if (cleanedTags.length !== a.tags.length || cleanedTags.some((t, i) => t !== a.tags[i])) {
      patch.tags = cleanedTags;
      if (changes.length < 12) {
        changes.push({
          slug: a.slug,
          field: 'tags',
          before: JSON.stringify(a.tags).slice(0, 70),
          after: JSON.stringify(cleanedTags).slice(0, 70),
        });
      }
    }

    if (Object.keys(patch).length === 0) continue;
    dirty++;

    if (apply) {
      await prisma.article.update({ where: { id: a.id }, data: patch });
    }
  }

  console.log(`검사: ${scanned}건`);
  console.log(`수정 대상: ${dirty}건 (${((dirty / scanned) * 100).toFixed(1)}%)`);

  console.log('\n--- 변경 예시 ---');
  for (const c of changes) {
    console.log(`[${c.slug}] ${c.field}`);
    console.log(`  이전: ${c.before}`);
    console.log(`  이후: ${c.after}`);
  }

  if (!apply) console.log('\n실제 반영하려면 --apply 플래그를 붙여 재실행하세요.');
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});