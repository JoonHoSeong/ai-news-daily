// YouTube 기사 썸네일 백필: RawItem.rawData의 thumbnails → Article.ogImageUrl
import { resolve } from 'path';
try {
  process.loadEnvFile(resolve(__dirname, '..', '.env.local'));
} catch {}

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // ogImageUrl 없는 YOUTUBE 기사 찾기
  const articles = await prisma.article.findMany({
    where: {
      sourceType: 'YOUTUBE',
      ogImageUrl: null,
    },
    include: {
      sources: { where: { platform: 'YOUTUBE' } },
    },
  });

  console.log(`대상 기사: ${articles.length}개`);

  let updated = 0;
  for (const article of articles) {
    // ArticleSource.rawData 또는 URL에서 videoId 추출
    const source = article.sources[0];
    let videoId: string | null = null;

    const raw = source?.rawData as { videoId?: string; thumbnails?: Record<string, { url?: string }> } | null;
    if (raw?.videoId) videoId = raw.videoId;
    else {
      const m = (source?.url || article.primarySourceUrl).match(/[?&]v=([\w-]{11})/);
      if (m) videoId = m[1];
    }

    if (!videoId) continue;

    // YouTube 표준 썸네일 URL (업로드 시 자동 생성)
    const thumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

    await prisma.article.update({
      where: { id: article.id },
      data: { ogImageUrl: thumb },
    });
    updated++;
  }

  console.log(`✅ 썸네일 업데이트: ${updated}개`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
