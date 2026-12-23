// 모노레포 루트의 .env.local 로드 (DATABASE_URL 등)
const path = require('path');
try {
  process.loadEnvFile(path.join(__dirname, '..', '..', '.env.local'));
} catch {
  // .env.local 없으면 무시 (프로덕션에서는 환경변수로 주입)
}
try {
  process.loadEnvFile(path.join(__dirname, '..', '..', '.env'));
} catch {}

// next-intl 플러그인: i18n 설정 파일 위치 등록 (필수!)
const createNextIntlPlugin = require('next-intl/plugin');
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Standalone output for Docker
  output: 'standalone',

  // React strict mode
  reactStrictMode: true,

  // NOTE: App Router의 [locale] 세그먼트 + 커스텀 미들웨어로 i18n 처리.
  // next.config.js의 i18n 옵션은 Pages Router 방식이라 App Router와 충돌하므로 사용 금지.

  // Image optimization
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'pbs.twimg.com' },
      { protocol: 'https', hostname: 'abs.twimg.com' },
      { protocol: 'https', hostname: 'yt3.ggpht.com' },
      { protocol: 'https', hostname: 'i.ytimg.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
      { protocol: 'https', hostname: 'cdn.sanity.io' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: '**' }, // Allow all for flexibility
    ],
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },

  // Experimental features
  experimental: {
    optimizePackageImports: ['@ai-news/shared', 'lucide-react'],
  },

  // Headers for security
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      {
        source: '/feed.xml',
        headers: [
          { key: 'Content-Type', value: 'application/rss+xml; charset=utf-8' },
          { key: 'Cache-Control', value: 'public, max-age=3600, s-maxage=3600' },
        ],
      },
      {
        source: '/sitemap.xml',
        headers: [
          { key: 'Content-Type', value: 'application/xml; charset=utf-8' },
          { key: 'Cache-Control', value: 'public, max-age=300, s-maxage=300, stale-while-revalidate=60' },
        ],
      },
    ];
  },

  // Rewrites for clean URLs
  async rewrites() {
    return [
      {
        source: '/ko/feed.xml',
        destination: '/ko/feed.xml',
      },
      {
        source: '/en/feed.xml',
        destination: '/en/feed.xml',
      },
    ];
  },

  // Webpack config for bundle analysis
  webpack: (config, { isServer, dev }) => {
    // Bundle analyzer (run with ANALYZE=true pnpm build)
    if (process.env.ANALYZE === 'true') {
      const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');
      config.plugins.push(
        new BundleAnalyzerPlugin({
          analyzerMode: 'static',
          reportFilename: isServer ? '../analyze/server.html' : '../analyze/client.html',
          openAnalyzer: false,
        })
      );
    }

    return config;
  },
};

module.exports = withNextIntl(nextConfig);