import { generatePuzzle } from './generator';
import { Difficulty, Puzzle } from './model';

/** Every daily puzzle has the same level, so the days compare. */
export const DAILY_DIFFICULTY: Difficulty = 'medium';

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The calendar day of `date` where the player is, as YYYY-MM-DD. Days compare as strings. */
export function dayOf(date: Date): string {
  const pad = (value: number, length: number): string => String(value).padStart(length, '0');
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}

export function isDay(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = DAY_RE.exec(value);
  return match !== null && utcDay(match, 0) === value;
}

/** The day before `day`. */
export function dayBefore(day: string): string {
  const match = DAY_RE.exec(day);
  if (!match) throw new Error(`Not a day: ${day}`);
  return utcDay(match, -1);
}

/** Works in UTC, where every day has 24 hours. */
function utcDay([, year, month, date]: RegExpExecArray, shift: number): string {
  const time = Date.UTC(Number(year), Number(month) - 1, Number(date) + shift);
  return new Date(time).toISOString().slice(0, 10);
}

/**
 * The puzzle of a day: the same one for everybody, with no server, because the day seeds the
 * generator. Changing the generator or this function changes the puzzles; `daily.spec.ts` pins one.
 */
export function dailyPuzzle(day: string): Puzzle {
  return { ...generatePuzzle(DAILY_DIFFICULTY, seededRandom(`sudoku ${day}`)), day };
}

/**
 * Repeatable numbers in [0, 1): FNV-1a turns the text into a seed for mulberry32. Integer maths
 * only, so every browser gets the same sequence.
 */
export function seededRandom(text: string): () => number {
  let state = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    state = Math.imul(state ^ text.charCodeAt(index), 0x01000193);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}
