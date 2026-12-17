// =============================================================================
// AI News Daily - YouTube Collector
// =============================================================================

import { PrismaClient, SourcePlatform } from '@prisma/client';
import { getEnv } from '@ai-news/shared/config';
import { CollectionResult, YouTubeVideo } from '../types';
import { RawItemRepository } from '../repositories/raw-item.repository';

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
  private repo: RawItemRepository;

  constructor() {
    this.repo = new RawItemRepository();
  }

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

  /**
   * 채널의 최신 영상 조회 (YouTube Data API v3)
   * 할당량 효율: playlistItems(1 unit) + videos(1 unit) = 채널당 2 units
   * (search 엔드포인트는 100 units라 사용 안 함)
   */
  private async getChannelVideos(channelId: string): Promise<YouTubeVideo[]> {
    const env = getEnv();
    if (!env.YOUTUBE_API_KEY) {
      console.warn('[YouTubeCollector] YOUTUBE_API_KEY not set, skipping');
      return [];
    }

    const apiKey = env.YOUTUBE_API_KEY;
    const publishedAfter = new Date(Date.now() - this.MAX_AGE_HOURS * 60 * 60 * 1000).toISOString();

    try {
      // 1. 업로드 재생목록(UU...)의 최신 영상 (1 unit)
      // 채널 ID(UC...)의 업로드 재생목록 ID는 UC를 UU로 바꾼 것
      const uploadsPlaylistId = 'UU' + channelId.slice(2);
      const playlistRes = await fetch(
        `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${uploadsPlaylistId}&maxResults=10&publishedAfter=${encodeURIComponent(publishedAfter)}&key=${apiKey}`
      );

      if (!playlistRes.ok) {
        const body = await playlistRes.text();
        console.error(`[YouTubeCollector] playlistItems failed for ${channelId}: ${playlistRes.status} ${body.slice(0, 200)}`);
        return [];
      }

      const playlistData = await playlistRes.json();
      const playlistItems: Array<{ snippet: { title: string; description: string; publishedAt: string; channelId: string; channelTitle: string; thumbnails: Record<string, { url: string; width: number; height: number }>; resourceId: { videoId: string } } }> =
        playlistData.items || [];

      if (playlistItems.length === 0) return [];

      const videoIds = playlistItems.map(item => item.snippet.resourceId.videoId).join(',');

      // 2. 영상 통계/상세 조회 (1 unit, 50개까지 한 번에)
      const videosRes = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=statistics,contentDetails&id=${videoIds}&key=${apiKey}`
      );

      if (!videosRes.ok) {
        const body = await videosRes.text();
        console.error(`[YouTubeCollector] videos failed: ${videosRes.status} ${body.slice(0, 200)}`);
        return [];
      }

      const videosData = await videosRes.json();
      const statsById = new Map<string, { viewCount?: string; likeCount?: string; commentCount?: string }>();
      for (const v of videosData.items || []) {
        statsById.set(v.id, v.statistics || {});
      }

      const videos: YouTubeVideo[] = playlistItems
        .filter(item => statsById.has(item.snippet.resourceId.videoId))
        .map(item => {
          const stats = statsById.get(item.snippet.resourceId.videoId) || {};
          return {
            id: item.snippet.resourceId.videoId,
            snippet: {
              channelId: item.snippet.channelId,
              channelTitle: item.snippet.channelTitle,
              title: item.snippet.title,
              description: item.snippet.description || '',
              publishedAt: item.snippet.publishedAt,
              thumbnails: item.snippet.thumbnails || {},
            },
            statistics: {
              viewCount: stats.viewCount || '0',
              likeCount: stats.likeCount,
              commentCount: stats.commentCount,
            },
          };
        });

      console.log(`[YouTubeCollector] ${channelId}: ${videos.length} recent videos`);
      return videos;
    } catch (error) {
      console.error(`[YouTubeCollector] Failed to fetch channel ${channelId}:`, error);
      return [];
    }
  }

  private async saveRawItem(video: YouTubeVideo): Promise<{ isNew: boolean }> {
    const videoUrl = `https://www.youtube.com/watch?v=${video.id}`;

    // 저작권 준수: 제목 + 설명(일부) + 링크만 저장
    const content = [
      video.snippet.title,
      '',
      video.snippet.description.slice(0, 2000),
    ].join('\n');

    return this.repo.upsert({
      sourcePlatform: SourcePlatform.YOUTUBE,
      sourceId: `yt-${video.id}`,
      url: videoUrl,
      authorName: video.snippet.channelTitle,
      title: video.snippet.title,
      content,
      summaryHint: video.snippet.description.slice(0, 300) || video.snippet.title,
      publishedAt: new Date(video.snippet.publishedAt),
      engagement: {
        views: parseInt(video.statistics.viewCount) || 0,
        likes: parseInt(video.statistics.likeCount || '0') || 0,
        comments: parseInt(video.statistics.commentCount || '0') || 0,
      },
      language: 'en',
      rawData: {
        videoId: video.id,
        channelId: video.snippet.channelId,
        channelTitle: video.snippet.channelTitle,
        thumbnails: video.snippet.thumbnails,
      },
    });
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