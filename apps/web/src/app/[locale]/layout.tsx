// =============================================================================
// AI News Daily - Locale Layout
// =============================================================================

import { Inter } from 'next/font/google';
import '@/styles/globals.css';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { publicSite } from '@ai-news/shared/public-site';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ThemeProvider } from '@/components/ThemeProvider';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  const isEn = params.locale === 'en';
  const locale = isEn ? 'en' : 'ko';
  const siteName = isEn ? 'AI News Daily' : 'AI 뉴스 데일리';
  const description = isEn
    ? 'Daily news links and AI-authored multi-perspective briefings on politics, policy, economy, society, world, and tech.'
    : '국내외 정치와 정책부터 경제, 사회, 국제, 생활·문화, 스포츠, IT·과학까지 분야별로 전합니다.';

  return {
    metadataBase: new URL(publicSite),
    title: {
      default: isEn ? 'AI News Daily — Multi-Perspective News' : 'AI 뉴스 데일리 — 분야별 종합 뉴스',
      template: `%s | ${siteName}`,
    },
    description,
    alternates: {
      canonical: `/${locale}`,
      languages: {
        ko: '/ko',
        en: '/en',
        'x-default': '/ko',
      },
    },
    openGraph: {
      type: 'website',
      url: `${publicSite}/${locale}`,
      locale: isEn ? 'en_US' : 'ko_KR',
      siteName,
      description,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true },
    },
    other: { 'theme-color': '#5865F2' },
  };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: { locale: string } }) {
  if (params.locale !== 'ko' && params.locale !== 'en') notFound();
  const locale = params.locale as 'ko' | 'en';
  const websiteJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: locale === 'en' ? 'AI News Daily' : 'AI 뉴스 데일리',
    alternateName: ['AI News Daily', 'AI 뉴스 데일리', 'news.slothprogrammer.cloud'],
    url: `${publicSite}/${locale}`,
    inLanguage: locale,
  };

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="alternate" type="application/rss+xml" title="AI 뉴스 데일리 RSS" href={`/${locale}/feed.xml`} />
        <link rel="sitemap" href="/sitemap.xml" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
      </head>
      <body className={`${inter.variable} font-sans antialiased bg-background text-foreground dark:bg-gray-950 dark:text-gray-50`}>
        <ThemeProvider attribute="class" defaultTheme="system">
          <div className="flex min-h-screen flex-col">
            <Header locale={locale} />
            <main id="main-content" className="flex-1 w-full max-w-7xl mx-auto px-4 py-8">{children}</main>
            <Footer locale={locale} />
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
