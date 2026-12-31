import { dailyPuzzle } from '../game/daily';
import { generatePuzzle } from '../game/generator';
import { Difficulty, Puzzle } from '../game/model';

export interface PuzzleRequest {
  readonly id: number;
  readonly difficulty: Difficulty;
  /** Asks for the daily puzzle of this day instead of a random one. */
  readonly day?: string;
}

export type PuzzleReply =
  | { readonly id: number; readonly puzzle: Puzzle }
  | { readonly id: number; readonly error: string };

function answer({ id, difficulty, day }: PuzzleRequest): PuzzleReply {
  try {
    return { id, puzzle: day === undefined ? generatePuzzle(difficulty) : dailyPuzzle(day) };
  } catch (error) {
    return { id, error: error instanceof Error ? error.message : String(error) };
  }
}

addEventListener('message', ({ data }: MessageEvent<PuzzleRequest>) => {
  postMessage(answer(data));
});
