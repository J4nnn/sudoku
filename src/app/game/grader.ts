/**
 * Rates a puzzle by what a person has to do to solve it, never by guessing.
 *
 * - easy:   singles are enough, there are at least EASY_MIN_CLUES clues, and the player is never
 *           short of moves: each time everything in sight is filled in, at least
 *           EASY_MIN_OPENINGS more cells can be filled in (or all that are left).
 * - medium: singles are enough, but with fewer clues or with a bottleneck.
 * - hard:   singles are not enough. At some point no cell can be filled in until notes rule out
 *           candidates (locked candidates, pairs, triples, X-wing, swordfish or beyond).
 *
 * A single is a cell with one candidate left (naked), or the only cell of a row, column or box
 * where a digit still fits (hidden).
 *
 * Filling in a single never takes another one away, so neither the order of play nor turning,
 * mirroring or relabelling the puzzle changes its grade.
 */

import {
  ALL_NOTES,
  BOX_SIZE,
  CELL_COUNT,
  CellValue,
  Difficulty,
  Grid,
  NO_NOTES,
  Notes,
  PEERS,
  SIZE,
  boxOf,
  columnOf,
  rowOf,
} from './model';
import { candidates, countBits, lowestDigit } from './solver';

export const EASY_MIN_CLUES = 36;
export const EASY_MIN_OPENINGS = 6;

/** From the easiest to the hardest. */
export const TECHNIQUES = [
  'singles',
  'locked candidates',
  'pairs',
  'triples',
  'X-wing',
  'swordfish',
] as const;
export type Technique = (typeof TECHNIQUES)[number];

export interface Analysis {
  readonly clues: number;
  /** Fewest cells in sight at once before the last ones; 0 if singles alone aren't enough. */
  readonly fewestOpenings: number;
  /** The hardest technique used. */
  readonly hardest: Technique;
  /** The filled-in grid, or null when the puzzle needs more than TECHNIQUES. */
  readonly solution: Grid | null;
}

/** Expects a puzzle with exactly one solution; anything else that singles can't fill is hard. */
export function grade(givens: Grid): Difficulty {
  const notes = new Deduction(givens);
  const fewestOpenings = notes.playSingles();
  if (!notes.solved) return 'hard';
  return countClues(givens) >= EASY_MIN_CLUES && fewestOpenings >= EASY_MIN_OPENINGS
    ? 'easy'
    : 'medium';
}

/** Solves the puzzle as a person would, always with the easiest technique that gets further. */
export function analyze(givens: Grid): Analysis {
  const notes = new Deduction(givens);
  const fewestOpenings = notes.playSingles();
  let hardest = 0;
  while (!notes.solved) {
    const used = ELIMINATIONS.findIndex((eliminate) => eliminate(notes));
    if (used === -1) break;
    hardest = Math.max(hardest, used + 1);
    notes.playSingles();
  }
  return {
    clues: countClues(givens),
    fewestOpenings,
    hardest: TECHNIQUES[hardest],
    solution: notes.solved ? notes.values : null,
  };
}

export function countClues(givens: Grid): number {
  return givens.reduce<number>((count, value) => (value === 0 ? count : count + 1), 0);
}

const INDEXES = Array.from({ length: SIZE }, (_, index) => index);
const CELLS = Array.from({ length: CELL_COUNT }, (_, cell) => cell);
const ROWS = INDEXES.map((row) => CELLS.filter((cell) => rowOf(cell) === row));
const COLUMNS = INDEXES.map((column) => CELLS.filter((cell) => columnOf(cell) === column));
const BOXES = INDEXES.map((box) => CELLS.filter((cell) => boxOf(cell) === box));
const UNITS = [...ROWS, ...COLUMNS, ...BOXES];

/** Every row or column that crosses a box: the three shared cells, and the rest of each. */
const CROSSINGS = BOXES.flatMap((box) =>
  [...ROWS, ...COLUMNS]
    .map((line) => ({
      shared: box.filter((cell) => line.includes(cell)),
      box: box.filter((cell) => !line.includes(cell)),
      line: line.filter((cell) => !box.includes(cell)),
    }))
    .filter(({ shared }) => shared.length === BOX_SIZE),
);

/** The state of the pencil notes while a puzzle is being solved. */
class Deduction {
  readonly values: CellValue[];
  /** Candidates by cell; empty once the cell is filled. */
  private readonly notes: Notes[];
  private open: number;

  constructor(givens: Grid) {
    this.values = [...givens];
    this.notes = CELLS.map((cell) => candidates(givens, cell));
    this.open = CELL_COUNT - countClues(givens);
  }

  get solved(): boolean {
    return this.open === 0;
  }

  /**
   * Fills in every single in sight, again and again until there are none. Returns the fewest that
   * were in sight at once; the last cells don't count as a bottleneck.
   */
  playSingles(): number {
    let fewest = CELL_COUNT;
    while (this.open > 0) {
      const singles = this.findSingles();
      if (singles.size === 0) return 0;
      if (singles.size < this.open) fewest = Math.min(fewest, singles.size);
      for (const [cell, bit] of singles) this.place(cell, bit);
    }
    return fewest;
  }

  /** The candidates of the cells, all together. */
  union(cells: readonly number[]): Notes {
    let all = NO_NOTES;
    for (const cell of cells) all |= this.notes[cell];
    return all;
  }

  of(cell: number): Notes {
    return this.notes[cell];
  }

  /** Returns whether there was anything to remove. */
  remove(cell: number, notes: Notes): boolean {
    if ((this.notes[cell] & notes) === 0) return false;
    this.notes[cell] &= ~notes;
    return true;
  }

  private findSingles(): Map<number, Notes> {
    const singles = new Map<number, Notes>();
    for (const cell of CELLS) {
      if (countBits(this.notes[cell]) === 1) singles.set(cell, this.notes[cell]);
    }
    for (const unit of UNITS) {
      let once = NO_NOTES;
      let twice = NO_NOTES;
      for (const cell of unit) {
        twice |= once & this.notes[cell];
        once |= this.notes[cell];
      }
      const hidden = once & ~twice;
      if (hidden === 0) continue;
      for (const cell of unit) {
        const bits = this.notes[cell] & hidden;
        if (bits !== 0) singles.set(cell, bits & -bits);
      }
    }
    return singles;
  }

  private place(cell: number, bit: Notes): void {
    // Only a puzzle without a solution can lose the candidate to another single first.
    if ((this.notes[cell] & bit) === 0) return;
    this.values[cell] = lowestDigit(bit);
    this.notes[cell] = NO_NOTES;
    this.open--;
    for (const peer of PEERS[cell]) this.notes[peer] &= ~bit;
  }
}

/** One step with a technique: removes candidates and returns whether it found any to remove. */
type Elimination = (notes: Deduction) => boolean;

/** In the order of TECHNIQUES, without the singles. */
const ELIMINATIONS: readonly Elimination[] = [
  lockedCandidates,
  (notes) => nakedSets(notes, 2) || hiddenSets(notes, 2),
  (notes) => nakedSets(notes, 3) || hiddenSets(notes, 3),
  (notes) => fish(notes, 2),
  (notes) => fish(notes, 3),
];

/** Digits that a box only has in one line leave the rest of the line, and the other way round. */
function lockedCandidates(notes: Deduction): boolean {
  let changed = false;
  for (const { shared, box, line } of CROSSINGS) {
    const inShared = notes.union(shared);
    const inBox = notes.union(box);
    const inLine = notes.union(line);
    for (const cell of line) changed = notes.remove(cell, inShared & ~inBox) || changed;
    for (const cell of box) changed = notes.remove(cell, inShared & ~inLine) || changed;
  }
  return changed;
}

/** `size` cells of a unit with only `size` digits between them: no other cell can have those. */
function nakedSets(notes: Deduction, size: number): boolean {
  let changed = false;
  for (const unit of UNITS) {
    const byCell = unit.map((cell) => notes.of(cell));
    for (const [cells, digits] of closedSets(byCell, size)) {
      for (const index of INDEXES) {
        if ((cells & (1 << index)) === 0) changed = notes.remove(unit[index], digits) || changed;
      }
    }
  }
  return changed;
}

/** `size` digits of a unit with only `size` cells between them: those cells hold nothing else. */
function hiddenSets(notes: Deduction, size: number): boolean {
  let changed = false;
  for (const unit of UNITS) {
    const byDigit = INDEXES.map((digit) => positions(notes, unit, 1 << digit));
    for (const [digits, cells] of closedSets(byDigit, size)) {
      for (const index of INDEXES) {
        if (cells & (1 << index)) {
          changed = notes.remove(unit[index], ALL_NOTES & ~digits) || changed;
        }
      }
    }
  }
  return changed;
}

/** A digit that `size` rows only have in the same `size` columns leaves the rest of those columns. */
function fish(notes: Deduction, size: number): boolean {
  let changed = false;
  for (const lines of [ROWS, COLUMNS]) {
    for (const digit of INDEXES) {
      const bit = 1 << digit;
      const byLine = lines.map((line) => positions(notes, line, bit));
      for (const [chosen, crossing] of closedSets(byLine, size)) {
        for (const line of INDEXES) {
          if (chosen & (1 << line)) continue;
          for (const index of INDEXES) {
            if (crossing & (1 << index)) changed = notes.remove(lines[line][index], bit) || changed;
          }
        }
      }
    }
  }
  return changed;
}

/** Bit set of the indexes in `cells` where the digit still fits. */
function positions(notes: Deduction, cells: readonly number[], bit: Notes): number {
  let found = 0;
  for (const index of INDEXES) {
    if (notes.of(cells[index]) & bit) found |= 1 << index;
  }
  return found;
}

const CHOICES: Readonly<Record<number, readonly number[]>> = {
  2: choices(2),
  3: choices(3),
};

/** All the ways to choose `size` out of nine, as bit sets. */
function choices(size: number): number[] {
  return Array.from({ length: ALL_NOTES + 1 }, (_, mask) => mask).filter(
    (mask) => countBits(mask) === size,
  );
}

/** Every choice of `size` non-empty masks that has exactly `size` bits in total, and those bits. */
function closedSets(masks: readonly number[], size: number): [chosen: number, bits: number][] {
  let usable = 0;
  for (const index of INDEXES) {
    const count = countBits(masks[index]);
    if (count > 0 && count <= size) usable |= 1 << index;
  }
  const found: [number, number][] = [];
  if (countBits(usable) < size) return found;
  for (const chosen of CHOICES[size]) {
    if ((chosen & usable) !== chosen) continue;
    let bits = 0;
    for (const index of INDEXES) if (chosen & (1 << index)) bits |= masks[index];
    if (countBits(bits) === size) found.push([chosen, bits]);
  }
  return found;
}
