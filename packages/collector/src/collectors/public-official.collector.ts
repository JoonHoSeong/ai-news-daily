import Parser from 'rss-parser';
import { createHash } from 'crypto';
import { PrismaClient, SourcePlatform } from '@prisma/client';
import { isApprovedUrl } from '../../../shared/src/publication';
import { CollectionResult } from '../types';
import { RawItemRepository } from '../repositories/raw-item.repository';

const prisma = new PrismaClient();
const parser = new Parser({
  timeout: 12000,
  headers: { 'User-Agent': 'ai-news-daily/1.0 (contact@slothprogrammer.cloud)' },
});

interface OfficialFeed {
  id: string;
  name: string;
  url: string;
  desk: string;
  topic: string;
  category: string;
}

export const OFFICIAL_FEEDS: OfficialFeed[] = [
  {
    id: 'whitehouse',
    name: 'White House',
    url: 'https://www.whitehouse.gov/news/feed/',
    desk: 'politics',
    topic: 'global-politics',
    category: 'POLICY',
  },
  {
    id: 'fed',
    name: 'Federal Reserve',
    url: 'https://www.federalreserve.gov/feeds/press_all.xml',
    desk: 'economy',
    topic: 'market',
    category: 'MARKETS',
  },
  {
    id: 'sec',
    name: 'U.S. SEC',
    url: 'https://www.sec.gov/news/pressreleases.rss',
    desk: 'economy',
    topic: 'market',
    category: 'MARKETS',
  },
  {
    id: 'ftc',
    name: 'U.S. FTC',
    url: 'https://www.ftc.gov/feeds/press-release.xml',
    desk: 'politics',
    topic: 'policy',
    category: 'POLICY',
  },
  {
    id: 'doj',
    name: 'U.S. DOJ',
    url: 'https://www.justice.gov/news/rss?type=press_release&m=1',
    desk: 'society',
    topic: 'justice',
    category: 'GENERAL',
  },
  {
    id: 'fda',
    name: 'U.S. FDA',
    url: 'https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/press-releases/rss.xml',
    desk: 'life',
    topic: 'health',
    category: 'BIO_HEALTH',
  },
  {
    id: 'nasa',
    name: 'NASA',
    url: 'https://www.nasa.gov/news-release/feed/',
    desk: 'tech',
    topic: 'science',
    category: 'SCIENCE',
  },
  {
    id: 'nist',
    name: 'NIST',
    url: 'https://www.nist.gov/news-events/news/rss.xml',
    desk: 'tech',
    topic: 'science',
    category: 'SCIENCE',
  },
];

const MAX_AGE_DAYS = 7;
const MAX_PER_FEED = 8;

function stripHtml(input: string): string {
  return input
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#x27;|&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export class PublicOfficialCollector {
  private repo: RawItemRepository;

  constructor() {
    this.repo = new RawItemRepository();
  }

  async collect(): Promise<CollectionResult> {
    const startTime = Date.now();
    const cutoff = Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
    let itemsFound = 0;
    let itemsNew = 0;
    let itemsDuplicate = 0;
    let itemsError = 0;

    for (const feed of OFFICIAL_FEEDS) {
      try {
        const parsed = await parser.parseURL(feed.url);
        const recent = (parsed.items || [])
          .filter(item => {
            if (!item.link || !item.title || !isApprovedUrl(item.link)) return false;
            const ts = Date.parse(item.isoDate || item.pubDate || '');
            return Number.isFinite(ts) ? ts >= cutoff : true;
          })
          .slice(0, MAX_PER_FEED);

        itemsFound += recent.length;

        for (const item of recent) {
          try {
            const url = item.link!.trim();
            const title = item.title!.trim();
            const body = stripHtml(item.contentSnippet || item.content || '').slice(0, 3500);
            const content = body ? `${title}\n\n${body}` : title;
            const ts = Date.parse(item.isoDate || item.pubDate || '');
            const publishedAt = Number.isFinite(ts) ? new Date(ts) : new Date();
            const hash = createHash('sha1').update(url).digest('hex').slice(0, 16);

            const saved = await this.repo.upsert({
              sourcePlatform: SourcePlatform.RSS,
              sourceId: `official:${feed.id}:${hash}`,
              url,
              authorName: feed.name,
              title,
              content,
              summaryHint: body.slice(0, 300) || undefined,
              publishedAt,
              language: 'en',
              rawData: {
                desk: feed.desk,
                topic: feed.topic,
                category: feed.category,
                officialFeed: feed.id,
              },
            });

            if (saved.isNew) itemsNew++;
            else itemsDuplicate++;
          } catch (itemErr) {
            itemsError++;
            console.warn('[PublicOfficial]', feed.id, 'item error:', itemErr instanceof Error ? itemErr.message : itemErr);
          }
        }
      } catch (feedErr) {
        itemsError++;
        console.warn('[PublicOfficial]', feed.id, feedErr instanceof Error ? feedErr.message.slice(0, 120) : 'feed error');
      }
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    const result: CollectionResult = {
      itemsFound,
      itemsNew,
      itemsDuplicate,
      itemsError,
      latencyMs: Date.now() - startTime,
    };

    await prisma.collectionLog.create({
      data: {
        sourcePlatform: SourcePlatform.RSS,
        sourceId: 'public-official',
        ...result,
      },
    });
    console.log('[PublicOfficial]', JSON.stringify(result));
    return result;
  }
}
