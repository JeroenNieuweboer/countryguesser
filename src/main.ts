import './style.css';
import { CONTINENTS, countries, playable, type Continent } from './data/countries';
import type { Lang } from './game/match';
import { Round, ROUND_LENGTHS, type RoundLength } from './game/round';
import { mistakeWeight, ranking, record, recentMistakes } from './game/stats';
import { strings } from './i18n';
import { loadTopology, WorldMap } from './map/worldMap';
import { modes, type Mode } from './modes';
import {
  clearStats, loadArea, loadBest, loadLang, loadLearn, loadLength, loadStats,
  saveArea, saveBest, saveLang, saveLearn, saveLength, saveStats,
} from './storage';
import { fitToVisualViewport, h, keepFocus } from './ui/dom';
import { Globe } from './ui/globe';

const app = document.getElementById('app')!;
fitToVisualViewport(app);
const globe = new Globe(document.body);

let lang: Lang = loadLang();
const mode: Mode = modes[0];
const topology = loadTopology();
const t = () => strings[lang];

type Area = 'world' | Continent;
const AREAS: Area[] = ['world', ...CONTINENTS];
let area: Area = AREAS.includes(loadArea() as Area) ? (loadArea() as Area) : 'world';
const inArea = (c: { continent: Continent }) => area === 'world' || c.continent === area;
let length: RoundLength = ROUND_LENGTHS.find((l) => String(l) === loadLength()) ?? 10;
/** "My mistakes": countries answered wrong recently come up much more often. */
let learn = loadLearn();
/** Best scores are kept per mode, area and round length (not in "my mistakes" mode). */
const bestKey = () => (area === 'world' ? mode.id : `${mode.id}.${area}`) + (length === 10 ? '' : `.${length}`);
/** Territories on the World Bank list are not asked, and drawn like shapes that are never asked. */
const muted = new Set(countries.filter((c) => c.status !== 'country').map((c) => c.code));
const areaCountries = () => playable.filter(inArea);

/** A row of toggle chips; the active one is highlighted. */
function chips<T>(label: string, options: [T, string][], current: T, pick: (v: T) => void): HTMLElement {
  return h('div', { class: 'areas', role: 'group', 'aria-label': label },
    ...options.map(([v, text]) =>
      h('button', { class: v === current ? 'chip active' : 'chip', 'aria-pressed': String(v === current), onclick: () => pick(v) }, text),
    ),
  );
}

function areaSwitch(onChange: () => void): HTMLElement {
  return h('div', { class: 'areas', role: 'group', 'aria-label': t().practise },
    ...AREAS.map((a) =>
      h('button', {
        class: a === area ? 'chip active' : 'chip',
        'aria-pressed': String(a === area),
        onclick: () => {
          area = a;
          saveArea(a);
          onChange();
        },
      }, t().areas[a]),
    ),
  );
}

/** Menu screens sit on a glass card over the turning globe; the game screen has the map instead. */
function screen(kind: 'menu' | 'game', ...children: HTMLElement[]): void {
  document.documentElement.lang = lang;
  document.body.classList.toggle('menu', kind === 'menu');
  globe.show(kind === 'menu');
  app.replaceChildren(...children);
}

const card = (cls: string, ...children: (HTMLElement | null)[]) =>
  h('main', { class: `menu-screen ${cls}` }, h('div', { class: 'card' }, ...children));

/** Restart a CSS animation on an element. */
function flash(el: HTMLElement, cls: string): void {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/** A short burst of confetti (skipped when reduced motion is asked for). */
function confetti(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colours = ['#ff7a45', '#ffc53d', '#73d13d', '#40a9ff', '#f759ab', '#9254de'];
  const box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  for (let i = 0; i < 70; i++) {
    const p = h('i', {});
    p.style.left = `${Math.random() * 100}%`;
    p.style.background = colours[i % colours.length];
    p.style.animationDelay = `${Math.random() * 0.6}s`;
    p.style.animationDuration = `${2 + Math.random() * 1.5}s`;
    p.style.setProperty('--drift', `${(Math.random() - 0.5) * 160}px`);
    p.style.setProperty('--spin', `${Math.random() * 1080 - 540}deg`);
    box.append(p);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 4500);
}

function langSwitch(onChange: () => void): HTMLElement {
  const button = (l: Lang, label: string) =>
    h('button', {
      class: l === lang ? 'chip active' : 'chip',
      'aria-pressed': String(l === lang),
      onclick: () => {
        lang = l;
        saveLang(l);
        onChange();
      },
    }, label);
  return h('div', { class: 'lang', role: 'group', 'aria-label': t().language }, button('en', 'English'), button('nl', 'Nederlands'));
}

/** A target icon (the ⌖ character is missing from many phone fonts). */
function crosshair(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '22');
  svg.setAttribute('height', '22');
  svg.innerHTML =
    '<g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="6.5"/>' +
    '<path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></g><circle cx="12" cy="12" r="2" fill="#e8552d"/>';
  return svg;
}

/** A simple globe outline for the "whole world" button. */
function globeIcon(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '22');
  svg.setAttribute('height', '22');
  svg.innerHTML =
    '<g fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/>' +
    '<ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/></g>';
  return svg;
}

function startScreen(): void {
  const best = loadBest(bestKey());
  const stats = loadStats(mode.id);
  const toLearn = areaCountries().filter((c) => recentMistakes(stats[c.code]) > 0).length;
  screen('menu',
    card('start',
      h('h1', { class: 'logo' }, 'Country', h('span', { class: 'accent' }, 'Guesser')),
      h('p', { class: 'tagline' }, t().tagline),
      langSwitch(startScreen),
      h('p', { class: 'field-label' }, t().practise),
      areaSwitch(startScreen),
      h('p', { class: 'field-label' }, t().questions),
      chips(t().questions, ROUND_LENGTHS.map((l) => [l, l === 'all' ? `${t().all} (${areaCountries().length})` : String(l)]), length,
        (l) => { length = l; saveLength(String(l)); startScreen(); }),
      h('p', { class: 'field-label' }, t().game),
      chips(t().game, [[false, t().normal], [true, t().mistakes]], learn,
        (on) => { learn = on; saveLearn(on); startScreen(); }),
      learn ? h('p', { class: 'muted hint' }, t().mistakesHint(toLearn)) : null,
      h('button', { class: 'primary big play', onclick: () => void gameScreen() }, t().play),
      !learn && best !== null ? h('p', { class: 'best' }, t().best(best)) : null,
      h('div', { class: 'links' },
        h('button', { class: 'link', onclick: statsScreen }, t().stats),
        h('button', { class: 'link', onclick: aboutScreen }, t().about)),
    ),
  );
}

async function gameScreen(): Promise<void> {
  let stats = loadStats(mode.id);
  const round = new Round(mode, countries, lang, {
    only: (c) => c.status === 'country' && inArea(c),
    size: length === 'all' ? Infinity : length,
    weight: learn ? (c) => mistakeWeight(stats[c.code]) : undefined,
  });
  let answered = false;
  let timer = 0;
  let streak = 0;

  const progress = h('span', { class: 'progress' });
  const score = h('span', { class: 'score' });
  const streakBadge = h('span', { class: 'streak', hidden: true });
  const mapBox = h('div', { class: 'map' });
  const tool = (label: string, text: string, action: () => void) =>
    keepFocus(h('button', { type: 'button', 'aria-label': label, title: label, onclick: action }, text === 'world' ? globeIcon() : text || crosshair()));
  const tools = h('div', { class: 'map-tools' },
    tool(t().zoomIn, '+', () => map.zoomBy(2)),
    tool(t().zoomOut, '−', () => map.zoomBy(0.5)),
    tool(t().world, 'world', () => map.show(round.current?.country.code ?? null, 'world')),
    tool(t().recentre, '', () => map.show(round.current?.country.code ?? null, 'region')),
  );
  const feedback = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' });
  const input = h('input', {
    type: 'text',
    autocomplete: 'off',
    autocorrect: 'off',
    autocapitalize: 'words',
    spellcheck: 'false',
    enterkeyhint: 'go',
    'aria-label': mode.prompt[lang],
    placeholder: t().placeholder,
  });
  const okButton = keepFocus(h('button', { class: 'primary', type: 'submit' }, t().ok));
  const skipButton = keepFocus(h('button', { class: 'secondary', type: 'button' }, t().skip));
  const form = h('form', { class: 'answer', autocomplete: 'off' }, input, okButton, skipButton);

  screen('game',
    h('main', { class: 'game' },
      h('header', { class: 'bar' },
        keepFocus(h('button', { class: 'chip', type: 'button', 'aria-label': t().home, onclick: () => { clearTimeout(timer); startScreen(); } }, '✕')),
        progress, score, streakBadge, h('span', { class: 'area' }, [learn ? t().mistakes : '', area !== 'world' ? t().areas[area] : ''].filter(Boolean).join(' · '))),
      mapBox,
      h('section', { class: 'controls' }, h('p', { class: 'prompt' }, mode.prompt[lang]), feedback, form),
    ),
  );

  input.focus(); // now, inside the tap on Play: phones only open the keyboard for a direct tap
  let map: WorldMap;
  try {
    map = new WorldMap(mapBox, await topology, { muted });
    mapBox.append(tools);
  } catch {
    mapBox.replaceChildren(h('p', { class: 'error' }, t().loadError));
    return;
  }

  const ask = () => {
    const q = round.current!;
    answered = false;
    progress.textContent = t().question(round.results.length + 1, round.questions.length);
    score.textContent = t().score(round.score);
    feedback.textContent = '';
    feedback.className = 'feedback';
    input.classList.remove('good', 'bad', 'shake');
    input.value = '';
    input.readOnly = false;
    okButton.textContent = t().ok;
    skipButton.hidden = false;
    map.show(q.country.code);
    input.focus();
  };

  const next = () => {
    clearTimeout(timer);
    if (round.done) {
      if (!learn) saveBest(bestKey(), round.score);
      endScreen(round);
    } else ask();
  };

  const submit = (given: string) => {
    const r = round.answer(given);
    answered = true;
    stats = record(loadStats(mode.id), r.question.country.code, r.correct);
    saveStats(mode.id, stats);
    score.textContent = t().score(round.score);
    input.readOnly = true;
    skipButton.hidden = true;
    okButton.textContent = t().next;
    streak = r.correct ? streak + 1 : 0;
    streakBadge.hidden = streak < 2;
    streakBadge.textContent = t().streak(streak);
    if (streak >= 2) flash(streakBadge, 'pop');
    if (r.correct) {
      feedback.textContent = `✓ ${t().correct} ${r.question.answer}`;
      feedback.className = 'feedback good';
      input.classList.add('good');
      timer = window.setTimeout(next, 1300);
    } else {
      feedback.textContent = `${t().itWas}: ${r.question.answer}`;
      feedback.className = 'feedback bad';
      input.classList.add('bad');
      flash(input, 'shake');
    }
    flash(feedback, 'pop');
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (answered) next();
    else if (input.value.trim()) submit(input.value);
    else input.focus();
  });
  skipButton.addEventListener('click', () => !answered && submit(''));

  ask();
}

function endScreen(round: Round): void {
  const n = round.questions.length;
  const share = n ? round.score / n : 0;
  screen('menu',
    card('end',
      h('h1', {}, t().verdict(round.score, n)),
      h('p', { class: 'result' }, t().result(round.score, n)),
      h('ol', { class: 'review' },
        ...round.results.map((r) =>
          h('li', { class: r.correct ? 'good' : 'bad' },
            h('span', { class: 'mark' }, r.correct ? '✓' : '✗'),
            h('span', {}, r.question.answer),
            !r.correct && r.given.trim() ? h('span', { class: 'given' }, r.given) : null,
          ),
        ),
      ),
      h('button', { class: 'primary big', onclick: () => void gameScreen() }, t().playAgain),
      h('button', { class: 'link', onclick: startScreen }, t().home),
    ),
  );
  if (share >= 0.7) confetti();
}

let hardestFirst = true;

/** How often each country was named correctly: a sorted bar per country asked so far. */
function statsScreen(): void {
  const stats = loadStats(mode.id);
  const inPlay = areaCountries();
  const byCode = new Map(inPlay.map((c) => [c.code, c]));
  const rows = ranking(stats, inPlay.map((c) => c.code));
  if (hardestFirst) rows.reverse();
  const right = rows.reduce((a, r) => a + r.right, 0);
  const answers = rows.reduce((a, r) => a + r.asked, 0);
  const pct = (x: number) => `${Math.round(100 * x)}%`;
  screen('menu',
    card('stats',
      h('h1', {}, t().stats),
      h('p', { class: 'muted' }, t().statsIntro),
      areaSwitch(statsScreen),
      rows.length
        ? h('div', { class: 'stats-body' },
          h('p', {}, t().statsSummary(rows.length, inPlay.length, right, answers)),
          chips(t().stats, [[true, t().hardestFirst], [false, t().easiestFirst]], hardestFirst,
            (v) => { hardestFirst = v; statsScreen(); }),
          h('ol', { class: 'bars' },
            ...rows.map((r) => {
              const recent = recentMistakes(stats[r.code]) > 0;
              const row = h('li', {},
                h('span', { class: 'name' }, byCode.get(r.code)!.names[lang],
                  recent ? h('span', { class: 'flag', title: t().recentMistake, 'aria-label': t().recentMistake }, ' •') : null),
                h('span', { class: 'track' }, h('span', { class: 'fill' })),
                h('span', { class: 'value' }, `${r.right}/${r.asked} · ${pct(r.share)}`),
              );
              (row.querySelector('.fill') as HTMLElement).style.width = pct(r.share);
              return row;
            }),
          ),
          inPlay.length > rows.length ? h('p', { class: 'muted' }, t().notAsked(inPlay.length - rows.length)) : null,
        )
        : h('p', {}, t().noStats),
      h('div', { class: 'links' },
        h('button', { class: 'primary', onclick: startScreen }, t().back),
        Object.keys(stats).length
          ? h('button', { class: 'link', onclick: () => { if (confirm(t().confirmClear)) { clearStats(mode.id); statsScreen(); } } }, t().clearStats)
          : null),
    ),
  );
}

function aboutScreen(): void {
  const a = (href: string, text: string) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
  const nlText = lang === 'nl';
  screen('menu',
    card('about',
      h('h1', {}, t().about),
      h('p', {}, nlText
        ? 'CountryGuesser is een aardrijkskundespel voor familie en vrienden.'
        : 'CountryGuesser is a geography game for family and friends.'),
      h('h2', {}, nlText ? 'Bronnen' : 'Credits'),
      h('ul', {},
        h('li', {}, nlText ? 'Landenlijst: ' : 'Country list: ', a('https://data.worldbank.org/country/', 'World Bank'),
          nlText ? '-lijst van landen en economieën (CC BY 4.0), plus Taiwan.' : ' list of countries and economies (CC BY 4.0), plus Taiwan.'),
        h('li', {}, nlText ? 'Namen en hoofdsteden: ' : 'Names and capitals: ',
          a('https://github.com/mledoze/countries', 'world-countries'), ' by Mohammed Le Doze, ',
          a('https://opendatacommons.org/licenses/odbl/1-0/', 'ODbL 1.0'), '.'),
        h('li', {}, nlText ? 'Kaart: ' : 'Map: ', a('https://www.naturalearthdata.com/', 'Natural Earth'),
          nlText ? ' (publiek domein).' : ' (public domain).'),
        h('li', {}, nlText ? 'Gemaakt met ' : 'Built with ', a('https://d3js.org/d3-geo', 'd3-geo'), ' & ',
          a('https://github.com/topojson/topojson-client', 'topojson-client'), '.'),
      ),
      h('p', { class: 'muted' }, nlText
        ? 'Grenzen en namen zijn voor een spel en zeggen niets over de status van een gebied.'
        : 'Borders and names are for a game and make no statement about the status of any territory.'),
      h('button', { class: 'primary', onclick: startScreen }, t().back),
    ),
  );
}

startScreen();
