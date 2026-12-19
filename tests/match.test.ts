import { describe, expect, it } from 'vitest';
import { AnswerMatcher, levenshtein, normalize, tolerance } from '../src/game/match';

describe('normalize', () => {
  it('lower-cases, strips accents and punctuation', () => {
    expect(normalize('  Côte d’Ivoire ', 'en')).toBe('cote divoire');
    expect(normalize('Curaçao', 'en')).toBe('curacao');
    expect(normalize('Guinea-Bissau', 'en')).toBe('guinea bissau');
    expect(normalize('U.S.A.', 'en')).toBe('usa');
    expect(normalize("De Bahama's", 'nl')).toBe('bahamas');
  });
  it('treats & as and / en', () => {
    expect(normalize('Trinidad & Tobago', 'en')).toBe('trinidad and tobago');
    expect(normalize('Trinidad & Tobago', 'nl')).toBe('trinidad en tobago');
  });
  it('ignores a leading the / de / het', () => {
    expect(normalize('The Gambia', 'en')).toBe('gambia');
    expect(normalize('de Filipijnen', 'nl')).toBe('filipijnen');
    expect(normalize('Het Verenigd Koninkrijk', 'nl')).toBe('verenigd koninkrijk');
    expect(normalize('Netherlands', 'en')).toBe('netherlands');
  });
  it('expands St. to Saint / Sint', () => {
    expect(normalize('St. Lucia', 'en')).toBe('saint lucia');
    expect(normalize('St. Maarten', 'nl')).toBe('sint maarten');
  });
});

describe('tolerance and levenshtein', () => {
  it('allows 0 / 1 / 2 typos by length', () => {
    expect(tolerance('usa')).toBe(0);
    expect(tolerance('peru')).toBe(1);
    expect(tolerance('nigeria')).toBe(1);
    expect(tolerance('cambodia')).toBe(2);
    expect(tolerance('new zealand')).toBe(2); // spaces don't count
  });
  it('computes edit distance', () => {
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('same', 'same')).toBe(0);
  });
});

const en = new AnswerMatcher(
  [
    { id: 'NLD', accepted: ['Netherlands', 'Kingdom of the Netherlands', 'Holland'] },
    { id: 'USA', accepted: ['United States', 'United States of America', 'USA'] },
    { id: 'GBR', accepted: ['United Kingdom', 'UK', 'Great Britain'] },
    { id: 'NER', accepted: ['Niger', 'Republic of Niger'] },
    { id: 'NGA', accepted: ['Nigeria', 'Federal Republic of Nigeria'] },
    { id: 'AUT', accepted: ['Austria'] },
    { id: 'AUS', accepted: ['Australia'] },
    { id: 'IRN', accepted: ['Iran'] },
    { id: 'IRQ', accepted: ['Iraq'] },
    { id: 'PER', accepted: ['Peru'] },
    { id: 'CIV', accepted: ['Ivory Coast', "Côte d'Ivoire"] },
    { id: 'GMB', accepted: ['Gambia', 'The Gambia'] },
    { id: 'TTO', accepted: ['Trinidad and Tobago'] },
    { id: 'LCA', accepted: ['Saint Lucia'] },
    { id: 'GIN', accepted: ['Guinea'] },
    { id: 'GNB', accepted: ['Guinea-Bissau'] },
    { id: 'MLI', accepted: ['Mali'] },
    { id: 'MLT', accepted: ['Malta'] },
  ],
  'en',
);

const nl = new AnswerMatcher(
  [
    { id: 'NLD', accepted: ['Nederland', 'Holland'] },
    { id: 'USA', accepted: ['Verenigde Staten', 'Verenigde Staten van Amerika', 'VS', 'Amerika'] },
    { id: 'DEU', accepted: ['Duitsland'] },
    { id: 'NER', accepted: ['Niger'] },
    { id: 'NGA', accepted: ['Nigeria'] },
    { id: 'AUT', accepted: ['Oostenrijk'] },
    { id: 'AUS', accepted: ['Australië'] },
    { id: 'BHS', accepted: ["Bahama's", 'Bahamas'] },
    { id: 'PHL', accepted: ['Filipijnen'] },
    { id: 'TTO', accepted: ['Trinidad en Tobago'] },
    { id: 'CIV', accepted: ['Ivoorkust'] },
    { id: 'BEL', accepted: ['België'] },
  ],
  'nl',
);

describe('AnswerMatcher (English)', () => {
  it('accepts common names, official names and aliases', () => {
    expect(en.check('Netherlands', 'NLD')).toBe(true);
    expect(en.check('the netherlands', 'NLD')).toBe(true);
    expect(en.check('Holland', 'NLD')).toBe(true);
    expect(en.check('Kingdom of the Netherlands', 'NLD')).toBe(true);
    expect(en.check('usa', 'USA')).toBe(true);
    expect(en.check('U.S.A.', 'USA')).toBe(true);
    expect(en.check('UK', 'GBR')).toBe(true);
    expect(en.check("Cote d'Ivoire", 'CIV')).toBe(true);
    expect(en.check('the gambia', 'GMB')).toBe(true);
    expect(en.check('Trinidad & Tobago', 'TTO')).toBe(true);
    expect(en.check('St Lucia', 'LCA')).toBe(true);
    expect(en.check('guinea bissau', 'GNB')).toBe(true);
  });
  it('allows small typos depending on length', () => {
    expect(en.check('Nigerai', 'NGA')).toBe(false); // transposition = 2 edits, 7 letters allows 1
    expect(en.check('Nigerya', 'NGA')).toBe(true);
    expect(en.check('Netherland', 'NLD')).toBe(true);
    expect(en.check('Nethrland', 'NLD')).toBe(true);
    expect(en.check('Nehtrland', 'NLD')).toBe(false); // 3 edits
    expect(en.check('Peruu', 'PER')).toBe(true);
    expect(en.check('Prue', 'PER')).toBe(false);
    expect(en.check('Ivory Cost', 'CIV')).toBe(true);
  });
  it('gives no typo tolerance to names of 3 letters or fewer', () => {
    expect(en.check('USB', 'USA')).toBe(false);
    expect(en.check('UJ', 'GBR')).toBe(false);
  });
  it('never accepts a closer match to a different country', () => {
    expect(en.check('Niger', 'NGA')).toBe(false);
    expect(en.check('Nigeria', 'NER')).toBe(false);
    expect(en.check('Austria', 'AUS')).toBe(false);
    expect(en.check('Australia', 'AUT')).toBe(false);
    expect(en.check('Iran', 'IRQ')).toBe(false);
    expect(en.check('Iraq', 'IRN')).toBe(false);
    expect(en.check('Mali', 'MLT')).toBe(false);
    expect(en.check('Malta', 'MLI')).toBe(false);
    expect(en.check('Guinea', 'GNB')).toBe(false);
  });
  it('rejects empty and wrong answers', () => {
    expect(en.check('', 'NLD')).toBe(false);
    expect(en.check('   ', 'NLD')).toBe(false);
    expect(en.check('Germany', 'NLD')).toBe(false);
  });
  it('accepts only names in the current language', () => {
    expect(en.check('Nederland', 'NLD')).toBe(false);
  });
});

describe('AnswerMatcher (Dutch)', () => {
  it('accepts Dutch names and aliases', () => {
    expect(nl.check('Nederland', 'NLD')).toBe(true);
    expect(nl.check('holland', 'NLD')).toBe(true);
    expect(nl.check('VS', 'USA')).toBe(true);
    expect(nl.check('Amerika', 'USA')).toBe(true);
    expect(nl.check('de Verenigde Staten', 'USA')).toBe(true);
    expect(nl.check('Duitsland', 'DEU')).toBe(true);
    expect(nl.check('Australie', 'AUS')).toBe(true);
    expect(nl.check('belgie', 'BEL')).toBe(true);
    expect(nl.check("de bahama's", 'BHS')).toBe(true);
    expect(nl.check('Filipijnen', 'PHL')).toBe(true);
    expect(nl.check('Trinidad & Tobago', 'TTO')).toBe(true);
    expect(nl.check('Trinidad and Tobago', 'TTO')).toBe(true); // within 2 typos
  });
  it('allows small typos', () => {
    expect(nl.check('Duitsand', 'DEU')).toBe(true);
    expect(nl.check('Oostenrijck', 'AUT')).toBe(true);
    expect(nl.check('Ivorkust', 'CIV')).toBe(true);
    expect(nl.check('Vs', 'USA')).toBe(true);
    expect(nl.check('VK', 'USA')).toBe(false);
  });
  it('never accepts a closer match to a different country', () => {
    expect(nl.check('Niger', 'NGA')).toBe(false);
    expect(nl.check('Nigeria', 'NER')).toBe(false);
  });
  it('rejects English names in Dutch mode', () => {
    expect(nl.check('Germany', 'DEU')).toBe(false);
    expect(nl.check('Austria', 'AUT')).toBe(false);
  });
});
