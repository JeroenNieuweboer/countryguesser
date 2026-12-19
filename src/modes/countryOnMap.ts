import type { Mode } from './types';

/** Version 1: a country is highlighted on the map; type its name. */
export const countryOnMap: Mode = {
  id: 'country',
  title: { en: 'Countries', nl: 'Landen' },
  prompt: { en: 'Which country is this?', nl: 'Welk land is dit?' },
  pool: (countries) => countries,
  question: (country, lang) => ({
    id: country.code,
    country,
    answer: country.names[lang],
    accepted: country.accepted[lang],
  }),
};
