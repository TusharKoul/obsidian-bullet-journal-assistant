import type { Candidate, Decision } from './migrate';

/** Returns the link only when the whole trimmed text is one wikilink. A `#subpath` is dropped from `target`. */
export function parseWikilink(text: string): { target: string; alias?: string } | null {
  const m = /^\[\[([^[\]|]+?)(?:\|([^[\]]*))?\]\]$/.exec(text.trim());
  if (!m) return null;
  const target = m[1]!.split('#')[0]!.trim();
  if (target === '') return null;
  const alias = m[2]?.trim();
  return alias ? { target, alias } : { target };
}

/** Resolves a link target, as seen from `sourcePath`, to a project file path, or null when it isn't a project. */
export type ResolveProject = (target: string, sourcePath: string) => string | null;

/** Master Decision 8: the nearest ancestor whose whole text is a wikilink that resolves to a project. */
export function findProject(chain: string[], sourcePath: string, resolve: ResolveProject): { target: string; path: string; index: number } | null {
  for (let i = chain.length - 1; i >= 0; i--) {
    const link = parseWikilink(chain[i]!);
    if (!link) continue;
    const path = resolve(link.target, sourcePath);
    if (path !== null) return { target: link.target, path, index: i };
  }
  return null;
}

/** Spec §8 step 4 and §9 group 1: project tasks park instead of going to this month (daily) or also may park (previous month). */
export function availableChoices(c: Candidate, context: 'daily' | 'previousMonth'): Decision['kind'][] {
  const p = c.project !== undefined;
  if (context === 'daily') return p ? ['today', 'future', 'park', 'done', 'drop', 'skip'] : ['today', 'month', 'future', 'done', 'drop', 'skip'];
  return p ? ['month', 'future', 'park', 'done', 'drop', 'skip'] : ['month', 'future', 'done', 'drop', 'skip'];
}
