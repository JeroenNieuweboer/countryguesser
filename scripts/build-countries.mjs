// Builds src/data/countries.json: the World Bank list (+ Taiwan) with names from world-countries.
// Run: npm run data:countries   (WB_SNAPSHOT=path overrides the snapshot, for development only)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { normalize } from '../src/game/match.ts';

const require = createRequire(import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const wbPath = process.env.WB_SNAPSHOT ?? new URL('../data/worldbank-countries.json', import.meta.url);
const wb = JSON.parse(readFileSync(wbPath, 'utf8'));
const extra = read('../data/extra-countries.json');
const aliases = read('../data/aliases.json');
const wc = require('world-countries/countries.json');
const wcByCode = new Map(wc.map((c) => [c.cca3, c]));
const LANGS = ['en', 'nl'];
const latin = (s) => /^[\p{Script=Latin}\p{N}\p{P}\p{Zs}'’]+$/u.test(s);

const list = [...wb.economies, ...extra.addToList];
const problems = [];
const countries = list.map((e) => {
  const own = extra.ownEntries[e.id];
  const w = wcByCode.get(extra.worldCountriesCode[e.id] ?? e.id);
  if (!own && !w) problems.push(`${e.id} (${e.name}): no world-countries match and no own entry`);
  const names = {}, official = {};
  if (own) Object.assign(names, own.names), Object.assign(official, own.official);
  else if (w) {
    names.en = w.name.common; official.en = w.name.official;
    names.nl = w.translations.nld?.common ?? w.name.common; official.nl = w.translations.nld?.official ?? w.name.official;
  }
  for (const l of LANGS) names[l] = aliases.names[l][e.id] ?? names[l];
  const accepted = {
    en: [names.en, official.en, e.name, ...(w?.altSpellings ?? []).filter((s) => s.length > 2 && latin(s))],
    nl: [names.nl, official.nl],
  };
  for (const l of LANGS) {
    accepted[l].push(...(aliases.accept[l][e.id] ?? []));
    const rejected = new Set((aliases.reject[l][e.id] ?? []).map((n) => normalize(n, l)));
    accepted[l] = [...new Set(accepted[l].filter((n) => n && !rejected.has(normalize(n, l))))];
  }
  return {
    code: e.id,
    iso2: e.iso2,
    region: e.region,
    names,
    accepted,
    capitals: own?.capitals ?? w?.capital ?? (e.capital ? [e.capital] : []),
  };
});

// A name accepted for two countries is ambiguous: keep it only where it is the display name.
for (const l of LANGS) {
  const owners = new Map();
  for (const c of countries) for (const n of c.accepted[l]) {
    const k = normalize(n, l);
    owners.set(k, [...new Set([...(owners.get(k) ?? []), c])]);
  }
  for (const [k, cs] of owners) {
    if (cs.length < 2) continue;
    for (const c of cs) {
      if (normalize(c.names[l], l) === k && cs.filter((o) => normalize(o.names[l], l) === k).length === 1) continue;
      c.accepted[l] = c.accepted[l].filter((n) => normalize(n, l) !== k);
    }
    console.log(`ambiguous ${l} name "${k}": ${cs.map((c) => c.code).join(', ')}`);
  }
}

if (problems.length) throw new Error('Country data problems:\n' + problems.join('\n'));
countries.sort((a, b) => a.code.localeCompare(b.code));
const out = { worldBankDownloaded: wb.downloaded, count: countries.length, countries };
writeFileSync(new URL('../src/data/countries.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(`Wrote ${countries.length} countries (World Bank snapshot ${wb.downloaded}).`);
