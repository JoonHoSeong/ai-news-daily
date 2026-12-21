// =============================================================================
// AI News Daily - Collection Queue (BullMQ)
// 상시 실행 데몬용: 스케줄 수집 작업 + 완료 콜백 체이닝
// =============================================================================

import { Queue, Worker, Job } from 'bullmq';
import { getEnv } from '@ai-news/shared/config';
import { XCollector } from '../collectors/x.collector';
import { YouTubeCollector } from '../collectors/youtube.collector';
import { RSSCollector } from '../collectors/rss.collector';
import { HackerNewsCollector } from '../collectors/hackernews.collector';
import { GitHubTrendingCollector } from '../collectors/github-trending.collector';
import { ArxivCollector } from '../collectors/arxiv.collector';
import { NewspaperRSSCollector } from '../collectors/newspaper-rss.collector';
import { PublicOfficialCollector } from '../collectors/public-official.collector';

export type CollectionSource = 'x' | 'youtube' | 'rss' | 'hackernews' | 'github' | 'arxiv' | 'newspaper' | 'official';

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

export class CollectionQueue {
  private queue: Queue;
  private worker: Worker;
  private onCompleteCallbacks: Array<(source: string) => void> = [];

  constructor() {
    const connection = getRedisConnection();

    this.queue = new Queue('collection', { connection });
    this.worker = new Worker(
      'collection',
      async (job: Job) => {
        const { source } = job.data;
        console.log(`[CollectionQueue] ▶ 수집 시작: ${source}`);

        switch (source) {
          case 'x':
            await new XCollector().collect();
            break;
          case 'youtube':
            await new YouTubeCollector().collect();
            break;
          case 'rss':
            await new RSSCollector().collect();
            break;
          case 'hackernews':
            await new HackerNewsCollector().collect();
            break;
          case 'github':
            await new GitHubTrendingCollector().collect();
            break;
          case 'arxiv':
            await new ArxivCollector().collect();
            break;
          case 'newspaper':
            await new NewspaperRSSCollector().collect(job.data.liveOnly === true);
            break;
          case 'official':
            await new PublicOfficialCollector().collect();
            break;
          default:
            throw new Error(`Unknown source: ${source}`);
        }
      },
      { connection, concurrency: 1 } // 수집은 순차 실행 (rate limit 고려)
    );

    this.worker.on('completed', (job) => {
      const source = job.data?.source || 'unknown';
      console.log(`[CollectionQueue] ✅ 수집 완료: ${source}`);
      if (job.data.liveOnly) return;
      // 체이닝 콜백 (처리 파이프라인 트리거 등)
      for (const cb of this.onCompleteCallbacks) {
        try {
          cb(source);
        } catch (e) {
          console.error('[CollectionQueue] 콜백 오류:', e);
        }
      }
    });

    this.worker.on('failed', (job, err) => {
      console.error(`[CollectionQueue] ❌ 수집 실패: ${job?.data?.source}`, err.message);
    });
  }

  /** 수집 완료 후 실행할 콜백 등록 (처리 파이프라인 체이닝용) */
  onCollected(callback: (source: string) => void): void {
    this.onCompleteCallbacks.push(callback);
  }

  async addJob(source: 'x' | 'youtube' | 'rss' | 'hackernews' | 'github' | 'arxiv' | 'newspaper', delay = 0): Promise<void> {
    await this.queue.add('collect', { source }, { delay });
    console.log(`[CollectionQueue] ➕ 작업 추가: ${source}`);
  }

  /**
   * 반복 수집 스케줄 등록
   * API 키가 필요한 소스는 미설정 시 건너뜀 (로그 표시)
   */
  async scheduleRecurring(): Promise<void> {
    const env = getEnv();
    const scheduled: string[] = [];

    // X: 15분마다 (X_BEARER_TOKEN 필요)
    if (env.X_BEARER_TOKEN) {
      await this.addRepeat('collect-x', 'x', '*/15 * * * *');
      scheduled.push('X (15분)');
    } else {
      console.log('[CollectionQueue] ⏭️  X 건너뜀 (X_BEARER_TOKEN 미설정)');
    }

    // YouTube: 30분마다 (YOUTUBE_API_KEY 필요)
    if (env.YOUTUBE_API_KEY) {
      await this.addRepeat('collect-youtube', 'youtube', '*/30 * * * *');
      scheduled.push('YouTube (30분)');
    } else {
      console.log('[CollectionQueue] ⏭️  YouTube 건너뜀 (YOUTUBE_API_KEY 미설정)');
    }

    // RSS: 매시 정각 (키 불필요)
    await this.addRepeat('collect-rss', 'rss', '0 * * * *');
    scheduled.push('RSS (1시간)');

    // Hacker News: 매시 30분 (키 불필요)
    await this.addRepeat('collect-hackernews', 'hackernews', '30 * * * *');
    scheduled.push('Hacker News (1시간)');

    // GitHub Trending: 6시간마다 (키 없어도 작동, GITHUB_TOKEN 있으면 더 빠름)
    await this.addRepeat('collect-github', 'github', '0 */6 * * *');
    scheduled.push('GitHub (6시간)');

    // arXiv: 6시간마다 (논문 발행 주기 고려)
    await this.addRepeat('collect-arxiv', 'arxiv', '0 */6 * * *');
    scheduled.push('arXiv (6시간)');

    // Newspaper RSS: 30분마다 (신문사 서버 부하 고려)
    await this.queue.removeRepeatable('collect-newspaper', { pattern: '*/30 * * * *' });
    await this.queue.upsertJobScheduler('newspaper-rss', { pattern: '7,37 * * * *' }, {
      name: 'collect-newspaper',
      data: { source: 'newspaper' },
      opts: { removeOnComplete: 10, removeOnFail: 5 },
    });
    await this.queue.upsertJobScheduler('newspaper-live', { pattern: '17,27,47,57 * * * *' }, {
      name: 'collect-newspaper-live',
      data: { source: 'newspaper', liveOnly: true },
      opts: { removeOnComplete: 10, removeOnFail: 5 },
    });
    scheduled.push('Newspaper RSS (분야별 10분, 전체 30분)');

    // Public official press releases (Public Domain US federal feeds): every 2 hours
    await this.addRepeat('collect-official', 'official', '0 */2 * * *');
    scheduled.push('공공·정부 공식 발표 (2시간)');

    console.log(`[CollectionQueue] 📅 반복 스케줄 등록: ${scheduled.join(', ')}`);
  }

  private async addRepeat(name: string, source: CollectionSource, pattern: string): Promise<void> {
    // 중복 등록 방지: 기존 repeatable 제거 후 재등록
    await this.queue.removeRepeatable(name, { pattern });
    await this.queue.add(name, { source }, {
      repeat: { pattern },
      removeOnComplete: 10,
      removeOnFail: 5,
    });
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