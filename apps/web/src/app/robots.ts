import type { MetadataRoute } from 'next';
import { publicSite } from '@ai-news/shared/public-site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/'],
    },
    // `host` 지시어는 Yandex 전용 비표준 문법이라 Google은 무시합니다.
    sitemap: [`${publicSite}/sitemap.xml`, `${publicSite}/news-sitemap.xml`],
  };
}
