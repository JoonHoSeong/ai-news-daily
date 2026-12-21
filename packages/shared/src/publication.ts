// Only reviewed, item-specific grants belong here. Never infer permission from RSS metadata.
type Grant = { mode: 'publisher' | 'adapt'; evidence: string };
const grants: ReadonlyMap<string, Grant> = new Map();

export const approvedSources = [...grants]
  .filter(([, grant]) => grant.mode === 'adapt' && grant.evidence.trim())
  .map(([url]) => url);

export function maySummarize(items: readonly { url: string }[]) {
  return items.length > 0 && items.every(item => approvedSources.includes(item.url));
}

export function publisherSummary(url: string, supplied?: string | null) {
  const grant = grants.get(url);
  return grant?.mode === 'publisher' && grant.evidence.trim() ? supplied || undefined : undefined;
}

export const publicArticle = {
  status: 'PUBLISHED' as const,
  promptVersion: 'rights-reviewed-v1',
  primarySourceUrl: { in: approvedSources },
  sources: { some: {}, every: { url: { in: approvedSources } } },
};
