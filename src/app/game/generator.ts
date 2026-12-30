import { BOX_SIZE, CELL_COUNT, CellValue, DIGITS, Difficulty, Grid, Puzzle, SIZE } from './model';
import { analyze, grade } from './grader';
import { countSolutions, randomSolution, solve } from './solver';

export interface ClueRange {
  readonly min: number;
  readonly max: number;
}

/** How many clues a generated puzzle has, both ends included. */
export const CLUE_RANGES: Readonly<Record<Difficulty, ClueRange>> = {
  easy: { min: 36, max: 41 },
  medium: { min: 28, max: 33 },
  hard: { min: 22, max: 28 },
};

/**
 * With real randomness, about 1 in 12 attempts gives a hard puzzle, and nearly all of them an easy
 * or medium one, so running out of attempts is not expected in practice (0.92^300 is about 1e-11).
 */
export const MAX_ATTEMPTS = 300;

/** One puzzle per level for when the attempts run out, as 81 digits with 0 for an empty cell. */
const SPARE_PUZZLES: Readonly<Record<Difficulty, string>> = {
  easy: '610905704750020030804306090000530608000000000508094000080203407070040062205107089',
  medium: '610905700750020000804300090000030608000000000508090000080003407000040062005107089',
  hard: '000006910107300000800090004004000001003905400700000800400050009000004705035700000',
};

/**
 * Makes a puzzle with exactly one solution whose grade is exactly `difficulty`. A hard one never
 * needs guessing: the grader's techniques are enough to finish it.
 *
 * It always ends. An attempt visits each cell once, there are at most MAX_ATTEMPTS of them, and if
 * they all fail (which takes a broken `random`, such as one that always returns the same number)
 * it shuffles a spare puzzle of the same level.
 */
export function generatePuzzle(difficulty: Difficulty, random: () => number = Math.random): Puzzle {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const puzzle = tryPuzzle(difficulty, random);
    if (puzzle) return puzzle;
  }
  return sparePuzzle(difficulty, random);
}

/** Removes clues from a full grid, two at a time to keep it symmetric under a half turn. */
function tryPuzzle(difficulty: Difficulty, random: () => number): Puzzle | null {
  const { min, max } = CLUE_RANGES[difficulty];
  const solution = randomSolution(random);
  // Hard puzzles are rare among the ones with many clues, so those go as low as they can.
  const target = difficulty === 'hard' ? min : min + randomBelow(max - min + 1, random);

  const givens: CellValue[] = [...solution];
  let clues = CELL_COUNT;
  const center = (CELL_COUNT - 1) / 2;
  for (const cell of shuffled(center + 1, random)) {
    if (clues <= target) break;
    const opposite = CELL_COUNT - 1 - cell;
    const removed = cell === opposite ? 1 : 2;
    if (clues - removed < min) continue;

    givens[cell] = 0;
    givens[opposite] = 0;
    if (canStillBecome(difficulty, givens)) {
      clues -= removed;
    } else {
      givens[cell] = solution[cell];
      givens[opposite] = solution[opposite];
    }
  }

  if (clues > max || grade(givens) !== difficulty) return null;
  if (difficulty === 'hard' && analyze(givens).solution === null) return null;
  return { difficulty, givens, solution };
}

/** Singles only ever lead to one solution, so easy and medium don't need to count them. */
function canStillBecome(difficulty: Difficulty, givens: Grid): boolean {
  switch (difficulty) {
    case 'easy':
      return grade(givens) === 'easy';
    case 'medium':
      return grade(givens) !== 'hard';
    case 'hard':
      return countSolutions(givens) === 1;
  }
}

/**
 * A spare puzzle in disguise: digits are relabelled, and rows and columns move within and along
 * with their bands. None of that changes the clue count, the number of solutions or the grade.
 */
export function sparePuzzle(difficulty: Difficulty, random: () => number): Puzzle {
  const spare = SPARE_PUZZLES[difficulty];
  const digits: readonly CellValue[] = [0, ...shuffled(SIZE, random).map((index) => DIGITS[index])];
  const rows = shuffledLines(random);
  const columns = shuffledLines(random);
  const givens = rows.flatMap((row) =>
    columns.map((column) => digits[Number(spare[row * SIZE + column])]),
  );
  const solution = solve(givens);
  if (!solution) throw new Error(`The spare ${difficulty} puzzle has no solution`);
  return { difficulty, givens, solution };
}

function shuffledLines(random: () => number): number[] {
  return shuffled(BOX_SIZE, random).flatMap((band) =>
    shuffled(BOX_SIZE, random).map((line) => band * BOX_SIZE + line),
  );
}

/** The numbers from 0 to `length - 1` in random order (Fisher-Yates). */
function shuffled(length: number, random: () => number): number[] {
  const items = Array.from({ length }, (_, index) => index);
  for (let last = length - 1; last > 0; last--) {
    const other = randomBelow(last + 1, random);
    [items[last], items[other]] = [items[other], items[last]];
  }
  return items;
}

function randomBelow(limit: number, random: () => number): number {
  return Math.floor(random() * limit);
}
