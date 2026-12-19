import type { Lang } from './game/match';

import type { Stats } from './game/stats';

const KEY = {
  lang: 'countryguesser.lang',
  best: 'countryguesser.best',
  area: 'countryguesser.area',
  length: 'countryguesser.length',
  learn: 'countryguesser.learn',
  stats: 'countryguesser.stats',
};

function get(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage can be blocked (private mode); the game still works
  }
}
function set(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

export function loadLang(): Lang {
  const saved = get(KEY.lang);
  if (saved === 'en' || saved === 'nl') return saved;
  return navigator.language.toLowerCase().startsWith('nl') ? 'nl' : 'en';
}
export const saveLang = (lang: Lang) => set(KEY.lang, lang);

/** Best score per mode. */
export function loadBest(mode: string): number | null {
  const n = Number(get(`${KEY.best}.${mode}`));
  return get(`${KEY.best}.${mode}`) === null || Number.isNaN(n) ? null : n;
}
export function saveBest(mode: string, score: number): void {
  const best = loadBest(mode);
  if (best === null || score > best) set(`${KEY.best}.${mode}`, String(score));
}

/** The practice area: 'world' or a continent id. */
export const loadArea = (): string => get(KEY.area) ?? 'world';
export const saveArea = (area: string) => set(KEY.area, area);

/** Round length: '10', '25' or 'all'. */
export const loadLength = (): string => get(KEY.length) ?? '10';
export const saveLength = (length: string) => set(KEY.length, length);

/** Whether "my mistakes" mode is on. */
export const loadLearn = (): boolean => get(KEY.learn) === '1';
export const saveLearn = (on: boolean) => set(KEY.learn, on ? '1' : '0');

/** Answer history per country, per mode. */
export function loadStats(mode: string): Stats {
  try {
    const s = JSON.parse(get(`${KEY.stats}.${mode}`) ?? '{}');
    return s && typeof s === 'object' ? s : {};
  } catch {
    return {};
  }
}
export const saveStats = (mode: string, stats: Stats) => set(`${KEY.stats}.${mode}`, JSON.stringify(stats));
export function clearStats(mode: string): void {
  try {
    localStorage.removeItem(`${KEY.stats}.${mode}`);
  } catch {
    /* ignore */
  }
}
