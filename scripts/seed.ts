// =============================================================================
// AI News Daily - Database Seed Script (Fixed)
// =============================================================================

import { PrismaClient, Category, SourcePlatform, ArticleStatus, SubscriptionFrequency, SubscriptionStatus, JobStatus } from '@prisma/client';
import { deterministicHash } from '../packages/shared/src/utils/encryption';

const prisma = new PrismaClient();

function mapSource(source: any) {
  return {
    url: source.url,
    platform: source.platform,
    author: source.author,
    authorUrl: source.authorUrl,
    title: source.title,
    publishedAt: source.publishedAt,
    engagementLikes: source.engagement?.likes || 0,
    engagementRetweets: source.engagement?.retweets || 0,
    engagementReplies: source.engagement?.comments || 0,
    engagementViews: source.engagement?.views || 0,
    language: source.language || 'ko',
  };
}

async function main() {
  console.log('🌱 Seeding database...');

  // Clean existing data (development only)
  if (process.env.NODE_ENV !== 'production') {
    await prisma.distributionLog.deleteMany();
    await prisma.emailLog.deleteMany();
    await prisma.subscriber.deleteMany();
    await prisma.processingLog.deleteMany();
    await prisma.collectionLog.deleteMany();
    await prisma.jobRun.deleteMany();
    await prisma.sameDayArticle.deleteMany();
    await prisma.relatedArticle.deleteMany();
    await prisma.articleReaction.deleteMany();
    await prisma.articleSource.deleteMany();
    await prisma.article.deleteMany();
    await prisma.systemConfig.deleteMany();
    await prisma.apiKey.deleteMany();
    await prisma.auditLog.deleteMany();
    console.log('  Cleared existing data');
  }

  // 1. System Config
  const configs = [
    { key: 'app.name', value: { value: 'AI News Daily' }, description: 'Application name' },
    { key: 'app.url', value: { value: 'https://ailetter.ai.kr' }, description: 'Application URL' },
    { key: 'publishing.daily_time', value: { value: '07:00', timezone: 'Asia/Seoul' }, description: 'Daily edition publishing time' },
    { key: 'publishing.breaking_threshold', value: { likes: 5000, retweets: 1000 }, description: 'Breaking news threshold' },
    { key: 'collection.x.min_likes', value: { value: 100 }, description: 'Minimum likes for X collection' },
    { key: 'collection.x.min_retweets', value: { value: 10 }, description: 'Minimum retweets for X collection' },
    { key: 'collection.youtube.min_views', value: { value: 10000 }, description: 'Minimum views for YouTube collection' },
    { key: 'llm.summarize_model', value: { value: 'gpt-4o-mini' }, description: 'LLM model for summarization' },
    { key: 'llm.max_tokens', value: { value: 2000 }, description: 'Max tokens for LLM response' },
    { key: 'llm.temperature', value: { value: 0.3 }, description: 'LLM temperature' },
    { key: 'features.breaking_enabled', value: { value: true }, description: 'Enable breaking news' },
    { key: 'features.insights_enabled', value: { value: false }, description: 'Enable insights section' },
    { key: 'features.chrome_ext_enabled', value: { value: false }, description: 'Enable Chrome extension' },
  ];

  for (const config of configs) {
    await prisma.systemConfig.upsert({
      where: { key: config.key },
      update: { value: config.value, description: config.description },
      create: config,
    });
  }
  console.log('  ✓ System configs');

  // 2. Sample Articles (for UI development)
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const sampleArticles = [
    {
      date: today,
      sequence: 1,
      slug: '2026-12-15/1',
      titleKo: '오픈AI, 맥 화면 실시간으로 보며 말로 조작하는 \'스카이다이브\' 챗GPT·코덱스 출시',
      titleEn: 'OpenAI Launches Skydive: Real-time Mac Control via Voice in ChatGPT/Codex',
      summaryKo: '<p>오픈AI가 14일(현지시간) macOS용 챗GPT·코덱스 데스크톱 앱에서 화면을 실시간으로 보며 마우스와 키보드를 직접 조작하는 새 인터페이스 \'스카이다이브(Skydive)\'를 공개했다. 이전처럼 스크린샷을 찍고 기다리는 루프 대신 데스크톱 화면 전체를 라이브 영상으로 스트리밍하고 목소리를 오디오 토큰으로 바로 넘겨, 사용자가 말을 다 끝내기도 전에 클릭과 입력을 시작한다.</p><p>기본 등급은 기존 GPT-6.1 Terra 컴퓨터 사용 기능보다 반응 속도가 17배, 최고속(Fastest) 등급은 26배 빠르고, OSWorld 2.1 작업 시간도 평균 11분에서 2분 안팎으로 줄였다(사람 중앙값 1.6시간).</p>',
      summaryEn: '<p>OpenAI unveiled <strong>Skydive</strong> on Dec 14 — a new interface for ChatGPT and Codex on macOS that streams the desktop as live video and processes voice as audio tokens, enabling control before the user finishes speaking.</p><p>Base tier is 17× faster than GPT-6.1 Terra; Fastest tier is 26× faster. OSWorld 2.1 task time dropped from ~11 min to ~2 min (human median: 1.6 hours).</p>',
      category: Category.TODAY,
      tags: ['OpenAI', 'Skydive', 'Mac', 'Computer Use', 'ChatGPT', 'Codex'],
      sourceType: SourcePlatform.X,
      primarySourceUrl: 'https://x.com/OpenAI/status/2132557293476823050',
      primarySourcePlatform: SourcePlatform.X,
      primarySourceAuthor: 'OpenAI',
      primarySourceAuthorUrl: 'https://x.com/OpenAI',
      engagementLikes: 44304,
      engagementRetweets: 2855,
      engagementViews: 2800000,
      engagementComments: 1200,
      sentimentScore: 0.72,
      status: ArticleStatus.PUBLISHED,
      publishedAt: new Date('2026-12-14T22:47:12Z'),
      generatedBy: 'agent-v1.0.0',
      promptVersion: 'summarize-v3',
      factCheckRequired: true,
      humanReviewed: false,
      sources: [
        { url: 'https://x.com/OpenAI/status/2132557293476823050', platform: SourcePlatform.X, author: 'OpenAI', authorUrl: 'https://x.com/OpenAI', title: 'Introducing Skydive', publishedAt: new Date('2026-12-14T22:00:00Z'), engagement: { likes: 44304, retweets: 2855, views: 2800000, comments: 1200 }, language: 'en' },
        { url: 'https://x.com/markgurman/status/2132584745385251142', platform: SourcePlatform.X, author: 'markgurman', authorUrl: 'https://x.com/markgurman', title: 'Hands-on with Skydive', publishedAt: new Date('2026-12-14T22:30:00Z'), engagement: { likes: 2900, retweets: 400, views: 150000, comments: 200 }, language: 'en' },
      ],
      reactions: [
        { author: 'Mark Gurman', authorHandle: 'markgurman', authorUrl: 'https://x.com/markgurman', text: 'I\'m playing with Skydive, the new OpenAI feature for controlling your Mac with your voice. It\'s genuinely impressive — the latency is barely perceptible.', likes: 2900, publishedAt: new Date('2026-12-14T22:35:00Z'), sourceUrl: 'https://x.com/markgurman/status/2132584745385251142' },
        { author: 'Amrit', authorHandle: 'amritwt', authorUrl: 'https://x.com/amritwt', text: 'Holy shit. This is the best tech demo I have seen in a long time. OpenAI won a huge W today.', likes: 3300, publishedAt: new Date('2026-12-14T22:40:00Z'), sourceUrl: 'https://x.com/amritwt/status/2132557185964212726' },
      ],
      relatedArticles: [
        { title: 'Meet Skydive', url: 'https://openai.com/skydive', source: 'OpenAI', type: 'official' },
        { title: 'Skydive in ChatGPT and Codex Docs', url: 'https://platform.openai.com/docs/skydive', source: 'OpenAI Docs', type: 'docs' },
        { title: 'Introducing Skydive in ChatGPT (Demo Livestream)', url: 'https://youtube.com/watch?v=skydive-demo', source: 'YouTube', type: 'demo' },
      ],
    },
    {
      date: today,
      sequence: 2,
      slug: '2026-12-15/2',
      titleKo: '딥시크 \'V4.1-Flash-1214\'에 좋아요 4만 개 쏟아졌다 — 12GB GPU 로컬 무검열 구동부터 \'3D는 기대 이하\' 혹평까지',
      titleEn: 'DeepSeek V4.1-Flash-1214 Gets 40K Likes — 12GB GPU Local Uncensored Run to 3D Criticism',
      summaryKo: '<p>키노트도 대기자 명단도 없이 모델 하나 던져놓고 X에서 좋아요 4만 900개를 넘겼다. 딥시크가 MIT 오픈소스로 공개한 \'DeepSeek-V4.1-Flash-1214\'를 두고 밤사이 개발자 타임라인이 쉴 새 없이 벤치마크를 돌려댔다.</p><p>공식 모델 카드 기준 100만 컨텍스트·최대 384K 출력을 지원하며 API 단가(오프피크 100만 토큰 입력 0.15달러·캐시 히트 0.003달러·출력 0.60달러)는 그대로다. 핵심은 병렬 도구 호출과 컴퓨터 제어(Computer Use) 강화다.</p>',
      summaryEn: '<p>DeepSeek dropped <strong>V4.1-Flash-1214</strong> without keynote or waitlist, racking up 40K+ likes on X overnight. 1M context, 384K max output, same API pricing. Key improvements: parallel tool calling and enhanced Computer Use.</p>',
      category: Category.TODAY,
      tags: ['DeepSeek', 'V4.1-Flash', 'Open Source', 'Local LLM', 'Benchmark'],
      sourceType: SourcePlatform.X,
      primarySourceUrl: 'https://x.com/deepseek_ai/status/2132452693746864478',
      primarySourcePlatform: SourcePlatform.X,
      primarySourceAuthor: 'deepseek_ai',
      primarySourceAuthorUrl: 'https://x.com/deepseek_ai',
      engagementLikes: 40900,
      engagementRetweets: 8500,
      engagementViews: 1800000,
      engagementComments: 2100,
      sentimentScore: 0.65,
      status: ArticleStatus.PUBLISHED,
      publishedAt: new Date('2026-12-14T22:47:12Z'),
      generatedBy: 'agent-v1.0.0',
      promptVersion: 'summarize-v3',
      factCheckRequired: true,
      humanReviewed: false,
      sources: [
        { url: 'https://x.com/deepseek_ai/status/2132452693746864478', platform: SourcePlatform.X, author: 'deepseek_ai', authorUrl: 'https://x.com/deepseek_ai', title: 'DeepSeek-V4.1-Flash-1214 Release', publishedAt: new Date('2026-12-14T20:00:00Z'), engagement: { likes: 40900, retweets: 8500, views: 1800000, comments: 2100 }, language: 'en' },
      ],
      reactions: [
        { author: 'Sebastian Raschka', authorHandle: 'rasbt', authorUrl: 'https://x.com/rasbt', text: 'Architecture unchanged but V4.2-level performance leap. DeepSeek is too humble — other companies would have sold this as V4.2.', likes: 5200, publishedAt: new Date('2026-12-14T21:00:00Z'), sourceUrl: 'https://x.com/rasbt/status/2132515811189305347' },
      ],
      relatedArticles: [
        { title: 'DeepSeek API Docs', url: 'https://api-docs.deepseek.com', source: 'DeepSeek', type: 'docs' },
        { title: 'OpenCode Integrates DeepSeek V4.1', url: 'https://opencode.ai/blog/deepseek-v41', source: 'OpenCode', type: 'analysis' },
      ],
    },
    {
      date: today,
      sequence: 3,
      slug: '2026-12-15/3',
      titleKo: '"커스텀 위젯 앱들 다 끝났다"…클로드, 말만 하면 아이폰·안드로이드 홈 화면 위젯 직접 짜준다',
      titleEn: '"Custom Widget Apps Are Done" — Claude Now Builds iOS/Android Home Screen Widgets from Prompts',
      summaryKo: '<p>"이걸 기획한 앤트로픽 직원은 천재다. 커스터마이징 위젯 앱들은 이제 다 끝났다." 디자이너 올리우르(@UltraLinx)가 남긴 글이 좋아요 2,722개를 넘긴 가운데, 클로드 공식 발표 트윗은 좋아요 4만 6,000개를 돌파했다.</p><p>앤트로픽이 iOS 26.4 이상과 안드로이드 12 이상 클로드 모바일 앱(Pro·Max·Ultra 요금제)에 \'클로드 위젯(Widgets)\' 베타를 열었다. 다음 회의 브리핑과 참여 버튼, 출시 카운트다운, 경기 점수판처럼 보고 싶은 화면을 말로 설명하면 클로드가 홈 화면용 위젯을 직접 만들어 준다.</p>',
      summaryEn: '<p>Anthropic launched <strong>Claude Widgets</strong> beta for iOS 26.4+ and Android 12+ (Pro/Max/Ultra plans). Describe any widget — meeting brief, launch countdown, scoreboard — and Claude builds it for your home screen.</p>',
      category: Category.YOUTUBE,
      tags: ['Claude', 'Anthropic', 'Widgets', 'iOS', 'Android', 'Mobile'],
      sourceType: SourcePlatform.YOUTUBE,
      primarySourceUrl: 'https://youtube.com/watch?v=claude-widgets-demo',
      primarySourcePlatform: SourcePlatform.YOUTUBE,
      primarySourceAuthor: 'Anthropic',
      primarySourceAuthorUrl: 'https://youtube.com/@AnthropicAI',
      engagementLikes: 46000,
      engagementRetweets: 0,
      engagementViews: 520000,
      engagementComments: 3400,
      sentimentScore: 0.88,
      status: ArticleStatus.PUBLISHED,
      publishedAt: new Date('2026-12-14T22:47:12Z'),
      generatedBy: 'agent-v1.0.0',
      promptVersion: 'summarize-v3',
      factCheckRequired: true,
      humanReviewed: false,
      sources: [
        { url: 'https://x.com/claudeai/status/2132534213522149429', platform: SourcePlatform.X, author: 'claudeai', authorUrl: 'https://x.com/claudeai', title: 'Claude Widgets Beta Launch', publishedAt: new Date('2026-12-14T21:00:00Z'), engagement: { likes: 46000, retweets: 8900, views: 2100000, comments: 3400 }, language: 'en' },
      ],
      reactions: [],
      relatedArticles: [
        { title: 'Claude Widgets Documentation', url: 'https://docs.anthropic.com/claude/widgets', source: 'Anthropic Docs', type: 'docs' },
      ],
    },
    {
      date: today,
      sequence: 4,
      slug: '2026-12-15/4',
      titleKo: '구글은 한국에 무료 \'제미나이 에이전트\' 풀고, 오픈AI는 챗GPT \'Chat·Work\' 합쳤다 — 한 스레드 에이전트 전면전',
      titleEn: 'Google Launches Free Gemini Agent in Korea; OpenAI Merges ChatGPT Chat & Work Tabs',
      summaryKo: '<p>질문마다 새 창을 열고 모드를 고르던 AI 앱 풍경이 하룻밤 새 동시에 바뀌었다. 구글은 한국·미국·캐나다·호주 등 4개국에 무료 \'제미나이 에이전트\'를 출시했고, 같은 날 오픈AI는 챗GPT에서 나뉘어 있던 \'Chat\'과 \'Work\' 탭을 하나로 합쳤다.</p><p>제미나이 에이전트(좋아요 1만 4,817개)는 안드로이드·iOS·웹·데스크톱 앱 왼쪽 메뉴에 \'에이전트\' 탭을 신설해 일상 질문부터 장기 일정, 백그라운드 작업까지 하나의 대화 스레드로 이어간다.</p>',
      summaryEn: '<p>Google launched free <strong>Gemini Agent</strong> in Korea, US, Canada, Australia. OpenAI merged ChatGPT Chat & Work tabs into a single thread. Both enable continuous conversation from casual Q&A to background tasks.</p>',
      category: Category.MARKETS,
      tags: ['Google', 'Gemini', 'Agent', 'Korea', 'OpenAI', 'ChatGPT', 'Market'],
      sourceType: SourcePlatform.X,
      primarySourceUrl: 'https://x.com/GeminiApp/status/2132521556450701476',
      primarySourcePlatform: SourcePlatform.X,
      primarySourceAuthor: 'GeminiApp',
      primarySourceAuthorUrl: 'https://x.com/GeminiApp',
      engagementLikes: 14817,
      engagementRetweets: 3200,
      engagementViews: 890000,
      engagementComments: 1500,
      sentimentScore: 0.55,
      status: ArticleStatus.PUBLISHED,
      publishedAt: new Date('2026-12-14T22:47:12Z'),
      generatedBy: 'agent-v1.0.0',
      promptVersion: 'summarize-v3',
      factCheckRequired: true,
      humanReviewed: false,
      sources: [
        { url: 'https://x.com/GeminiApp/status/2132521556450701476', platform: SourcePlatform.X, author: 'GeminiApp', authorUrl: 'https://x.com/GeminiApp', title: 'Gemini Agent Korea Launch', publishedAt: new Date('2026-12-14T20:30:00Z'), engagement: { likes: 14817, retweets: 3200, views: 890000, comments: 1500 }, language: 'ko' },
      ],
      reactions: [],
      relatedArticles: [
        { title: 'Gemini Agent Blog Post', url: 'https://blog.google/products/gemini/gemini-agent/', source: 'Google Blog', type: 'official' },
      ],
    },
    {
      date: today,
      sequence: 5,
      slug: '2026-12-15/5',
      titleKo: '"멘탈 약하면 절대 하지 마라"…AI가 내 인생을 뼈아프게 등급 매기는 프롬프트, 조회수 1,030만 회 돌파',
      titleEn: '"Don\'t Do This If Mentally Fragile" — AI Life Grading Prompt Hits 10.3M Views',
      summaryKo: '<p>"상처에 소금을 핀포인트로 뿌리는 수준이다." 오랜 대화 기록을 간직한 챗GPT나 클로드에게 위로도 칭찬도 빼고 내 인생의 현재 위치와 자기기만 패턴을 있는 그대로 평가해 달라고 시키는 실험이 X에서 폭발적인 밈으로 번졌다.</p><p>유저 @xibi_ovo가 "멘탈이 약하다면 절대 시도하지 마라, 미화 없이 너무 정곡을 찔러 멘탈이 완전히 무너졌다"며 올린 프롬프트 글은 하루 만에 조회수 1,030만 회와 좋아요 1만 9,684개를 넘겼다.</p>',
      summaryEn: '<p>User @xibi_ovo\'s prompt asking ChatGPT/Claude to "brutally grade my life without mercy" went viral: 10.3M views, 19.6K likes in 24 hours. "Mentally fragile? Don\'t try this."</p>',
      category: Category.OTHER,
      tags: ['Viral', 'Prompt Engineering', 'Psychology', 'X/Twitter', 'Meme'],
      sourceType: SourcePlatform.X,
      primarySourceUrl: 'https://x.com/xibi_ovo/status/2132261379663180276',
      primarySourcePlatform: SourcePlatform.X,
      primarySourceAuthor: 'xibi_ovo',
      primarySourceAuthorUrl: 'https://x.com/xibi_ovo',
      engagementLikes: 19684,
      engagementRetweets: 4200,
      engagementViews: 10300000,
      engagementComments: 8500,
      sentimentScore: 0.15,
      status: ArticleStatus.PUBLISHED,
      publishedAt: new Date('2026-12-14T22:47:12Z'),
      generatedBy: 'agent-v1.0.0',
      promptVersion: 'summarize-v3',
      factCheckRequired: true,
      humanReviewed: false,
      sources: [
        { url: 'https://x.com/xibi_ovo/status/2132261379663180276', platform: SourcePlatform.X, author: 'xibi_ovo', authorUrl: 'https://x.com/xibi_ovo', title: 'Life Grading Prompt', publishedAt: new Date('2026-12-13T15:00:00Z'), engagement: { likes: 19684, retweets: 4200, views: 10300000, comments: 8500 }, language: 'ko' },
      ],
      reactions: [],
      relatedArticles: [
        { title: 'Jungian Shadow Theory Follow-up Prompt', url: 'https://x.com/JJBondBuilds/status/2132360821971853368', source: 'X', type: 'analysis' },
      ],
    },
  ];

  for (const articleData of sampleArticles) {
    const { sources, reactions, relatedArticles, ...article } = articleData;

    const created = await prisma.article.create({
      data: {
        ...article,
        sources: { create: sources.map(mapSource) },
        reactions: { create: reactions },
        relatedArticles: { create: relatedArticles },
      },
    });

    // Same day articles linking
    const otherArticles = sampleArticles.filter(a => a.slug !== articleData.slug).slice(0, 5);
    for (const other of otherArticles) {
      await prisma.sameDayArticle.create({
        data: {
          articleId: created.id,
          targetSlug: other.slug,
        },
      });
    }
  }
  console.log('  ✓ Sample articles');

  // 3. Sample Subscribers
  const subscribers = [
    { email: 'test@ko.example.com', locale: 'ko', frequency: SubscriptionFrequency.DAILY, categories: [Category.TODAY, Category.YOUTUBE], status: SubscriptionStatus.CONFIRMED, confirmedAt: new Date() },
    { email: 'test@en.example.com', locale: 'en', frequency: SubscriptionFrequency.DAILY, categories: [Category.TODAY, Category.MARKETS], status: SubscriptionStatus.CONFIRMED, confirmedAt: new Date() },
    { email: 'weekly@ko.example.com', locale: 'ko', frequency: SubscriptionFrequency.WEEKLY, categories: [Category.FEATURES, Category.INSIGHTS], status: SubscriptionStatus.CONFIRMED, confirmedAt: new Date() },
    { email: 'breaking@ko.example.com', locale: 'ko', frequency: SubscriptionFrequency.BREAKING, categories: [], status: SubscriptionStatus.CONFIRMED, confirmedAt: new Date() },
  ];

  for (const sub of subscribers) {
    await prisma.subscriber.upsert({
      where: { email: sub.email },
      update: sub,
      create: sub,
    });
  }
  console.log('  ✓ Sample subscribers');

  // 4. Sample API Key (for testing)
  const { hash, salt, prefix } = await import('../packages/shared/src/utils/security').then(m => m.hashApiKey('and_test_key_123456789012345678901234'));
  await prisma.apiKey.upsert({
    where: { prefix: 'and_' },
    update: { keyHash: hash, scopes: ['read', 'collect', 'process', 'publish', 'distribute', 'admin'], rateLimit: 1000 },
    create: { name: 'Development Test Key', keyHash: hash, prefix: 'and_', scopes: ['read', 'collect', 'process', 'publish', 'distribute', 'admin'], rateLimit: 1000 },
  });
  console.log('  ✓ Test API key');

  // 5. Sample Job Runs
  await prisma.jobRun.createMany({
    data: [
      { jobName: 'collect:x', status: JobStatus.COMPLETED, startedAt: new Date(Date.now() - 3600000), completedAt: new Date(Date.now() - 3550000), durationMs: 50000, input: { queries: 3 }, output: { itemsFound: 150, itemsNew: 42 }, metadata: { source: 'X' } },
      { jobName: 'collect:youtube', status: JobStatus.COMPLETED, startedAt: new Date(Date.now() - 3500000), completedAt: new Date(Date.now() - 3480000), durationMs: 20000, output: { itemsFound: 25, itemsNew: 8 }, metadata: { source: 'YouTube' } },
      { jobName: 'collect:rss', status: JobStatus.COMPLETED, startedAt: new Date(Date.now() - 3400000), completedAt: new Date(Date.now() - 3395000), durationMs: 5000, output: { itemsFound: 30, itemsNew: 12 }, metadata: { source: 'RSS' } },
      { jobName: 'process:batch', status: JobStatus.COMPLETED, startedAt: new Date(Date.now() - 3300000), completedAt: new Date(Date.now() - 3200000), durationMs: 100000, input: { rawItems: 62 }, output: { clusters: 8, articles: 8 }, metadata: { llmTokens: 45000, llmCostUsd: 0.0675 } },
      { jobName: 'publish:daily', status: JobStatus.COMPLETED, startedAt: new Date(Date.now() - 3100000), completedAt: new Date(Date.now() - 3090000), durationMs: 10000, output: { publishedCount: 8 }, metadata: { date: today.toISOString().split('T')[0] } },
    ],
  });
  console.log('  ✓ Sample job runs');

  console.log('🌱 Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });