import { CellValue, Grid } from './model';
import { EASY_MIN_CLUES, EASY_MIN_OPENINGS, analyze, countClues, grade } from './grader';
import { solve } from './solver';

function parse(text: string): Grid {
  return [...text].map((char) => Number(char) as CellValue);
}

const PLENTY = parse(
  '610905704750020030804306090000530608000000000508094000080203407070040062205107089',
);
const FEWER_CLUES = parse(
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079',
);
const SEVENTEEN = parse(
  '000000010400000000020000000000050407008000300001090000300400200050100000000806000',
);
const NEEDS_X_WING = parse(
  '000006910107300000800090004004000001003905400700000800400050009000004705035700000',
);
const NEEDS_GUESSING = parse(
  '800000000003600000070090200050007000000045700000100030001000068008500010090000400',
);

describe('grade', () => {
  it('is easy with plenty of clues and always several cells to fill in', () => {
    expect(grade(PLENTY)).toBe('easy');
    expect(countClues(PLENTY)).toBeGreaterThanOrEqual(EASY_MIN_CLUES);
    expect(analyze(PLENTY).fewestOpenings).toBeGreaterThanOrEqual(EASY_MIN_OPENINGS);
  });

  it('is medium when singles are enough but there are fewer clues', () => {
    expect(grade(FEWER_CLUES)).toBe('medium');
    expect(grade(SEVENTEEN)).toBe('medium');
  });

  it('is medium when there are enough clues but few cells to fill in at some point', () => {
    // Adding right digits to a puzzle with a bottleneck of 2 until it has enough clues.
    const solution = solve(SEVENTEEN) ?? [];
    const bottleneck = [0, 1, 2, 3, 4, 5, 6, 7, 8]
      .map((skipped) =>
        SEVENTEEN.map((value, cell) =>
          value !== 0 || Math.floor(cell / 9) === skipped || cell % 9 === skipped || cell % 2 === 0
            ? value
            : solution[cell],
        ),
      )
      .filter((givens) => countClues(givens) >= EASY_MIN_CLUES)
      .find((givens) => analyze(givens).fewestOpenings < EASY_MIN_OPENINGS);
    expect(bottleneck && grade(bottleneck)).toBe('medium');
  });

  it('is hard when singles are not enough, however it goes on', () => {
    expect(grade(NEEDS_X_WING)).toBe('hard');
    expect(grade(NEEDS_GUESSING)).toBe('hard');
  });

  it('copes with grids that are not proper puzzles', () => {
    expect(grade(parse('0'.repeat(81)))).toBe('hard');
    expect(grade(parse('55' + '0'.repeat(79)))).toBe('hard');
    expect(grade(solve(PLENTY) ?? [])).toBe('easy');
  });
});

describe('analyze', () => {
  it('names the hardest technique and finds the solution with it', () => {
    expect(analyze(SEVENTEEN)).toEqual({
      clues: 17,
      fewestOpenings: 2,
      hardest: 'singles',
      solution: solve(SEVENTEEN),
    });
    expect(analyze(NEEDS_X_WING)).toEqual({
      clues: 26,
      fewestOpenings: 0,
      hardest: 'X-wing',
      solution: solve(NEEDS_X_WING),
    });
  });

  it('gives up instead of guessing', () => {
    expect(analyze(NEEDS_GUESSING).solution).toBeNull();
  });
});
