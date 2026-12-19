// Downloads the World Bank country list and saves a snapshot (individual economies only).
// Run: npm run data:worldbank
import { writeFileSync } from 'node:fs';

const URL = 'https://api.worldbank.org/v2/country?format=json&per_page=400';
const res = await fetch(URL);
if (!res.ok) throw new Error(`World Bank API: HTTP ${res.status}`);
const [meta, rows] = await res.json();
if (rows.length !== meta.total) throw new Error(`Got ${rows.length} of ${meta.total} rows; raise per_page`);

const economies = rows
  .filter((r) => r.region.id !== 'NA') // aggregates have region "NA"
  .map((r) => ({
    id: r.id,
    iso2: r.iso2Code,
    name: r.name,
    region: r.region.value.trim(),
    capital: r.capitalCity || null,
  }))
  .sort((a, b) => a.id.localeCompare(b.id));

const snapshot = {
  source: URL,
  downloaded: new Date().toISOString().slice(0, 10),
  count: economies.length,
  economies,
};
writeFileSync(new URL('../data/worldbank-countries.json', import.meta.url), JSON.stringify(snapshot, null, 2) + '\n');
console.log(`Saved ${economies.length} economies (of ${rows.length} rows).`);
