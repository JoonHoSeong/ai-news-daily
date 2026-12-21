import { articleTopic, classifyNews, desks, newsTags, topics } from '../../packages/shared/src/news';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indexRow } from '../../packages/collector/src/collectors/newspaper-rss.collector';
import { SlackDistributor } from '../../packages/distributor/src/channels/slack.distributor';

import { maySummarize, publisherSummary } from '../../packages/shared/src/publication';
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
