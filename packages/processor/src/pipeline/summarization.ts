// =============================================================================
// AI News Daily - Summarization Service (LLM)
// =============================================================================

import { OpenAI } from 'openai';
import { getEnv } from '@ai-news/shared/config';
import { Cluster, SummaryResult } from '../types';
import { sanitizeHtml } from '@ai-news/shared/utils/security';

export class SummarizationService {
  private client: OpenAI;
  private model: string;
  private readonly MAX_TOKENS = 2000;
  private readonly TEMPERATURE = 0.3;

  constructor() {
    const env = getEnv();
    // LiteLLM Gateway / 로컬 모델 지원: OPENAI_BASE_URL 설정 시 해당 엔드포인트 사용
    this.client = new OpenAI({
      apiKey: env.OPENAI_API_KEY,
      ...(env.OPENAI_BASE_URL ? { baseURL: env.OPENAI_BASE_URL } : {}),
    });
    this.model = env.OPENAI_MODEL;
  }

  async summarizeCluster(cluster: Cluster): Promise<SummaryResult | null> {
    const sourcesText = cluster.items
      .map((item, i) => `[${i}] ${item.title || ''}\n${item.content}\n---`)
      .join('\n');

    const systemPrompt = this.buildSystemPrompt();
    const userPrompt = this.buildUserPrompt(sourcesText, cluster.topic, cluster.keywords);

    try {
      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: this.TEMPERATURE,
        max_tokens: this.MAX_TOKENS,
        response_format: { type: 'json_object' },
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) return null;

      const parsed = JSON.parse(content);
      return this.validateAndSanitize(parsed);
    } catch (error) {
      console.error('[Summarization] Failed:', error);
      return null;
    }
  }

  private buildSystemPrompt(): string {
    return `당신은 한국어 AI 뉴스 큐레이터입니다. 수집된 소스 자료를 바탕으로 한국 독자를 위한 간결하고 정확한 뉴스 요약을 작성하세요.

규칙:
1. 제목: 핵심 내용을 한 줄로, 클릭베이트 없이, 60자 이내
2. 요약: 3-5문장, 사실 위주, 수치/날짜/이름/회사명 반드시 명시
3. 출처: 모든 주장에 원문 링크 인덱스([0], [1] 등) 병기
4. 카테고리: TODAY/YOUTUBE/FEATURES/MARKETS/OTHER/BREAKING/INSIGHTS 중 하나
5. 태그: 핵심 키워드 3-5개 (영문/한글 혼용 가능)
6. 편향 금지: 특정 기업/인물 찬양/비방 금지, 중립적 어조
7. 출력: JSON만 반환, 마크다운 금지

출력 형식:
{
  "titleKo": "한국어 제목",
  "titleEn": "English Title (optional)",
  "summaryKo": "한국어 요약 (HTML 허용: <p>, <strong>, <a>)",
  "summaryEn": "English summary (optional)",
  "category": "TODAY",
  "tags": ["태그1", "태그2", "태그3"],
  "keyFacts": [
    {"fact": "핵심 사실", "sourceIndex": 0}
  ]
}`;
  }

  private buildUserPrompt(sourcesText: string, topic: string, keywords: string[]): string {
    return `다음 소스 자료들을 종합해 하나의 뉴스 기사로 요약하세요.

주제: ${topic}
키워드: ${keywords.join(', ')}

소스 자료:
${sourcesText}`;
  }

  private validateAndSanitize(parsed: unknown): SummaryResult | null {
    if (!parsed || typeof parsed !== 'object') return null;
    const p = parsed as Record<string, unknown>;

    if (!p.titleKo || typeof p.titleKo !== 'string') return null;
    if (!p.summaryKo || typeof p.summaryKo !== 'string') return null;
    if (!Array.isArray(p.tags)) return null;

    return {
      titleKo: sanitizeHtml(p.titleKo.slice(0, 100)),
      titleEn: p.titleEn ? sanitizeHtml(String(p.titleEn).slice(0, 100)) : undefined,
      summaryKo: this.sanitizeSummary(p.summaryKo),
      summaryEn: p.summaryEn ? this.sanitizeSummary(String(p.summaryEn)) : undefined,
      tags: p.tags.slice(0, 5).map(t => sanitizeHtml(String(t))),
      keyFacts: Array.isArray(p.keyFacts)
        ? p.keyFacts
            .filter(f => f && typeof f.fact === 'string' && typeof f.sourceIndex === 'number')
            .map(f => ({ fact: sanitizeHtml(f.fact), sourceIndex: f.sourceIndex }))
        : [],
    };
  }

  private sanitizeSummary(html: string): string {
    // 허용된 태그만 통과: p, strong, em, a, br
    return html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
      .replace(/on\w+="[^"]*"/gi, '')
      .replace(/on\w+='[^']*'/gi, '')
      .replace(/javascript:/gi, '');
  }
}