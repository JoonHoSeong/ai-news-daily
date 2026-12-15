// =============================================================================
// AI News Daily - YouTube Collector
// =============================================================================

import { PrismaClient, SourcePlatform } from '@prisma/client';
import { getEnv } from '@ai-news/shared/config';
import { CollectionResult, YouTubeVideo } from '../types';

const prisma = new PrismaClient();

const TARGET_CHANNELS = [
  'UC_x5XG1OV2P6uZZ5FSM9Ttw', // OpenAI
  'UC2D6eRvCeMtcF5OGHf1-trw', // Anthropic
  'UC0ZTPkdxlAKf-V33tqXwi3Q', // Google DeepMind
  'UCbfYPyITQ-7l4upoX8nvctg', // xAI
  'UC_Lvp8HeN5O9YltRgR7ZL5g', // Meta AI
];

export class YouTubeCollector {
  private readonly MIN_VIEWS = 10_000;
  private readonly MAX_AGE_HOURS = 72;

  async collect(): Promise<CollectionResult> {
    const startTime = Date.now();
    let itemsFound = 0;
    let itemsNew = 0;
    let itemsDuplicate = 0;
    let itemsError = 0;

    try {
      for (const channelId of TARGET_CHANNELS) {
        const videos = await this.getChannelVideos(channelId);
        itemsFound += videos.length;

        for (const video of videos) {
          if (parseInt(video.statistics.viewCount) < this.MIN_VIEWS) continue;

          try {
            const saved = await this.saveRawItem(video);
            if (saved.isNew) itemsNew++;
            else itemsDuplicate++;
          } catch (e) {
            itemsError++;
            console.error(`Failed to save video ${video.id}:`, e);
          }
        }
      }

      const latencyMs = Date.now() - startTime;
      await this.logCollection(SourcePlatform.YOUTUBE, itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs);

      return { itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs };
    } catch (error) {
      await this.logCollection(SourcePlatform.YOUTUBE, itemsFound, itemsNew, itemsDuplicate, itemsError, Date.now() - startTime, String(error));
      throw error;
    }
  }

  private async getChannelVideos(channelId: string): Promise<YouTubeVideo[]> {
    const env = getEnv();
    if (!env.YOUTUBE_API_KEY) {
      console.warn('[YouTubeCollector] YOUTUBE_API_KEY not set, skipping');
      return [];
    }

    // TODO: Implement actual YouTube Data API v3 call
    // For now, return mock data for development
    console.log(`[YouTubeCollector] Fetching videos for channel: ${channelId}`);
    return [];
  }

  private async saveRawItem(video: YouTubeVideo): Promise<{ isNew: boolean }> {
    // TODO: Implement actual database save
    // For now, return mock result
    return { isNew: true };
  }

  private async logCollection(
    source: SourcePlatform,
    found: number,
    newItems: number,
    duplicate: number,
    error: number,
    latencyMs: number,
    errorMsg?: string
  ): Promise<void> {
    await prisma.collectionLog.create({
      data: {
        sourcePlatform: source,
        itemsFound: found,
        itemsNew: newItems,
        itemsDuplicate: duplicate,
        itemsError: error,
        latencyMs,
        error: errorMsg,
      },
    });
  }
}