// ── Dependency-free fuzzy matching for a closed vocabulary ───────────────────
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}
export const ratio = (a: string, b: string) => (Math.max(a.length, b.length) ? 1 - levenshtein(a, b) / Math.max(a.length, b.length) : 1);

export function score(query: string, candidate: string): number {
  const q = query.toLowerCase().trim(), c = candidate.toLowerCase().trim();
  if (!q || !c) return 0;
  if (q === c) return 1;
  if (c.startsWith(q) && q.length >= 3) return 0.9;
  if (c.includes(q) && q.length >= 4) return 0.82;
  for (const w of c.split(/\s+/)) {
    if (w === q) return 0.86;
    if (w.startsWith(q) && q.length >= 3) return 0.8;
    const wr = ratio(q, w); // STT-grade misspelling of one word ("ridgelne")
    if (q.length >= 5 && wr >= 0.75) return wr * 0.9;
  }
  const r = ratio(q, c);
  return r >= 0.7 ? r * 0.8 : r * 0.5;
}

export type Match<T> = { item: T; score: number } | null;
export function findInText<T>(text: string, candidates: readonly T[], toStr: (t: T) => string, threshold = 0.74): Match<T> {
  const words = text.split(/\s+/).filter(Boolean);
  let best: Match<T> = null;
  const consider = (frag: string) => {
    for (const item of candidates) {
      const s = score(frag, toStr(item));
      if (s >= threshold && (!best || s > best.score)) best = { item, score: s };
    }
  };
  consider(text);
  for (let i = 0; i < words.length; i++) { consider(words[i]); if (i + 1 < words.length) consider(`${words[i]} ${words[i + 1]}`); }
  return best;
}
