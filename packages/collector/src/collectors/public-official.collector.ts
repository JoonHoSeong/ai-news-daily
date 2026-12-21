import Parser from 'rss-parser';
import { createHash } from 'crypto';
import { PrismaClient, SourcePlatform } from '@prisma/client';
import { classifyNews } from '../../../shared/src/news';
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
const MAX_KOREA_PAGES = 10;

function stripHtml(input: string): string {
  return input
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;|&#0*34;/gi, '"')
    .replace(/&#x27;|&#0*39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ParsedKoreaKrArticle {
  title: string;
  authorName: string;
  body: string;
  publishedAt: Date;
  desk: string;
  topic: string;
  category: string;
}

const KOREA_KR_LISTS = [
  {
    id: 'policyNews',
    listUrl: 'https://www.korea.kr/news/policyNewsList.do',
    viewUrl: (id: string) => `https://www.korea.kr/news/policyNewsView.do?newsId=${id}`,
  },
  {
    id: 'pressRelease',
    listUrl: 'https://www.korea.kr/briefing/pressReleaseList.do',
    viewUrl: (id: string) => `https://www.korea.kr/briefing/pressReleaseView.do?newsId=${id}`,
  },
];

export function parseKoreaKrArticle(html: string, url: string): ParsedKoreaKrArticle | null {
  if (!isApprovedUrl(url)) return null;
  // Strict KOGL Type 1 (공공누리 제1유형: 출처표시) check only.
  const hasType1 = html.includes('공공누리 제1유형') || html.includes('공공저작물 자유이용허락 1유형');
  const hasRestricted =
    html.includes('제2유형') ||
    html.includes('제3유형') ||
    html.includes('제4유형') ||
    html.includes('공공누리가 부착되지 않은');
  if (!hasType1 || hasRestricted) return null;

  const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1];
  const h1Title = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  const title = stripHtml(ogTitle || h1Title || '');
  if (!title) return null;

  const infoDate = html.match(/<span>\s*(202\d)\.(\d{2})\.(\d{2})\s*<\/span>/) ??
    html.match(/(202\d)-(\d{2})-(\d{2})/);
  const publishedAt = infoDate
    ? new Date(`${infoDate[1]}-${infoDate[2]}-${infoDate[3]}T09:00:00+09:00`)
    : new Date();

  const deptMatch = html.match(/<span>\s*(202\d\.\d{2}\.\d{2})\s*<\/span>\s*<span>\s*([^<]+?)\s*<\/span>/);
  const dept = deptMatch ? stripHtml(deptMatch[2]) : '';
  const authorName = dept && dept !== '정책브리핑' ? `대한민국 정책브리핑 (${dept})` : '대한민국 정책브리핑';

  const contStart = html.search(/<div[^>]+class=["'][^"']*view_cont[^"']*["'][^>]*>/i);
  if (contStart < 0) return null;
  const afterStart = html.slice(contStart);
  const openTagEnd = afterStart.indexOf('>');
  if (openTagEnd < 0) return null;
  const inner = afterStart.slice(openTagEnd + 1);
  const stopIdx = inner.search(/<div[^>]+class=["'][^"']*(?:copyright|kogl|btn|sns|view_foot)[^"']*["'][^>]*>|<\/article>/i);
  const rawBody = stopIdx > 0 ? inner.slice(0, stopIdx) : inner.slice(0, 12000);

  // Strip figures/images/scripts/styles so third-party photo captions are never ingested.
  const cleanedHtml = rawBody
    .replace(/<figure[\s\S]*?<\/figure>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<img[^>]*>/gi, ' ');
  const body = stripHtml(cleanedHtml).slice(0, 3500);
  if (body.length < 80) return null;

  let topic = classifyNews('politics', title);
  let desk = 'politics';
  let category = 'POLICY';
  if (topic === 'justice') {
    desk = 'society';
    category = 'GENERAL';
  } else if (topic === 'sports') {
    desk = 'sports';
    category = 'GENERAL';
  } else if (/경제|금융|수출|물가|부동산|증시|금리/.test(title)) {
    desk = 'economy';
    topic = 'economy';
    category = 'MARKETS';
  } else if (!topic) {
    topic = 'policy';
  }

  return { title, authorName, body, publishedAt, desk, topic, category };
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
        const recent = (parsed.items || []).filter(item => {
          if (!item.link || !item.title || !isApprovedUrl(item.link)) return false;
          const ts = Date.parse(item.isoDate || item.pubDate || '');
          return Number.isFinite(ts) ? ts >= cutoff : true;
        });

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

    const koreaResult = await this.collectKoreaPolicy(cutoff);
    itemsFound += koreaResult.itemsFound;
    itemsNew += koreaResult.itemsNew;
    itemsDuplicate += koreaResult.itemsDuplicate;
    itemsError += koreaResult.itemsError;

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

  private async collectKoreaPolicy(cutoff: number): Promise<Omit<CollectionResult, 'latencyMs'>> {
    let itemsFound = 0;
    let itemsNew = 0;
    let itemsDuplicate = 0;
    let itemsError = 0;
    const headers = { 'User-Agent': 'Mozilla/5.0 (compatible; ai-news-daily/1.0)' };

    for (const source of KOREA_KR_LISTS) {
      const seenIds = new Set<string>();
      for (let page = 1; page <= MAX_KOREA_PAGES; page++) {
        try {
          const listRes = await fetch(`${source.listUrl}?pageIndex=${page}`, {
            headers,
            signal: AbortSignal.timeout(12000),
          });
          if (!listRes.ok) {
            itemsError++;
            console.warn('[PublicOfficial] korea.kr list', source.id, page, listRes.status);
            break;
          }
          const listHtml = await listRes.text();
          const pageIds = Array.from(new Set(Array.from(listHtml.matchAll(/newsId=(\d+)/g), m => m[1])))
            .filter(id => !seenIds.has(id));
          if (pageIds.length === 0) break;
          for (const id of pageIds) seenIds.add(id);

          // Skip already-stored items without redundant detail fetches.
          const existing = await prisma.rawItem.findMany({
            where: { sourceId: { in: pageIds.map(id => `official:korea:${id}`) } },
            select: { sourceId: true },
          });
          const existingSet = new Set(existing.map(row => row.sourceId));
          const toFetch: string[] = [];
          for (const id of pageIds) {
            if (existingSet.has(`official:korea:${id}`)) {
              itemsDuplicate++;
            } else {
              toFetch.push(id);
            }
          }

          let parsedCount = 0;
          let olderCount = 0;

          for (const newsId of toFetch) {
            const url = source.viewUrl(newsId);
            if (!isApprovedUrl(url)) continue;
            try {
              const detailRes = await fetch(url, { headers, signal: AbortSignal.timeout(12000) });
              if (!detailRes.ok) {
                itemsError++;
                continue;
              }
              const html = await detailRes.text();
              const parsed = parseKoreaKrArticle(html, url);
              if (!parsed) continue;
              parsedCount++;
              if (parsed.publishedAt.getTime() < cutoff) {
                olderCount++;
                continue;
              }

              itemsFound++;
              const saved = await this.repo.upsert({
                sourcePlatform: SourcePlatform.RSS,
                sourceId: `official:korea:${newsId}`,
                url,
                authorName: parsed.authorName,
                title: parsed.title,
                content: `${parsed.title}\n\n${parsed.body}`,
                summaryHint: parsed.body.slice(0, 300),
                publishedAt: parsed.publishedAt,
                language: 'ko',
                rawData: {
                  desk: parsed.desk,
                  topic: parsed.topic,
                  category: parsed.category,
                  officialFeed: 'korea.kr',
                  license: 'KOGL-1',
                },
              });
              if (saved.isNew) itemsNew++;
              else itemsDuplicate++;
            } catch (itemErr) {
              itemsError++;
              console.warn('[PublicOfficial] korea.kr item', newsId, itemErr instanceof Error ? itemErr.message.slice(0, 80) : 'error');
            }
            await new Promise(resolve => setTimeout(resolve, 200));
          }

          if (page >= 2 && parsedCount > 0 && olderCount === parsedCount) break;
        } catch (listErr) {
          itemsError++;
          console.warn('[PublicOfficial] korea.kr', source.id, page, listErr instanceof Error ? listErr.message.slice(0, 120) : 'error');
          break;
        }
      }
    }

    console.log('[PublicOfficial] korea.kr', JSON.stringify({ itemsFound, itemsNew, itemsDuplicate, itemsError }));
    return { itemsFound, itemsNew, itemsDuplicate, itemsError };
  }
}
