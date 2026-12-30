import { DIFFICULTIES, Puzzle } from './model';
import { CLUE_RANGES, generatePuzzle, sparePuzzle } from './generator';
import { analyze, countClues, grade } from './grader';
import { countSolutions, solve } from './solver';

const PUZZLES_PER_LEVEL = 25;

/** Mulberry32: a small seeded generator, so that every run tests the same puzzles. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

function expectProper(puzzle: Puzzle): void {
  const { difficulty, givens, solution } = puzzle;
  const { min, max } = CLUE_RANGES[difficulty];
  expect(countSolutions(givens)).toBe(1);
  expect(solution).toEqual(solve(givens));
  expect(givens.every((value, cell) => value === 0 || value === solution[cell])).toBe(true);
  expect(grade(givens)).toBe(difficulty);
  expect(countClues(givens)).toBeGreaterThanOrEqual(min);
  expect(countClues(givens)).toBeLessThanOrEqual(max);
}

describe('generatePuzzle', () => {
  for (const difficulty of DIFFICULTIES) {
    describe(difficulty, () => {
      const puzzles = Array.from({ length: PUZZLES_PER_LEVEL }, (_, seed) =>
        generatePuzzle(difficulty, seeded(seed)),
      );

      it.each(puzzles.map((puzzle, seed) => ({ seed, puzzle })))(
        'makes a proper puzzle from seed $seed',
        ({ puzzle }) => {
          expect(puzzle.difficulty).toBe(difficulty);
          expectProper(puzzle);
        },
      );

      it('never needs guessing', () => {
        for (const { givens, solution } of puzzles) {
          expect(analyze(givens).solution).toEqual(solution);
        }
      });

      it('places the clues symmetrically', () => {
        for (const { givens } of puzzles) {
          expect(givens.every((value, cell) => (value === 0) === (givens[80 - cell] === 0))).toBe(
            true,
          );
        }
      });

      it('repeats the puzzle for the same random numbers and changes it for others', () => {
        expect(generatePuzzle(difficulty, seeded(3))).toEqual(puzzles[3]);
        expect(new Set(puzzles.map(({ givens }) => givens.join(''))).size).toBe(PUZZLES_PER_LEVEL);
      });

      it.each([0, 0.5, 1 - Number.EPSILON])('ends even if random always returns %d', (value) => {
        expectProper(generatePuzzle(difficulty, () => value));
      });

      it('keeps the level of the spare puzzle however it is shuffled', () => {
        for (let seed = 0; seed < 20; seed++) expectProper(sparePuzzle(difficulty, seeded(seed)));
      });
    });
  }

  it('uses Math.random by default', () => {
    expectProper(generatePuzzle('medium'));
  });
});
