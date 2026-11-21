import type { FileEdit } from './edits';
import type { CarriedBlock } from './migrate';

type Entry = { kind: 'group'; text: string; children: Entry[] } | { kind: 'lines'; lines: string[] };

/** Merges blocks into one tree: identical chain prefixes share their parent lines. Indentation is `\t`. */
export function renderCarried(blocks: CarriedBlock[]): string[] {
  const root: Entry[] = [];
  for (const b of blocks) {
    let level = root;
    for (const text of b.chain) {
      let g = level.find((e): e is Extract<Entry, { kind: 'group' }> => e.kind === 'group' && e.text === text);
      if (!g) {
        g = { kind: 'group', text, children: [] };
        level.push(g);
      }
      level = g.children;
    }
    level.push({ kind: 'lines', lines: b.lines });
  }
  const out: string[] = [];
  const walk = (list: Entry[], depth: number) => {
    for (const e of list) {
      if (e.kind === 'lines') out.push(...e.lines.map(l => '\t'.repeat(depth) + l));
      else {
        out.push(`${'\t'.repeat(depth)}- ${e.text}`);
        walk(e.children, depth + 1);
      }
    }
  };
  walk(root, 0);
  return out;
}

/** Inserts each block under `## Carried over`, reusing chain lines already there. */
export function carriedEdit(path: string, blocks: CarriedBlock[]): FileEdit {
  return {
    path,
    ops: blocks.map(b => ({ kind: 'insertItems', headings: ['Carried over'], createHeading: 'Carried over', chain: b.chain, lines: b.lines })),
  };
}
