import data from './countries.json';
import type { Lang } from '../game/match';

export interface Country {
  code: string;
  iso2: string;
  region: string;
  names: Record<Lang, string>;
  accepted: Record<Lang, string[]>;
  capitals: string[];
}

export const countries: Country[] = data.countries;
export const worldBankDownloaded: string = data.worldBankDownloaded;
