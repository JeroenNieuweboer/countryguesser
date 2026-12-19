// Checks on the country list and the built map. Used by the tests and by scripts/build-map.mjs.
import { geoArea } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';

export const MAP_OBJECT = 'countries';
export const isNeutralId = (id: string) => id.startsWith('_');

/** Errors (empty when fine): each game country has exactly one non-empty shape, no shape is shared or unknown. */
export function checkMap(codes: string[], topo: Topology): string[] {
  const errors: string[] = [];
  const obj = topo.objects[MAP_OBJECT] as GeometryCollection | undefined;
  if (!obj) return [`map has no "${MAP_OBJECT}" object`];
  const seen = new Map<string, number>();
  for (const g of obj.geometries) seen.set(String(g.id), (seen.get(String(g.id)) ?? 0) + 1);
  const wanted = new Set(codes);
  for (const code of codes) {
    const n = seen.get(code) ?? 0;
    if (n !== 1) errors.push(`${code}: ${n} shapes (expected 1)`);
  }
  for (const [id, n] of seen) {
    if (!wanted.has(id) && !isNeutralId(id)) errors.push(`shape ${id} belongs to no country`);
    if (n > 1 && !wanted.has(id)) errors.push(`shape ${id} appears ${n} times`);
  }
  for (const g of obj.geometries) {
    const id = String(g.id);
    if (!wanted.has(id)) continue;
    if (!g.type || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) {
      errors.push(`${id}: shape dropped (geometry ${g.type ?? 'null'})`);
      continue;
    }
    const area = geoArea(feature(topo, g));
    if (!(area > 0)) errors.push(`${id}: empty shape`);
    if (area > 2 * Math.PI) errors.push(`${id}: shape is inside-out (wrong ring winding)`);
  }
  return errors;
}
