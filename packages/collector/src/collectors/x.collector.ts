// =============================================================================
// AI News Daily - X/Twitter Collector
// =============================================================================

import { PrismaClient, SourcePlatform } from '@prisma/client';
import { getEnv } from '@ai-news/shared/config';
import { CollectionResult, XTweet } from '../types';

const prisma = new PrismaClient();

export class XCollector {
  private readonly MIN_LIKES = 100;
  private readonly MIN_RETWEETS = 10;
  private readonly MAX_AGE_HOURS = 48;

  async collect(): Promise<CollectionResult> {
    const startTime = Date.now();
    let itemsFound = 0;
    let itemsNew = 0;
    let itemsDuplicate = 0;
    let itemsError = 0;

    try {
      // 1. 검색 쿼리 실행
      const queries = this.buildQueries();
      const allTweets: XTweet[] = [];

      for (const query of queries) {
        const tweets = await this.searchRecentTweets(query);
        allTweets.push(...tweets);
        itemsFound += tweets.length;
      }

      // 2. 필터링 및 중복 제거
      const filtered = this.filterTweets(allTweets);

      // 3. 원본 저장 (Raw Item)
      for (const tweet of filtered) {
        try {
          const saved = await this.saveRawItem(tweet);
          if (saved.isNew) itemsNew++;
          else itemsDuplicate++;
        } catch (e) {
          itemsError++;
          console.error(`Failed to save tweet ${tweet.id}:`, e);
        }
      }

      const latencyMs = Date.now() - startTime;
      await this.logCollection(SourcePlatform.X, itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs);

      return { itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs };
    } catch (error) {
      await this.logCollection(SourcePlatform.X, itemsFound, itemsNew, itemsDuplicate, itemsError, Date.now() - startTime, String(error));
      throw error;
    }
  }

  private buildQueries(): string[] {
    const aiKeywords = [
      'AI OR "artificial intelligence" OR LLM OR GPT OR Claude OR Gemini',
      '"large language model" OR "generative AI"',
      'OpenAI OR Anthropic OR "Google DeepMind" OR xAI OR Meta AI',
    ];

    const accountFilters = 'from:OpenAI OR from:AnthropicAI OR from:GoogleDeepMind OR from:xai OR from:MetaAI';
    const langFilter = 'lang:ko OR lang:en';

    return [
      `(${aiKeywords[0]}) ${accountFilters} ${langFilter} -is:reply`,
      `(${aiKeywords[1]}) ${langFilter} -is:reply min_faves:100 min_retweets:10`,
      `(${aiKeywords[2]}) ${langFilter} -is:reply`,
    ];
  }

  private async searchRecentTweets(query: string): Promise<XTweet[]> {
    const env = getEnv();
    if (!env.X_BEARER_TOKEN) {
      console.warn('[XCollector] X_BEARER_TOKEN not set, skipping');
      return [];
    }

    // TODO: Implement actual X API v2 call
    // For now, return mock data for development
    console.log(`[XCollector] Searching: ${query}`);
    return [];
  }

  private filterTweets(tweets: XTweet[]): XTweet[] {
    const cutoff = new Date(Date.now() - this.MAX_AGE_HOURS * 60 * 60 * 1000);
    const seen = new Set<string>();

    return tweets
      .filter(t => new Date(t.created_at) > cutoff)
      .filter(t => t.public_metrics.like_count >= this.MIN_LIKES)
      .filter(t => t.public_metrics.retweet_count >= this.MIN_RETWEETS)
      .filter(t => !t.referenced_tweets?.some(r => r.type === 'retweeted'))
      .filter(t => {
        const key = `${t.author_id}:${t.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => b.public_metrics.like_count - a.public_metrics.like_count);
  }

  private async saveRawItem(tweet: XTweet): Promise<{ isNew: boolean }> {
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