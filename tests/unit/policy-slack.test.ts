import { articleTopic, classifyNews, desks, newsTags, topics } from '../../packages/shared/src/news';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indexRow } from '../../packages/collector/src/collectors/newspaper-rss.collector';
import { parseKoreaKrArticle } from '../../packages/collector/src/collectors/public-official.collector';
import { buildIndexBlocks, SlackDistributor } from '../../packages/distributor/src/channels/slack.distributor';

import { isApprovedUrl, maySummarize, publisherSummary } from '../../packages/shared/src/publication';
import { articleLink } from '../../packages/shared/src/public-site';

test('news links do not republish unlicensed text or reach the LLM', () => {
  const url = 'https://news.google.com/rss/articles/ABC';
  const item = { link: url, title: '미국 상원 법안 표결 - 매체', isoDate: new Date().toISOString(), contentSnippet: 'not licensed' };
  const row = indexRow(item, 'us');
  assert.equal(row?.status, 'PROCESSED');
  assert.equal(row?.content, '');
  assert.equal(row?.summaryHint, null);
  assert.equal(row?.authorName, '매체');
  assert.equal(indexRow({ ...item, link: 'javascript:alert(1)' }, 'us'), null);
  assert.equal(maySummarize([{ url }]), false);
  assert.equal(maySummarize([{ url: 'https://www.chosun.com/politics/1' }]), false);
  assert.equal(isApprovedUrl('https://arxiv.org/abs/2612.12345v1'), true);
  assert.equal(isApprovedUrl('http://arxiv.org/abs/2612.12345v1'), true);
  assert.equal(isApprovedUrl('https://github.com/openai/math'), true);
  assert.equal(isApprovedUrl('https://www.korea.kr/news/policyNewsView.do?newsId=1'), true);
  assert.equal(isApprovedUrl('https://www.ftc.gov/news-events/news/press-releases/1'), true);
  assert.equal(isApprovedUrl('https://www.justice.gov/opa/pr/example'), true);
  assert.equal(isApprovedUrl('https://www.fda.gov/news-events/press-announcements/example'), true);
  assert.equal(isApprovedUrl('https://www.nasa.gov/news-release/example'), true);
  assert.equal(maySummarize([{ url: 'https://arxiv.org/abs/2612.12345v1' }, { url: 'https://github.com/openai/math' }]), true);
  assert.equal(maySummarize([{ url: 'https://arxiv.org/abs/2612.12345v1' }, { url: 'https://www.chosun.com/1' }]), false);
  assert.equal(publisherSummary(url, 'not licensed'), undefined);
  assert.equal(articleLink('2026-12-21/166'), 'https://news.slothprogrammer.cloud/ko/d/2026-12-21/166');
});

test('Slack batch includes policy and technology articles with detail links', async () => {
  Object.assign(process.env, {
    DATABASE_URL: 'postgres://localhost/test', OPENAI_API_KEY: 'test',
    JWT_SECRET: 'a'.repeat(32), ENCRYPTION_KEY: 'a'.repeat(32),
    SLACK_CHANNEL_DAILY: 'Cdaily', SLACK_CHANNEL_BREAKING: 'Cbreaking', SLACK_BOT_TOKEN: 'test',
  });
  const slack = new SlackDistributor();
  const messages: string[] = [];
  Object.assign(slack, {
    client: { chat: { postMessage: async (payload: unknown) => {
      messages.push(JSON.stringify(payload));
      return { ts: '1' };
    } } },
    logRepo: { create: async () => ({}) },
  });
  await slack.sendDailyEdition(new Date(), ['POLICY', 'AI_ML'].map((category, i) => ({
    category, slug: '2026-12-21/' + (i + 1), titleKo: category, summaryKo: '요약',
  })));
  assert.equal(messages.length, 1);
  assert.match(messages[0], /정치·정책/);
  assert.match(messages[0], /AI_ML/);
  assert.ok(messages[0].includes('https://news.slothprogrammer.cloud/ko/d/2026-12-21/1'));
  assert.ok(!messages[0].includes('localhost'));
  assert.equal(JSON.parse(messages[0]).channel, 'Cdaily');
  await slack.sendBreaking({ slug: '2026-12-21/3', titleKo: '속보', summaryKo: '요약' });
  assert.equal(messages.length, 2);
  assert.equal(JSON.parse(messages[1]).channel, 'Cbreaking');
});

test('US policy is discoverable through politics and geography', () => {
  const tags = newsTags('americas', '미국 대통령, 새 관세 행정명령 발표', 'POLICY');
  assert.ok(tags.includes('분야/정책·규제'));
  assert.ok(tags.includes('분야/미주'));
  assert.ok(tags.includes('분야/해외 정치'));
  assert.equal(articleTopic(['분야/국내 정책'])?.id, 'policy');
  assert.equal(classifyNews('politics', '국회 예산안 본회의 표결'), 'assembly');
  assert.equal(classifyNews('economy', '전세 가격 변동'), 'housing');
  assert.equal(classifyNews('sports', '프로야구 개막'), 'baseball');
  assert.equal(classifyNews('international', '미국 대선 결과'), 'americas');
  assert.ok(newsTags(undefined, '미국 기업의 인공지능 투자', 'AI_ML').includes('분야/인공지능'));
  assert.equal(new Set(topics.map(t => t.id)).size, topics.length);
  assert.equal(desks.length, 8);
});

test('Japan and China coverage overlaps region, politics and economy', () => {
  const japan = newsTags('japan', '일본 총리, 보조금 정책 발표', 'POLICY');
  for (const label of ['일본', '아시아', '해외 정치', '정책·규제']) assert.ok(japan.includes('분야/' + label));
  const china = newsTags('china', '시진핑, 물가 상승 대책 발표', 'GENERAL');
  for (const label of ['중국', '아시아', '해외 정치', '경제 일반']) assert.ok(china.includes('분야/' + label));
  const both = newsTags('international', '일본과 중국, 정상회담 개최', 'GENERAL');
  assert.ok(both.includes('분야/중국') && both.includes('분야/일본'));
  assert.equal(classifyNews('politics', '체육회장 선거'), 'sports');
});

test('buildIndexBlocks groups links by desk, caps samples at 3, and uses publicSite', () => {
  const items = [
    { title: '국회 본회의 표결', authorName: '연합뉴스', url: 'https://news.google.com/rss/articles/p1', rawData: { desk: 'politics', topic: 'assembly' } },
    { title: '국회 본회의 표결', authorName: '뉴스1', url: 'https://news.google.com/rss/articles/p1dup', rawData: { desk: 'politics', topic: 'assembly' } },
    { title: '정부 예산안 발표', authorName: '경향신문', url: 'https://news.google.com/rss/articles/p2', rawData: { desk: 'politics', topic: 'policy' } },
    { title: '대통령실 브리핑', authorName: '한겨레', url: 'https://news.google.com/rss/articles/p3', rawData: { desk: 'politics', topic: 'government' } },
    { title: '여야 원내대표 회동', authorName: '조선일보', url: 'https://news.google.com/rss/articles/p4', rawData: { desk: 'politics', topic: 'assembly' } },
    { title: '코스피 상승 마감', authorName: '매일경제', url: 'https://news.google.com/rss/articles/e1', rawData: { desk: 'economy', topic: 'market' } },
    { title: '새 AI 모델 공개', authorName: 'IT조선', url: 'https://news.google.com/rss/articles/t1', rawData: { desk: 'it', topic: 'ai' } },
  ];
  const blocks = buildIndexBlocks(items, 7, new Date('2026-12-21T02:30:00Z'));
  const serialized = JSON.stringify(blocks);
  assert.match(serialized, /https:\/\/news\.slothprogrammer\.cloud\/ko\?desk=politics\|정치/);
  assert.match(serialized, /https:\/\/news\.slothprogrammer\.cloud\/ko\?desk=economy\|경제/);
  assert.match(serialized, /https:\/\/news\.slothprogrammer\.cloud\/ko\?desk=tech\|IT·과학/);
  assert.match(serialized, /https:\/\/news\.slothprogrammer\.cloud\/ko\/breaking\|전체 실시간 뉴스 보기 \(7건\)/);
  assert.ok(!serialized.includes('localhost:3000'));

  const politicsBlock = blocks.find(b => b.type === 'section' && 'text' in b && b.text?.text?.includes('desk=politics'));
  assert.ok(politicsBlock && 'text' in politicsBlock && politicsBlock.text?.text);
  const bulletCount = (politicsBlock.text.text.match(/^• /gm) ?? []).length;
  assert.equal(bulletCount, 3);
  assert.ok(politicsBlock.text.text.includes('(5건)'));
});

test('parseKoreaKrArticle only accepts KOGL Type 1 and strips figure captions', () => {
  const url = 'https://www.korea.kr/news/policyNewsView.do?newsId=123456';
  const bodyText = '정부가 내년도 주요 민생 지원 정책과 중소기업 금융 지원 방안을 확정해 발표했습니다. 세부 시행 일정과 신청 절차는 관계 부처 누리집에서 확인할 수 있으며 내년 상반기부터 순차 적용됩니다.';
  const makeHtml = (licenseText: string) => `
    <html>
      <head><meta property="og:title" content="정부 &#034;민생 지원&#034; 대책 발표"></head>
      <body>
        <div class="info"><span>2026.12.21</span><span>기획재정부</span></div>
        <div class="view_cont">
          <figure><img src="https://example.com/a.jpg" alt="캡션"/><figcaption>무단 전재-재배포 금지</figcaption></figure>
          <p>${bodyText}</p>
        </div>
        <div class="copyright">${licenseText}</div>
      </body>
    </html>`;

  const ok = parseKoreaKrArticle(makeHtml('공공누리 제1유형(출처표시)의 조건'), url);
  assert.ok(ok);
  assert.equal(ok.title, '정부 "민생 지원" 대책 발표');
  assert.equal(ok.authorName, '대한민국 정책브리핑 (기획재정부)');
  assert.ok(ok.body.includes('민생 지원 정책'));
  assert.ok(!ok.body.includes('무단 전재'));
  assert.equal(ok.desk, 'politics');

  assert.equal(parseKoreaKrArticle(makeHtml('공공누리 제2유형(출처표시+상업적 이용금지)'), url), null);
  assert.equal(parseKoreaKrArticle(makeHtml('공공누리 제4유형'), url), null);
  assert.equal(parseKoreaKrArticle(makeHtml('공공누리가 부착되지 않은 자료는 담당자와 협의'), url), null);
});
