// =============================================================================
// AI News Daily - Article List Component
// =============================================================================

'use client';

import { ArticleCard } from './ArticleCard';
import { ArticleSummary, Category } from '@ai-news/shared/types';
import { FixedSizeList as List } from 'react-window';
import AutoSizer from 'react-virtualized-auto-sizer';

interface ArticleListProps {
  articles: ArticleSummary[];
  category: Category;
  locale: 'ko' | 'en';
  variant?: 'default' | 'youtube' | 'market';
}

export function ArticleList({ articles, category, locale, variant = 'default' }: ArticleListProps) {
  if (articles.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground" role="status">
        <p>{locale === 'ko' ? '이 카테고리에 표시할 기사가 없습니다.' : 'No articles in this category.'}</p>
      </div>
    );
  }

  // 50개 이하면 일반 렌더링, 이상이면 가상화
  if (articles.length <= 50) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" role="list">
        {articles.map(article => (
          <ArticleCard key={article.slug} article={article} variant={variant} locale={locale} showCategory={false} />
        ))}
      </div>
    );
  }

  const Row = ({ index, style }: { index: number; style: React.CSSProperties }) => (
    <div style={style} role="listitem">
      <ArticleCard article={articles[index]} variant={variant} locale={locale} showCategory={false} />
    </div>
  );

  return (
    <AutoSizer>
      {({ height, width }) => (
        <List
          height={height}
          itemCount={articles.length}
          itemSize={variant === 'youtube' ? 200 : variant === 'market' ? 280 : 380}
          width={width}
          itemData={articles}
        >
          {Row}
        </List>
      )}
    </AutoSizer>
  );
}