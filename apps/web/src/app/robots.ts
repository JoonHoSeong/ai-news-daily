import type { MetadataRoute } from 'next';
import { publicSite } from '@ai-news/shared/public-site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/'],
    },
    sitemap: `${publicSite}/sitemap.xml`,
    host: publicSite,
  };
}
