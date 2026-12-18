// =============================================================================
// AI News Daily - 범용 카테고리 페이지 (/c/[category])
// 모든 카테고리의 전체 기사를 페이지네이션으로 표시
// =============================================================================

import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArticleCard } from '@/components/ArticleCard';
import { getRecentArticles } from '@/lib/articles';
import { CATEGORY_CONFIGS, Category, getSectionFromCategory, SECTION_CONFIGS } from '@ai-news/shared/types';

const VALID_CATEGORIES = Object.keys(CATEGORY_CONFIGS) as Category[];

export const revalidate = 300;

export async function generateMetadata({ params }: { params: { locale: string; category: string } }): Promise<Metadata> {
  const locale = params.locale as 'ko' | 'en';
  const category = params.category.toUpperCase() as Category;
  const config = CATEGORY_CONFIGS[category];

  if (!config) return { title: 'Not Found' };

  const title = `${config.label[locale]} — AI News Daily`;
  return {
    title,
    description: config.description[locale],
    openGraph: { title, type: 'website' },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: { locale: string; category: string };
  searchParams: { page?: string };
}) {
  const locale = params.locale as 'ko' | 'en';
  const category = params.category.toUpperCase() as Category;

  if (!VALID_CATEGORIES.includes(category)) {
    notFound();
  }

  const config = CATEGORY_CONFIGS[category];
  const section = getSectionFromCategory(category);
  const sectionConfig = SECTION_CONFIGS[section];

  const page = Math.max(1, parseInt(searchParams.page || '1', 10) || 1);
  const { articles, total, totalPages } = await getRecentArticles(locale, page, 50, category);

  const t = (ko: string, en: string) => (locale === 'ko' ? ko : en);

  return (
    <div className="space-y-8">
      {/* Skip Link */}
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:top-4 focus:left-4 bg-primary text-primary-foreground px-4 py-2 rounded-md shadow-lg">
        {t('본문으로 건너뛰기', 'Skip to main content')}
      </a>

      {/* Header */}
      <header className="space-y-3 text-center">
        <p className="text-sm text-muted-foreground">
          <Link href={`/${locale}`} className="underline-offset-4 hover:underline" prefetch={false}>
            {t('홈', 'Home')}
          </Link>
          {' / '}
          <Link href={`/${locale}/c/${sectionConfig.categories[0]}`} className="underline-offset-4 hover:underline" prefetch={false}>
            {sectionConfig.label[locale]}
          </Link>
        </p>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">{config.label[locale]}</h1>
        <p className="text-muted-foreground">{config.description[locale]}</p>
        <p className="text-sm text-muted-foreground/70">
          {t(`기사 ${total.toLocaleString()}개`, `${total.toLocaleString()} articles`)}
        </p>
      </header>

      {/* Same-section categories */}
      <nav className="flex flex-wrap justify-center gap-2" aria-label={t('카테고리 탐색', 'Category navigation')}>
        {sectionConfig.categories
          .filter(c => c !== category)
          .map(c => (
            <Link
              key={c}
              href={`/${locale}/c/${c}`}
              prefetch={false}
              className="px-3 py-1.5 rounded-full border text-sm hover:bg-accent transition-colors"
            >
              {CATEGORY_CONFIGS[c].label[locale]}
            </Link>
          ))}
      </nav>

      {/* Article Grid */}
      {articles.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground" role="status">
          <p>{t('이 카테고리에 표시할 기사가 없습니다.', 'No articles in this category.')}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" role="list">
          {articles.map(article => (
            <ArticleCard
              key={article.slug}
              article={article}
              locale={locale}
              showCategory={false}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-2 pt-4" aria-label={t('페이지 탐색', 'Pagination')}>
          {page > 1 && (
            <Link
              href={`/${locale}/c/${category}?page=${page - 1}`}
              className="px-4 py-2 rounded-md border text-sm hover:bg-accent transition-colors"
              prefetch={false}
            >
              ← {t('이전', 'Previous')}
            </Link>
          )}
          <span className="px-4 py-2 text-sm text-muted-foreground">
            {page} / {totalPages}
          </span>
          {page < totalPages && (
            <Link
              href={`/${locale}/c/${category}?page=${page + 1}`}
              className="px-4 py-2 rounded-md border text-sm hover:bg-accent transition-colors"
              prefetch={false}
            >
              {t('다음', 'Next')} →
            </Link>
          )}
        </nav>
      )}

      {/* Back links */}
      <div className="flex justify-center gap-6 pb-8">
        <Link href={`/${locale}/breaking`} className="text-sm text-primary underline-offset-4 hover:underline" prefetch={false}>
          {t('⚡ 실시간 전체 보기', '⚡ All live updates')}
        </Link>
        <Link href={`/${locale}`} className="text-sm text-primary underline-offset-4 hover:underline" prefetch={false}>
          ← {t('오늘의 선별 뉴스', 'Today\'s curated news')}
        </Link>
      </div>
    </div>
  );
}
