// =============================================================================
// AI News Daily - Collection Queue (BullMQ)
// =============================================================================

import { Queue, Worker, Job } from 'bullmq';
import { getEnv } from '@ai-news/shared/config';
import { XCollector } from '../collectors/x.collector';
import { YouTubeCollector } from '../collectors/youtube.collector';
import { RSSCollector } from '../collectors/rss.collector';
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

  async addJob(source: 'x' | 'youtube' | 'rss', delay = 0): Promise<void> {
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

    console.log('[CollectionQueue] Scheduled recurring jobs');
  }

  async close(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
  }
}