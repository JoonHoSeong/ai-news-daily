import { prisma } from '@/lib/db';
import { publicSite } from '@ai-news/shared/public-site';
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
  if (!article) return { title: params.locale === 'ko' ? '원문에서 읽기' : 'Read the original', robots: { index: false } };

  const isEn = params.locale === 'en';
  const title = isEn ? (article.titleEn || article.titleKo) : article.titleKo;
  const rawSummary = isEn ? (article.summaryEn || article.summaryKo) : article.summaryKo;
  const description = rawSummary
    ?.replace(/<[^>]+>/g, '')
    .replace(/\s*\[\d+\]/g, '')
    .trim()
    .slice(0, 160);
  const canonicalPath = `/${params.locale}/d/${params.date}/${params.sequence}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
      languages: {
        ko: `/ko/d/${params.date}/${params.sequence}`,
        en: `/en/d/${params.date}/${params.sequence}`,
        'x-default': `/ko/d/${params.date}/${params.sequence}`,
      },
    },
    openGraph: {
      title,
      description,
      url: `${publicSite}${canonicalPath}`,
      locale: isEn ? 'en_US' : 'ko_KR',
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
      description,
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

  if (!article) {
    const original = await prisma.article.findFirst({
      where: { slug: `${date}/${sequence}`, status: 'PUBLISHED' },
      select: { primarySourceUrl: true },
    });
    if (!original || !/^https?:\/\//i.test(original.primarySourceUrl)) notFound();
    const url = new URL(original.primarySourceUrl);
    if (url.username || url.password) notFound();
    return (
      <section className="mx-auto max-w-2xl space-y-5 py-10">
        <h1 className="text-2xl font-bold">{locale === 'ko' ? '원문에서 읽기' : 'Read the original'}</h1>
        <p>{locale === 'ko' ? '이 기사에는 원문 링크만 제공합니다.' : 'Only the source link is available for this story.'}</p>
        <a className="inline-block font-semibold text-primary underline" href={url.href} rel="noopener noreferrer" target="_blank">
          {url.hostname}
        </a>
      </section>
    );
  }

  // 같은 스토리의 모든 관점 조회 (다중 관점 보도)
  const perspectives = await getStoryPerspectives(article.storyId);
  const articleTitle = locale === 'en' ? (article.titleEn || article.titleKo) : article.titleKo;
  const articleDesc = (locale === 'en' ? (article.summaryEn || article.summaryKo) : article.summaryKo)
    ?.replace(/<[^>]+>/g, '')
    .replace(/\s*\[\d+\]/g, '')
    .slice(0, 200);
  const siteName = locale === 'en' ? 'AI News Daily' : 'AI 뉴스 데일리';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: articleTitle,
    description: articleDesc,
    ...(article.ogImageUrl ? { image: [article.ogImageUrl] } : {}),
    datePublished: article.publishedAt.toISOString(),
    dateModified: article.updatedAt.toISOString(),
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${publicSite}/${locale}/d/${date}/${sequence}`,
    },
    inLanguage: locale,
    author: {
      '@type': 'Organization',
      name: siteName,
      url: publicSite,
    },
    publisher: {
      '@type': 'Organization',
      name: siteName,
      url: publicSite,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ArticleDetail
        article={article}
        perspectives={perspectives}
        sameDayArticles={sameDayArticles}
        previousArticle={prev}
        nextArticle={next}
        locale={locale}
      />
    </>
  );
}