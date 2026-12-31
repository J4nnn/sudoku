/**
 * Shared domain types. Everything under `game/` is plain TypeScript: no Angular, no DOM,
 * so it runs the same in the app, in the Web Worker and in tests.
 *
 * Cells are addressed by a single index, 0-80, row by row from the top left.
 */

export const SIZE = 9;
export const BOX_SIZE = 3;
export const CELL_COUNT = SIZE * SIZE;

export type Digit = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export const DIGITS: readonly Digit[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** 0 is an empty cell. */
export type CellValue = 0 | Digit;

/** 81 values, row by row. */
export type Grid = readonly CellValue[];

export type Difficulty = 'easy' | 'medium' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

/** Pencil notes of one cell as a bit set: digit `d` is bit `d - 1`. 0 means no notes. */
export type Notes = number;
export const NO_NOTES: Notes = 0;
export const ALL_NOTES: Notes = 0b111_111_111;

export interface Puzzle {
  readonly difficulty: Difficulty;
  /** The starting clues; 0 where the player has to fill in a digit. */
  readonly givens: Grid;
  /** The one and only solution of `givens`. */
  readonly solution: Grid;
  /** Set on a daily puzzle: the day it belongs to, as YYYY-MM-DD. */
  readonly day?: string;
}

/** What one cell holds. A cell with a value never has notes. */
export interface CellContent {
  readonly value: CellValue;
  readonly notes: Notes;
}

export interface CellChange {
  readonly cell: number;
  readonly before: CellContent;
  readonly after: CellContent;
}

/** One undoable step. It can touch several cells (a digit also clears notes in its peers). */
export type Move = readonly CellChange[];

export interface GameState {
  readonly puzzle: Puzzle;
  readonly values: Grid;
  readonly notes: readonly Notes[];
  readonly undoStack: readonly Move[];
  readonly redoStack: readonly Move[];
  readonly hintsUsed: number;
  readonly elapsedSeconds: number;
  readonly status: 'playing' | 'won';
}

export function rowOf(cell: number): number {
  return Math.floor(cell / SIZE);
}

export function columnOf(cell: number): number {
  return cell % SIZE;
}

export function boxOf(cell: number): number {
  return Math.floor(rowOf(cell) / BOX_SIZE) * BOX_SIZE + Math.floor(columnOf(cell) / BOX_SIZE);
}

/** For each cell, the 20 other cells that share its row, column or box. */
export const PEERS: readonly (readonly number[])[] = Array.from({ length: CELL_COUNT }, (_, a) =>
  Array.from({ length: CELL_COUNT }, (_, b) => b).filter(
    (b) =>
      b !== a && (rowOf(a) === rowOf(b) || columnOf(a) === columnOf(b) || boxOf(a) === boxOf(b)),
  ),
);

export function noteBit(digit: Digit): Notes {
  return 1 << (digit - 1);
}

export function hasNote(notes: Notes, digit: Digit): boolean {
  return (notes & noteBit(digit)) !== 0;
}
