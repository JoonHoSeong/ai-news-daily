// =============================================================================
// AI News Daily - Locale Layout
// =============================================================================

import { Inter } from 'next/font/google';
import '@/styles/globals.css';
import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ThemeProvider } from '@/components/ThemeProvider';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: {
    default: 'AI 뉴스 데일리 — 뉴스가 되기 전에, 타임라인에서 먼저',
    template: '%s | AI 뉴스 데일리',
  },
  description: 'AI를 쓰는 사람이 알아야 할 소식을 Hacker News·arXiv·GitHub·주요 언론·유튜브에서 골라 소식 하나씩 전합니다. 매일 올라옵니다.',
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    siteName: 'AI 뉴스 데일리',
  },
  robots: { index: true, follow: true },
  other: { 'theme-color': '#5865F2' },
};

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: { locale: string } }) {
  const locale = params.locale as 'ko' | 'en';

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="alternate" type="application/rss+xml" title="AI 뉴스 데일리 RSS" href={`/${locale}/feed.xml`} />
        <link rel="sitemap" href="/sitemap.xml" />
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