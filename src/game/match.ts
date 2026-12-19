// Forgiving answer matching. See CLAUDE.md "Answer matching" and NOTES.md.

export type Lang = 'en' | 'nl';

const LEADING_ARTICLES = /^(the|de|het) /;

/** Word replacements applied after punctuation is removed. */
const WORD_MAP: Record<Lang, Record<string, string>> = {
  en: { st: 'saint', ste: 'sainte', mt: 'mount' },
  nl: { st: 'sint' },
};

/** Lower case, no accents, no punctuation, "&" as and/en, no leading article, single spaces. */
export function normalize(text: string, lang: Lang): string {
  let s = text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '') // accents
    .replace(/ß/g, 'ss')
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/&/g, lang === 'nl' ? ' en ' : ' and ')
    .replace(/['’‘`´.]/g, '') // apostrophes and dots join: "Bahama's" → bahamas, "U.S.A." → usa
    .replace(/[^\p{L}\p{N}]+/gu, ' ') // other punctuation and hyphens become spaces
    .trim();
  const words = s.split(' ').map((w) => WORD_MAP[lang][w] ?? w);
  s = words.join(' ');
  return s.replace(LEADING_ARTICLES, '');
}

/** How many typos a name of this length allows. */
export function tolerance(name: string): number {
  const len = name.replace(/ /g, '').length;
  if (len >= 8) return 2;
  if (len >= 4) return 1;
  return 0;
}

export function levenshtein(a: string, b: string, max = Infinity): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** An answer target: an id (e.g. a country code) and the names that count as correct for it. */
export interface Answerable {
  id: string;
  accepted: string[];
}

/** Normalised answer lists, prepared once per language and mode. */
export class AnswerMatcher {
  private entries: { id: string; names: string[] }[];
  private lang: Lang;

  constructor(items: Answerable[], lang: Lang) {
    this.lang = lang;
    this.entries = items.map((it) => ({
      id: it.id,
      names: [...new Set(it.accepted.map((n) => normalize(n, lang)).filter(Boolean))],
    }));
  }

  /** Smallest edit distance from the input to any name of this entry. */
  private distance(input: string, names: string[], max = Infinity): number {
    let best = Infinity;
    for (const n of names) best = Math.min(best, levenshtein(input, n, Math.min(max, best)));
    return best;
  }

  /** Is `answer` an acceptable answer for the item with this id? */
  check(answer: string, id: string): boolean {
    const input = normalize(answer, this.lang);
    if (!input) return false;
    const target = this.entries.find((e) => e.id === id);
    if (!target) throw new Error(`Unknown answer id ${id}`);

    // Distance to the target, counting only names whose typo tolerance covers it.
    let targetDist = Infinity;
    for (const n of target.names) {
      const d = levenshtein(input, n, tolerance(n));
      if (d <= tolerance(n)) targetDist = Math.min(targetDist, d);
    }
    if (targetDist === Infinity) return false;
    if (targetDist === 0) return true;

    // Reject if a different item is a strictly closer match ("Niger" is not "Nigeria").
    for (const e of this.entries) {
      if (e.id === id) continue;
      if (this.distance(input, e.names, targetDist - 1) < targetDist) return false;
    }
    return true;
  }
}
