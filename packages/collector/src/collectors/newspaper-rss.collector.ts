// =============================================================================
// AI News Daily - Newspaper RSS Collector
// 저작권 준수: 제목 + 2-3문장 요약 + 원문 링크만 저장
// 본문 전체 저장/재작성/번역 금지
// =============================================================================

import Parser from 'rss-parser';
import { PrismaClient, SourcePlatform, Category } from '@prisma/client';
import { CollectionResult } from '../types';
import { RawItemRepository } from '../repositories/raw-item.repository';

const prisma = new PrismaClient();

interface NewspaperRSSFeed {
  name: string;
  url: string;
  category: string;
  locale: string;
  includeKeywords: string[];
  excludeKeywords: string[];
  rssCategories?: string[];
}

const parser = new Parser({
  headers: {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    Accept: 'application/rss+xml, application/xml, text/xml, */*',
  },
  timeout: 15000,
});

// ============================================================================
// RSS 피드 설정 (2026-12 검증: 전체 피드 URL HTTP 상태코드 확인 완료)
// - 죽은 RSS(404)/봇 차단(403)/인증 필요(401) 매체는 제거
// - 영어 매체 중복 등록 제거 (같은 URL 3회 수집 방지)
// ============================================================================

const NEWSPAPER_RSS_FEEDS = [
  // =========================================================================
  // 한국어 매체 (10개)
  // =========================================================================
  {
    name: '연합뉴스',
    url: 'https://www.yna.co.kr/rss/news.xml',
    category: 'GENERAL',
    locale: 'ko',
    includeKeywords: ['IT', '과학', '기술', 'AI', '인공지능', '반도체', '로봇', '자율주행', '빅데이터', '스타트업', '투자', '펀딩', '보안', '해킹', '핀테크', '블록체인', '게임', '메타버스', '우주', '항공', '에너지', '배터리', '양자', '개발자', '프로그래밍', '정책', '규제', '법안', '국회'],
    excludeKeywords: ['광고', '프로모션', '이벤트', '채용', '공고', '부고', '결혼', '부음', '인사', '동정', '칼럼', '사설', '만평', '포토', '영상', '연예', '스포츠', '날씨', '교통', '부동산', '분양', '아파트'],
    rssCategories: ['IT', '과학', '기술', 'AI', '인공지능', '반도체', '로봇', '자율주행', '스타트업', '보안', '핀테크', '게임', '우주', '에너지'],
  },
  {
    name: '동아일보',
    url: 'https://rss.donga.com/total.xml',
    category: 'GENERAL_TECH',
    locale: 'ko',
    includeKeywords: ['IT', '과학', '기술', 'AI', '인공지능', '반도체', '로봇'],
    excludeKeywords: ['광고', '프로모션'],
    rssCategories: ['IT', '과학', '기술', 'AI', '인공지능', '반도체', '로봇'],
  },
  {
    name: '한겨레',
    url: 'https://www.hani.co.kr/rss/',
    category: 'GENERAL',
    locale: 'ko',
    includeKeywords: ['IT', '과학', '기술', 'AI', '인공지능', '사회', '노동'],
    excludeKeywords: ['광고', '프로모션'],
    rssCategories: ['IT', '과학', '기술', 'AI', '인공지능', '사회', '노동'],
  },
  {
    name: '전자신문',
    url: 'https://www.etnews.com/rss/',
    category: 'GENERAL_TECH',
    locale: 'ko',
    includeKeywords: ['IT', '과학', '기술', 'AI', '인공지능', '반도체', '스타트업', '게임'],
    excludeKeywords: ['광고', '프로모션'],
    rssCategories: ['IT', '과학', '기술', 'AI', '인공지능', '반도체', '스타트업', '게임'],
  },
  {
    name: '아웃스탠딩',
    url: 'https://outstanding.kr/feed/',
    category: 'STARTUP',
    locale: 'ko',
    includeKeywords: ['스타트업', '테크', 'AI', '인공지능', '투자', '펀딩', 'VC'],
    excludeKeywords: ['광고', '프로모션'],
    rssCategories: ['스타트업', '테크', 'AI', '투자', '펀딩', 'VC'],
  },
  {
    name: '한국경제',
    url: 'https://rss.hankyung.com/cgi-bin/paper_news.xml',
    category: 'BUSINESS',
    locale: 'ko',
    includeKeywords: ['AI', '테크', '반도체', '스타트업', '투자', '펀딩', 'IPO', '증시', '주식', '환율', '금리', '경제', '산업', '기업', 'M&A', '인수합병'],
    excludeKeywords: ['광고', '프로모션', '이벤트', '할인', '특가'],
    rssCategories: ['IT', '과학', '기술', 'AI', '경제', '산업', '기업', '증권', '부동산'],
  },
  {
    name: '파이낸셜뉴스',
    url: 'https://www.fnnews.com/rss',
    category: 'BUSINESS',
    locale: 'ko',
    includeKeywords: ['AI', '테크', '반도체', '스타트업', '투자', '펀딩', 'IPO', '증시', '주식', '환율', '금리', '경제', '산업', '기업', 'M&A', '인수합병'],
    excludeKeywords: ['광고', '프로모션', '이벤트', '할인', '특가'],
    rssCategories: ['IT', '과학', '기술', 'AI', '경제', '산업', '기업', '증권', '부동산'],
  },
  {
    name: '헤럴드경제',
    url: 'https://biz.heraldcorp.com/rss',
    category: 'BUSINESS',
    locale: 'ko',
    includeKeywords: ['AI', '테크', '반도체', '스타트업', '투자', '펀딩', 'IPO', '증시', '주식', '환율', '금리', '경제', '산업', '기업', 'M&A', '인수합병'],
    excludeKeywords: ['광고', '프로모션', '이벤트', '할인', '특가'],
    rssCategories: ['IT', '과학', '기술', 'AI', '경제', '산업', '기업', '증권', '부동산'],
  },
  {
    name: '아시아경제',
    url: 'https://www.asiae.co.kr/rss',
    category: 'BUSINESS',
    locale: 'ko',
    includeKeywords: ['AI', '테크', '반도체', '스타트업', '투자', '펀딩', 'IPO', '증시', '주식', '환율', '금리', '경제', '산업', '기업', 'M&A', '인수합병'],
    excludeKeywords: ['광고', '프로모션', '이벤트', '할인', '특가'],
    rssCategories: ['IT', '과학', '기술', 'AI', '경제', '산업', '기업', '증권', '부동산'],
  },
  {
    name: '이데일리',
    url: 'https://www.edaily.co.kr/rss',
    category: 'BUSINESS',
    locale: 'ko',
    includeKeywords: ['AI', '테크', '반도체', '스타트업', '투자', '펀딩', 'IPO', '증시', '주식', '환율', '금리', '경제', '산업', '기업', 'M&A', '인수합병'],
    excludeKeywords: ['광고', '프로모션', '이벤트', '할인', '특가'],
    rssCategories: ['IT', '과학', '기술', 'AI', '경제', '산업', '기업', '증권', '부동산'],
  },

  // =========================================================================
  // 해외 테크 미디어 (영어, 11개)
  // =========================================================================
  {
    name: 'TechCrunch',
    url: 'https://techcrunch.com/feed/',
    category: 'BIGTECH',
    locale: 'en',
    includeKeywords: ['AI', 'artificial intelligence', 'startup', 'funding', 'OpenAI', 'Anthropic', 'Google', 'Microsoft'],
    excludeKeywords: ['sponsored', 'advertisement'],
  },
  {
    name: 'The Verge',
    url: 'https://www.theverge.com/rss/index.xml',
    category: 'BIGTECH',
    locale: 'en',
    includeKeywords: ['AI', 'artificial intelligence', 'tech', 'science', 'OpenAI', 'Google', 'Apple', 'Microsoft'],
    excludeKeywords: ['sponsored', 'advertisement'],
  },
  {
    name: 'Ars Technica',
    url: 'https://feeds.arstechnica.com/arstechnica/index',
    category: 'SEMICONDUCTOR',
    locale: 'en',
    includeKeywords: ['AI', 'artificial intelligence', 'science', 'hardware', 'software', 'security'],
    excludeKeywords: ['sponsored', 'advertisement'],
  },
  {
    name: 'Wired',
    url: 'https://www.wired.com/feed/rss',
    category: 'BIGTECH',
    locale: 'en',
    includeKeywords: ['AI', 'artificial intelligence', 'technology', 'science', 'business'],
    excludeKeywords: ['sponsored', 'advertisement'],
  },
  {
    name: 'VentureBeat',
    url: 'https://venturebeat.com/feed/',
    category: 'AI_ML',
    locale: 'en',
    includeKeywords: ['AI', 'artificial intelligence', 'enterprise', 'startup', 'funding'],
    excludeKeywords: ['sponsored', 'advertisement'],
  },
  {
    name: 'The Register',
    url: 'https://www.theregister.com/headlines.atom',
    category: 'SECURITY',
    locale: 'en',
    includeKeywords: ['AI', 'artificial intelligence', 'enterprise', 'software', 'security'],
    excludeKeywords: ['sponsored', 'advertisement'],
  },
  {
    name: 'MIT Technology Review',
    url: 'https://www.technologyreview.com/feed/',
    category: 'AI_ML',
    locale: 'en',
    includeKeywords: ['AI', 'artificial intelligence', 'science', 'research', 'computing'],
    excludeKeywords: ['sponsored', 'advertisement'],
  },
  {
    name: 'IEEE Spectrum',
    url: 'https://spectrum.ieee.org/rss/fulltext',
    category: 'SEMICONDUCTOR',
    locale: 'en',
    includeKeywords: ['AI', 'artificial intelligence', 'engineering', 'computing', 'robotics'],
    excludeKeywords: ['sponsored', 'advertisement'],
  },
  {
    name: 'The Information',
    url: 'https://www.theinformation.com/feed',
    category: 'BIGTECH',
    locale: 'en',
    includeKeywords: ['AI', 'tech', 'big tech', 'startup', 'funding', 'IPO'],
    excludeKeywords: ['sponsored', 'advertisement'],
  },
  {
    name: 'Stratechery',
    url: 'https://stratechery.com/feed/',
    category: 'BIGTECH',
    locale: 'en',
    includeKeywords: ['AI', 'tech', 'strategy', 'business', 'platform', 'ecosystem'],
    excludeKeywords: ['sponsored', 'advertisement'],
  },
  {
    name: 'Semianalysis',
    url: 'https://semianalysis.substack.com/feed',
    category: 'SEMICONDUCTOR',
    locale: 'en',
    includeKeywords: ['semiconductor', 'chip', 'foundry', 'TSMC', 'ASML', 'NVIDIA', 'AMD', 'Intel'],
    excludeKeywords: ['sponsored', 'advertisement'],
  },

  // =========================================================================
  // 일본어 매체 (2개)
  // =========================================================================
  {
    name: 'ITmedia',
    url: 'https://rss.itmedia.co.jp/rss/2.0/news.xml',
    category: 'GENERAL_TECH',
    locale: 'ja',
    includeKeywords: ['AI', '人工知能', '技術', 'コンピュータ', 'プログラミング'],
    excludeKeywords: ['広告', 'プロモーション'],
  },
  {
    name: 'ASCII.jp',
    url: 'https://ascii.jp/rss.xml',
    category: 'GENERAL_TECH',
    locale: 'ja',
    includeKeywords: ['AI', '人工知能', '技術', 'コンピュータ', 'プログラミング', 'セキュリティ'],
    excludeKeywords: ['広告', 'プロモーション'],
  },

  // =========================================================================
  // 중국어 매체 (2개)
  // =========================================================================
  {
    name: '36Kr',
    url: 'https://36kr.com/feed',
    category: 'STARTUP',
    locale: 'zh',
    includeKeywords: ['AI', '人工智能', '芯片', '半导体', '融资', '上市', '独角兽'],
    excludeKeywords: ['广告', '推广'],
  },
  {
    name: '雷峰网',
    url: 'https://www.leiphone.com/feed',
    category: 'AI_ML',
    locale: 'zh',
    includeKeywords: ['AI', '人工智能', '机器学习', '深度学习', '计算机视觉', '自然语言处理'],
    excludeKeywords: ['广告', '推广'],
  },
];

// 기사 카테고리 타입
// =========================================================================

type ArticleCategory =
  | 'ai-ml'
  | 'semiconductor'
  | 'robotics'
  | 'startup'
  | 'bigtech'
  | 'security'
  | 'bio-health'
  | 'fintech'
  | 'gaming'
  | 'policy'
  | 'space'
  | 'energy'
  | 'quantum'
  | 'developer'
  | 'general-tech'
  | 'science'
  | 'business'
  | 'startup'
  | 'general';

interface NewspaperRSSFeed {
  name: string;
  url: string;
  category: string;
  locale: string;
  includeKeywords: string[];
  excludeKeywords: string[];
  rssCategories?: string[];
}



export class NewspaperRSSCollector {
  private readonly MAX_AGE_HOURS = 48;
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

    console.log(`[NewspaperRSS] ${NEWSPAPER_RSS_FEEDS.length}개 매체 수집 시작`);

    for (const feed of NEWSPAPER_RSS_FEEDS) {
      try {
        console.log(`  📰 ${feed.name} 수집 중...`);
        const parsed = await parser.parseURL(feed.url);
        const items = parsed.items || [];
        itemsFound += items.length;

        for (const item of items) {
          if (!this.isRelevant(item, feed)) continue;

          const pubDate = new Date(item.pubDate || item.isoDate || Date.now());
          if (pubDate < new Date(Date.now() - this.MAX_AGE_HOURS * 60 * 60 * 1000)) continue;

          try {
            const saved = await this.saveRawItem(item, feed);
            if (saved.isNew) itemsNew++;
            else itemsDuplicate++;
          } catch (e) {
            itemsError++;
            console.error(`    ❌ 저장 실패 ${item.link}:`, e);
          }
        }

        await this.sleep(1000);
      } catch (feedError) {
        console.error(`  ❌ ${feed.name} 수집 실패:`, feedError);
        itemsError++;
      }
    }

    const latencyMs = Date.now() - startTime;
    await this.logCollection(itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs);

    console.log(`[NewspaperRSS] 완료: 발견 ${itemsFound}건, 신규 ${itemsNew}건, 중복 ${itemsDuplicate}건, 오류 ${itemsError}건 (${latencyMs}ms)`);
    return { itemsFound, itemsNew, itemsDuplicate, itemsError, latencyMs };
  }

  private isRelevant(item: any, feed: NewspaperRSSFeed): boolean {
    const text = `${item.title || ''} ${item.contentSnippet || item.description || ''}`.toLowerCase();

    for (const keyword of feed.excludeKeywords) {
      if (text.includes(keyword.toLowerCase())) return false;
    }

    if (feed.includeKeywords.length === 0) return true;
    return feed.includeKeywords.some(keyword => text.includes(keyword.toLowerCase()));
  }

  private async saveRawItem(item: any, feed: NewspaperRSSFeed): Promise<{ isNew: boolean }> {
    const summary = this.extractSummary(item.description || item.contentSnippet || '', 3);

    return this.repo.upsert({
      sourcePlatform: SourcePlatform.RSS,
      sourceId: item.guid || item.link,
      url: item.link,
      authorName: feed.name,
      title: item.title,
      content: `${item.title}\n\n${this.extractSummary(item.description || item.contentSnippet || '', 3)}\n\n기사 전문은 원문 링크에서 확인하세요: ${item.link}`,
      summaryHint: summary.slice(0, 300),
      publishedAt: new Date(item.pubDate || item.isoDate || Date.now()),
      engagement: {
        likes: 0,
        retweets: 0,
        views: 0,
        comments: 0,
      },
      language: feed.locale,
      rawData: {
        sourceName: feed.name,
        category: feed.category,
        originalGuid: item.guid,
      },
    });
  }

  private extractSummary(text: string, maxSentences = 3): string {
    if (!text) return '';

    const cleanText = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

    const sentences = cleanText
      .split(/[.!?。！？\n]+/)
      .map(s => s.trim())
      .filter(s => s.length > 20);

    return sentences.slice(0, maxSentences).join('. ') + '.';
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
        sourcePlatform: SourcePlatform.RSS,
        sourceId: 'newspaper-rss',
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