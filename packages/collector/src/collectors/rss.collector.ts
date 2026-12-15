// =============================================================================
// AI News Daily - RSS Collector
// =============================================================================

import { PrismaClient, SourcePlatform } from '@prisma/client';
import Parser from 'rss-parser';
import { CollectionResult, RSSItem } from '../types';

const prisma = new PrismaClient();

const RSS_FEEDS = [
  { url: 'https://openai.com/blog/rss.xml', source: 'OpenAI' },
  { url: 'https://anthropic.com/news/rss', source: 'Anthropic' },
  { url: 'https://deepmind.google/discover/blog/rss', source: 'DeepMind' },
  { url: 'https://blog.google/technology/ai/rss', source: 'Google AI' },
  { url: 'https://x.ai/blog/rss', source: 'xAI' },
  { url: 'https://ai.meta.com/blog/rss/', source: 'Meta AI' },
];

export class RSSCollector {
  private parser: Parser;
  private readonly MAX_AGE_HOURS = 168; // 1주일

  constructor() {
    this.parser = new Parser();
  }

  async collect(): Promise<CollectionResult> {
    const startTime = Date.now();
    let itemsFound = 0;
    let itemsNew = 0;
    let itemsDuplicate = 0;
    let itemsError = 0;

    try {
      for (const feed of RSS_FEEDS) {
        try {
          const parsed = await this.parser.parseURL(feed.url);
          const items = parsed.items || [];
          itemsFound += items.length;

          for (const item of items) {
            const pubDate = new Date(item.pubDate || item.isoDate || Date.now());
            if (pubDate < new Date(Date.now() - this.MAX_AGE_HOURS * 60 * 60 * 1000)) continue;

            try {
              const saved = await this.saveRawItem(item, feed.source);
              if (saved.isNew) itemsNew++;
              else itemsDuplicate++;
            } catch (e) {
              itemsError++;
              console.error(`Failed to save RSS item ${item.link}:`, e);
            }
          }
        } catch (feedError) {
          console.error(`[RSSCollector] Failed to parse feed ${feed.url}:`, feedError);
          itemsError++;
        }
      }

      const latencyMs = Date.now() - startTime;
      await this.logCollection(SourcePlatform.RSS, itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs);

      return { itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs };
    } catch (error) {
      await this.logCollection(SourcePlatform.RSS, itemsFound, itemsNew, itemsDuplicate, itemsError, Date.now() - startTime, String(error));
      throw error;
    }
  }

  private async saveRawItem(item: RSSItem, sourceName: string): Promise<{ isNew: boolean }> {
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