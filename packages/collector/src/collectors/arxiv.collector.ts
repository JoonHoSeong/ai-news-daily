// =============================================================================
// AI News Daily - arXiv Collector
// 무료 공개 API (인증 불필요)
// 차별점: 학술 연구 최신 논문 추적 → "뉴스가 되기 전"의 원천 소스
//         산업계 발표보다 수 주 먼저 연구 트렌드 포착 가능
// =============================================================================

import { PrismaClient, SourcePlatform } from '@prisma/client';
import { CollectionResult } from '../types';
import { RawItemRepository } from '../repositories/raw-item.repository';

const prisma = new PrismaClient();

interface ArxivEntry {
  id: string;
  title: string;
  summary: string;
  authors: Array<{ name: string }>;
  published: string;
  updated: string;
  link: Array<{ href: string; rel: string; title?: string }>;
  arxivComment?: string;
  primaryCategory: string;
}

interface ArxivFeed {
  entries: ArxivEntry[];
}

// AI 핵심 arXiv 카테고리
const TARGET_CATEGORIES = [
  'cs.AI',        // Artificial Intelligence
  'cs.CL',        // Computation and Language (NLP/LLM)
  'cs.LG',        // Machine Learning
  'cs.CV',        // Computer Vision
  'cs.MA',        // Multiagent Systems (에이전트)
];

export class ArxivCollector {
  private readonly MAX_AGE_HOURS = 72; // 최근 3일 논문만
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
      for (const category of TARGET_CATEGORIES) {
        try {
          const papers = await this.getRecentPapers(category);
          itemsFound += papers.length;

          const filtered = this.filterPapers(papers);

          for (const paper of filtered) {
            try {
              const saved = await this.saveRawItem(paper, category);
              if (saved.isNew) itemsNew++;
              else itemsDuplicate++;
            } catch (e) {
              itemsError++;
              console.error(`Failed to save arXiv paper ${paper.id}:`, e);
            }
          }

          // arXiv API rate limit 준수 (3초 대기 권장)
          await this.sleep(3000);
        } catch (feedError) {
          console.error(`[arXiv] Failed to fetch ${category}:`, feedError);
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

  private async getRecentPapers(category: string): Promise<ArxivEntry[]> {
    const url = `http://export.arxiv.org/api/query?search_query=cat:${category}&sortBy=submittedDate&sortOrder=descending&max_results=50`;

    const response = await fetch(url, {
      headers: { 'User-Agent': 'ai-news-daily/1.0' },
    });

    if (!response.ok) {
      throw new Error(`arXiv API error: ${response.status}`);
    }

    const xmlText = await response.text();
    return this.parseAtomFeed(xmlText);
  }

  private parseAtomFeed(xmlText: string): ArxivEntry[] {
    // 간단한 Atom XML 파싱 (의존성 없이 정규식 사용)
    const entries: ArxivEntry[] = [];

    const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
    let match;

    while ((match = entryRegex.exec(xmlText)) !== null) {
      const entryXml = match[1];

      const getId = (tag: string) => entryXml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1]?.trim() || '';
      const getText = (tag: string) => getId(tag).replace(/<!\[CDATA\[|\]\]>/g, '').trim();

      const id = getId('id');
      const title = getText('title').replace(/\s+/g, ' ');
      const summary = getText('summary').replace(/\s+/g, ' ');
      const published = getText('published');
      const updated = getText('updated');

      // 저자 추출
      const authors: Array<{ name: string }> = [];
      const authorRegex = /<author>[\s\S]*?<name>([^<]+)<\/name>[\s\S]*?<\/author>/g;
      let authorMatch;
      while ((authorMatch = authorRegex.exec(entryXml)) !== null) {
        authors.push({ name: authorMatch[1].trim() });
      }

      // PDF 링크
      const pdfMatch = entryXml.match(/<link[^>]*title="pdf"[^>]*href="([^"]+)"/);
      const absMatch = entryXml.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/);

      // 카테고리
      const categoryMatch = entryXml.match(/<arxiv:primary_category[^>]*term="([^"]+)"/);

      if (id && title) {
        entries.push({
          id,
          title,
          summary,
          authors,
          published,
          updated,
          link: [
            { href: absMatch?.[1] || id, rel: 'alternate' },
            { href: pdfMatch?.[1] || '', rel: 'related', title: 'pdf' },
          ],
          primaryCategory: categoryMatch?.[1] || '',
        });
      }
    }

    return entries;
  }

  private filterPapers(papers: ArxivEntry[]): ArxivEntry[] {
    const cutoff = new Date(Date.now() - this.MAX_AGE_HOURS * 60 * 60 * 1000);

    return papers
      .filter(p => new Date(p.published) > cutoff)
      .filter(p => this.isNotable(p))
      .slice(0, 20); // 카테고리당 상위 20개만
  }

  private isNotable(paper: ArxivEntry): boolean {
    // 제목/초록에 핫한 키워드가 있는 논문 우선
    const hotKeywords = [
      'state-of-the-art', 'sota', 'outperforms', 'novel', 'breaking',
      'benchmark', 'scaling', 'reasoning', 'agent', 'multimodal',
      'efficient', 'open-source', 'release',
    ];

    const text = `${paper.title} ${paper.summary}`.toLowerCase();
    const hotKeywordCount = hotKeywords.filter(kw => text.includes(kw)).length;

    // 핫한 키워드가 2개 이상 있거나, 주요 카테고리 논문
    return hotKeywordCount >= 2 || ['cs.CL', 'cs.AI'].includes(paper.primaryCategory);
  }

  private async saveRawItem(paper: ArxivEntry, category: string): Promise<{ isNew: boolean }> {
    const pdfLink = paper.link.find(l => l.title === 'pdf')?.href || '';
    const absLink = paper.link.find(l => l.rel === 'alternate')?.href || paper.id;

    return this.repo.upsert({
      sourcePlatform: SourcePlatform.RSS,
      sourceId: paper.id.replace('http://arxiv.org/abs/', '').replace('https://arxiv.org/abs/', ''),
      url: absLink,
      authorName: paper.authors.slice(0, 3).map(a => a.name).join(', ') + (paper.authors.length > 3 ? ` et al. (${paper.authors.length})` : ''),
      title: paper.title,
      content: `${paper.title}\n\n${paper.summary}`,
      summaryHint: paper.summary.slice(0, 300),
      publishedAt: new Date(paper.published),
      language: 'en',
      rawData: { category, pdfLink, arxivId: paper.id },
    });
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
        sourcePlatform: SourcePlatform.RSS, // arXiv는 Atom 피드이므로 RSS로 분류
        sourceId: 'arxiv',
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