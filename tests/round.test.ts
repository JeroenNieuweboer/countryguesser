import { describe, expect, it } from 'vitest';
import { countries } from '../src/data/countries';
import { Round, sample } from '../src/game/round';
import { countryOnMap } from '../src/modes/countryOnMap';
import { AnswerMatcher, type Lang } from '../src/game/match';

const realMatcher = (lang: Lang) =>
  new AnswerMatcher(countries.map((c) => ({ id: c.code, accepted: c.accepted[lang] })), lang);

/** Small deterministic random generator for repeatable tests. */
function seeded(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

describe('sample', () => {
  it('picks n different items', () => {
    const items = Array.from({ length: 50 }, (_, i) => i);
    for (let s = 1; s < 20; s++) {
      const picked = sample(items, 10, seeded(s));
      expect(picked).toHaveLength(10);
      expect(new Set(picked).size).toBe(10);
    }
  });
  it('returns everything when asked for more than there is', () => {
    expect(sample([1, 2, 3], 10).sort()).toEqual([1, 2, 3]);
  });
  it('can pick every item', () => {
    const seen = new Set<number>();
    const rng = seeded(7);
    for (let i = 0; i < 200; i++) sample([0, 1, 2, 3, 4], 2, rng).forEach((x) => seen.add(x));
    expect(seen.size).toBe(5);
  });
});

describe('country question maker', () => {
  it('asks about every country, with the name in the chosen language', () => {
    expect(countryOnMap.pool(countries)).toHaveLength(countries.length);
    const nld = countries.find((c) => c.code === 'NLD')!;
    expect(countryOnMap.question(nld, 'en').answer).toBe('Netherlands');
    expect(countryOnMap.question(nld, 'nl').answer).toBe('Nederland');
    expect(countryOnMap.question(nld, 'nl').accepted).toContain('Holland');
  });
});

describe('Round', () => {
  it('has 10 different countries and keeps score', () => {
    const round = new Round(countryOnMap, countries, 'en', { rng: seeded(3) });
    expect(round.questions).toHaveLength(10);
    expect(new Set(round.questions.map((q) => q.id)).size).toBe(10);
    let expected = 0;
    round.questions.forEach((q, i) => {
      const right = i % 2 === 0;
      if (right) expected++;
      expect(round.answer(right ? q.answer : '').correct).toBe(right);
    });
    expect(round.done).toBe(true);
    expect(round.score).toBe(expected);
    expect(() => round.answer('x')).toThrow();
  });

  it('accepts every country by its own displayed name, in both languages', () => {
    for (const lang of ['en', 'nl'] as const) {
      const round = new Round(countryOnMap, countries, lang, { size: countries.length });
      for (const q of round.questions) expect(round.answer(q.answer).correct, `${lang} ${q.answer}`).toBe(true);
    }
  });

  it('can practise one continent, still checking answers against the whole world', () => {
    for (let s = 1; s < 10; s++) {
      const round = new Round(countryOnMap, countries, 'en', { rng: seeded(s), only: (c) => c.continent === 'africa' });
      expect(round.questions).toHaveLength(10);
      expect(round.questions.every((q) => q.country.continent === 'africa')).toBe(true);
    }
    const round = new Round(countryOnMap, countries, 'en', {
      size: 1,
      only: (c) => c.code === 'NGA',
    });
    expect(round.answer('Niger').correct).toBe(false); // Niger is in Africa too, but the rule holds for any area
  });

  it('uses real data for close names', () => {
    const matchers = { en: realMatcher('en'), nl: realMatcher('nl') };
    const ask = (lang: Lang, code: string, answer: string) => matchers[lang].check(answer, code);
    expect(ask('en', 'NGA', 'Niger')).toBe(false);
    expect(ask('en', 'AUS', 'Austria')).toBe(false);
    expect(ask('en', 'NLD', 'holand')).toBe(true);
    expect(ask('en', 'USA', 'USA')).toBe(true);
    expect(ask('en', 'GBR', 'uk')).toBe(true);
    expect(ask('en', 'CIV', "cote d'ivoire")).toBe(true);
    expect(ask('nl', 'DEU', 'duitsland')).toBe(true);
    expect(ask('nl', 'DEU', 'Germany')).toBe(false);
    expect(ask('nl', 'NLD', 'Holland')).toBe(true);
    expect(ask('nl', 'BHS', "Bahama's")).toBe(true);
    expect(ask('nl', 'COD', 'Congo')).toBe(false);
    expect(ask('nl', 'COG', 'Congo')).toBe(true);
    expect(ask('nl', 'AUT', 'Oostenrijk')).toBe(true);
    expect(ask('nl', 'TWN', 'Taiwan')).toBe(true);
});
});
