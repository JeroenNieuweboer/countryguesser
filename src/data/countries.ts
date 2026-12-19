import data from './countries.json';
import type { Lang } from '../game/match';

/** Practice areas: Asia includes Oceania, America is North and South together. */
export const CONTINENTS = ['europe', 'africa', 'asia-oceania', 'americas'] as const;
export type Continent = (typeof CONTINENTS)[number];

/** Only 'country' entries are asked; the others are on the World Bank list for statistics only. */
export type Status = 'country' | 'territory' | 'special-region';

export interface Country {
  code: string;
  status: Status;
  iso2: string;
  continent: Continent;
  names: Record<Lang, string>;
  accepted: Record<Lang, string[]>;
  capitals: string[];
}

/** Every entry: the World Bank list plus Taiwan. Answers are checked against all of them. */
export const countries = data.countries as Country[];
/** The entries the game asks about. */
export const playable = countries.filter((c) => c.status === 'country');
