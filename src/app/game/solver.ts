/**
 * Backtracking solver on bit sets. Digit `d` is bit `d - 1`, the same layout as `Notes`.
 */

import {
  ALL_NOTES,
  CELL_COUNT,
  CellValue,
  DIGITS,
  Digit,
  Grid,
  NO_NOTES,
  Notes,
  PEERS,
  SIZE,
  boxOf,
  columnOf,
  noteBit,
  rowOf,
} from './model';

/** Rows are units 0-8, columns 9-17, boxes 18-26. */
const UNIT_COUNT = SIZE * 3;
const UNITS_OF: readonly (readonly [number, number, number])[] = Array.from(
  { length: CELL_COUNT },
  (_, cell) => [rowOf(cell), SIZE + columnOf(cell), SIZE * 2 + boxOf(cell)] as const,
);

const BIT_COUNTS = Uint8Array.from({ length: ALL_NOTES + 1 }, (_, mask) => {
  let count = 0;
  for (let rest = mask; rest !== 0; rest &= rest - 1) count++;
  return count;
});

/** How many digits are in the set. */
export function countBits(notes: Notes): number {
  return BIT_COUNTS[notes];
}

/** The lowest digit in the set, which must not be empty. */
export function lowestDigit(notes: Notes): Digit {
  return DIGITS[31 - Math.clz32(notes & -notes)];
}

/** Digits that no peer of the cell holds. 0 if the cell is filled. */
export function candidates(grid: Grid, cell: number): Notes {
  if (grid[cell] !== 0) return NO_NOTES;
  let allowed = ALL_NOTES;
  for (const peer of PEERS[cell]) {
    const value = grid[peer];
    if (value !== 0) allowed &= ~noteBit(value);
  }
  return allowed;
}

/** A solution of the grid (the only one, if it is a proper puzzle), or null if there is none. */
export function solve(grid: Grid): Grid | null {
  return new Search(grid).run(1).solution;
}

/** Counts solutions and stops at `limit`: the default is enough to tell if there is only one. */
export function countSolutions(grid: Grid, limit = 2): number {
  return limit < 1 ? 0 : new Search(grid).run(limit).found;
}

/** A complete, valid grid that depends only on `random`. */
export function randomSolution(random: () => number): Grid {
  const empty = Array.from({ length: CELL_COUNT }, (): CellValue => 0);
  const { solution } = new Search(empty, random).run(1);
  if (!solution) throw new Error('An empty grid always has a solution');
  return solution;
}

class Search {
  found = 0;
  /** The last solution found. */
  solution: Grid | null = null;

  private readonly values: CellValue[];
  /** Digits already placed in each unit. */
  private readonly used = new Uint16Array(UNIT_COUNT);
  /** Empty cells; the ones before the current depth are filled in for now. */
  private readonly empty: number[] = [];
  private readonly conflicting: boolean;
  private limit = 1;

  // Scratch space for `choose`, so that it doesn't allocate at every step.
  private readonly once = new Uint16Array(UNIT_COUNT);
  private readonly twice = new Uint16Array(UNIT_COUNT);
  private options: Notes = NO_NOTES;

  constructor(
    grid: Grid,
    private readonly random?: () => number,
  ) {
    this.values = [...grid];
    let conflicting = false;
    for (let cell = 0; cell < CELL_COUNT; cell++) {
      const value = grid[cell];
      if (value === 0) {
        this.empty.push(cell);
        continue;
      }
      const bit = noteBit(value);
      for (const unit of UNITS_OF[cell]) {
        if (this.used[unit] & bit) conflicting = true;
        this.used[unit] |= bit;
      }
    }
    this.conflicting = conflicting;
  }

  run(limit: number): this {
    this.limit = limit;
    if (!this.conflicting) this.fill(0);
    return this;
  }

  private fill(depth: number): void {
    if (depth === this.empty.length) {
      this.found++;
      this.solution = [...this.values];
      return;
    }

    const index = this.choose(depth);
    if (index === -1) return;
    let options = this.options;

    const cell = this.empty[index];
    this.empty[index] = this.empty[depth];
    this.empty[depth] = cell;
    const [row, column, box] = UNITS_OF[cell];

    while (options !== NO_NOTES && this.found < this.limit) {
      const digit = this.pick(options);
      const bit = noteBit(digit);
      options &= ~bit;

      this.values[cell] = digit;
      this.used[row] |= bit;
      this.used[column] |= bit;
      this.used[box] |= bit;
      this.fill(depth + 1);
      this.used[row] &= ~bit;
      this.used[column] &= ~bit;
      this.used[box] &= ~bit;
    }

    this.values[cell] = 0;
    this.empty[depth] = this.empty[index];
    this.empty[index] = cell;
  }

  /**
   * Index in `empty` of the most constrained cell, with the digits to try in `options`; -1 at a
   * dead end. A digit that fits in only one cell of a unit constrains that cell to one option
   * too: looking for those as well keeps sparse grids fast.
   */
  private choose(depth: number): number {
    const { empty, used, once, twice } = this;
    once.fill(0);
    twice.fill(0);
    let best = -1;
    let bestCount = SIZE + 1;

    for (let index = depth; index < empty.length; index++) {
      const [row, column, box] = UNITS_OF[empty[index]];
      const allowed = ALL_NOTES & ~(used[row] | used[column] | used[box]);
      const count = BIT_COUNTS[allowed];
      if (count < bestCount) {
        best = index;
        bestCount = count;
        this.options = allowed;
        if (count === 0) return -1;
        if (count === 1) return best;
      }
      twice[row] |= once[row] & allowed;
      once[row] |= allowed;
      twice[column] |= once[column] & allowed;
      once[column] |= allowed;
      twice[box] |= once[box] & allowed;
      once[box] |= allowed;
    }

    for (let unit = 0; unit < UNIT_COUNT; unit++) {
      if ((once[unit] | used[unit]) !== ALL_NOTES) return -1;
      const single = once[unit] & ~twice[unit];
      if (single !== 0) return this.findSingle(depth, unit, single & -single);
    }
    return best;
  }

  private findSingle(depth: number, unit: number, bit: Notes): number {
    const { empty, used } = this;
    for (let index = depth; index < empty.length; index++) {
      const units = UNITS_OF[empty[index]];
      if (!units.includes(unit)) continue;
      if ((used[units[0]] | used[units[1]] | used[units[2]]) & bit) continue;
      this.options = bit;
      return index;
    }
    return -1;
  }

  private pick(options: Notes): Digit {
    if (!this.random) return lowestDigit(options);
    let skip = Math.floor(this.random() * BIT_COUNTS[options]);
    let rest = options;
    while (skip-- > 0) rest &= rest - 1;
    return lowestDigit(rest);
  }
}
