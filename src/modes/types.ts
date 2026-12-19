import type { Country } from '../data/countries';
import type { Lang } from '../game/match';

/** One question: which country to show, the answer to reveal, and the answers that count. */
export interface Question {
  id: string;
  country: Country;
  answer: string;
  accepted: string[];
}

/** A game mode turns a country into a question. Adding a mode = adding a file like countryOnMap.ts. */
export interface Mode {
  id: string;
  title: Record<Lang, string>;
  prompt: Record<Lang, string>;
  /** Countries this mode can ask about (e.g. a capitals mode skips countries without a capital). */
  pool(countries: Country[]): Country[];
  question(country: Country, lang: Lang): Question;
}
