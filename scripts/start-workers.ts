// =============================================================================
// AI News Daily - Worker Daemon (상시 실행)
//
// 수집 큐 + 처리 큐를 상시 실행하며 다음을 수행:
//   1. 스케줄 수집 (HN 매시, GitHub 6시간, arXiv 12시간, RSS 매시)
//   2. 수집 완료 → 처리 파이프라인 자동 체이닝 (분당 중복 방지)
//   3. 15분마다 예약 처리 (체이닝 누락 보완)
//   4. 우아한 종료 (SIGINT/SIGTERM)
//
// 사용법:
//   pnpm workers              # 포그라운드 실행
//   nohup pnpm workers &      # 백그라운드 실행
// =============================================================================

import { resolve } from 'path';

// 루트 .env.local 로드 (모듈보다 먼저 실행되어야 함)
try {
  process.loadEnvFile(resolve(__dirname, '..', '.env.local'));
} catch {
  // .env.local 없으면 무시 (프로덕션에서는 환경변수로 주입)
}
try {
  process.loadEnvFile(resolve(__dirname, '..', '.env'));
} catch {}

// 동적 import: env 로드 보장 후 모듈 로딩
async function main() {
  const { CollectionQueue } = await import('../packages/collector/src/queues/collection.queue');
  const { ProcessingQueue } = await import('../packages/processor/src/queues/processing.queue');

  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║        AI News Daily - Worker Daemon                     ║');
  console.log('╚══════════════════════════════════════════════════════════╝');
  console.log(`   시작: ${new Date().toISOString()}`);
  console.log(`   PID: ${process.pid}\n`);

  // ==========================================================================
  // 1. 수집 큐 시작
  // ==========================================================================
  const collectionQueue = new CollectionQueue();
  await collectionQueue.scheduleRecurring();

  // ==========================================================================
  // 2. 처리 큐 시작
  // ==========================================================================
  const { SlackDistributor } = await import('../packages/distributor/src/channels/slack.distributor');
  const slack = process.env.SLACK_BOT_TOKEN && process.env.SLACK_CHANNEL_DAILY
    ? new SlackDistributor() : undefined;
  if (!slack) console.warn('[Daemon] Slack disabled. Check SLACK_BOT_TOKEN and SLACK_CHANNEL_DAILY');
  const processingQueue = new ProcessingQueue(slack && (ids => slack.sendPublished(ids)), slack && (() => slack.sendIndexUpdate()));
  await processingQueue.scheduleRecurring();

  // ==========================================================================
  // 3. 체이닝: 수집 완료 → 처리 트리거 (분 단위 jobId로 중복 방지)
  // ==========================================================================
  collectionQueue.onCollected((source) => {
    const bucket = Math.floor(Date.now() / 60000); // 분 단위 버킷
    processingQueue
      .addJob(8, `auto-process-${bucket}`)
      .then(() => {
        console.log(`[Daemon] 🔗 ${source} 수집 완료 → 처리 트리거 (버킷 ${bucket})`);
      })
      .catch((e) => {
        // 같은 버킷 jobId가 이미 있으면 무시됨 (중복 방지 정상 동작)
        console.log(`[Daemon] 🔗 ${source} 수집 완료 → 처리는 이미 예약됨 또는 스킵`);
      });
  });

  // ==========================================================================
  // 4. 초기 수집 즉시 실행 (데몬 시작 직후)
  // ==========================================================================
  console.log('[Daemon] 초기 수집 실행: 신문, 공공·정부 공식 발표, Hacker News, arXiv');
  await collectionQueue.addJob('newspaper');
  await collectionQueue.addJob('official');
  await collectionQueue.addJob('hackernews');
  await collectionQueue.addJob('arxiv');

  // ==========================================================================
  // 4-5. 데이터 보존 정책 (매일 새벽 4시 실행)
  // - 처리된 RawItem 14일 뒤 삭제
  // - 중립 기사 45일 게재 후 ARCHIVED, 관점 기사 14일, ARCHIVED 180일 후 완전 삭제
  // - 로그 30일 뒤 삭제
  // ==========================================================================
  const { DataRetentionService } = await import('../packages/processor/src/pipeline/data-retention');
  const retention = new DataRetentionService();

  async function runRetention() {
    try {
      const result = await retention.runCleanup();
      const stats = await retention.getStats();
      console.log(
        `[Retention] 🧹 정리 완료: RawItem -${result.rawItemsDeleted} | 기사 ARCHIVED ${result.articlesArchived} | 기사 삭제 ${result.articlesDeleted} | 로그 -${result.logsDeleted} (${Math.round(result.durationMs / 1000)}s)`
      );
      console.log(
        `[Retention] 📊 현황: PUBLISHED ${stats.published} | ARCHIVED ${stats.archived} | RawItem ${stats.rawItems}`
      );
    } catch (e) {
      console.error('[Retention] 정리 실패:', e);
    }
  }

  // 데몬 시작 1분 후 1회 + 이후 매일 새벽 4시
  setTimeout(runRetention, 60 * 1000);
  setInterval(() => {
    const now = new Date();
    if (now.getHours() === 4 && now.getMinutes() === 0) {
      runRetention();
    }
  }, 60 * 1000);
  console.log('📅 데이터 보존 정책 등록: 매일 04:00 (RawItem 14일/중립기사 45일/관점기사 14일/ARCHIVED 180일 후 삭제/로그 30일)');

  // ==========================================================================
  // 5. 상태 출력 타이머 (5분마다)
  // ==========================================================================
  const statusTimer = setInterval(async () => {
    try {
      const [cStatus, pStatus] = await Promise.all([
        collectionQueue.getStatus(),
        processingQueue.getStatus(),
      ]);
      console.log(
        `[Daemon] 📊 상태 - 수집: 대기 ${cStatus.waiting}/완료 ${cStatus.completed}/실패 ${cStatus.failed}` +
        ` | 처리: 대기 ${pStatus.waiting}/완료 ${pStatus.completed}/실패 ${pStatus.failed}`
      );
    } catch {
      // 상태 조회 실패는 무시 (Redis 일시 장애 등)
    }
  }, 5 * 60 * 1000);

  // ==========================================================================
  // 6. 우아한 종료
  // ==========================================================================
  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n👋 ${signal} 수신, 종료 중...`);
    clearInterval(statusTimer);
    try {
      await collectionQueue.close();
      await processingQueue.close();
      console.log('✅ 종료 완료');
      process.exit(0);
    } catch (e) {
      console.error('종료 중 오류:', e);
      process.exit(1);
    }
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // ==========================================================================
  // 시작 완료
  // ==========================================================================
  console.log('\n✨ Worker Daemon 실행 중 (중지: Ctrl+C)');
  console.log('   스케줄:');
  console.log('   - Hacker News: 매시 30분');
  console.log('   - RSS: 매시 정각, 분야별 신문: 10분마다, 전체 신문: 30분마다, 공공·정부 공식 발표: 2시간마다');
  console.log('   - GitHub Trending: 6시간마다');
  console.log('   - arXiv: 12시간마다');
  console.log('   - 처리: 15분마다 + 수집 완료 시 즉시 (체이닝)');
  console.log('   - X/YouTube: API 키 설정 시 자동 활성화\n');
}

main().catch((e) => {
  console.error('💥 Worker Daemon 치명적 오류:', e);
  process.exit(1);
});