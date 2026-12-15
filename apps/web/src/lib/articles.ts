// =============================================================================
// AI News Daily - Article Data Fetching (Client/Server)
// =============================================================================

import { ArticleSummary, Category, ArticleStatus } from '@ai-news/shared/types';
import { CATEGORY_CONFIGS } from '@ai-news/shared/types';

// Mock data for development - replace with actual API calls
const MOCK_ARTICLES: ArticleSummary[] = [
  {
    id: '1',
    slug: '2026-12-15/1',
    date: new Date('2026-12-15'),
    sequence: 1,
    titleKo: '오픈AI, 맥 화면 실시간으로 보며 말로 조작하는 \'스카이다이브\' 챗GPT·코덱스 출시',
    titleEn: 'OpenAI Launches Skydive: Real-time Mac Control via Voice in ChatGPT/Codex',
    summaryKo: '<p>오픈AI가 14일(현지시간) macOS용 챗GPT·코덱스 데스크톱 앱에서 화면을 실시간으로 보며 마우스와 키보드를 직접 조작하는 새 인터페이스 \'스카이다이브(Skydive)\'를 공개했다. 이전처럼 스크린샷을 찍고 기다리는 루프 대신 데스크톱 화면 전체를 라이브 영상으로 스트리밍하고 목소리를 오디오 토큰으로 바로 넘겨, 사용자가 말을 다 끝내기도 전에 클릭과 입력을 시작한다.</p>',
    summaryEn: '<p>OpenAI unveiled <strong>Skydive</strong> on Dec 14 — a new interface for ChatGPT and Codex on macOS that streams the desktop as live video and processes voice as audio tokens, enabling control before the user finishes speaking.</p>',
    category: 'TODAY',
    tags: ['OpenAI', 'Skydive', 'Mac', 'Computer Use', 'ChatGPT', 'Codex'],
    sourceType: 'X',
    primarySourceUrl: 'https://x.com/OpenAI/status/2132557293476823050',
    primarySourcePlatform: 'X',
    primarySourceAuthor: 'OpenAI',
    primarySourceAuthorUrl: 'https://x.com/OpenAI',
    engagementLikes: 44304,
    engagementRetweets: 2855,
    engagementViews: 2800000,
    engagementComments: 1200,
    sentimentScore: 0.72,
    status: ArticleStatus.PUBLISHED,
    ogImageUrl: 'https://pbs.twimg.com/media/Gxyz123.jpg',
    publishedAt: new Date('2026-12-14T22:47:12Z'),
    updatedAt: new Date('2026-12-14T22:47:12Z'),
    sources: [
      { url: 'https://x.com/OpenAI/status/2132557293476823050', platform: 'X', author: 'OpenAI', authorUrl: 'https://x.com/OpenAI', title: 'Introducing Skydive', publishedAt: new Date('2026-12-14T22:00:00Z'), engagement: { likes: 44304, retweets: 2855, views: 2800000, comments: 1200 }, language: 'en' },
    ],
    reactions: [
      { author: 'Mark Gurman', authorHandle: 'markgurman', authorUrl: 'https://x.com/markgurman', text: 'I\'m playing with Skydive, the new OpenAI feature for controlling your Mac with your voice. It\'s genuinely impressive — the latency is barely perceptible.', likes: 2900, publishedAt: new Date('2026-12-14T22:35:00Z'), sourceUrl: 'https://x.com/markgurman/status/2132584745385251142' },
    ],
    relatedArticles: [
      { title: 'Meet Skydive', url: 'https://openai.com/skydive', source: 'OpenAI', type: 'official' },
      { title: 'Skydive in ChatGPT and Codex Docs', url: 'https://platform.openai.com/docs/skydive', source: 'OpenAI Docs', type: 'docs' },
    ],
  },
  {
    id: '2',
    slug: '2026-12-15/2',
    date: new Date('2026-12-15'),
    sequence: 2,
    titleKo: '딥시크 \'V4.1-Flash-1214\'에 좋아요 4만 개 쏟아졌다 — 12GB GPU 로컬 무검열 구동부터 \'3D는 기대 이하\' 혹평까지',
    titleEn: 'DeepSeek V4.1-Flash-1214 Gets 40K Likes — 12GB GPU Local Uncensored Run to 3D Criticism',
    summaryKo: '<p>키노트도 대기자 명단도 없이 모델 하나 던져놓고 X에서 좋아요 4만 900개를 넘겼다. 딥시크가 MIT 오픈소스로 공개한 \'DeepSeek-V4.1-Flash-1214\'를 두고 밤사이 개발자 타임라인이 쉴 새 없이 벤치마크를 돌려댔다.</p>',
    summaryEn: '<p>DeepSeek dropped <strong>V4.1-Flash-1214</strong> without keynote or waitlist, racking up 40K+ likes on X overnight. 1M context, 384K max output, same API pricing. Key improvements: parallel tool calling and enhanced Computer Use.</p>',
    category: 'TODAY',
    tags: ['DeepSeek', 'V4.1-Flash', 'Open Source', 'Local LLM', 'Benchmark'],
    sourceType: 'X',
    primarySourceUrl: 'https://x.com/deepseek_ai/status/2132452693746864478',
    primarySourcePlatform: 'X',
    primarySourceAuthor: 'deepseek_ai',
    primarySourceAuthorUrl: 'https://x.com/deepseek_ai',
    engagementLikes: 40900,
    engagementRetweets: 8500,
    engagementViews: 1800000,
    engagementComments: 2100,
    sentimentScore: 0.65,
    status: ArticleStatus.PUBLISHED,
    ogImageUrl: 'https://pbs.twimg.com/media/Gxyz456.jpg',
    publishedAt: new Date('2026-12-14T22:47:12Z'),
    updatedAt: new Date('2026-12-14T22:47:12Z'),
    sources: [
      { url: 'https://x.com/deepseek_ai/status/2132452693746864478', platform: 'X', author: 'deepseek_ai', authorUrl: 'https://x.com/deepseek_ai', title: 'DeepSeek-V4.1-Flash-1214 Release', publishedAt: new Date('2026-12-14T20:00:00Z'), engagement: { likes: 40900, retweets: 8500, views: 1800000, comments: 2100 }, language: 'en' },
    ],
    reactions: [
      { author: 'Sebastian Raschka', authorHandle: 'rasbt', authorUrl: 'https://x.com/rasbt', text: 'Architecture unchanged but V4.2-level performance leap. DeepSeek is too humble — other companies would have sold this as V4.2.', likes: 5200, publishedAt: new Date('2026-12-14T21:00:00Z'), sourceUrl: 'https://x.com/rasbt/status/2132515811189305347' },
    ],
    relatedArticles: [
      { title: 'DeepSeek API Docs', url: 'https://api-docs.deepseek.com', source: 'DeepSeek', type: 'docs' },
    ],
  },
  {
    id: '3',
    slug: '2026-12-15/3',
    date: new Date('2026-12-15'),
    sequence: 3,
    titleKo: '"커스텀 위젯 앱들 다 끝났다"…클로드, 말만 하면 아이폰·안드로이드 홈 화면 위젯 직접 짜준다',
    titleEn: '"Custom Widget Apps Are Done" — Claude Now Builds iOS/Android Home Screen Widgets from Prompts',
    summaryKo: '<p>"이걸 기획한 앤트로픽 직원은 천재다. 커스터마이징 위젯 앱들은 이제 다 끝났다." 디자이너 올리우르(@UltraLinx)가 남긴 글이 좋아요 2,722개를 넘긴 가운데, 클로드 공식 발표 트윗은 좋아요 4만 6,000개를 돌파했다.</p>',
    summaryEn: '<p>Anthropic launched <strong>Claude Widgets</strong> beta for iOS 26.4+ and Android 12+ (Pro/Max/Ultra plans). Describe any widget — meeting brief, launch countdown, scoreboard — and Claude builds it for your home screen.</p>',
    category: 'YOUTUBE',
    tags: ['Claude', 'Anthropic', 'Widgets', 'iOS', 'Android', 'Mobile'],
    sourceType: 'YOUTUBE',
    primarySourceUrl: 'https://youtube.com/watch?v=claude-widgets-demo',
    primarySourcePlatform: 'YOUTUBE',
    primarySourceAuthor: 'Anthropic',
    primarySourceAuthorUrl: 'https://youtube.com/@AnthropicAI',
    engagementLikes: 46000,
    engagementRetweets: 0,
    engagementViews: 520000,
    engagementComments: 3400,
    sentimentScore: 0.88,
    status: ArticleStatus.PUBLISHED,
    ogImageUrl: 'https://i.ytimg.com/vi/claude-widgets/maxresdefault.jpg',
    publishedAt: new Date('2026-12-14T22:47:12Z'),
    updatedAt: new Date('2026-12-14T22:47:12Z'),
    sources: [
      { url: 'https://x.com/claudeai/status/2132534213522149429', platform: 'X', author: 'claudeai', authorUrl: 'https://x.com/claudeai', title: 'Claude Widgets Beta Launch', publishedAt: new Date('2026-12-14T21:00:00Z'), engagement: { likes: 46000, retweets: 8900, views: 2100000, comments: 3400 }, language: 'en' },
    ],
    reactions: [],
    relatedArticles: [
      { title: 'Claude Widgets Documentation', url: 'https://docs.anthropic.com/claude/widgets', source: 'Anthropic Docs', type: 'docs' },
    ],
  },
  {
    id: '4',
    slug: '2026-12-15/4',
    date: new Date('2026-12-15'),
    sequence: 4,
    titleKo: '구글은 한국에 무료 \'제미나이 에이전트\' 풀고, 오픈AI는 챗GPT \'Chat·Work\' 합쳤다 — 한 스레드 에이전트 전면전',
    titleEn: 'Google Launches Free Gemini Agent in Korea; OpenAI Merges ChatGPT Chat & Work Tabs',
    summaryKo: '<p>질문마다 새 창을 열고 모드를 고르던 AI 앱 풍경이 하룻밤 새 동시에 바뀌었다. 구글은 한국·미국·캐나다·호주 등 4개국에 무료 \'제미나이 에이전트\'를 출시했고, 같은 날 오픈AI는 챗GPT에서 나뉘어 있던 \'Chat\'과 \'Work\' 탭을 하나로 합쳤다.</p>',
    summaryEn: '<p>Google launched free <strong>Gemini Agent</strong> in Korea, US, Canada, Australia. OpenAI merged ChatGPT Chat & Work tabs into a single thread. Both enable continuous conversation from casual Q&A to background tasks.</p>',
    category: 'MARKETS',
    tags: ['Google', 'Gemini', 'Agent', 'Korea', 'OpenAI', 'ChatGPT', 'Market'],
    sourceType: 'X',
    primarySourceUrl: 'https://x.com/GeminiApp/status/2132521556450701476',
    primarySourcePlatform: 'X',
    primarySourceAuthor: 'GeminiApp',
    primarySourceAuthorUrl: 'https://x.com/GeminiApp',
    engagementLikes: 14817,
    engagementRetweets: 3200,
    engagementViews: 890000,
    engagementComments: 1500,
    sentimentScore: 0.55,
    status: ArticleStatus.PUBLISHED,
    ogImageUrl: 'https://pbs.twimg.com/media/Gxyz789.jpg',
    publishedAt: new Date('2026-12-14T22:47:12Z'),
    updatedAt: new Date('2026-12-14T22:47:12Z'),
    sources: [
      { url: 'https://x.com/GeminiApp/status/2132521556450701476', platform: 'X', author: 'GeminiApp', authorUrl: 'https://x.com/GeminiApp', title: 'Gemini Agent Korea Launch', publishedAt: new Date('2026-12-14T20:30:00Z'), engagement: { likes: 14817, retweets: 3200, views: 890000, comments: 1500 }, language: 'ko' },
    ],
    reactions: [],
    relatedArticles: [
      { title: 'Gemini Agent Blog Post', url: 'https://blog.google/products/gemini/gemini-agent/', source: 'Google Blog', type: 'official' },
    ],
  },
  {
    id: '5',
    slug: '2026-12-15/5',
    date: new Date('2026-12-15'),
    sequence: 5,
    titleKo: '"멘탈 약하면 절대 하지 마라"…AI가 내 인생을 뼈아프게 등급 매기는 프롬프트, 조회수 1,030만 회 돌파',
    titleEn: '"Don\'t Do This If Mentally Fragile" — AI Life Grading Prompt Hits 10.3M Views',
    summaryKo: '<p>"상처에 소금을 핀포인트로 뿌리는 수준이다." 오랜 대화 기록을 간직한 챗GPT나 클로드에게 위로도 칭찬도 빼고 내 인생의 현재 위치와 자기기만 패턴을 있는 그대로 평가해 달라고 시키는 실험이 X에서 폭발적인 밈으로 번졌다.</p>',
    summaryEn: '<p>User @xibi_ovo\'s prompt asking ChatGPT/Claude to "brutally grade my life without mercy" went viral: 10.3M views, 19.6K likes in 24 hours. "Mentally fragile? Don\'t try this."</p>',
    category: 'OTHER',
    tags: ['Viral', 'Prompt Engineering', 'Psychology', 'X/Twitter', 'Meme'],
    sourceType: 'X',
    primarySourceUrl: 'https://x.com/xibi_ovo/status/2132261379663180276',
    primarySourcePlatform: 'X',
    primarySourceAuthor: 'xibi_ovo',
    primarySourceAuthorUrl: 'https://x.com/xibi_ovo',
    engagementLikes: 19684,
    engagementRetweets: 4200,
    engagementViews: 10300000,
    engagementComments: 8500,
    sentimentScore: 0.15,
    status: ArticleStatus.PUBLISHED,
    ogImageUrl: 'https://pbs.twimg.com/media/Gxyz000.jpg',
    publishedAt: new Date('2026-12-14T22:47:12Z'),
    updatedAt: new Date('2026-12-14T22:47:12Z'),
    sources: [
      { url: 'https://x.com/xibi_ovo/status/2132261379663180276', platform: 'X', author: 'xibi_ovo', authorUrl: 'https://x.com/xibi_ovo', title: 'Life Grading Prompt', publishedAt: new Date('2026-12-13T15:00:00Z'), engagement: { likes: 19684, retweets: 4200, views: 10300000, comments: 8500 }, language: 'ko' },
    ],
    reactions: [],
    relatedArticles: [
      { title: 'Jungian Shadow Theory Follow-up Prompt', url: 'https://x.com/JJBondBuilds/status/2132360821971853368', source: 'X', type: 'analysis' },
    ],
  },
];

// Server-side data fetching functions
export async function getArticlesByCategory(category: Category, locale: 'ko' | 'en', date: Date): Promise<ArticleSummary[]> {
  // In production, this would query the database
  // For now, filter mock data
  return MOCK_ARTICLES.filter(a => a.category === category);
}

export async function getArticleBySlug(locale: 'ko' | 'en', date: string, sequence: number): Promise<ArticleSummary | null> {
  const slug = `${date}/${sequence}`;
  return MOCK_ARTICLES.find(a => a.slug === slug) || null;
}

export async function getSameDayArticles(locale: 'ko' | 'en', date: string, sequence: number): Promise<ArticleSummary[]> {
  return MOCK_ARTICLES.filter(a => a.date.toISOString().split('T')[0] === date && a.sequence !== sequence).slice(0, 5);
}

export async function getPrevNextArticles(locale: 'ko' | 'en', date: string, sequence: number): Promise<{ prev: ArticleSummary | undefined; next: ArticleSummary | undefined }> {
  const sameDay = MOCK_ARTICLES.filter(a => a.date.toISOString().split('T')[0] === date).sort((a, b) => a.sequence - b.sequence);
  const currentIndex = sameDay.findIndex(a => a.sequence === sequence);
  return {
    prev: currentIndex > 0 ? sameDay[currentIndex - 1] : undefined,
    next: currentIndex < sameDay.length - 1 ? sameDay[currentIndex + 1] : undefined,
  };
}

export async function getAllCategories(): Promise<Category[]> {
  return Object.keys(CATEGORY_CONFIGS) as Category[];
}

export function getCategoryConfig(category: Category) {
  return CATEGORY_CONFIGS[category];
}