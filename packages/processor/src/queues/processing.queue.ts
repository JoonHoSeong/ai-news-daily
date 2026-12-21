// =============================================================================
// AI News Daily - Processing Queue (BullMQ)
// 상시 실행 데몬용: 스케줄 처리 작업 (LLM 요약 + 기사 생성)
// =============================================================================

import { Queue, Worker, Job } from 'bullmq';
import { getEnv } from '@ai-news/shared/config';
import { ProcessingPipeline } from '../pipeline/processor.pipeline';

/** Redis 연결 옵션 (redis://user:pass@host:port 지원) */
function getRedisConnection() {
  const env = getEnv();
  if (!env.REDIS_URL) throw new Error('REDIS_URL is required for workers');
  const parsed = new URL(env.REDIS_URL);
  return {
    host: parsed.hostname,
    port: parseInt(parsed.port || '6379'),
    ...(parsed.username ? { username: parsed.username } : {}),
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
  };
}

export class ProcessingQueue {
  private queue: Queue;
  private worker: Worker;

  constructor(onPublished?: (ids: string[]) => Promise<void>, onIndex?: () => Promise<void>) {
    const connection = getRedisConnection();

    this.queue = new Queue('processing', { connection });
    this.worker = new Worker(
      'processing',
      async (job: Job) => {
        if (job.name === 'notify-index') return onIndex?.();
        if (job.name === 'notify-slack') {
          if (!onPublished) throw new Error('Slack handler unavailable');
          await onPublished(job.data.articleIds);
          return;
        }

        const maxArticles = job.data?.maxArticles || 10;
        console.log(`[ProcessingQueue] ▶ 처리 시작 (최대 ${maxArticles}개 기사)`);

        const pipeline = new ProcessingPipeline();
        const result = await pipeline.run({ maxArticles });

        if (!result.success) throw new Error(result.error || 'Processing failed');
        if (onPublished && result.articleIds?.length) {
          await this.queue.add('notify-slack', { articleIds: result.articleIds }, {
            jobId: `slack-${result.articleIds[0]}`,
            lifo: true,
            attempts: 3,
            backoff: { type: 'exponential', delay: 30000 },
            removeOnComplete: 100,
            removeOnFail: 50,
          });
        }

        console.log(
          `[ProcessingQueue] ✅ 처리 완료: ${result.articlesCount}개 기사 ` +
          `(${result.clustersCount}개 클러스터, ${(result.durationMs / 1000).toFixed(1)}초)`
        );

        return {
          articlesCount: result.articlesCount,
          clustersCount: result.clustersCount,
        };
      },
      { connection, concurrency: 1 } // LLM 호출이 무거우므로 순차 실행
    );

    this.worker.on('completed', (job) => {
      console.log(`[ProcessingQueue] ✅ 작업 완료: ${job.id}`);
    });

    this.worker.on('failed', (job, err) => {
      console.error(`[ProcessingQueue] ❌ 작업 실패: ${job?.id}`, err.message);
    });
  }

  /**
   * 처리 작업 추가
   * @param maxArticles 한 번에 처리할 최대 기사 수
   * @param jobId 중복 방지용 작업 ID (같은 ID가 있으면 무시됨)
   */
  async addJob(maxArticles = 10, jobId?: string): Promise<void> {
    await this.queue.add('process', { maxArticles }, {
      jobId,
      removeOnComplete: 10,
      removeOnFail: 5,
    });
  }

  /** 반복 처리 스케줄 등록 (15분마다) */
  async scheduleRecurring(): Promise<void> {
    await this.queue.upsertJobScheduler('notify-index', { pattern: '12,42 * * * *' }, {
      name: 'notify-index', opts: { attempts: 3, backoff: { type: 'exponential', delay: 30000 },
        removeOnComplete: 10, removeOnFail: 5 },
    });
    await this.queue.removeRepeatable('process-scheduled', { pattern: '*/15 * * * *' });
    await this.queue.add('process-scheduled', { maxArticles: 10 }, {
      repeat: { pattern: '*/15 * * * *' },
      removeOnComplete: 10,
      removeOnFail: 5,
    });
    console.log('[ProcessingQueue] 📅 반복 스케줄 등록: 15분마다');
  }

  /** 큐 상태 조회 (모니터링용) */
  async getStatus(): Promise<{ waiting: number; active: number; completed: number; failed: number }> {
    const counts = await this.queue.getJobCounts('waiting', 'active', 'completed', 'failed');
    return {
      waiting: counts.waiting || 0,
      active: counts.active || 0,
      completed: counts.completed || 0,
      failed: counts.failed || 0,
    };
  }

  async close(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
  }
}