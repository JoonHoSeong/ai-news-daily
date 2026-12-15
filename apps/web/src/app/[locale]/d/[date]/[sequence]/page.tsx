// =============================================================================
// AI News Daily - Article Detail Page
// =============================================================================

import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArticleDetail } from '@/components/ArticleDetail';
import { getArticleBySlug, getSameDayArticles, getPrevNextArticles, getStoryPerspectives } from '@/lib/articles';

interface PageProps {
  params: { locale: 'ko' | 'en'; date: string; sequence: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const article = await getArticleBySlug(params.locale, params.date, parseInt(params.sequence));
  if (!article) return { title: 'Article Not Found' };

  const title = params.locale === 'ko' ? article.titleKo : (article.titleEn || article.titleKo);

  return {
    title,
    description: article.summaryKo?.replace(/<[^>]+>/g, '').slice(0, 160),
    openGraph: {
      title,
      description: article.summaryKo?.replace(/<[^>]+>/g, '').slice(0, 160),
      type: 'article',
      publishedTime: article.publishedAt.toISOString(),
      modifiedTime: article.updatedAt.toISOString(),
      authors: article.primarySourceAuthor ? [article.primarySourceAuthor] : undefined,
      tags: article.tags,
      images: article.ogImageUrl ? [{ url: article.ogImageUrl }] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: article.summaryKo?.replace(/<[^>]+>/g, '').slice(0, 160),
      images: article.ogImageUrl ? [article.ogImageUrl] : [],
    },
    other: {
      'article:published_time': article.publishedAt.toISOString(),
      'article:modified_time': article.updatedAt.toISOString(),
      'article:section': article.category,
      'article:tag': article.tags.join(','),
    },
  };
}

export default async function ArticlePage({ params }: PageProps) {
  const locale = params.locale as 'ko' | 'en';
  const date = params.date;
  const sequence = parseInt(params.sequence);

  const [article, sameDayArticles, { prev, next }] = await Promise.all([
    getArticleBySlug(locale, date, sequence),
    getSameDayArticles(locale, date, sequence),
    getPrevNextArticles(locale, date, sequence),
  ]);

  if (!article) notFound();

  // 같은 스토리의 모든 관점 조회 (다중 관점 보도)
  const perspectives = await getStoryPerspectives(article.storyId);

  return (
    <ArticleDetail
      article={article}
      perspectives={perspectives}
      sameDayArticles={sameDayArticles}
      previousArticle={prev}
      nextArticle={next}
      locale={locale}
    />
  );
}