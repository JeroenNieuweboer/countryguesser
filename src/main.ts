import './style.css';
import { countries } from './data/countries';
import type { Lang } from './game/match';
import { Round } from './game/round';
import { strings } from './i18n';
import { loadTopology, WorldMap, type Zoom } from './map/worldMap';
import { modes, type Mode } from './modes';
import { loadBest, loadLang, saveBest, saveLang } from './storage';
import { fitToVisualViewport, h, keepFocus } from './ui/dom';

const app = document.getElementById('app')!;
fitToVisualViewport(app);

let lang: Lang = loadLang();
const mode: Mode = modes[0];
const topology = loadTopology();
const t = () => strings[lang];

function screen(...children: HTMLElement[]): void {
  document.documentElement.lang = lang;
  app.replaceChildren(...children);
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

function startScreen(): void {
  const best = loadBest(mode.id);
  screen(
    h('main', { class: 'start' },
      h('h1', {}, '🌍 CountryGuesser'),
      h('p', { class: 'tagline' }, t().tagline),
      langSwitch(startScreen),
      h('button', { class: 'primary big', onclick: () => void gameScreen() }, t().play),
      best !== null ? h('p', { class: 'muted' }, t().best(best)) : null,
      h('button', { class: 'link', onclick: aboutScreen }, t().about),
    ),
  );
}

async function gameScreen(): Promise<void> {
  const round = new Round(mode, countries, lang);
  let zoom: Zoom = 'region';
  let answered = false;
  let timer = 0;

  const progress = h('span', { class: 'progress' });
  const score = h('span', { class: 'score' });
  const zoomButton = keepFocus(h('button', { class: 'chip', type: 'button' })) as HTMLButtonElement;
  const mapBox = h('div', { class: 'map' });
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

  screen(
    h('main', { class: 'game' },
      h('header', { class: 'bar' },
        keepFocus(h('button', { class: 'chip', type: 'button', 'aria-label': t().home, onclick: () => { clearTimeout(timer); startScreen(); } }, '✕')),
        progress, score, zoomButton),
      mapBox,
      h('section', { class: 'controls' }, h('p', { class: 'prompt' }, mode.prompt[lang]), feedback, form),
    ),
  );

  input.focus(); // now, inside the tap on Play: phones only open the keyboard for a direct tap
  let map: WorldMap;
  try {
    map = new WorldMap(mapBox, await topology);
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
    input.value = '';
    input.readOnly = false;
    okButton.textContent = t().ok;
    skipButton.hidden = false;
    map.show(q.country.code, zoom);
    input.focus();
  };

  const next = () => {
    clearTimeout(timer);
    if (round.done) {
      saveBest(mode.id, round.score);
      endScreen(round);
    } else ask();
  };

  const submit = (given: string) => {
    const r = round.answer(given);
    answered = true;
    score.textContent = t().score(round.score);
    input.readOnly = true;
    skipButton.hidden = true;
    okButton.textContent = t().next;
    if (r.correct) {
      feedback.textContent = `✓ ${t().correct} ${r.question.answer}`;
      feedback.className = 'feedback good';
      timer = window.setTimeout(next, 1300);
    } else {
      feedback.textContent = `${t().itWas}: ${r.question.answer}`;
      feedback.className = 'feedback bad';
    }
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (answered) next();
    else if (input.value.trim()) submit(input.value);
    else input.focus();
  });
  skipButton.addEventListener('click', () => !answered && submit(''));

  const setZoom = (z: Zoom) => {
    zoom = z;
    zoomButton.textContent = z === 'region' ? `🌍 ${t().world}` : `🔍 ${t().zoomIn}`;
    map.show(round.current?.country.code ?? null, z);
  };
  zoomButton.addEventListener('click', () => setZoom(zoom === 'region' ? 'world' : 'region'));
  setZoom('region');
  ask();
}

function endScreen(round: Round): void {
  const n = round.questions.length;
  screen(
    h('main', { class: 'end' },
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
}

function aboutScreen(): void {
  const a = (href: string, text: string) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
  const nlText = lang === 'nl';
  screen(
    h('main', { class: 'about' },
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
