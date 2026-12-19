// Builds public/world.topo.json (and the coarse public/globe.topo.json) from Natural Earth 10m admin-0 countries.
// Run: npm run data:map   (after npm run data:countries)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { geoArea } from 'd3-geo';
import { feature } from 'topojson-client';
import { checkMap, MAP_OBJECT, isNeutralId } from '../src/data/checks.ts';

const SRC = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson';
const root = new URL('..', import.meta.url).pathname;
const cache = `${root}.cache`;
const raw = `${cache}/ne_10m_admin_0_countries.geojson`;
const mapped = `${cache}/ne-mapped.geojson`;
const out = `${root}public/world.topo.json`;

if (!existsSync(raw)) {
  mkdirSync(cache, { recursive: true });
  console.log('Downloading Natural Earth…');
  const res = await fetch(SRC);
  if (!res.ok) throw new Error(`Natural Earth: HTTP ${res.status}`);
  writeFileSync(raw, Buffer.from(await res.arrayBuffer()));
}

const { countries } = JSON.parse(readFileSync(`${root}src/data/countries.json`, 'utf8'));
const mapping = JSON.parse(readFileSync(`${root}data/map-mapping.json`, 'utf8'));
const codes = new Set(countries.map((c) => c.code));
const neutral = new Set(mapping.neutral);
const ne = JSON.parse(readFileSync(raw, 'utf8'));

const unknown = [];
const origArea = new Map();
for (const f of ne.features) {
  const p = f.properties;
  const adm = p.ADM0_A3, eh = p.ISO_A3_EH;
  let id = mapping.toCountry[adm] ?? (codes.has(eh) ? eh : codes.has(adm) ? adm : null);
  if (id && !codes.has(id)) throw new Error(`map-mapping.json sends ${adm} to ${id}, which is not in the country list`);
  if (!id) {
    if (!neutral.has(adm)) unknown.push(`${adm} (${p.NAME}, ISO_A3_EH ${eh})`);
    id = `_${adm}`;
  }
  f.properties = { id };
  if (!isNeutralId(id)) origArea.set(id, (origArea.get(id) ?? 0) + geoArea(f));
}
if (unknown.length) throw new Error('Natural Earth shapes with no country and not listed as neutral:\n' + unknown.join('\n'));
writeFileSync(mapped, JSON.stringify(ne));

execFileSync(`${root}node_modules/.bin/mapshaper`, [
  '-i', mapped, 'name=' + MAP_OBJECT,
  '-dissolve', 'id',
  '-simplify', 'variable', 'interval=Math.min(5000, Math.max(20, Math.sqrt(this.area) / 100))', 'keep-shapes',
  '-o', out, 'format=topojson', 'id-field=id', 'quantization=1000000',
], { stdio: 'inherit' });

// A coarse copy for the rotating globe behind the menus: only looks, never used for questions.
execFileSync(`${root}node_modules/.bin/mapshaper`, [
  '-i', mapped, 'name=' + MAP_OBJECT,
  '-dissolve', 'id',
  '-simplify', '1.5%', 'keep-shapes',
  '-o', `${root}public/globe.topo.json`, 'format=topojson', 'id-field=id', 'quantization=10000',
], { stdio: 'inherit' });

const topo = JSON.parse(readFileSync(out, 'utf8'));
const ratios = new Map();
const errors = checkMap([...codes], topo);
// Simplification may move lines a little, but must not lose (or invent) a country's land.
for (const g of topo.objects[MAP_OBJECT].geometries) {
  const before = origArea.get(g.id);
  if (!before || !g.type) continue;
  const ratio = geoArea(feature(topo, g)) / before;
  ratios.set(g.id, ratio);
  if (ratio < 0.85 || ratio > 1.15) errors.push(`${g.id}: area changed by simplification (×${ratio.toFixed(2)})`);
}
if (process.env.MAP_DEBUG) console.log([...ratios].sort((a, b) => a[1] - b[1]).slice(0, 12).map(([k, r]) => k + ' ' + r.toFixed(2)).join(', '));
if (errors.length) throw new Error('Map checks failed:\n' + errors.join('\n'));
console.log(`Map OK: ${codes.size} countries, ${(readFileSync(out).length / 1024).toFixed(0)} KiB.`);
