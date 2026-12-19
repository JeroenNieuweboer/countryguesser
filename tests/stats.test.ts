import { describe, expect, it } from 'vitest';
import { countries } from '../src/data/countries';
import { Round } from '../src/game/round';
import { mistakeWeight, ranking, record, recentMistakes, weightedSample, type Stats } from '../src/game/stats';
import { countryOnMap } from '../src/modes/countryOnMap';

function seeded(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

describe('stats', () => {
  it('counts answers and remembers only the recent ones', () => {
    let s: Stats = {};
    s = record(s, 'NLD', false);
    expect(s.NLD).toEqual({ right: 0, wrong: 1, recent: '0' });
    expect(recentMistakes(s.NLD)).toBe(1);
    s = record(record(s, 'NLD', true), 'NLD', true);
    expect(recentMistakes(s.NLD)).toBe(1); // wrong, right, right: still practised
    s = record(s, 'NLD', true);
    expect(s.NLD).toEqual({ right: 3, wrong: 1, recent: '111' });
    expect(recentMistakes(s.NLD)).toBe(0);
    expect(mistakeWeight(s.NLD)).toBe(0.4); // three right in a row: a bit rarer than never asked
    expect(mistakeWeight({ right: 1, wrong: 0, recent: '1' })).toBeCloseTo(2 / 3);
    expect(mistakeWeight(undefined)).toBe(1);
    expect(mistakeWeight({ right: 0, wrong: 2, recent: '00' })).toBe(21);
  });

  it('ranks asked countries by share right', () => {
    const s: Stats = {
      A: { right: 1, wrong: 1, recent: '01' },
      B: { right: 3, wrong: 0, recent: '111' },
      C: { right: 0, wrong: 2, recent: '00' },
      D: { right: 1, wrong: 0, recent: '1' },
    };
    expect(ranking(s, ['A', 'B', 'C', 'D', 'E']).map((r) => r.code)).toEqual(['B', 'D', 'A', 'C']);
    expect(ranking(s, ['A'])[0]).toMatchObject({ right: 1, asked: 2, share: 0.5 });
  });
});

describe('weightedSample', () => {
  it('picks different items and favours heavy ones', () => {
    const items = Array.from({ length: 100 }, (_, i) => i);
    const rng = seeded(5);
    let heavy = 0;
    for (let k = 0; k < 200; k++) {
      const picked = weightedSample(items, 10, (x) => (x < 5 ? 21 : 1), rng);
      expect(new Set(picked).size).toBe(10);
      heavy += picked.filter((x) => x < 5).length;
    }
    // 5 of 100 items, weighted 21×: about half of each round instead of 0.5 per round.
    expect(heavy / 200).toBeGreaterThan(3);
  });
});

describe('Round options', () => {
  const only = (c: { status: string }) => c.status === 'country';
  it('can ask every country once', () => {
    const round = new Round(countryOnMap, countries, 'en', { size: Infinity, only });
    expect(round.questions).toHaveLength(202);
    expect(new Set(round.questions.map((q) => q.id)).size).toBe(202);
  });
  it('asks recent mistakes much more often, never twice in a round', () => {
    const stats: Stats = { NER: { right: 0, wrong: 1, recent: '0' }, AUT: { right: 0, wrong: 1, recent: '0' } };
    const rng = seeded(11);
    let hits = 0;
    for (let k = 0; k < 100; k++) {
      const round = new Round(countryOnMap, countries, 'en', { rng, only, size: 25, weight: (c) => mistakeWeight(stats[c.code]) });
      expect(new Set(round.questions.map((q) => q.id)).size).toBe(25);
      hits += round.questions.filter((q) => q.id in stats).length;
    }
    expect(hits / 100).toBeGreaterThan(1); // without weights about 0.25 per round
  });
});
