// =============================================================================
// AI News Daily - Reddit Collector
// 무료 공개 JSON API (User-Agent만 설정하면 인증 불필요)
// 차별점: 글로벌 AI 커뮤니티의 생생한 반응과 정보
// =============================================================================

import { PrismaClient, SourcePlatform } from '@prisma/client';
import { CollectionResult } from '../types';

const prisma = new PrismaClient();

interface RedditPost {
  id: string;
  title: string;
  selftext: string;
  permalink: string;
  created_utc: number;
  score: number;
  num_comments: number;
  subreddit: string;
  author: string;
  url: string;
  stickied: boolean;
}

interface RedditListing {
  data: {
    children: Array<{ kind: string; data: RedditPost }>;
  };
}

// 타겟 서브레딧 (AI 관련 핵심 커뮤니티)
const TARGET_SUBREDDITS = [
  'MachineLearning',
  'artificial',
  'LocalLLaMA',    // 로컬 LLM 커뮤니티 (DeepSeek 등 오픈모델 반응 빠름)
  'OpenAI',
  'ClaudeAI',
  'singularity',
];

export class RedditCollector {
  private readonly MIN_SCORE = 100;
  private readonly MAX_AGE_HOURS = 48;
  // Reddit은 봇 UA를 403으로 차단함 → 브라우저 UA 사용
  private readonly USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

  // OAuth 인증 (권장: 무료 앱 등록 https://www.reddit.com/prefs/apps)
  // 미설정 시 공개 JSON 엔드포인트로 폴백 (간헐적 차단 가능)
  private accessToken: string | null = null;
  private tokenExpiresAt = 0;

  async collect(): Promise<CollectionResult> {
    const startTime = Date.now();
    let itemsFound = 0;
    let itemsNew = 0;
    let itemsDuplicate = 0;
    let itemsError = 0;

    try {
      for (const subreddit of TARGET_SUBREDDITS) {
        try {
          const posts = await this.getSubredditHot(subreddit);
          itemsFound += posts.length;

          const filtered = this.filterPosts(posts);

          for (const post of filtered) {
            try {
              const saved = await this.saveRawItem(post);
              if (saved.isNew) itemsNew++;
              else itemsDuplicate++;
            } catch (e) {
              itemsError++;
              console.error(`Failed to save Reddit post ${post.id}:`, e);
            }
          }

          // Rate limit 준수 (서브레딧 간 1초 대기)
          await this.sleep(1000);
        } catch (feedError) {
          console.error(`[RedditCollector] Failed to fetch r/${subreddit}:`, feedError);
          itemsError++;
        }
      }

      const latencyMs = Date.now() - startTime;
      await this.logCollection(itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs);

      return { itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs };
    } catch (error) {
      await this.logCollection(itemsFound, itemsNew, itemsDuplicate, itemsError, Date.now() - startTime, String(error));
      throw error;
    }
  }

  private async getSubredditHot(subreddit: string): Promise<RedditPost[]> {
    const token = await this.getAccessToken();

    let url: string;
    const headers: Record<string, string> = { 'Accept': 'application/json' };

    if (token) {
      // OAuth 인증 (안정적, 분당 60회)
      url = `https://oauth.reddit.com/r/${subreddit}/hot?limit=25&raw_json=1`;
      headers['Authorization'] = `Bearer ${token}`;
      headers['User-Agent'] = this.USER_AGENT;
    } else {
      // 공개 엔드포인트 폴백 (간헐적 차단 가능)
      url = `https://old.reddit.com/r/${subreddit}/hot.json?limit=25&raw_json=1`;
      headers['User-Agent'] = this.USER_AGENT;
    }

    const response = await fetch(url, { headers });

    if (!response.ok) {
      throw new Error(`Reddit API error: ${response.status} for r/${subreddit}`);
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('json')) {
      throw new Error(`Reddit returned non-JSON (${contentType}) - likely blocked. Set REDDIT_CLIENT_ID/SECRET for OAuth.`);
    }

    const listing: RedditListing = await response.json();
    return listing.data.children.map(child => child.data);
  }

  /**
   * Reddit OAuth 토큰 발급 (client_credentials grant, 무료)
   * https://www.reddit.com/prefs/apps 에서 앱 생성 후
   * REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET 설정 시 활성화
   */
  private async getAccessToken(): Promise<string | null> {
    const clientId = process.env.REDDIT_CLIENT_ID;
    const clientSecret = process.env.REDDIT_CLIENT_SECRET;

    if (!clientId || !clientSecret) return null;
    if (this.accessToken && Date.now() < this.tokenExpiresAt) return this.accessToken;

    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    const response = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': this.USER_AGENT,
      },
      body: 'grant_type=client_credentials',
    });

    if (!response.ok) {
      console.error(`[Reddit] OAuth token request failed: ${response.status}`);
      return null;
    }

    const data = await response.json();
    this.accessToken = data.access_token;
    this.tokenExpiresAt = Date.now() + (data.expires_in - 300) * 1000; // 만료 5분 전 갱신
    console.log('[Reddit] OAuth token acquired');
    return this.accessToken;
  }

  private filterPosts(posts: RedditPost[]): RedditPost[] {
    const cutoff = new Date(Date.now() - this.MAX_AGE_HOURS * 60 * 60 * 1000);

    return posts
      .filter(p => !p.stickied)
      .filter(p => p.score >= this.MIN_SCORE)
      .filter(p => new Date(p.created_utc * 1000) > cutoff)
      .sort((a, b) => b.score - a.score);
  }

  private async saveRawItem(post: RedditPost): Promise<{ isNew: boolean }> {
    // TODO: 실제 DB 저장
    console.log(`[Reddit] r/${post.subreddit}: "${post.title}" (score: ${post.score}, comments: ${post.num_comments})`);
    return { isNew: true };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private async logCollection(
    found: number,
    newItems: number,
    duplicate: number,
    error: number,
    latencyMs: number,
    errorMsg?: string
  ): Promise<void> {
    await prisma.collectionLog.create({
      data: {
        sourcePlatform: SourcePlatform.WEB, // Reddit은 WEB 플랫폼으로 분류
        sourceId: 'reddit',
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