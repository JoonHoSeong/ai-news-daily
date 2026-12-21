import { maySummarize } from '../../../shared/src/publication';
// =============================================================================
// AI News Daily - Summarization Service (LLM)
// =============================================================================

import { OpenAI } from 'openai';
import { getEnv } from '@ai-news/shared/config';
import { Perspective } from '@ai-news/shared/types';
import { Cluster, SummaryResult } from '../types';
import { sanitizeHtml } from '@ai-news/shared/utils/security';

export class SummarizationService {
  private client: OpenAI;
  private model: string;
  private readonly MAX_TOKENS = 4000; // reasoning 토큰 고려하여 여유있게
  // 로컬 모델(LiteLLM 게이트웨이 경유)일수록 중국어 조각 누출이 잦아 온도를 낮게 유지한다.
  private readonly TEMPERATURE = 0.15;

  /**
   * 로컬 모델이 "한국어 단어 + 중국어 동의어"를 중복 출력하는 버그에 대한 구체적 금지 예시.
   * 추상적 지시("외국어 금지")보다 실제 실패 패턴을 보여줄 때 재발률이 낮다.
   */
  private readonly ANTI_CONTAMINATION_RULE = `
- 한국어 단어 뒤에 중국어·일본어 단어를 절대 붙이지 마세요.
  나쁜 예: "관료机构 축소"  → 좋은 예: "관료 축소"
  나쁜 예: "대상罪名은"    → 좋은 예: "대상은"
  나쁜 예: "송금业务的 관리" → 좋은 예: "송금 관리"
  나쁜 예: "에레라는此前 텍사스주" → 좋은 예: "에레라는 텍사스주"
- 한자는 괄호 주석용으로도 쓰지 마세요. 반(半)지도학습 → 강화학습, 구(舊)미국 → 기존 미국
- 태그에도 중국어 금지: 나쁜 예 "强化학습GRPO" → 좋은 예 "강화학습GRPO"`;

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
    if (!maySummarize(cluster.items)) return null;
    const sourcesText = this.buildSourcesText(cluster);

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

      const parsed = this.extractJson(content);
      if (!parsed) {
        console.error('[Summarization] JSON extraction failed. Raw output:', content.slice(0, 500));
        return null;
      }

      let result = this.validateAndSanitize(parsed);

      // 언어 오염 감지 (로컬 모델이 중국어/일본어 조각을 섞는 버그) → 1회 재시도
      if (result && this.isContaminated(result)) {
        console.log('[Summarization] Language contamination detected, retrying...');
        result = await this.retryWithLanguageFix(systemPrompt, userPrompt, result);
      }

      return result;
    } catch (error) {
      console.error('[Summarization] Failed:', error);
      return null;
    }
  }

  /**
   * 1회 LLM 호출로 3개 관점(중립/진보/보수) + 한/영 동시 생성
   * 실패 시 null을 반환해 호출부에서 기존 개별 호출로 폴백
   */
  async summarizeClusterAllPerspectives(
    cluster: Cluster
  ): Promise<Array<{ perspective: Perspective; summary: SummaryResult }> | null> {
    if (!maySummarize(cluster.items)) return null;
    const sourcesText = this.buildSourcesText(cluster);

    const systemPrompt = `당신은 정치, 경제, 사회, 국제, 문화, 스포츠, 과학기술을 다루는 한/영 종합 뉴스 편집장입니다.
제공된 소스 자료만을 사용해 같은 사건을 3개 관점(neutral: 사실만, progressive: 형평성·노동·공공성·시민권 강조, conservative: 자유·재정 부담·안정성·안보 강조)으로 한 번에 작성하세요.

규칙:
1. 제공된 사실만 사용. 조작·과장 금지. 불확실한 내용은 헤지 표현 사용.
2. 각 titleKo는 60자 이내, 클릭베이트 금지.
3. 각 summaryKo·summaryEn은 반드시 2~3개의 짧은 문단(<p>...</p>)으로 나누고, 각 문단은 1~2문장으로 간결하게 작성하며 핵심 수치·키워드는 <strong>으로 강조하세요.
4. 본문에 [0], [1] 같은 출처 번호를 절대 넣지 마세요.
5. Ko 필드는 순수 한국어만, En 필드는 자연스러운 영어만 사용.${this.ANTI_CONTAMINATION_RULE}
6. 마크다운 코드펜스 없이 유효한 JSON만 반환.

출력 JSON 형식:
{
  "category": "TODAY",
  "tags": ["태그1", "태그2", "태그3"],
  "politicalAngle": false,
  "controversyPoints": [],
  "neutral": { "titleKo": "...", "titleEn": "...", "summaryKo": "<p>...</p><p>...</p>", "summaryEn": "<p>...</p><p>...</p>" },
  "progressive": { "titleKo": "...", "titleEn": "...", "summaryKo": "<p>...</p><p>...</p>", "summaryEn": "<p>...</p><p>...</p>" },
  "conservative": { "titleKo": "...", "titleEn": "...", "summaryKo": "<p>...</p><p>...</p>", "summaryEn": "<p>...</p><p>...</p>" }
}`;

    const userPrompt = this.buildUserPrompt(sourcesText, cluster.topic, cluster.keywords);

    try {
      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: this.TEMPERATURE,
        max_tokens: 4500,
        response_format: { type: 'json_object' },
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) return null;

      const parsed = this.extractJson(content);
      if (!parsed || typeof parsed !== 'object') return null;

      const root = parsed as Record<string, unknown>;
      const validCategories = ['TODAY', 'YOUTUBE', 'FEATURES', 'MARKETS', 'OTHER', 'BREAKING', 'INSIGHTS', 'AI_ML', 'SEMICONDUCTOR', 'ROBOTICS', 'STARTUP', 'BIGTECH', 'SECURITY', 'BIO_HEALTH', 'FINTECH', 'GAMING', 'POLICY', 'SPACE', 'ENERGY', 'QUANTUM', 'DEVELOPER', 'GENERAL_TECH', 'SCIENCE', 'BUSINESS', 'GENERAL'];
      const category = (validCategories.includes(String(root.category)) ? String(root.category) : 'TODAY') as SummaryResult['category'];
      const tags = Array.isArray(root.tags) ? root.tags.slice(0, 5).map(t => this.stripTags(String(t))) : [];
      const politicalAngle = root.politicalAngle === true;
      const controversyPoints = Array.isArray(root.controversyPoints)
        ? root.controversyPoints.filter((cp): cp is string => typeof cp === 'string').slice(0, 4).map(cp => this.stripTags(cp))
        : [];

      const mapPerspective = (key: 'neutral' | 'progressive' | 'conservative'): SummaryResult | null => {
        const raw = root[key];
        if (!raw || typeof raw !== 'object') return null;
        const p = raw as Record<string, unknown>;
        if (typeof p.titleKo !== 'string' || typeof p.summaryKo !== 'string') return null;
        return {
          titleKo: this.stripTags(p.titleKo.slice(0, 100)),
          titleEn: typeof p.titleEn === 'string' && p.titleEn.trim() ? this.stripTags(p.titleEn.slice(0, 140)) : undefined,
          summaryKo: this.sanitizeSummary(p.summaryKo),
          summaryEn: typeof p.summaryEn === 'string' && p.summaryEn.trim() ? this.sanitizeSummary(p.summaryEn) : undefined,
          category,
          tags,
          keyFacts: [],
          politicalAngle,
          controversyPoints,
        };
      };

      let neutral = mapPerspective('neutral');
      if (!neutral) return null;

      if (this.isContaminated(neutral)) {
        console.log('[Summarization:all] Language contamination detected in neutral, retrying...');
        const fixed = await this.retryWithLanguageFix(systemPrompt, userPrompt, neutral);
        if (fixed) neutral = fixed;
      }

      const results: Array<{ perspective: Perspective; summary: SummaryResult }> = [
        { perspective: 'NEUTRAL', summary: neutral },
      ];
      const progressive = mapPerspective('progressive');
      const conservative = mapPerspective('conservative');
      if (progressive) results.push({ perspective: 'PROGRESSIVE', summary: progressive });
      if (conservative) results.push({ perspective: 'CONSERVATIVE', summary: conservative });
      return results;
    } catch (error) {
      console.warn('[Summarization:all] 1-shot failed, falling back:', error instanceof Error ? error.message : error);
      return null;
    }
  }

  /**
   * 언어 오염 감지: 한자(중국어) / 가나(일본어) 문자 포함 여부
   * 한국어 뉴스에서 한자는 쓰이지 않으므로 엄격하게 체크
   */
  private hasLanguageContamination(text: string): boolean {
    // CJK 한자 (중국어 간체/번체, 일본어 한자) - U+4E00-U+9FFF, U+3400-U+4DBF
    const cjkIdeographs = /[\u4E00-\u9FFF\u3400-\u4DBF]/;
    // 히라가나/가타카나 (일본어) - U+3040-U+30FF
    const kana = /[\u3040-\u30FF]/;
    return cjkIdeographs.test(text) || kana.test(text);
  }

  /**
   * 제목과 요약을 함께 검사한다.
   * 기존에는 summaryKo만 검사해 titleKo의 중국어 오염이 그대로 게시됐다.
   */
  private isContaminated(result: { titleKo?: string; summaryKo?: string }): boolean {
    return (
      this.hasLanguageContamination(result.titleKo ?? '') ||
      this.hasLanguageContamination(result.summaryKo ?? '')
    );
  }

  /**
   * 중국어·일본어 문자를 제거하는 결정적(deterministic) 마지막 방어선.
   *
   * LLM이 한국어 단어 뒤에 중국어 동의어를 중복 출력하는 버그가 있어,
   * 오염 구간을 삭제하면 대개 자연스러운 한국어가 된다:
   *   관료机构 축소 → 관료 축소 / 대상罪名은 → 대상은 / 송금业务的 관리 → 송금 관리
   *
   * 단, 괄호 안의 한자는 한국어 표기법(반(半)지도학습, 구(舊)미국)이므로 보존한다.
   */
  private stripForeignScripts(text: string): string {
    const FOREIGN = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3040-\u30FF]+/g;
    return text
      // 괄호 그룹과 그 외 구간으로 분리: 괄호 안은 보존, 밖만 정리
      .replace(/(\([^()]*\)|（[^（）]*）)|([^()（）]+)/g, (match, paren, plain) =>
        paren ? paren : plain.replace(FOREIGN, '')
      )
      .replace(/[ \t]{2,}/g, ' ');
  }

  /** 오염 구간에서 실제 문제 문자열을 뽑아낸다 (재시도 프롬프트에 구체적으로 지적용) */
  private extractForeignRuns(text: string): string[] {
    const runs = text
      .replace(/\([^()]*\)/g, '')
      .match(/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3040-\u30FF]+/g);
    return runs ? [...new Set(runs)] : [];
  }

  /**
   * 언어 수정 재시도: 오염된 요약을 보여주고 순수 한국어로 다시 작성 요청
   */
  private async retryWithLanguageFix(
    systemPrompt: string,
    userPrompt: string,
    contaminated: SummaryResult
  ): Promise<SummaryResult | null> {
    try {
      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
          { role: 'assistant', content: JSON.stringify({ titleKo: contaminated.titleKo, summaryKo: contaminated.summaryKo }) },
          {
            role: 'user',
            content: `위 요약에 중국어/일본어 문자가 섞여 있습니다.
문제로 발견된 문자: ${this.extractForeignRuns(`${contaminated.titleKo} ${contaminated.summaryKo}`).join(', ') || '(확인 필요)'}
이 문자들은 삭제하고 전체를 자연스러운 한국어로 다시 쓰세요.
예: "관료机构 축소"는 "관료 축소"로, "대상罪名은"은 "대상은"으로 고칩니다.
한자·가나·중국어는 하나도 남기면 안 됩니다. 사실과 내용은 동일하게 유지하세요.
JSON만 반환: {"titleKo": "...", "summaryKo": "..."}`,
          },
        ],
        temperature: this.TEMPERATURE,
        max_tokens: this.MAX_TOKENS,
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) return contaminated; // 재시도 실패 시 원본 유지

      const parsed = this.extractJson(content);
      if (!parsed) return contaminated;

      const p = parsed as Record<string, unknown>;
      const newTitle = typeof p.titleKo === 'string' ? p.titleKo : contaminated.titleKo;
      const newSummary = typeof p.summaryKo === 'string' ? p.summaryKo : contaminated.summaryKo;

      // 재시도 후에도 오염되면 원본 유지
      if (this.hasLanguageContamination(newSummary)) {
        console.log('[Summarization] Retry still contaminated, keeping original');
        return contaminated;
      }

      return {
        ...contaminated,
        titleKo: this.stripTags(newTitle.slice(0, 100)),
        summaryKo: this.sanitizeSummary(newSummary),
      };
    } catch {
      return contaminated;
    }
  }

  /**
   * 로컬 모델이 잘못된 JSON을 출력하는 경우 대비한 견고한 추출
   * - 마크다운 코드펜스 제거
   * - 첫 { ~ 마지막 } 사이 추출
   * - 잘린 JSON 복구 시도
   */
  private extractJson(content: string): unknown | null {
    let text = content.trim();

    // 마크다운 코드펜스 제거
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenceMatch) text = fenceMatch[1].trim();

    // 첫 { 부터 마지막 } 까지
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace === -1) return null;

    let jsonStr = lastBrace > firstBrace
      ? text.slice(firstBrace, lastBrace + 1)
      : text.slice(firstBrace); // 잘린 경우

    // 1차 시도: 그대로 파싱
    try {
      return JSON.parse(jsonStr);
    } catch {}

    // 2차 시도: 잘린 JSON 복구 (열린 따옴표/괄호 닫기)
    try {
      const repaired = this.repairTruncatedJson(jsonStr);
      return JSON.parse(repaired);
    } catch {}

    // 3차 시도: 핵심 필드만 정규식으로 추출
    return this.extractFieldsWithRegex(jsonStr);
  }

  private repairTruncatedJson(jsonStr: string): string {
    let repaired = jsonStr;

    // 열린 따옴표 닫기 (짝수 개의 " 확인)
    const quoteCount = (repaired.match(/(?<!\\)"/g) || []).length;
    if (quoteCount % 2 === 1) repaired += '"';

    // 열린 괄호 닫기 (역순 스택)
    const stack: string[] = [];
    let inString = false;
    let escaped = false;
    for (const ch of repaired) {
      if (escaped) { escaped = false; continue; }
      if (ch === '\\') { escaped = true; continue; }
      if (ch === '"') { inString = !inString; continue; }
      if (inString) continue;
      if (ch === '{') stack.push('}');
      else if (ch === '[') stack.push(']');
      else if ((ch === '}' || ch === ']') && stack.length > 0) stack.pop();
    }
    // 문자열 내 미완성 쉼표/키 제거 후 괄호 닫기
    repaired = repaired.replace(/,\s*"?\w*\s*$/, '');
    while (stack.length > 0) repaired += stack.pop();

    return repaired;
  }

  private extractFieldsWithRegex(jsonStr: string): unknown | null {
    const getString = (key: string): string | undefined => {
      const match = jsonStr.match(new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`));
      return match?.[1];
    };
    const getArray = (key: string): string[] => {
      const match = jsonStr.match(new RegExp(`"${key}"\\s*:\\s*\\[([^\\]]*)\\]`));
      if (!match) return [];
      return [...match[1].matchAll(/"((?:[^"\\\\]|\\\\.)*)"/g)].map(m => m[1]);
    };

    const titleKo = getString('titleKo');
    const summaryKo = getString('summaryKo');
    if (!titleKo || !summaryKo) return null;

    return {
      titleKo,
      titleEn: getString('titleEn'),
      summaryKo,
      summaryEn: getString('summaryEn'),
      category: getString('category') || 'TODAY',
      tags: getArray('tags'),
      keyFacts: [],
    };
  }

  private buildSourcesText(cluster: Cluster): string {
    return cluster.items
      .map((item, i) => `[${i}] ${item.title || ''}\n${item.content}\n---`)
      .join('\n');
  }

  // ==========================================================================
  // 관점별 기자 페르소나 (차별화 핵심: 한 스토리 → 3개 관점)
  // ==========================================================================

  /**
   * 중립 기자 프롬프트 (기본) - 정치적 쟁점 감지 포함
   */
  private buildSystemPrompt(): string {
    return `당신은 정치, 경제, 사회, 국제, 문화, 스포츠, 과학기술을 다루는 한국어 종합 뉴스 기자입니다. 수집된 소스 자료를 바탕으로 한국 독자를 위한 간결하고 정확한 뉴스 요약을 작성하세요.

규칙:
1. 제목: 핵심 내용을 한 줄로, 클릭베이트 없이, 60자 이내
2. 요약: 3-5문장, 사실 위주, 수치/날짜/이름/회사명 반드시 명시. 반드시 2-3개의 짧은 문단(<p>...</p>)으로 나누고, 각 문단은 1-2문장으로 간결하게 작성하며 핵심 수치·키워드는 <strong>으로 강조하세요
3. 출처 번호 금지: 본문에 [0], [1] 같은 출처 번호를 넣지 마세요 (출처는 하단에 별도 표시됨)
4. 카테고리: TODAY/YOUTUBE/FEATURES/MARKETS/OTHER/BREAKING/INSIGHTS/AI_ML/SEMICONDUCTOR/ROBOTICS/STARTUP/BIGTECH/SECURITY/BIO_HEALTH/FINTECH/GAMING/POLICY/SPACE/ENERGY/QUANTUM/DEVELOPER/GENERAL_TECH/SCIENCE/BUSINESS/STARTUP/GENERAL/SEMICONDUCTOR/ROBOTICS/AI_ML/BIGTECH/SECURITY/POLICY/SPACE/ENERGY/QUANTUM/DEVELOPER/BIO_HEALTH/FINTECH/GAMING/POLICY/QUANTUM 중 하나
5. 태그: 핵심 키워드 3-5개 (영문/한글 혼용 가능)
6. 편향 금지: 특정 기업/인물 찬양/비방 금지, 중립적 어조
7. 순수 한국어만 사용 (외국어 금지)${this.ANTI_CONTAMINATION_RULE}
8. 출력: JSON만 반환, 마크다운 금지
9. politicalAngle 판단: 이 뉴스가 사회적 쟁점(규제, 노동, 기업 책임, 국가 경쟁력, 형평성 등)을 담고 있으면 true
10. controversyPoints: 쟁점이 있다면 양측의 핵심 입장/논점을 2-4개 정리

출력 형식:
{
  "titleKo": "한국어 제목",
  "titleEn": "English Title (optional)",
  "summaryKo": "한국어 요약 (HTML 허용: <p>, <strong>, <a>)",
  "summaryEn": "English summary (optional)",
  "category": "TODAY",
  "tags": ["태그1", "태그2", "태그3"],
  "keyFacts": [{"fact": "핵심 사실", "sourceIndex": 0}],
  "politicalAngle": false,
  "controversyPoints": []
}`;
  }

  /**
   * 관점별 기자 프롬프트 생성
   * 핵심: 사실은 중립 요약과 동일하게 유지하되, 강조점/해석 프레임만 다르게
   */
  private buildPerspectivePrompt(perspective: Perspective): string {
    const baseRules = `
공통 규칙 (모든 관점):
- 제공된 사실만 사용. 절대 사실을 조작하거나 과장하지 말 것
- 본문에 [0], [1] 같은 출처 번호를 넣지 마세요 (출처는 하단에 별도 표시됨)
- 불확실한 내용은 "~할 것으로 보인다" 등 헤지 표현 사용
- 순수 한국어만 사용${this.ANTI_CONTAMINATION_RULE}
- 출력: JSON만 반환 (titleKo, summaryKo, tags만)
- summaryKo는 반드시 2~3개의 짧은 문단(<p>...</p>)으로 나누고, 각 문단은 1~2문장으로 간결하게 작성하며 핵심 수치·키워드는 <strong>으로 강조하세요
- 분량: 3-5문장`;

    switch (perspective) {
      case 'PROGRESSIVE':
        return `당신은 진보 성향의 한국 종합 뉴스 기자입니다. 같은 사건을 진보적 관점에서 보도합니다.

진보적 관점의 강조점:
- 원문이 다룬 쟁점 중 형평성, 노동, 공공성, 시민의 권리와 관련된 사실을 살핀다.
- 관련 없는 기술이나 정치 쟁점을 덧붙이지 않는다.
하지만 근거 없는 비방은 금지.사실 기반 비판만.${baseRules}`;

      case 'CONSERVATIVE':
        return `당신은 보수 성향의 한국 종합 뉴스 기자입니다. 같은 사건을 보수적 관점에서 보도합니다.

보수적 관점의 강조점:
- 원문이 다룬 쟁점 중 개인의 자유, 재정 부담, 안정성, 안보와 관련된 사실을 살핀다.
- 관련 없는 기술이나 정치 쟁점을 덧붙이지 않는다.
하지만 근거 없는 옹호는 금지.사실 기반 분석만.${baseRules}`;

      default: // NEUTRAL
        return `당신은 중립 기자입니다. 사실만 전달하세요.${baseRules}`;
    }
  }

  /**
   * 관점별 요약 생성 (중립 요약을 사실 컨텍스트로 사용)
   */
  async summarizeFromPerspective(
    cluster: Cluster,
    perspective: Perspective,
    neutralSummary: SummaryResult
  ): Promise<SummaryResult | null> {
    if (!maySummarize(cluster.items)) return null;
    if (perspective === 'NEUTRAL') return this.summarizeCluster(cluster);

    const sourcesText = this.buildSourcesText(cluster);

    const systemPrompt = this.buildPerspectivePrompt(perspective);
    const userPrompt = `다음 소스 자료와 중립 기사의 요약을 참고하여, ${perspective === 'PROGRESSIVE' ? '진보적' : '보수적'} 관점에서 같은 사건을 보도하세요.

【중립 기사 요약 (사실 기준)】
제목: ${neutralSummary.titleKo}
요약: ${neutralSummary.summaryKo.replace(/<[^>]+>/g, '')}
쟁점: ${(neutralSummary.controversyPoints || []).join(' / ') || '없음'}

【소스 자료】
${sourcesText}`;

    try {
      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: this.TEMPERATURE,
        max_tokens: this.MAX_TOKENS,
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) return null;

      const parsed = this.extractJson(content);
      if (!parsed) {
        console.error(`[Summarization:${perspective}] JSON extraction failed`);
        return null;
      }

      let validated = this.validateAndSanitize(parsed);
      if (!validated) return null;

      // 언어 오염 감지 → 재시도 (관점 버전)
      if (this.isContaminated(validated)) {
        console.log(`[Summarization:${perspective}] Language contamination detected, retrying...`);
        const fixed = await this.retryWithLanguageFix(systemPrompt, userPrompt, validated);
        if (fixed) validated = fixed;
      }

      // 관점 버전은 카테고리를 중립과 동일하게 유지
      validated.category = neutralSummary.category;
      return validated;
    } catch (error) {
      console.error(`[Summarization:${perspective}] Failed:`, error);
      return null;
    }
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

    // 카테고리 검증 (잘못된 값이면 TODAY로 폴백)
    const validCategories = ['TODAY', 'YOUTUBE', 'FEATURES', 'MARKETS', 'OTHER', 'BREAKING', 'INSIGHTS', 'AI_ML', 'SEMICONDUCTOR', 'ROBOTICS', 'STARTUP', 'BIGTECH', 'SECURITY', 'BIO_HEALTH', 'FINTECH', 'GAMING', 'POLICY', 'SPACE', 'ENERGY', 'QUANTUM', 'DEVELOPER', 'GENERAL_TECH', 'SCIENCE', 'BUSINESS', 'STARTUP', 'GENERAL', 'SEMICONDUCTOR', 'ROBOTICS', 'AI_ML', 'BIGTECH', 'SECURITY', 'POLICY', 'SPACE', 'ENERGY', 'QUANTUM', 'DEVELOPER', 'BIO_HEALTH', 'FINTECH', 'GAMING', 'POLICY', 'QUANTUM'];
    const category = validCategories.includes(String(p.category)) ? String(p.category) : 'TODAY';

    return {
      // 제목/태그는 plain text이므로 태그 제거만 (React가 자동 이스케이프)
      titleKo: this.stripTags(p.titleKo.slice(0, 100)),
      titleEn: p.titleEn ? this.stripTags(String(p.titleEn).slice(0, 100)) : undefined,
      summaryKo: this.sanitizeSummary(p.summaryKo),
      summaryEn: p.summaryEn ? this.sanitizeSummary(String(p.summaryEn)) : undefined,
      category: category as SummaryResult['category'],
      tags: p.tags.slice(0, 5).map(t => this.stripTags(String(t))),
      keyFacts: Array.isArray(p.keyFacts)
        ? p.keyFacts
            .filter(f => f && typeof f.fact === 'string' && typeof f.sourceIndex === 'number')
            .map(f => ({ fact: sanitizeHtml(f.fact), sourceIndex: f.sourceIndex }))
        : [],
      // 정치적 쟁점 감지 (중립 요약에서만 의미)
      politicalAngle: p.politicalAngle === true,
      controversyPoints: Array.isArray(p.controversyPoints)
        ? p.controversyPoints.filter(cp => typeof cp === 'string').slice(0, 4).map(cp => this.stripTags(cp))
        : [],
    };
  }

  /** HTML 태그 제거 (plain text 필드용) */
  private stripTags(text: string): string {
    return this.stripForeignScripts(text.replace(/<[^>]*>/g, '').trim());
  }

  private sanitizeSummary(html: string): string {
    // 허용된 태그만 통과: p, strong, em, a, br + 본문 출처 번호([0], [1]) 제거
    // 모든 텍스트 필드의 관문이므로 외국 문자 제거도 여기서 함께 수행한다.
    return this.stripForeignScripts(
      html
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
        .replace(/on\w+="[^"]*"/gi, '')
        .replace(/on\w+='[^']*'/gi, '')
        .replace(/javascript:/gi, '')
        .replace(/\s*\[\d+\]/g, '')
    );
  }
}