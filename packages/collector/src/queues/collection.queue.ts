// =============================================================================
// AI News Daily - Collection Queue (BullMQ)
// =============================================================================

import { Queue, Worker, Job } from 'bullmq';
import { getEnv } from '@ai-news/shared/config';
import { XCollector } from '../collectors/x.collector';
import { YouTubeCollector } from '../collectors/youtube.collector';
import { RSSCollector } from '../collectors/rss.collector';
import { HackerNewsCollector } from '../collectors/hackernews.collector';
import { RedditCollector } from '../collectors/reddit.collector';
import { GitHubTrendingCollector } from '../collectors/github-trending.collector';
import { ArxivCollector } from '../collectors/arxiv.collector';
import { SourcePlatform } from '@prisma/client';

const env = getEnv();

const connection = {
  host: new URL(env.REDIS_URL).hostname,
  port: parseInt(new URL(env.REDIS_URL).port || '6379'),
};

export class CollectionQueue {
  private queue: Queue;
  private worker: Worker;

  constructor() {
    this.queue = new Queue('collection', { connection });
    this.worker = new Worker(
      'collection',
      async (job: Job) => {
        const { source } = job.data;
        console.log(`[CollectionQueue] Processing job: ${source}`);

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
          case 'reddit':
            await new RedditCollector().collect();
            break;
          case 'github':
            await new GitHubTrendingCollector().collect();
            break;
          case 'arxiv':
            await new ArxivCollector().collect();
            break;
          default:
            throw new Error(`Unknown source: ${source}`);
        }
      },
      { connection }
    );

    this.worker.on('completed', (job) => {
      console.log(`[CollectionQueue] Job completed: ${job.id}`);
    });

    this.worker.on('failed', (job, err) => {
      console.error(`[CollectionQueue] Job failed: ${job?.id}`, err);
    });
  }

  async addJob(source: 'x' | 'youtube' | 'rss' | 'hackernews' | 'reddit' | 'github' | 'arxiv', delay = 0): Promise<void> {
    await this.queue.add('collect', { source }, { delay });
    console.log(`[CollectionQueue] Added job for ${source}`);
  }

  async scheduleRecurring(): Promise<void> {
    // X: every 15 minutes
    await this.queue.add('collect-x', { source: 'x' }, {
      repeat: { pattern: '*/15 * * * *' },
      removeOnComplete: 10,
      removeOnFail: 5,
    });

    // YouTube: every 30 minutes
    await this.queue.add('collect-youtube', { source: 'youtube' }, {
      repeat: { pattern: '*/30 * * * *' },
      removeOnComplete: 10,
      removeOnFail: 5,
    });

    // RSS: every hour
    await this.queue.add('collect-rss', { source: 'rss' }, {
      repeat: { pattern: '0 * * * *' },
      removeOnComplete: 10,
      removeOnFail: 5,
    });

    // Hacker News: every hour (무료 API, rate limit 여유)
    await this.queue.add('collect-hackernews', { source: 'hackernews' }, {
      repeat: { pattern: '30 * * * *' },
      removeOnComplete: 10,
      removeOnFail: 5,
    });

    // Reddit: every 2 hours (rate limit 고려)
    await this.queue.add('collect-reddit', { source: 'reddit' }, {
      repeat: { pattern: '0 */2 * * *' },
      removeOnComplete: 10,
      removeOnFail: 5,
    });

    // GitHub Trending: every 6 hours (rate limit 엄격)
    await this.queue.add('collect-github', { source: 'github' }, {
      repeat: { pattern: '0 */6 * * *' },
      removeOnComplete: 10,
      removeOnFail: 5,
    });

    // arXiv: every 12 hours (논문 발행 주기 고려)
    await this.queue.add('collect-arxiv', { source: 'arxiv' }, {
      repeat: { pattern: '0 */12 * * *' },
      removeOnComplete: 10,
      removeOnFail: 5,
    });

    console.log('[CollectionQueue] Scheduled recurring jobs');
  }

  async close(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
  }
}