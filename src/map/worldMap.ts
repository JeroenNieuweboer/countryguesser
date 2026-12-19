// Draws the world as SVG, highlights one country, and lets the player pan and zoom.
// The view is a Mercator projection rotated to a longitude, so panning sideways goes round the
// globe and countries on the date line (Fiji, Russia) stay whole. During a gesture the drawing is
// only moved/scaled (fast); when it ends, the map is projected again at the new view (sharp).
import { geoArea, geoCentroid, geoCircle, geoMercator, geoPath, type GeoProjection } from 'd3-geo';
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
/** Mercator y of latitude 85°, in units of the scale: the top and bottom of the map. */
const Y_MAX = Math.log(Math.tan(Math.PI / 4 + (85 * Math.PI) / 360));
const MAX_SCALE = 250_000; // about 25 m per pixel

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

/** A map view: the longitude at the centre, the scale, and the screen position of the equator. */
interface View {
  lon: number;
  k: number;
  ty: number;
}

/** A pending move/zoom, applied as an SVG transform until the map is redrawn. */
interface Move {
  x: number;
  y: number;
  s: number;
}

export class WorldMap {
  readonly shapes: Shape[];
  private byId = new Map<string, Shape>();
  private code: string | null = null;
  private svg: SVGSVGElement;
  private layer: SVGGElement;
  private w = 1;
  private h = 1;
  private view: View = { lon: 10, k: 100, ty: 0 };
  private move: Move = { x: 0, y: 0, s: 1 };
  private commitTimer = 0;
  private animating = false;
  private muted: Set<string>;

  /** `muted`: countries drawn in the neutral colour, like shapes that are never asked. */
  constructor(container: HTMLElement, topo: Topology, { muted = new Set<string>() } = {}) {
    this.muted = muted;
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
    this.layer = document.createElementNS(SVG_NS, 'g');
    this.svg.append(this.layer);
    container.append(this.svg);
    this.measure();
    this.listen();

    let pending = 0;
    new ResizeObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => {
        const [w, h] = [this.w, this.h];
        this.measure();
        if (w !== this.w || h !== this.h) this.show(this.code); // re-fit to the new size
      });
    }).observe(container);
  }

  private isNeutral(id: string): boolean {
    return isNeutralId(id) || this.muted.has(id);
  }

  has(code: string): boolean {
    return this.byId.has(code);
  }

  /** Show a country: zoomed to its region, or the whole world centred on it. */
  show(code: string | null, zoom: Zoom = 'region'): void {
    this.code = code;
    this.view = this.fit(code, zoom);
    this.draw();
  }

  /** Zoom in (factor > 1) or out around the centre, animated. */
  zoomBy(factor: number): void {
    const s = this.clampScale(this.view.k * this.move.s * factor) / (this.view.k * this.move.s);
    const cx = this.w / 2;
    const cy = this.h / 2;
    this.animating = true;
    this.layer.classList.add('animate');
    this.setMove({ x: cx - s * (cx - this.move.x), y: cy - s * (cy - this.move.y), s: this.move.s * s });
    this.scheduleCommit(220);
  }

  private measure(): void {
    const box = this.svg.parentElement!.getBoundingClientRect();
    this.w = Math.max(1, Math.round(box.width));
    this.h = Math.max(1, Math.round(box.height));
    this.svg.setAttribute('viewBox', `0 0 ${this.w} ${this.h}`);
  }

  private projection(v: View): GeoProjection {
    return geoMercator()
      .rotate([-v.lon, 0])
      .scale(v.k)
      .translate([this.w / 2, v.ty]);
  }

  private clampScale(k: number): number {
    const min = this.w / (2 * Math.PI); // fully zoomed out, the world is exactly as wide as the map
    return Math.min(MAX_SCALE, Math.max(min, k));
  }

  /** The view that fits a country (or the world, centred on it). */
  private fit(code: string | null, zoom: Zoom): View {
    const { w, h } = this;
    const target = code ? this.byId.get(code) : undefined;
    const piece = target ? largestPiece(target) : undefined;
    const [lon, lat] = piece ? geoCentroid(piece) : [10, 20];
    const p = geoMercator().rotate([-lon, 0]);
    if (zoom === 'world' || !piece) {
      // The inhabited latitudes fill the height; the sides may be cut off.
      p.fitExtent([[0, 8], [w, h - 8]], { type: 'MultiPoint', coordinates: [[lon, 75], [lon, -56]] });
      return { lon, k: p.scale(), ty: p.translate()[1] };
    }
    const pad = Math.min(w, h) * 0.08;
    const around = geoCircle().center([lon, lat]).radius(MIN_RADIUS)();
    p.fitExtent([[pad, pad], [w - pad, h - pad]], {
      type: 'FeatureCollection',
      features: [piece, { type: 'Feature', properties: {}, geometry: around }],
    });
    // Zoom out around the screen centre (the country's longitude is already in the middle).
    return { lon, k: p.scale() / CONTEXT, ty: h / 2 + (p.translate()[1] - h / 2) / CONTEXT };
  }

  private draw(): void {
    const { w, h } = this;
    const projection = this.projection(this.view).clipExtent([[-w, -h], [2 * w, 2 * h]]);
    const path = geoPath(projection);
    const target = this.code ? this.byId.get(this.code) : undefined;

    const parts: string[] = [`<rect class="ocean" x="${-w}" y="${-h}" width="${3 * w}" height="${3 * h}"/>`];
    for (const s of this.shapes) {
      if (s === target) continue;
      const d = path(s);
      if (d) parts.push(`<path class="${this.isNeutral(s.properties.id) ? 'neutral' : 'country'}" d="${d}"/>`);
    }
    if (target) {
      const piece = largestPiece(target);
      const d = path(target);
      if (d) parts.push(`<path class="highlight" d="${d}"/>`);
      const [[x0, y0], [x1, y1]] = path.bounds(piece);
      if (Math.max(x1 - x0, y1 - y0) < SMALL) {
        const [cx, cy] = path.centroid(piece);
        if (Number.isFinite(cx)) parts.push(`<circle class="marker" cx="${cx}" cy="${cy}" r="20"/>`);
      }
    }
    this.layer.classList.remove('animate');
    this.move = { x: 0, y: 0, s: 1 };
    this.layer.style.transform = '';
    this.layer.innerHTML = parts.join('');
  }

  private setMove(m: Move): void {
    this.move = m;
    this.layer.style.transform = `translate(${m.x}px, ${m.y}px) scale(${m.s})`;
  }

  /** Turn the pending move into a new view and redraw. */
  private commit(): void {
    clearTimeout(this.commitTimer);
    this.animating = false;
    const { x, y, s } = this.move;
    if (x === 0 && y === 0 && s === 1) return;
    const v = this.view;
    const k = this.clampScale(v.k * s);
    // Sideways movement becomes rotation, so the map wraps around the globe.
    const shiftX = x + s * (this.w / 2) - this.w / 2;
    let lon = v.lon - (shiftX / k) * (180 / Math.PI);
    lon = ((((lon + 180) % 360) + 360) % 360) - 180;
    // Up/down: keep the middle of the screen between 85° N and 85° S.
    let ty = y + s * v.ty;
    ty = Math.min(this.h / 2 + k * Y_MAX, Math.max(this.h / 2 - k * Y_MAX, ty));
    this.view = { lon, k, ty };
    this.draw();
  }

  private scheduleCommit(ms: number): void {
    clearTimeout(this.commitTimer);
    this.commitTimer = window.setTimeout(() => this.commit(), ms);
  }

  /** Zoom by `factor` around screen point (px, py), on top of the pending move. */
  private zoomAt(px: number, py: number, factor: number): void {
    const m = this.move;
    const s = this.clampScale(this.view.k * m.s * factor) / (this.view.k * m.s);
    this.setMove({ x: px - s * (px - m.x), y: py - s * (py - m.y), s: m.s * s });
  }

  private point(e: PointerEvent | WheelEvent | MouseEvent): [number, number] {
    const r = this.svg.getBoundingClientRect();
    return [((e.clientX - r.left) * this.w) / r.width, ((e.clientY - r.top) * this.h) / r.height];
  }

  private listen(): void {
    const svg = this.svg;
    const pointers = new Map<number, [number, number]>();
    let last: { x: number; y: number; dist: number } | null = null;
    let lastTap = 0;

    const centre = () => {
      const ps = [...pointers.values()];
      const x = ps.reduce((a, p) => a + p[0], 0) / ps.length;
      const y = ps.reduce((a, p) => a + p[1], 0) / ps.length;
      const dist = ps.length > 1 ? Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1]) : 0;
      return { x, y, dist };
    };

    svg.addEventListener('pointerdown', (e) => {
      e.preventDefault(); // keeps the text field focused, so the phone keyboard stays open
      if (this.animating) this.commit();
      clearTimeout(this.commitTimer);
      svg.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, this.point(e));
      last = centre();
      // Double tap / double click zooms in.
      if (pointers.size === 1 && e.timeStamp - lastTap < 300) {
        this.layer.classList.add('animate');
        this.animating = true;
        this.zoomAt(last.x, last.y, 2);
        this.scheduleCommit(220);
        lastTap = 0;
      } else lastTap = e.timeStamp;
    });
    svg.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId) || !last) return;
      pointers.set(e.pointerId, this.point(e));
      const now = centre();
      const m = this.move;
      this.setMove({ ...m, x: m.x + now.x - last.x, y: m.y + now.y - last.y });
      if (now.dist && last.dist) this.zoomAt(now.x, now.y, now.dist / last.dist);
      if (Math.abs(now.x - last.x) + Math.abs(now.y - last.y) > 3) lastTap = 0;
      last = now;
    });
    const up = (e: PointerEvent) => {
      if (!pointers.delete(e.pointerId)) return;
      last = pointers.size ? centre() : null;
      if (!pointers.size && !this.animating) this.commit();
    };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const [x, y] = this.point(e);
        const delta = e.deltaMode === 1 ? e.deltaY * 20 : e.deltaY;
        this.zoomAt(x, y, Math.exp(-delta * 0.002));
        this.scheduleCommit(150);
      },
      { passive: false },
    );
  }
}
