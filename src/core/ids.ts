const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
const GENERATED_RE = /^t[0-9a-z]{4,6}$/;

function candidate(len: number, rng: () => number): string {
  let s = 't';
  for (let i = 0; i < len; i++) s += ALPHABET[Math.floor(rng() * 36)];
  return s;
}

/** A fresh task ID (`t` + 4–6 base36 chars) not in `existing`. */
export function generateId(existing: ReadonlySet<string>, rng: () => number = Math.random): string {
  for (const len of [4, 5]) {
    for (let i = 0; i < 20; i++) {
      const id = candidate(len, rng);
      if (!existing.has(id)) return id;
    }
  }
  for (;;) {
    const id = candidate(6, rng);
    if (!existing.has(id)) return id;
  }
}

/** Returns a generator; each ID it produces is added to `existing`, so a batch never repeats. */
export function createIdSource(existing: Set<string>, rng: () => number = Math.random): () => string {
  return () => {
    const id = generateId(existing, rng);
    existing.add(id);
    return id;
  };
}

export function isGeneratedId(s: string): boolean {
  return GENERATED_RE.test(s);
}
