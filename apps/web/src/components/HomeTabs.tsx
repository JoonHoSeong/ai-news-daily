// =============================================================================
// AI News Daily - Homepage Tabs (탭 버튼 + 패널 전환을 하나의 클라이언트 컴포넌트에서 관리)
// =============================================================================

'use client';

import { useState } from 'react';
import { ArticleList } from './ArticleList';
import { ArticleSummary, Category, CATEGORY_CONFIGS } from '@ai-news/shared/types';
import { cn } from '@/lib/utils';

interface HomeTabsProps {
  locale: 'ko' | 'en';
  categories: Category[];
  articlesByCategory: ArticleSummary[][];
}

export function HomeTabs({ locale, categories, articlesByCategory }: HomeTabsProps) {
  const [activeCategory, setActiveCategory] = useState<Category>(categories[0]);

  return (
    <div className="space-y-8">
      {/* Tab Bar */}
      <nav aria-label={locale === 'ko' ? '뉴스 카테고리' : 'News Categories'}>
        <div className="flex overflow-x-auto scrollbar-hide gap-1 pb-2" role="tablist">
          {categories.map(cat => {
            const config = CATEGORY_CONFIGS[cat];
            const label = config.label[locale];
            const isActive = activeCategory === cat;
            const count = articlesByCategory[categories.indexOf(cat)]?.length ?? 0;

            return (
              <button
                key={cat}
                role="tab"
                id={`tab-${cat.toLowerCase()}`}
                aria-selected={isActive}
                aria-controls={`panel-${cat.toLowerCase()}`}
                onClick={() => setActiveCategory(cat)}
                className={cn(
                  'flex-shrink-0 px-4 py-2 text-sm font-medium rounded-full transition-all duration-200 whitespace-nowrap',
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-md'
                    : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                )}
              >
                {label}
                {count > 0 && (
                  <span className="ml-2 px-1.5 py-0.5 text-xs bg-primary/20 text-primary rounded-full">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Panels */}
      {categories.map(cat => {
        const isActive = activeCategory === cat;
        return (
          <section
            key={cat}
            id={`panel-${cat.toLowerCase()}`}
            role="tabpanel"
            aria-labelledby={`tab-${cat.toLowerCase()}`}
            hidden={!isActive}
            className="space-y-6 animate-in"
          >
            <ArticleList
              articles={articlesByCategory[categories.indexOf(cat)] ?? []}
              category={cat}
              locale={locale}
              variant={cat === 'YOUTUBE' ? 'youtube' : cat === 'MARKETS' ? 'market' : 'default'}
            />
          </section>
        );
      })}
    </div>
  );
}
