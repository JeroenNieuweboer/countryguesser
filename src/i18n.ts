import type { Lang } from './game/match';

const en = {
  tagline: 'A country lights up on the map. Can you name it?',
  play: 'Play',
  language: 'Language',
  about: 'About',
  back: 'Back',
  question: (i: number, n: number) => `${i} / ${n}`,
  score: (s: number) => `Score ${s}`,
  placeholder: 'Type the country…',
  ok: 'OK',
  skip: 'Skip',
  next: 'Next',
  correct: 'Correct!',
  itWas: 'It was',
  practise: 'Practise',
  areas: { world: 'Whole world', europe: 'Europe', africa: 'Africa', 'asia-oceania': 'Asia & Oceania', americas: 'Americas' },
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  world: 'Show the whole world',
  recentre: 'Back to the country',
  result: (s: number, n: number) => `${s} out of ${n}`,
  verdict: (s: number, n: number): string =>
    s === n ? 'Perfect!' : s >= 0.7 * n ? 'Great job!' : s >= 0.4 * n ? 'Not bad!' : 'Keep practising!',
  best: (s: number) => `Your best: ${s}`,
  playAgain: 'Play again',
  home: 'Home',
  loadError: 'The map could not be loaded. Check your connection and reload.',
};

const nl: typeof en = {
  tagline: 'Er licht een land op op de kaart. Weet jij welk land het is?',
  play: 'Spelen',
  language: 'Taal',
  about: 'Over',
  back: 'Terug',
  question: (i, n) => `${i} / ${n}`,
  score: (s) => `Score ${s}`,
  placeholder: 'Typ het land…',
  ok: 'OK',
  skip: 'Weet niet',
  next: 'Volgende',
  correct: 'Goed zo!',
  itWas: 'Het was',
  practise: 'Oefenen',
  areas: { world: 'Hele wereld', europe: 'Europa', africa: 'Afrika', 'asia-oceania': 'Azië & Oceanië', americas: 'Amerika' },
  zoomIn: 'Inzoomen',
  zoomOut: 'Uitzoomen',
  world: 'Toon de hele wereld',
  recentre: 'Terug naar het land',
  result: (s, n) => `${s} van de ${n}`,
  verdict: (s, n) =>
    s === n ? 'Perfect!' : s >= 0.7 * n ? 'Heel goed!' : s >= 0.4 * n ? 'Niet slecht!' : 'Blijf oefenen!',
  best: (s) => `Je beste score: ${s}`,
  playAgain: 'Nog een keer',
  home: 'Start',
  loadError: 'De kaart kon niet worden geladen. Controleer je verbinding en herlaad de pagina.',
};

export type Strings = typeof en;
export const strings: Record<Lang, Strings> = { en, nl };
