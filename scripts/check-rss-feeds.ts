// 신문사 RSS 피드 상태 점검 스크립트
import { readFileSync } from 'fs';
import { resolve } from 'path';
import Parser from 'rss-parser';

const src = readFileSync(
  resolve(__dirname, '..', 'packages/collector/src/collectors/newspaper-rss.collector.ts'),
  'utf-8'
);
const urls = [...new Set([...src.matchAll(/url: '([^']+)'/g)].map(m => m[1]))];

const parser = new Parser({ timeout: 10000 });

(async () => {
  const failed: { url: string; err: string }[] = [];
  let ok = 0;

  for (const url of urls) {
    try {
      await parser.parseURL(url);
      ok++;
    } catch (e: any) {
      failed.push({ url, err: String(e.message).slice(0, 80) });
    }
  }

  console.log(`\n전체: ${urls.length} | 성공: ${ok} | 실패: ${failed.length}\n`);
  for (const f of failed) {
    console.log(`❌ ${f.url}`);
    console.log(`   → ${f.err}`);
  }
})();
