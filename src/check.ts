// Map review page: every country asked in the game (not the territories), highlighted one by one. Arrow keys or buttons to step; #CODE in the URL jumps.
import './style.css';
import { countries, playable } from './data/countries';
import { loadTopology, WorldMap, type Zoom } from './map/worldMap';
import { h } from './ui/dom';

const app = document.getElementById('app')!;
const list = [...playable].sort((a, b) => a.names.en.localeCompare(b.names.en));
let i = Math.max(0, list.findIndex((c) => c.code === location.hash.slice(1)));
let zoom: Zoom = 'region';
let playing = 0;

const title = h('strong', {});
const select = h('select', { 'aria-label': 'Country' },
  ...list.map((c, k) => h('option', { value: String(k) }, `${c.names.en} (${c.code})`)));
const zoomButton = h('button', { class: 'chip' }, 'World');
const playButton = h('button', { class: 'chip' }, '▶ Play');
const mapBox = h('div', { class: 'map' });
app.append(h('main', { class: 'game' },
  h('header', { class: 'bar', style: 'flex-wrap: wrap' },
    h('button', { class: 'chip', onclick: () => go(i - 1) }, '◀'),
    h('button', { class: 'chip', onclick: () => go(i + 1) }, '▶'),
    select, playButton, zoomButton, title),
  mapBox));

const muted = new Set(countries.filter((c) => c.status !== 'country').map((c) => c.code));
const map = new WorldMap(mapBox, await loadTopology(), { muted });
const missing = playable.filter((c) => !map.has(c.code)).map((c) => c.code);

function go(k: number) {
  i = (k + list.length) % list.length;
  const c = list[i];
  select.value = String(i);
  history.replaceState(null, '', `#${c.code}`);
  title.textContent = `${i + 1}/${list.length} · ${c.names.en} / ${c.names.nl} · ${c.continent}` +
    (missing.length ? ` · MISSING SHAPES: ${missing.join(', ')}` : '');
  map.show(c.code, zoom);
}

select.addEventListener('change', () => go(Number(select.value)));
zoomButton.addEventListener('click', () => {
  zoom = zoom === 'region' ? 'world' : 'region';
  zoomButton.textContent = zoom === 'region' ? 'World' : 'Zoom in';
  go(i);
});
playButton.addEventListener('click', () => {
  if (playing) {
    clearInterval(playing);
    playing = 0;
  } else playing = window.setInterval(() => go(i + 1), 1500);
  playButton.textContent = playing ? '⏸ Pause' : '▶ Play';
});
addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') go(i + 1);
  if (e.key === 'ArrowLeft') go(i - 1);
});
go(i);
