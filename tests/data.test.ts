import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Topology } from 'topojson-specification';
import { checkMap } from '../src/data/checks';
import { CONTINENTS, countries, playable } from '../src/data/countries';
import { normalize } from '../src/game/match';

const topo = JSON.parse(readFileSync(new URL('../public/world.topo.json', import.meta.url), 'utf8')) as Topology;
const codes = countries.map((c) => c.code);

describe('country list', () => {
  it('has every name in countries.txt plus Taiwan, each once', () => {
    const txt = readFileSync(new URL('../countries.txt', import.meta.url), 'utf8')
      .split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^\p{L}$/u.test(l));
    expect(countries.length).toBe(txt.length + 1);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of ['TWN', 'XKX', 'CHI', 'PSE', 'GRL', 'PRI', 'NLD', 'HKG']) expect(codes).toContain(c);
  });
  it('asks only the 202 countries, not the territories in non-sovereign-entries.md', () => {
    const notCountries = 'HKG MAC CHI IMN BMU VGB CYM GIB TCA FRO MAF NCL VIR GUM ASM MNP'.split(' ');
    expect(playable).toHaveLength(202);
    for (const c of playable) expect(notCountries, c.code).not.toContain(c.code);
    for (const code of notCountries) expect(countries.find((c) => c.code === code)!.status, code).not.toBe('country');
    for (const code of ['TWN', 'XKX', 'PSE', 'GRL', 'ABW', 'CUW', 'SXM', 'PYF', 'PRI'])
      expect(playable.map((c) => c.code), code).toContain(code);
  });
  it('puts every country on a practice continent', () => {
    const per = (k: string) => playable.filter((c) => c.continent === k).length;
    for (const k of CONTINENTS) expect(per(k), k).toBeGreaterThanOrEqual(10);
    expect(countries.find((c) => c.code === 'AUS')!.continent).toBe('asia-oceania');
    expect(countries.find((c) => c.code === 'BRA')!.continent).toBe('americas');
    expect(countries.find((c) => c.code === 'CAN')!.continent).toBe('americas');
  });
  it('has names in English and Dutch', () => {
    for (const c of countries) {
      expect(c.names.en, c.code).toBeTruthy();
      expect(c.names.nl, c.code).toBeTruthy();
      expect(c.accepted.en, c.code).toContain(c.names.en);
      expect(c.accepted.nl, c.code).toContain(c.names.nl);
    }
  });
  it('never accepts the same name for two countries', () => {
    for (const lang of ['en', 'nl'] as const) {
      const owner = new Map<string, string>();
      for (const c of countries)
        for (const n of c.accepted[lang]) {
          const k = normalize(n, lang);
          const prev = owner.get(k);
          expect(prev === undefined || prev === c.code, `${lang} "${k}": ${prev} and ${c.code}`).toBe(true);
          owner.set(k, c.code);
        }
    }
  });
});

describe('map', () => {
  it('has exactly one non-empty shape per country and no stray shapes', () => {
    expect(checkMap(codes, topo)).toEqual([]);
  });
  it('reports problems', () => {
    expect(checkMap([...codes, 'ZZZ'], topo)).toContain('ZZZ: 0 shapes (expected 1)');
    expect(checkMap(codes.filter((c) => c !== 'FRA'), topo)).toContain('shape FRA belongs to no country');
  });
});
