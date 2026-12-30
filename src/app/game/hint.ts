import { Grid } from './model';
import { candidates, countBits } from './solver';

/**
 * The cell a hint should reveal: `preferred` if it is empty or wrong, otherwise the empty or wrong
 * cell with the fewest candidates (the first one on a tie). Null when nothing is left to fix.
 */
export function findHintCell(
  values: Grid,
  solution: Grid,
  preferred: number | null,
): number | null {
  if (preferred !== null && values[preferred] !== solution[preferred]) return preferred;

  // Wrong digits would rule out the right ones, so candidates only count the correct cells.
  const correct = values.map((value, cell) => (value === solution[cell] ? value : 0));
  let best: number | null = null;
  let fewest = Infinity;
  correct.forEach((value, cell) => {
    if (value !== 0) return;
    const count = countBits(candidates(correct, cell));
    if (count < fewest) {
      best = cell;
      fewest = count;
    }
  });
  return best;
}
