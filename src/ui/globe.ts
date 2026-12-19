// The slowly turning Earth behind the menu screens. Drawn on a canvas from public/globe.topo.json
// (a coarse copy of the map). It pauses during play and when the tab is hidden, and stands still
// for people who ask for reduced motion.
import { geoGraticule10, geoOrthographic, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { MAP_OBJECT } from '../data/checks';

const DEG_PER_SECOND = 4;
const FRAME_MS = 33; // ~30 fps is plenty for this speed and spares phone batteries

export class Globe {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private land: GeoJSON.FeatureCollection | null = null;
  private borders: GeoJSON.MultiLineString | null = null;
  private graticule = geoGraticule10();
  private stars: [number, number, number][] = Array.from({ length: 90 }, () => [Math.random(), Math.random(), Math.random()]);
  private lon = -20 + Math.random() * 40;
  private running = false;
  private visible = true;
  private last = 0;
  private lastDraw = 0;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(parent: HTMLElement, url = 'globe.topo.json') {
    this.canvas.className = 'globe';
    this.canvas.setAttribute('aria-hidden', 'true');
    parent.prepend(this.canvas);
    addEventListener('resize', () => this.draw());
    document.addEventListener('visibilitychange', () => this.loop());
    fetch(new URL(url, document.baseURI))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((topo: Topology) => {
        const obj = topo.objects[MAP_OBJECT] as GeometryCollection;
        this.land = feature(topo, obj) as unknown as GeoJSON.FeatureCollection;
        this.borders = mesh(topo, obj, (a, b) => a !== b);
        this.draw();
      })
      .catch(() => {}); // only decoration: the stars and the sea still show
    this.draw();
  }

  /** Show (and turn) the globe, or hide it while a game is on. */
  show(on: boolean): void {
    this.visible = on;
    this.canvas.hidden = !on;
    if (on) this.draw();
    this.loop();
  }

  private loop(): void {
    const want = this.visible && !this.still && !document.hidden;
    if (want === this.running) return;
    this.running = want;
    this.last = performance.now();
    if (want) requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    if (!this.running) return;
    if (now - this.lastDraw >= FRAME_MS) {
      this.lon += (DEG_PER_SECOND * Math.min(now - this.last, 200)) / 1000;
      this.last = now;
      this.lastDraw = now;
      this.draw();
    }
    requestAnimationFrame(this.tick);
  };

  private draw(): void {
    if (!this.visible) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = innerWidth;
    const h = innerHeight;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    const c = this.ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);

    // Stars, twinkling slowly.
    const t = performance.now() / 1000;
    for (const [x, y, s] of this.stars) {
      c.globalAlpha = 0.35 + 0.35 * Math.sin(t * (0.5 + s) + s * 10);
      c.fillStyle = '#fff';
      c.fillRect(x * w, y * h, 1 + s, 1 + s);
    }
    c.globalAlpha = 1;

    // The Earth rises from the bottom of the screen, like seen from orbit.
    const r = Math.min(Math.max(w * 0.75, h * 0.45), h * 0.6); // on wide screens: a dome, not a wall
    const cx = w / 2;
    const cy = h * 0.4 + r;
    const projection = geoOrthographic().rotate([this.lon, -12]).scale(r).translate([cx, cy]);
    const path = geoPath(projection, c);

    const glow = c.createRadialGradient(cx, cy, r * 0.96, cx, cy, r * 1.12);
    glow.addColorStop(0, 'rgba(120, 200, 255, 0.55)');
    glow.addColorStop(1, 'rgba(120, 200, 255, 0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(cx, cy, r * 1.12, 0, 2 * Math.PI);
    c.fill();

    const sea = c.createRadialGradient(cx - r * 0.3, cy - r * 0.5, r * 0.1, cx, cy, r);
    sea.addColorStop(0, '#3d8fd1');
    sea.addColorStop(1, '#0d3768');
    c.fillStyle = sea;
    c.beginPath();
    path({ type: 'Sphere' });
    c.fill();

    c.beginPath();
    path(this.graticule);
    c.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    c.lineWidth = 1;
    c.stroke();

    if (this.land) {
      c.beginPath();
      path(this.land);
      c.fillStyle = '#8fcf8a';
      c.fill();
      c.beginPath();
      path(this.borders!);
      c.strokeStyle = 'rgba(30, 70, 40, 0.35)';
      c.lineWidth = 0.7;
      c.stroke();
    }

    // Light from the top left, shade to the bottom right.
    const shade = c.createRadialGradient(cx - r * 0.35, cy - r * 0.6, r * 0.2, cx, cy, r * 1.05);
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
    shade.addColorStop(0.6, 'rgba(0, 0, 0, 0)');
    shade.addColorStop(1, 'rgba(0, 10, 30, 0.45)');
    c.fillStyle = shade;
    c.beginPath();
    path({ type: 'Sphere' });
    c.fill();
  }
}
