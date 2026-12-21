import Parser from 'rss-parser';
import { PrismaClient, Prisma } from '@prisma/client';
import { classifyNews, newsTags, topics, topicTag } from '../../../shared/src/news';
import { publisherSummary } from '../../../shared/src/publication';
import { CollectionResult } from '../types';

const prisma = new PrismaClient();
const parser = new Parser({ timeout: 10000 });
const searches: [string, string][] = [
  ['politics', '국회 OR 대통령실 OR 여야 OR 외교부'],
  ['policy', '정부 정책 OR 시행령 OR 지원금 OR 입법'],
  ['economy', '한국은행 OR 국내 경제 OR 부동산'],
  ['market', '코스피 OR 환율 OR 증시'],
  ['industry', '기업 실적 OR 산업부 OR 수출'],
  ['society', '경찰 OR 재판 OR 교육부 OR 노동'],
  ['local', '광역시 OR 도청 OR 지역사회'],
  ['us', '미국 정치 OR 미국 경제'],
  ['japan', '일본'],
  ['china', '중국'],
  ['international', '국제 뉴스 OR 유럽 OR 중동'],
  ['culture', '전시 OR 공연 OR 여행'],
  ['health', '건강 OR 의료'],
  ['entertainment', '영화 OR 방송 연예'],
  ['sports', '야구 OR 축구 OR 농구 OR 스포츠'],
  ['it', 'IT OR 반도체 OR 인공지능 OR 사이버보안'],
  ['science', '과학 OR 우주 연구'],
  ['features', '기획 보도 OR 심층 분석'],
];

export function indexRow(item: Parser.Item, desk: string, now = Date.now()): Prisma.RawItemCreateManyInput | null {
  const date = Date.parse(item.isoDate || item.pubDate || '');
  if (!Number.isFinite(date) || date > now || now - date > 86400000 || !item.link || !item.title) return null;
  const link = new URL(item.link);
  if (link.origin !== 'https://news.google.com' || link.username || link.password ||
      !/^\/rss\/articles\/[\w-]+$/.test(link.pathname)) return null;
  const split = item.title.lastIndexOf(' - ');
  if (split <= 0) return null;
  const title = item.title.slice(0, split).trim();
  const authorName = item.title.slice(split + 3).trim();
  if (!title || !authorName || /광고|부고|협찬/.test(title) || title.length > 240) return null;
  let topic = classifyNews(desk, title);
  if (desk === 'it' && /인공지능|\bAI\b/i.test(title)) topic = 'ai';
  if (desk === 'it' && /해킹|보안/.test(title)) topic = 'security';
  const labels = newsTags(topic, title, 'GENERAL');
  const ids = topics.filter(t => labels.includes(topicTag(t))).map(t => t.id);
  const summary = publisherSummary(link.href, item.contentSnippet);
  return {
    sourcePlatform: 'RSS', sourceId: 'index:' + link.pathname, url: link.href, authorName, title,
    content: '', summaryHint: summary ?? null, publishedAt: new Date(date), language: 'ko',
    status: 'PROCESSED', processedAt: new Date(now),
    rawData: { desk, topic, topics: ids },
  };
}

export class NewspaperRSSCollector {
  async collect(liveOnly = false): Promise<CollectionResult> {
    const start = Date.now();
    let itemsFound = 0, itemsNew = 0, itemsDuplicate = 0, itemsError = 0;
    const feeds = liveOnly ? searches.slice(0, 11) : searches;
    for (const [desk, query] of feeds) {
      const url = new URL('https://news.google.com/rss/search');
      url.search = new URLSearchParams({ q: query + ' when:1d', hl: 'ko', gl: 'KR', ceid: 'KR:ko' }).toString();
      try {
        const feed = await parser.parseURL(url.href);
        itemsFound += feed.items.length;
        const rows: Prisma.RawItemCreateManyInput[] = [];
        for (const item of feed.items) {
          try {
            const row = indexRow(item, desk);
            if (row) rows.push(row);
          } catch {
            itemsError++;
          }
        }
        if (rows.length) {
          const saved = await prisma.rawItem.createMany({ data: rows, skipDuplicates: true });
          itemsNew += saved.count;
          itemsDuplicate += rows.length - saved.count;
        }
      } catch (err) {
        itemsError++;
        console.warn('[News index]', desk, err instanceof Error ? err.message.slice(0, 120) : 'feed error');
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    const result = { itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs: Date.now() - start };
    await prisma.collectionLog.create({ data: { ...result, sourcePlatform: 'RSS', sourceId: 'news-index' } });
    console.log('[News index]', JSON.stringify(result));
    return result;
  }
}
