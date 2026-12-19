import data from './countries.json';
import type { Lang } from '../game/match';

/** Practice areas: Asia includes Oceania, America is North and South together. */
export const CONTINENTS = ['europe', 'africa', 'asia-oceania', 'americas'] as const;
export type Continent = (typeof CONTINENTS)[number];

export interface Country {
  code: string;
  iso2: string;
  continent: Continent;
  names: Record<Lang, string>;
  accepted: Record<Lang, string[]>;
  capitals: string[];
}

export const countries = data.countries as Country[];
