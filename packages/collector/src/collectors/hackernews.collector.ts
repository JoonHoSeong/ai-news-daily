// =============================================================================
// AI News Daily - Hacker News Collector
// 무료 공개 Firebase API (인증 불필요)
// 차별점: 개발자 커뮤니티의 실시간 기술 트렌드 + 원문 크롤링
// =============================================================================

import { PrismaClient, SourcePlatform } from '@prisma/client';
import { CollectionResult } from '../types';
import { RawItemRepository, fetchArticleContent } from '../repositories/raw-item.repository';

const prisma = new PrismaClient();

interface HNItem {
  id: number;
  type: string;
  by: string;
  time: number;
  title?: string;
  text?: string;
  url?: string;
  score?: number;
  descendants?: number; // 댓글 수
}

const AI_KEYWORDS = [
  'ai', 'llm', 'gpt', 'claude', 'gemini', 'openai', 'anthropic',
  'machine learning', 'deep learning', 'neural', 'transformer',
  'agent', 'rag', 'fine-tune', 'inference', 'diffusion',
];

export class HackerNewsCollector {
  private readonly MIN_SCORE = 50;
  private readonly MAX_AGE_HOURS = 48;
  private readonly MAX_STORIES = 200; // 상위 200개만 스캔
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
      // 1. 상위 스토리 ID 조회
      const topResponse = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
      if (!topResponse.ok) throw new Error(`HN API error: ${topResponse.status}`);
      const allIds: number[] = await topResponse.json();

      // 2. 상위 N개 병렬 조회 (청크 단위, rate limit 고려)
      const idsToCheck = allIds.slice(0, this.MAX_STORIES);
      const stories: HNItem[] = [];

      for (let i = 0; i < idsToCheck.length; i += 50) {
        const chunk = idsToCheck.slice(i, i + 50);
        const results = await Promise.allSettled(
          chunk.map(id =>
            fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then(r => r.json())
          )
        );
        for (const result of results) {
          if (result.status === 'fulfilled' && result.value) {
            stories.push(result.value);
          }
        }
      }

      itemsFound = stories.length;

      // 3. AI 관련 필터링
      const aiStories = this.filterAIStories(stories);
      console.log(`[HN] AI-related stories: ${aiStories.length}/${stories.length}`);

      // 4. 저장 (원문 크롤링 포함)
      for (const story of aiStories) {
        try {
          const saved = await this.saveRawItem(story);
          if (saved.isNew) itemsNew++;
          else itemsDuplicate++;
        } catch (e) {
          itemsError++;
          console.error(`Failed to save HN item ${story.id}:`, e);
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

  private filterAIStories(stories: HNItem[]): HNItem[] {
    const cutoff = new Date(Date.now() - this.MAX_AGE_HOURS * 60 * 60 * 1000);

    return stories
      .filter(s => s.type === 'story')
      .filter(s => (s.score || 0) >= this.MIN_SCORE)
      .filter(s => new Date((s.time || 0) * 1000) > cutoff)
      .filter(s => this.isAIRelated(s))
      .sort((a, b) => (b.score || 0) - (a.score || 0));
  }

  private isAIRelated(story: HNItem): boolean {
    const text = `${story.title || ''} ${story.text || ''}`.toLowerCase();
    return AI_KEYWORDS.some(keyword => text.includes(keyword));
  }

  private async saveRawItem(story: HNItem): Promise<{ isNew: boolean }> {
    const hnUrl = `https://news.ycombinator.com/item?id=${story.id}`;

    // 원문 크롤링: HN 스토리에 외부 URL이 있으면 본문 추출
    let content = story.text || story.title || '';
    let sourceUrl = hnUrl;

    if (story.url) {
      sourceUrl = story.url;
      const articleText = await fetchArticleContent(story.url);
      if (articleText) {
        content = `${story.title}\n\n${articleText}`;
        console.log(`[HN] Crawled original article: ${story.url.slice(0, 60)} (${articleText.length} chars)`);
      }
    }

    return this.repo.upsert({
      sourcePlatform: SourcePlatform.WEB,
      sourceId: `hn-${story.id}`,
      url: sourceUrl,
      authorName: story.by,
      title: story.title,
      content,
      summaryHint: story.title,
      publishedAt: new Date((story.time || 0) * 1000),
      engagement: {
        likes: story.score || 0,
        comments: story.descendants || 0,
      },
      language: 'en',
      rawData: { hnId: story.id, hnUrl, externalUrl: story.url },
    });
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
        sourcePlatform: SourcePlatform.WEB,
        sourceId: 'hacker-news',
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