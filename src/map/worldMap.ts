// Draws the world as SVG and highlights one country. Each view is projected fresh (Mercator,
// rotated to the country's longitude) so countries on the date line (Fiji, Russia) stay whole.
import { geoArea, geoCentroid, geoCircle, geoMercator, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { MAP_OBJECT, isNeutralId } from '../data/checks';

type Shape = Feature<Polygon | MultiPolygon, { id: string }>;
export type Zoom = 'region' | 'world';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Below this size (px) a highlighted country gets a circle around it. */
const SMALL = 14;
/** Region views show at least this many degrees around the country's centre. */
const MIN_RADIUS = 4;
/** How much further out than a tight fit the region view is, to show the neighbours. */
const CONTEXT = 1.5;

export async function loadTopology(url = 'world.topo.json'): Promise<Topology> {
  const res = await fetch(new URL(url, document.baseURI));
  if (!res.ok) throw new Error(`Could not load the map (${res.status})`);
  return res.json();
}

/** The largest polygon of a (multi)polygon: the piece of land we zoom to. */
export function largestPiece(shape: Shape): Feature<Polygon> {
  const g = shape.geometry;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  let best = polys[0];
  let bestArea = -1;
  for (const coordinates of polys) {
    const a = geoArea({ type: 'Polygon', coordinates });
    if (a > bestArea) [best, bestArea] = [coordinates, a];
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: best } };
}

export class WorldMap {
  readonly shapes: Shape[];
  private byId = new Map<string, Shape>();
  private code: string | null = null;
  private zoom: Zoom = 'region';
  private svg: SVGSVGElement;

  constructor(container: HTMLElement, topo: Topology) {
    const fc = feature(topo, topo.objects[MAP_OBJECT] as GeometryCollection) as unknown as FeatureCollection<
      Polygon | MultiPolygon,
      { id: string }
    >;
    this.shapes = fc.features
      .filter((f) => f.geometry)
      .map((f) => ({ ...f, properties: { id: String(f.id) } }));
    for (const s of this.shapes) this.byId.set(s.properties.id, s);
    this.svg = document.createElementNS(SVG_NS, 'svg');
    this.svg.classList.add('world-map');
    this.svg.setAttribute('role', 'img');
    container.append(this.svg);
    let pending = 0;
    new ResizeObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => this.draw());
    }).observe(container);
  }

  has(code: string): boolean {
    return this.byId.has(code);
  }

  show(code: string | null, zoom: Zoom = this.zoom): void {
    this.code = code;
    this.zoom = zoom;
    this.draw();
  }

  private draw(): void {
    const box = this.svg.parentElement!.getBoundingClientRect();
    const w = Math.max(1, Math.round(box.width));
    const h = Math.max(1, Math.round(box.height));
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const target = this.code ? this.byId.get(this.code) : undefined;
    const piece = target ? largestPiece(target) : undefined;
    const [lon, lat] = piece ? geoCentroid(piece) : [10, 20];
    const projection = geoMercator().rotate([-lon, 0]);
    if (this.zoom === 'world' || !piece) {
      // Fit the inhabited latitudes to the height; the sides may be cut off.
      projection.fitExtent([[0, 8], [w, h - 8]], { type: 'MultiPoint', coordinates: [[lon, 75], [lon, -56]] });
      projection.translate([w / 2, projection.translate()[1]]);
    } else {
      const pad = Math.min(w, h) * 0.08;
      const around = geoCircle().center([lon, lat]).radius(MIN_RADIUS)();
      projection.fitExtent([[pad, pad], [w - pad, h - pad]], {
        type: 'FeatureCollection',
        features: [piece, { type: 'Feature', properties: {}, geometry: around }],
      });
      const [tx, ty] = projection.translate();
      projection.scale(projection.scale() / CONTEXT).translate([w / 2 + (tx - w / 2) / CONTEXT, h / 2 + (ty - h / 2) / CONTEXT]);
    }
    projection.clipExtent([[-4, -4], [w + 4, h + 4]]);
    const path = geoPath(projection);

    const parts: string[] = [`<rect class="ocean" width="${w}" height="${h}"/>`, '<g class="land">'];
    for (const s of this.shapes) {
      if (s === target) continue;
      const d = path(s);
      if (d) parts.push(`<path class="${isNeutralId(s.properties.id) ? 'neutral' : 'country'}" d="${d}"/>`);
    }
    parts.push('</g>');
    if (target && piece) {
      const d = path(target);
      if (d) parts.push(`<path class="highlight" d="${d}"/>`);
      const [[x0, y0], [x1, y1]] = path.bounds(piece);
      if (Math.max(x1 - x0, y1 - y0) < SMALL) {
        const [cx, cy] = path.centroid(piece);
        const r = this.zoom === 'world' ? 16 : 22;
        parts.push(`<circle class="marker" cx="${cx}" cy="${cy}" r="${r}"/>`);
      }
    }
    this.svg.innerHTML = parts.join('');
  }
}
