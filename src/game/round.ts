import type { Country } from '../data/countries';
import { AnswerMatcher, type Lang } from './match';
import type { Mode, Question } from '../modes/types';
import { weightedSample } from './stats';

export const ROUND_SIZE = 10;
/** Round lengths offered on the start screen; 'all' asks every country in the area once. */
export const ROUND_LENGTHS = [10, 25, 'all'] as const;
export type RoundLength = (typeof ROUND_LENGTHS)[number];

/** `n` different items in random order (all of them if there are fewer). */
export function sample<T>(items: T[], n: number, rng: () => number = Math.random): T[] {
  const a = [...items];
  const k = Math.min(n, a.length);
  for (let i = 0; i < k; i++) {
    const j = i + Math.floor(rng() * (a.length - i));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, k);
}

export interface Result {
  question: Question;
  given: string;
  correct: boolean;
}

/** A round of questions for one mode and language, with its answer checking. */
export class Round {
  readonly questions: Question[];
  readonly results: Result[] = [];
  private matcher: AnswerMatcher;

  /**
   * `only` limits which countries are asked (e.g. one continent). Answers are still checked
   * against every country, so a closer match to a country elsewhere is never accepted.
   * `weight` makes some countries come up more often (still at most once per round).
   */
  constructor(
    mode: Mode,
    countries: Country[],
    lang: Lang,
    {
      size = ROUND_SIZE as number,
      rng = Math.random,
      only = (_: Country) => true as boolean,
      weight = undefined as ((c: Country) => number) | undefined,
    } = {},
  ) {
    const all = mode.pool(countries).map((c) => mode.question(c, lang));
    this.matcher = new AnswerMatcher(all.map((q) => ({ id: q.id, accepted: q.accepted })), lang);
    const pool = all.filter((q) => only(q.country));
    this.questions = weight ? weightedSample(pool, size, (q) => weight(q.country), rng) : sample(pool, size, rng);
  }

  get current(): Question | undefined {
    return this.questions[this.results.length];
  }
  get done(): boolean {
    return this.results.length >= this.questions.length;
  }
  get score(): number {
    return this.results.filter((r) => r.correct).length;
  }

  /** Record an answer for the current question (empty = skipped) and say whether it was right. */
  answer(given: string): Result {
    const question = this.current;
    if (!question) throw new Error('Round is over');
    const result = { question, given, correct: this.matcher.check(given, question.id) };
    this.results.push(result);
    return result;
  }
}
