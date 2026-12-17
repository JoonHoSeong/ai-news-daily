// =============================================================================
// AI News Daily - Pipeline Runner
// 수집 → 처리 → 발행 전체 파이프라인을 한 번에 실행
//
// 사용법:
//   pnpm pipeline              # 전체 실행
//   pnpm pipeline --source=hn  # 특정 소스만
//   pnpm pipeline --skip-collect  # 처리만
// =============================================================================

import { HackerNewsCollector } from '../packages/collector/src/collectors/hackernews.collector';
import { ArxivCollector } from '../packages/collector/src/collectors/arxiv.collector';
import { GitHubTrendingCollector } from '../packages/collector/src/collectors/github-trending.collector';
import { NewspaperRSSCollector } from '../packages/collector/src/collectors/newspaper-rss.collector';
import { ProcessingPipeline } from '../packages/processor/src/pipeline/processor.pipeline';

async function main() {
  const args = process.argv.slice(2);
  const sourceFilter = args.find(a => a.startsWith('--source='))?.split('=')[1];
  const skipCollect = args.includes('--skip-collect');
  const maxArticles = parseInt(args.find(a => a.startsWith('--max='))?.split('=')[1] || '5');

  console.log('🚀 AI News Daily Pipeline 시작');
  console.log(`   시간: ${new Date().toISOString()}`);
  console.log(`   소스 필터: ${sourceFilter || '전체'}`);
  console.log(`   최대 기사 수: ${maxArticles}\n`);

  // ==========================================================================
  // STEP 1: 수집
  // ==========================================================================
  if (!skipCollect) {
    console.log('📥 STEP 1: 수집 시작\n');

    const collectors: Array<{ name: string; fn: () => Promise<any>; enabled: boolean }> = [
      {
        name: 'Hacker News',
        fn: () => new HackerNewsCollector().collect(),
        enabled: !sourceFilter || sourceFilter === 'hn' || sourceFilter === 'all',
      },
      {
        name: 'arXiv',
        fn: () => new ArxivCollector().collect(),
        enabled: !sourceFilter || sourceFilter === 'arxiv' || sourceFilter === 'all',
      },
      {
        name: 'GitHub Trending',
        fn: () => new GitHubTrendingCollector().collect(),
        enabled: !sourceFilter || sourceFilter === 'github' || sourceFilter === 'all',
      },
      {
        name: 'Newspaper RSS',
        fn: () => new NewspaperRSSCollector().collect(),
        enabled: !sourceFilter || sourceFilter === 'newspaper' || sourceFilter === 'all',
      },
    ];

    for (const collector of collectors) {
      if (!collector.enabled) continue;

      console.log(`--- ${collector.name} ---`);
      try {
        const result = await collector.fn();
        console.log(`✅ ${collector.name}: 발견 ${result.itemsFound}건, 신규 ${result.itemsNew}건, 중복 ${result.itemsDuplicate}건, 오류 ${result.itemsError}건 (${result.latencyMs}ms)\n`);
      } catch (e) {
        console.error(`❌ ${collector.name} 실패:`, e instanceof Error ? e.message : e, '\n');
      }
    }
  } else {
    console.log('📥 STEP 1: 수집 건너뜀 (--skip-collect)\n');
  }

  // ==========================================================================
  // STEP 2: 처리 (클러스터링 + LLM 요약 + 기사 생성)
  // ==========================================================================
  console.log('⚙️  STEP 2: 처리 시작 (LLM 요약)\n');

  const pipeline = new ProcessingPipeline();
  const result = await pipeline.run({ maxArticles });

  console.log('\n📊 처리 결과:');
  console.log(`   성공: ${result.success}`);
  console.log(`   입력: ${result.inputCount}건`);
  console.log(`   클러스터: ${result.clustersCount}개`);
  console.log(`   기사 생성: ${result.articlesCount}개`);
  console.log(`   소요 시간: ${(result.durationMs / 1000).toFixed(1)}초`);

  if (result.error) {
    console.error(`   오류: ${result.error}`);
    process.exit(1);
  }

  console.log('\n🎉 파이프라인 완료!');
  process.exit(0);
}

main().catch(e => {
  console.error('💥 파이프라인 치명적 오류:', e);
  process.exit(1);
});