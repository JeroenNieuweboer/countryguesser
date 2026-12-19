// Per-country answer history, for the statistics screen and the "my mistakes" mode.

/** How many recent answers count for "my mistakes". */
export const RECENT = 3;
/** How much more often a country comes up per recent mistake, in "my mistakes" mode. */
export const MISTAKE_WEIGHT = 10;
/** How much rarer a country gets per recent right answer (with no recent mistakes). */
export const RIGHT_DAMPING = 0.5;

export interface CountryStat {
  right: number;
  wrong: number;
  /** The last RECENT answers, oldest first: '1' right, '0' wrong. */
  recent: string;
}
export type Stats = Record<string, CountryStat>;

export function record(stats: Stats, code: string, correct: boolean): Stats {
  const s = stats[code] ?? { right: 0, wrong: 0, recent: '' };
  return {
    ...stats,
    [code]: {
      right: s.right + (correct ? 1 : 0),
      wrong: s.wrong + (correct ? 0 : 1),
      recent: (s.recent + (correct ? '1' : '0')).slice(-RECENT),
    },
  };
}

/** Mistakes among the recent answers: 0 when the last RECENT answers were all right. */
export const recentMistakes = (s: CountryStat | undefined): number =>
  s ? [...s.recent].filter((r) => r === '0').length : 0;

/**
 * Pick weight in "my mistakes" mode. Never asked: 1. Each recent mistake adds MISTAKE_WEIGHT.
 * With no recent mistakes, each recent right answer makes it a bit rarer: 1 / (1 + RIGHT_DAMPING × n).
 */
export function mistakeWeight(s: CountryStat | undefined): number {
  const wrong = recentMistakes(s);
  if (wrong) return 1 + MISTAKE_WEIGHT * wrong;
  return 1 / (1 + RIGHT_DAMPING * (s?.recent.length ?? 0));
}

/** `n` different items, each picked with a chance proportional to its weight (Efraimidis–Spirakis). */
export function weightedSample<T>(items: T[], n: number, weight: (x: T) => number, rng: () => number = Math.random): T[] {
  return items
    .map((x) => ({ x, key: Math.pow(rng(), 1 / Math.max(weight(x), 1e-9)) }))
    .sort((a, b) => b.key - a.key)
    .slice(0, n)
    .map((e) => e.x);
}

export interface Row {
  code: string;
  right: number;
  asked: number;
  share: number;
}

/** Asked countries, best first (by share right, then by how often asked). Reverse for worst first. */
export function ranking(stats: Stats, codes: string[]): Row[] {
  return codes
    .map((code) => {
      const s = stats[code];
      const asked = s ? s.right + s.wrong : 0;
      return { code, right: s?.right ?? 0, asked, share: asked ? (s!.right / asked) : 0 };
    })
    .filter((r) => r.asked > 0)
    .sort((a, b) => b.share - a.share || b.asked - a.asked || a.code.localeCompare(b.code));
}
