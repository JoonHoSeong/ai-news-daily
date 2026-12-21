import { notFound, redirect } from 'next/navigation';
import { desks } from '@ai-news/shared/news';
import type { Category } from '@ai-news/shared/types';

export default function CategoryPage({ params }: { params: { locale: string; category: string } }) {
  const category = params.category.toUpperCase() as Category;
  if (category === 'BREAKING' || category === 'TODAY') redirect('/' + params.locale);
  for (const desk of desks) {
    const topic = desk.topics.find(t => t.categories.includes(category));
    if (topic) redirect('/' + params.locale + '?desk=' + desk.id + '&topic=' + topic.id);
  }
  notFound();
}
