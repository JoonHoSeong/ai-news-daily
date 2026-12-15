// =============================================================================
// AI News Daily - Category Tabs
// =============================================================================

'use client';

import { useState } from 'react';
import { Category, CATEGORY_CONFIGS } from '@ai-news/shared/types';
import { cn } from '@/lib/utils';

interface CategoryTabsProps {
  locale: 'ko' | 'en';
  categories: Category[];
  defaultCategory: Category;
  onChange?: (cat: Category) => void;
}

export function CategoryTabs({ locale, categories, defaultCategory, onChange }: CategoryTabsProps) {
  const [activeCategory, setActiveCategory] = useState<Category>(defaultCategory);

  return (
    <nav aria-label={locale === 'ko' ? '뉴스 카테고리' : 'News Categories'} className="relative">
      <div className="flex overflow-x-auto scrollbar-hide gap-1 pb-2" role="tablist">
        {categories.map(cat => {
          const config = CATEGORY_CONFIGS[cat];
          const label = config.label[locale];
          const isActive = activeCategory === cat;

          return (
            <button
              key={cat}
              role="tab"
              id={`tab-${cat.toLowerCase()}`}
              aria-selected={isActive}
              aria-controls={`panel-${cat.toLowerCase()}`}
              onClick={() => {
                setActiveCategory(cat);
                onChange?.(cat);
              }}
              className={cn(
                'flex-shrink-0 px-4 py-2 text-sm font-medium rounded-full transition-all duration-200 whitespace-nowrap',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-md'
                  : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
              )}
            >
              {label}
              {config.maxItems && (
                <span className="ml-2 px-1.5 py-0.5 text-xs bg-primary/20 text-primary rounded-full">
                  {config.maxItems}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Indicator */}
      <div
        className="absolute bottom-0 left-0 h-0.5 bg-primary transition-all duration-300"
        style={{ width: `calc(100% / ${categories.length})` }}
        aria-hidden="true"
      />
    </nav>
  );
}