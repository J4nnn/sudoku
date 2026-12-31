import { dailyPuzzle, dayBefore, dayOf, isDay, seededRandom } from './daily';
import { grade } from './grader';
import { countSolutions } from './solver';

describe('daily puzzle', () => {
  it('is always the same for a day', () => {
    // Pinned: if this fails, players on the old and the new version get different puzzles.
    const { givens, solution, difficulty, day } = dailyPuzzle('2027-01-01');
    expect(givens.join('')).toBe(
      '080000006000845000051000702006014000700502001000760500805000290000429000200000030',
    );
    expect(solution.join('')).toBe(
      '983271456672845913451396782526914378739582641148763529865137294317429865294658137',
    );
    expect(difficulty).toBe('medium');
    expect(day).toBe('2027-01-01');
  });

  it('is a different, valid medium puzzle every day', () => {
    const puzzles = ['2027-02-27', '2027-02-28', '2027-03-01', '2027-03-02'].map(dailyPuzzle);
    expect(new Set(puzzles.map(({ givens }) => givens.join(''))).size).toBe(4);
    for (const { givens } of puzzles) {
      expect(countSolutions(givens)).toBe(1);
      expect(grade(givens)).toBe('medium');
    }
  });

  it('takes the day from the local calendar', () => {
    expect(dayOf(new Date(2027, 0, 5, 0, 0))).toBe('2027-01-05');
    expect(dayOf(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  });

  it('knows which texts are days', () => {
    expect(['2027-01-01', '2028-02-29'].every(isDay)).toBe(true);
    expect(['2027-02-29', '2027-13-01', '2027-1-1', '', null, 20270101].some(isDay)).toBe(false);
  });

  it('finds the day before across months, leap days and years', () => {
    expect(dayBefore('2027-01-01')).toBe('2026-12-31');
    expect(dayBefore('2027-03-01')).toBe('2027-02-28');
    expect(dayBefore('2028-03-01')).toBe('2028-02-29');
    expect(() => dayBefore('soon')).toThrow('Not a day');
  });

  it('spreads the random numbers over [0, 1)', () => {
    const random = seededRandom('spread');
    const numbers = Array.from({ length: 10_000 }, random);
    expect(numbers.every((n) => n >= 0 && n < 1)).toBe(true);
    const tenths = new Set(numbers.map((n) => Math.floor(n * 10)));
    expect(tenths.size).toBe(10);
    expect(numbers.reduce((sum, n) => sum + n) / numbers.length).toBeCloseTo(0.5, 1);
  });
});
