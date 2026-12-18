// =============================================================================
// AI News Daily - Homepage
// =============================================================================

import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CategoryTabs } from '@/components/CategoryTabs';
import { ArticleList } from '@/components/ArticleList';
import { EmailSubscribe } from '@/components/EmailSubscribe';
import { getArticlesByCategory } from '@/lib/articles';
import { Category } from '@ai-news/shared/types';

export const revalidate = 120;

export async function generateMetadata({ params }: { params: { locale: string } }): Promise<Metadata> {
  const t = await getTranslations('home');
  return {
    title: t('title'),
    description: t('description'),
    openGraph: {
      title: t('title'),
      description: t('description'),
      type: 'website',
    },
  };
}

const CATEGORIES: Category[] = ['TODAY', 'YOUTUBE', 'FEATURES', 'MARKETS', 'OTHER'];

export default async function HomePage({ params }: { params: { locale: string } }) {
  const locale = params.locale as 'ko' | 'en';
  const t = await getTranslations('home');

  // 카테고리별 기사 병렬 조회
  const articlesByCategory = await Promise.all(
    CATEGORIES.map(cat => getArticlesByCategory(cat, locale, new Date()))
  );

  return (
    <div className="space-y-12">
      {/* Skip Link */}
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-4 focus:left-4 bg-primary text-primary-foreground px-4 py-2 rounded-md shadow-lg">
        {locale === 'ko' ? '본문으로 건너뛰기' : 'Skip to main content'}
      </a>

      {/* Hero Section */}
      <section className="text-center space-y-6" aria-labelledby="hero-title">
        <h1 id="hero-title" className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight bg-gradient-to-r from-primary via-primary/80 to-purple-600 bg-clip-text text-transparent animate-in">
          {t('hero.title')}
        </h1>
        <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto slide-up-in">
          {t('hero.subtitle')}
        </p>
        <EmailSubscribe locale={locale} variant="card" />
        <p className="text-sm text-muted-foreground/70">{t('hero.disclaimer')}</p>
      </section>

      {/* Category Tabs */}
      <CategoryTabs
        locale={locale}
        categories={CATEGORIES}
        defaultCategory="TODAY"
      />

      {/* Article Lists - Tab Panels */}
      <div className="space-y-8" role="tabpanel">
        {CATEGORIES.map((cat, i) => (
          <section
            key={cat}
            id={`panel-${cat.toLowerCase()}`}
            role="tabpanel"
            aria-labelledby={`tab-${cat.toLowerCase()}`}
            hidden={i !== 0}
            className="space-y-6 animate-in"
          >
            <ArticleList
              articles={articlesByCategory[i]}
              category={cat}
              locale={locale}
              variant={cat === 'YOUTUBE' ? 'youtube' : cat === 'MARKETS' ? 'market' : 'default'}
            />
          </section>
        ))}

        {/* 전체 보기 링크 */}
        <div className="text-center">
          <a
            href={`/${locale}/breaking`}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-primary/30 bg-primary/5 text-primary font-medium hover:bg-primary/10 transition-colors"
          >
            {locale === 'ko' ? '⚡ 실시간 업데이트 전체 보기' : '⚡ View all live updates'}
          </a>
          <p className="text-xs text-muted-foreground mt-2">
            {locale === 'ko' ? '수집된 모든 뉴스를 최신 순서로 확인' : 'Browse all collected news, newest first'}
          </p>
        </div>

        {/* Disclaimer */}
        <p className="text-sm text-muted-foreground text-center border-t pt-6">
          * {t('disclaimer')}
        </p>
      </div>
    </div>
  );
}