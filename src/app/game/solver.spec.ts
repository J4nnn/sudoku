import {
  ALL_NOTES,
  CELL_COUNT,
  CellValue,
  DIGITS,
  Grid,
  NO_NOTES,
  PEERS,
  SIZE,
  boxOf,
  columnOf,
  noteBit,
  rowOf,
} from './model';
import {
  candidates,
  countBits,
  countSolutions,
  lowestDigit,
  randomSolution,
  solve,
} from './solver';

function parse(text: string): Grid {
  return [...text].map((char) => Number(char) as CellValue);
}

function isComplete(grid: Grid): boolean {
  return grid.every((value, cell) => value !== 0 && PEERS[cell].every((p) => grid[p] !== value));
}

const EMPTY = parse('0'.repeat(81));
const SOLVED = parse(
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
);

const PUZZLES = {
  easy: {
    givens: '530070000600195000098000060800060003400803001700020006060000280000419005000080079',
    solution: '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
  },
  hard: {
    givens: '800000000003600000070090200050007000000045700000100030001000068008500010090000400',
    solution: '812753649943682175675491283154237896369845721287169534521974368438526917796318452',
  },
  '17-clue': {
    givens: '000000010400000000020000000000050407008000300001090000300400200050100000000806000',
    solution: '693784512487512936125963874932651487568247391741398625319475268856129743274836159',
  },
};

describe('solver', () => {
  for (const [name, { givens, solution }] of Object.entries(PUZZLES)) {
    it(`finds the only solution of a known ${name} puzzle`, () => {
      expect(solve(parse(givens))).toEqual(parse(solution));
      expect(countSolutions(parse(givens))).toBe(1);
    });
  }

  it('does not change the grid it is given', () => {
    const givens = parse(PUZZLES.easy.givens);
    solve(givens);
    expect(givens).toEqual(parse(PUZZLES.easy.givens));
  });

  it('solves an empty grid, which has many solutions', () => {
    expect(isComplete(solve(EMPTY) ?? [])).toBe(true);
    expect(countSolutions(EMPTY)).toBe(2);
    expect(countSolutions(EMPTY, 50)).toBe(50);
    expect(countSolutions(EMPTY, 0)).toBe(0);
  });

  it('accepts a grid that is already full', () => {
    expect(solve(SOLVED)).toEqual(SOLVED);
    expect(countSolutions(SOLVED)).toBe(1);
  });

  it('counts exactly when there are fewer solutions than the limit', () => {
    const rectangle = findSwappableRectangle(SOLVED);
    const givens = SOLVED.map((value, cell) => (rectangle.includes(cell) ? 0 : value));
    expect(countSolutions(givens, 10)).toBe(2);
    expect(isComplete(solve(givens) ?? [])).toBe(true);
  });

  it.each([
    ['row', 0, 8],
    ['column', 0, 72],
    ['box', 0, 20],
  ])('finds no solution when two clues clash in a %s', (_unit, first, second) => {
    const givens = EMPTY.map((value, cell) => (cell === first || cell === second ? 5 : value));
    expect(solve(givens)).toBeNull();
    expect(countSolutions(givens)).toBe(0);
  });

  it('finds no solution in a full grid with a mistake', () => {
    const givens = SOLVED.map((value, cell) => (cell === 0 ? 3 : value));
    expect(solve(givens)).toBeNull();
    expect(countSolutions(givens)).toBe(0);
  });

  it('finds no solution when the clues agree but leave a cell without digits', () => {
    const givens = parse('123456780000000009' + '0'.repeat(63));
    expect(solve(givens)).toBeNull();
    expect(countSolutions(givens)).toBe(0);
  });
});

describe('candidates', () => {
  it('leaves out the digits of the row, column and box', () => {
    const givens = parse(PUZZLES.easy.givens);
    expect(candidates(givens, 2)).toBe(noteBit(1) | noteBit(2) | noteBit(4));
  });

  it('allows everything in an empty grid and nothing in a filled cell', () => {
    expect(candidates(EMPTY, 40)).toBe(ALL_NOTES);
    expect(candidates(SOLVED, 40)).toBe(NO_NOTES);
  });
});

describe('bit helpers', () => {
  it('counts digits and finds the lowest one', () => {
    expect(countBits(NO_NOTES)).toBe(0);
    expect(countBits(ALL_NOTES)).toBe(9);
    expect(DIGITS.map((digit) => lowestDigit(noteBit(digit)))).toEqual(DIGITS);
    expect(lowestDigit(noteBit(4) | noteBit(9))).toBe(4);
  });
});

describe('randomSolution', () => {
  it('is always a valid grid, even at the edges of the random range', () => {
    for (const value of [0, 0.5, 1 - Number.EPSILON]) {
      expect(isComplete(randomSolution(() => value))).toBe(true);
    }
  });
});

/** Four cells in two rows and two boxes that hold two digits crosswise, so they can be swapped. */
function findSwappableRectangle(grid: Grid): number[] {
  for (let a = 0; a < CELL_COUNT; a++) {
    for (const b of PEERS[a].filter((cell) => rowOf(cell) === rowOf(a))) {
      for (const c of PEERS[a].filter((cell) => columnOf(cell) === columnOf(a))) {
        const d = rowOf(c) * SIZE + columnOf(b);
        if (boxOf(a) === boxOf(c) && grid[a] === grid[d] && grid[b] === grid[c])
          return [a, b, c, d];
      }
    }
  }
  throw new Error('No rectangle in this grid');
}
