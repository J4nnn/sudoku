import { generatePuzzle } from '../game/generator';
import { Difficulty, Puzzle } from '../game/model';

export interface PuzzleRequest {
  readonly id: number;
  readonly difficulty: Difficulty;
}

export type PuzzleReply =
  | { readonly id: number; readonly puzzle: Puzzle }
  | { readonly id: number; readonly error: string };

function answer({ id, difficulty }: PuzzleRequest): PuzzleReply {
  try {
    return { id, puzzle: generatePuzzle(difficulty) };
  } catch (error) {
    return { id, error: error instanceof Error ? error.message : String(error) };
  }
}

addEventListener('message', ({ data }: MessageEvent<PuzzleRequest>) => {
  postMessage(answer(data));
});
