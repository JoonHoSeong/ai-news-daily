// =============================================================================
// AI News Daily - YouTube Collector (v2)
//
// 전략:
// 1. 채널 구독: 검증된 AI 채널 14개의 최신 업로드 (playlistItems, 채널당 2 units)
// 2. 검색 발견: 6시간마다 유튜브 전체에서 AI 뉴스 영상 검색 (search 100 units/쿼리)
// 3. velocity 점수: 조회수/경과시간 — 진짜 "떠오르는" 영상 포착
// =============================================================================

import { PrismaClient, SourcePlatform } from '@prisma/client';
import { getEnv } from '@ai-news/shared/config';
import { CollectionResult, YouTubeVideo } from '../types';
import { RawItemRepository } from '../repositories/raw-item.repository';

const prisma = new PrismaClient();

function youtubeItems<T>(data: unknown): T[] {
  if (!data || typeof data !== 'object' || !('items' in data) || !Array.isArray(data.items)) return [];
  return data.items;
}

// 2026-12 API 검증 완료된 채널 ID (채널명 = API 응답 기준)
// 원칙: 공식 연구소 + 주류 방송사 공식 뉴스 채널만 (개인 정치 성향 채널 제외)
const TARGET_CHANNELS: Array<{ id: string; name: string; locale: 'en' | 'ko' }> = [
  // 공식 연구소 (AI)
  { id: 'UCXZCJLdBC09xxGZ6gcdrc6A', name: 'OpenAI', locale: 'en' },
  { id: 'UCrDwWp7EBBv4NwvScIpBDOA', name: 'Anthropic', locale: 'en' },
  { id: 'UCP7jMXSY2xbc3KCAE0MHQ-A', name: 'Google DeepMind', locale: 'en' },
  { id: 'UC5qxlwEKM7-5YZudb24l0bg', name: 'AI at Meta', locale: 'en' },

  // AI 뉴스/분석
  { id: 'UCbfYPyITQ-7l4upoX8nvctg', name: 'Two Minute Papers', locale: 'en' },
  { id: 'UCNJ1Ymd5yFuUPtn21xtRbbw', name: 'AI Explained', locale: 'en' },
  { id: 'UCawZsQWqfGSbCI5yjkdVkTA', name: 'Matthew Berman', locale: 'en' },
  { id: 'UChpleBmo18P08aKCIgti38g', name: 'Matt Wolfe', locale: 'en' },
  { id: 'UCqcbQf6yw5KzRoDDcZ_wBSw', name: 'Wes Roth', locale: 'en' },
  { id: 'UCbY9xX3_jW5c2fjlZVBI4cg', name: 'TheAIGRID', locale: 'en' },
  { id: 'UCZHmQk67mSJgfCCTn7xBfew', name: 'Yannic Kilcher', locale: 'en' },
  { id: 'UCpV_X0VrL8-jg3t6wYGS-1g', name: '1littlecoder', locale: 'en' },

  // 교육/테크
  { id: 'UCYO_jab_esuFRV4b17AJtAw', name: '3Blue1Brown', locale: 'en' },
  { id: 'UCsBjURrPoezykLs9EqgamOA', name: 'Fireship', locale: 'en' },

  // 테크 리뷰 (신기술 리뷰어)
  { id: 'UCBJycsmduvYEL83R_U4JriQ', name: 'Marques Brownlee (MKBHD)', locale: 'en' },
  { id: 'UCMiJRAwDNSNzuYeN2uWa0pA', name: 'Mrwhosetheboss', locale: 'en' },
  { id: 'UCXuqSBlHAE6Xw-yeJA0Tunw', name: 'Linus Tech Tips', locale: 'en' },
  { id: 'UCVYamHliCI9rw1tHR1xbkfw', name: 'Dave2D', locale: 'en' },
  { id: 'UCddiUEpeqJcYeBxX1IVBKvQ', name: 'The Verge', locale: 'en' },
  { id: 'UCKWaEZ-_VweaEx1j62do_vQ', name: 'IBM Technology', locale: 'en' },
  { id: 'UCJS9pqu9BzkAMNTmzNMNhvg', name: 'Google Cloud Tech', locale: 'en' },

  // 국내 테크 리뷰
  { id: 'UCFX6adXoyQKxft933NB3rmA', name: '테크몽 Techmong', locale: 'ko' },
  { id: 'UCQNE2JmbasNYbjGAcuBiRRg', name: '조코딩 JoCoding', locale: 'ko' },
  { id: 'UCZTjbqrV3s1zIWfEqliBhYA', name: '방구석 리뷰룸', locale: 'ko' },

  // 국내 주류 방송사 공식 뉴스 채널 (정치/경제/사회 전반)
  { id: 'UCcQTRi69dsVYHN3exePtZ1A', name: 'KBS News', locale: 'ko' },
  { id: 'UCF4Wxdo3inmxP-Y59wXDsFw', name: 'MBCNEWS', locale: 'ko' },
  { id: 'UCuuTCooIMbBFHNbPcSS70uw', name: 'SBS News', locale: 'ko' },
  { id: 'UCsU-I-vHLiaMfV_ceaYz5rQ', name: 'JTBC News', locale: 'ko' },
  { id: 'UChlgI3UHCOnwUGzWzbJ3H5w', name: 'YTN', locale: 'ko' },
  { id: 'UCTHCOPwqNfZ0uiKOvFyhGwg', name: '연합뉴스TV', locale: 'ko' },
  { id: 'UCfq4V1DAuaojnr2ryvWNysw', name: '채널A News', locale: 'ko' },
  { id: 'UCuw1hxBo5mDVUhgMzRDk3aw', name: 'TVCHOSUN', locale: 'ko' },
];

// 검색 기반 발견 (유튜브 전체 대상)
const SEARCH_QUERIES = ['AI news', 'artificial intelligence', '인공지능', '오늘 뉴스', 'IT 뉴스'];
const SEARCH_INTERVAL_MS = 4 * 60 * 60 * 1000; // 4시간

// 모듈 레벨 검색 타임스탬프 (프로세스 재시작 전까지 유지)
let lastSearchAt = 0;

interface VideoWithVelocity extends YouTubeVideo {
  velocity: number; // views per hour
  locale?: 'en' | 'ko';
}

export class YouTubeCollector {
  private readonly MIN_VIEWS = 5_000;
  private readonly MAX_AGE_HOURS = 96;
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
      // 1. 채널 최신 업로드 수집
      const videos = new Map<string, VideoWithVelocity>();
      for (const channel of TARGET_CHANNELS) {
        const channelVideos = await this.getChannelVideos(channel.id, channel.name);
        for (const v of channelVideos) {
          videos.set(v.id, { ...v, velocity: this.computeVelocity(v), locale: channel.locale });
        }
      }

      // 2. 검색 기반 발견 (6시간마다)
      if (Date.now() - lastSearchAt > SEARCH_INTERVAL_MS) {
        const searchVideos = await this.searchTrendingVideos();
        for (const v of searchVideos) {
          if (!videos.has(v.id)) {
            videos.set(v.id, { ...v, velocity: this.computeVelocity(v) });
          }
        }
        lastSearchAt = Date.now();
        console.log(`[YouTubeCollector] 검색 발견: ${searchVideos.length}개 (누적 ${videos.size}개)`);
      }

      itemsFound = videos.size;

      // 3. 필터 + 저장 (velocity 순)
      const sorted = [...videos.values()]
        .filter(v => parseInt(v.statistics.viewCount) >= this.MIN_VIEWS)
        .filter(v => new Date(v.snippet.publishedAt) > new Date(Date.now() - this.MAX_AGE_HOURS * 60 * 60 * 1000))
        .filter(v => this.isNewsVideo(v))
        .sort((a, b) => b.velocity - a.velocity);

      for (const video of sorted) {
        try {
          const saved = await this.saveRawItem(video, (video as VideoWithVelocity).velocity, (video as VideoWithVelocity).locale);
          if (saved.isNew) itemsNew++;
          else itemsDuplicate++;
        } catch (e) {
          itemsError++;
          console.error(`Failed to save video ${video.id}:`, e);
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
   * 쇼츠/예능 필터: 뉴스 영상만 통과
   * - duration <= 90초 (쇼츠) 제외
   * - #쇼츠/#shorts 태그 제외
   */
  private isNewsVideo(video: YouTubeVideo): boolean {
    const title = video.snippet.title || '';
    if (/#(쇼츠|shorts)\b/i.test(title)) return false;
    if (/#\d{3,}/.test(title) && title.length < 40) return false; // #미스터트롯4 같은 해시태그 쇼츠

    // ISO 8601 duration 파싱 (예: PT1M3S, PT45S, PT2M10S)
    const duration = (video as any).duration as string | undefined;
    if (duration) {
      const m = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
      if (m) {
        const seconds = (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0));
        if (seconds > 0 && seconds <= 90) return false;
      }
    }
    return true;
  }

  /** velocity = 조회수 / 게시 후 경과 시간(시간) */
  private computeVelocity(video: YouTubeVideo): number {
    const views = parseInt(video.statistics.viewCount) || 0;
    const ageHours = Math.max(1, (Date.now() - new Date(video.snippet.publishedAt).getTime()) / 3600000);
    return Math.round(views / ageHours);
  }

  /**
   * 유튜브 전체 검색으로 AI 뉴스 영상 발견
   * 비용: search 100 units/쿼리 + videos 1 unit = 쿼리당 101 units
   */
  private async searchTrendingVideos(): Promise<YouTubeVideo[]> {
    const env = getEnv();
    if (!env.YOUTUBE_API_KEY) return [];

    const apiKey = env.YOUTUBE_API_KEY;
    const publishedAfter = new Date(Date.now() - this.MAX_AGE_HOURS * 60 * 60 * 1000).toISOString();
    const results: YouTubeVideo[] = [];
    const seen = new Set<string>();

    for (const query of SEARCH_QUERIES) {
      try {
        const searchRes = await fetch(
          `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&q=${encodeURIComponent(query)}&order=viewCount&publishedAfter=${encodeURIComponent(publishedAfter)}&maxResults=20&key=${apiKey}`
        );

        if (!searchRes.ok) {
          console.error(`[YouTubeCollector] search failed for "${query}": ${searchRes.status}`);
          continue;
        }

        const searchData = await searchRes.json();
        const items = youtubeItems<{ id: { videoId: string }; snippet: YouTubeVideo['snippet'] }>(searchData);

        const newIds = items
          .map(i => i.id.videoId)
          .filter(id => !seen.has(id));
        newIds.forEach(id => seen.add(id));

        if (newIds.length === 0) continue;

        // 통계 일괄 조회 (1 unit)
        const stats = await this.getVideoStats(newIds);
        for (const item of items) {
          const s = stats.get(item.id.videoId);
          if (!s) continue;
          results.push({
            id: item.id.videoId,
            snippet: {
              channelId: item.snippet.channelId,
              channelTitle: item.snippet.channelTitle,
              title: item.snippet.title,
              description: item.snippet.description || '',
              publishedAt: item.snippet.publishedAt,
              thumbnails: item.snippet.thumbnails || {},
            },
            statistics: {
              viewCount: s.viewCount || '0',
              likeCount: s.likeCount,
              commentCount: s.commentCount,
            },
            ...({ duration: s.duration } as object),
          });
        }
      } catch (error) {
        console.error(`[YouTubeCollector] search error for "${query}":`, error);
      }
    }

    return results;
  }

  /** 여러 영상의 통계 일괄 조회 (1 unit, 50개까지) */
  private async getVideoStats(videoIds: string[]): Promise<Map<string, { viewCount?: string; likeCount?: string; commentCount?: string; duration?: string }>> {
    const env = getEnv();
    const statsMap = new Map<string, { viewCount?: string; likeCount?: string; commentCount?: string; duration?: string }>();
    if (!env.YOUTUBE_API_KEY || videoIds.length === 0) return statsMap;

    try {
      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=statistics,contentDetails&id=${videoIds.join(',')}&key=${env.YOUTUBE_API_KEY}`
      );
      if (!res.ok) return statsMap;
      const data = await res.json();
      for (const v of youtubeItems<YouTubeVideo & { contentDetails?: { duration?: string } }>(data)) {
        statsMap.set(v.id, { ...v.statistics, duration: v.contentDetails?.duration });
      }
    } catch (error) {
      console.error('[YouTubeCollector] getVideoStats error:', error);
    }
    return statsMap;
  }

  /**
   * 채널의 최신 영상 조회 (playlistItems 1 unit + videos 1 unit = 2 units)
   */
  private async getChannelVideos(channelId: string, channelName: string): Promise<YouTubeVideo[]> {
    const env = getEnv();
    if (!env.YOUTUBE_API_KEY) {
      console.warn('[YouTubeCollector] YOUTUBE_API_KEY not set, skipping');
      return [];
    }

    const apiKey = env.YOUTUBE_API_KEY;
    const publishedAfter = new Date(Date.now() - this.MAX_AGE_HOURS * 60 * 60 * 1000).toISOString();

    try {
      const uploadsPlaylistId = 'UU' + channelId.slice(2);
      const playlistRes = await fetch(
        `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${uploadsPlaylistId}&maxResults=30&publishedAfter=${encodeURIComponent(publishedAfter)}&key=${apiKey}`
      );

      if (!playlistRes.ok) {
        const body = await playlistRes.text();
        console.error(`[YouTubeCollector] playlistItems failed for ${channelName}: ${playlistRes.status} ${body.slice(0, 150)}`);
        return [];
      }

      const playlistData = await playlistRes.json();
      const playlistItems: Array<{ snippet: { title: string; description: string; publishedAt: string; channelId: string; channelTitle: string; thumbnails: Record<string, { url: string; width: number; height: number }>; resourceId: { videoId: string } } }> =
        youtubeItems(playlistData);

      if (playlistItems.length === 0) return [];

      const videoIds = playlistItems.map(item => item.snippet.resourceId.videoId).join(',');
      const statsMap = await this.getVideoStats(videoIds.split(','));

      const videos: YouTubeVideo[] = playlistItems
        .filter(item => statsMap.has(item.snippet.resourceId.videoId))
        .map(item => {
          const stats = statsMap.get(item.snippet.resourceId.videoId) || {};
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
            ...({ duration: stats.duration } as object),
          };
        });

      if (videos.length > 0) {
        console.log(`[YouTubeCollector] ${channelName}: ${videos.length} recent videos`);
      }
      return videos;
    } catch (error) {
      console.error(`[YouTubeCollector] Failed to fetch channel ${channelName}:`, error);
      return [];
    }
  }

  private async saveRawItem(video: YouTubeVideo, velocity = 0, language: 'en' | 'ko' = 'en'): Promise<{ isNew: boolean }> {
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
      language,
      rawData: {
        videoId: video.id,
        channelId: video.snippet.channelId,
        channelTitle: video.snippet.channelTitle,
        thumbnails: video.snippet.thumbnails,
        velocity,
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
