import { CellValue, Grid } from './model';
import { findHintCell } from './hint';
import { solve } from './solver';

const GIVENS: Grid = [
  ...'530070000600195000098000060800060003400803001700020006060000280000419005000080079',
].map((char) => Number(char) as CellValue);
const SOLUTION = solve(GIVENS) ?? [];

function withValues(grid: Grid, changes: Record<number, CellValue>): Grid {
  return grid.map((value, cell) => changes[cell] ?? value);
}

describe('findHintCell', () => {
  it('uses the preferred cell when it is empty', () => {
    expect(findHintCell(GIVENS, SOLUTION, 2)).toBe(2);
  });

  it('uses the preferred cell when it is wrong', () => {
    expect(findHintCell(withValues(GIVENS, { 2: 9 }), SOLUTION, 2)).toBe(2);
  });

  it('picks the cell with the fewest candidates when nothing is preferred', () => {
    // The center is the first cell with a single candidate, 5.
    expect(findHintCell(GIVENS, SOLUTION, null)).toBe(40);
  });

  it('looks elsewhere when the preferred cell is already right', () => {
    expect(findHintCell(GIVENS, SOLUTION, 0)).toBe(40);
  });

  it('ignores wrong digits when it counts candidates', () => {
    // Cell 3 can be 2 or 6. The wrong 2 next to it must not make it look like a sure 6.
    expect(findHintCell(withValues(GIVENS, { 5: 2 }), SOLUTION, null)).toBe(40);
  });

  it('can point at a wrong cell when it is the only one left', () => {
    const wrong: CellValue = SOLUTION[17] === 1 ? 2 : 1;
    expect(findHintCell(withValues(SOLUTION, { 17: wrong }), SOLUTION, null)).toBe(17);
  });

  it('returns null when nothing is left to fix', () => {
    expect(findHintCell(SOLUTION, SOLUTION, null)).toBeNull();
    expect(findHintCell(SOLUTION, SOLUTION, 5)).toBeNull();
  });
});
