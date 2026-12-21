// Only reviewed, item-specific grants or open/public-domain source prefixes belong here.
// Never infer permission from RSS metadata or general news publishers.
type Grant = { mode: 'publisher' | 'adapt'; evidence: string };
const grants: ReadonlyMap<string, Grant> = new Map();

export const approvedPrefixes = [
  'https://arxiv.org/abs/',
  'http://arxiv.org/abs/',
  'https://github.com/',
  'https://www.korea.kr/',
  'https://www.whitehouse.gov/',
  'https://www.federalreserve.gov/',
  'https://www.sec.gov/',
  'https://www.ftc.gov/',
  'https://www.justice.gov/',
  'https://www.fda.gov/',
  'https://www.nasa.gov/',
  'https://www.nist.gov/',
] as const;

export const approvedSources = [...grants]
  .filter(([, grant]) => grant.mode === 'adapt' && grant.evidence.trim())
  .map(([url]) => url);

export function isApprovedUrl(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  return approvedSources.includes(url) || approvedPrefixes.some(prefix => url.startsWith(prefix));
}

export function approvedUrlFilter(field: 'url' | 'primarySourceUrl') {
  return {
    OR: [
      ...approvedPrefixes.map(prefix => ({ [field]: { startsWith: prefix } })),
      ...(approvedSources.length ? [{ [field]: { in: approvedSources } }] : []),
    ],
  };
}

export function maySummarize(items: readonly { url: string }[]) {
  return items.length > 0 && items.every(item => isApprovedUrl(item.url));
}

export function publisherSummary(url: string, supplied?: string | null) {
  const grant = grants.get(url);
  return grant?.mode === 'publisher' && grant.evidence.trim() ? supplied || undefined : undefined;
}

export const publicArticle = {
  status: 'PUBLISHED' as const,
  ...approvedUrlFilter('primarySourceUrl'),
  sources: { some: {}, every: approvedUrlFilter('url') },
};
