export const publicSite = 'https://news.slothprogrammer.cloud';

export function articleLink(slug: string): string {
  if (!/^\d{4}-\d{2}-\d{2}\/\d+$/.test(slug)) throw new Error('Invalid article slug');
  return publicSite + '/ko/d/' + slug;
}
