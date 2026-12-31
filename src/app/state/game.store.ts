import { isPlatformBrowser } from '@angular/common';
import {
  DOCUMENT,
  DestroyRef,
  Injectable,
  PLATFORM_ID,
  Signal,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  createGame,
  enterDigit,
  eraseCell,
  isFull,
  redo,
  revealCell,
  tick,
  toggleNote,
  undo,
  wrongCells,
} from '../game/game-state';
import { findHintCell } from '../game/hint';
import { CELL_COUNT, DIGITS, Difficulty, Digit, GameState, SIZE } from '../game/model';
import { PuzzleGenerator } from './puzzle-generator';
import { SettingsStore } from './settings.store';
import { StatsStore } from './stats.store';
import { GAME_STORAGE_KEY, loadGame, saveGame } from './storage';

export type GamePhase = 'idle' | 'generating' | 'playing' | 'won' | 'failed';

/** What was asked for: a random puzzle of a level, or the daily one of `day`. */
export interface GameRequest {
  readonly difficulty: Difficulty;
  readonly day?: string;
}

const TIMER_TICK_MS = 1000;
const TIMER_SAVE_INTERVAL_MS = 5000;
/** The timer samples every second; a longer gap means the computer slept, not that you played. */
const MAX_SAMPLE_MS = 5000;
const EMPTY_WRONG_SET: ReadonlySet<number> = new Set<number>();

@Injectable({ providedIn: 'root' })
export class GameStore {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly settings = inject(SettingsStore);
  private readonly stats = inject(StatsStore);
  private readonly puzzleGenerator = inject(PuzzleGenerator);

  private readonly gameState = signal<GameState | null>(null);
  private readonly selectedState = signal<number | null>(null);
  private readonly notesModeState = signal(false);
  private readonly generatingState = signal(false);
  private readonly generationFailedState = signal(false);
  private readonly requestedState = signal<GameRequest>({ difficulty: 'easy' });
  private readonly newBestState = signal(false);

  private startPromise: Promise<void> | null = null;
  private generationRequestId = 0;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private lastSampleMs: number | null = null;
  private carryMs = 0;
  private lastTimerSaveMs = 0;
  private dirtyTimer = false;
  private destroyed = false;
  private savedElsewhere = false;

  readonly game: Signal<GameState | null> = this.gameState.asReadonly();
  readonly selected: Signal<number | null> = this.selectedState.asReadonly();
  readonly notesMode: Signal<boolean> = this.notesModeState.asReadonly();
  /** True when the latest puzzle generation failed, even if an earlier game remains active. */
  readonly generationFailed: Signal<boolean> = this.generationFailedState.asReadonly();
  /** The game last asked for, which is the one to retry when generation fails. */
  readonly requested: Signal<GameRequest> = this.requestedState.asReadonly();
  /** True when the game was won here and beat the level's best time. */
  readonly newBest: Signal<boolean> = this.newBestState.asReadonly();

  readonly phase: Signal<GamePhase> = computed(() => {
    if (this.generatingState()) {
      return 'generating';
    }
    const current = this.gameState();
    if (current !== null) {
      return current.status;
    }
    if (this.generationFailedState()) {
      return 'failed';
    }
    return 'idle';
  });

  readonly wrong: Signal<ReadonlySet<number>> = computed(() => {
    const current = this.gameState();
    if (!current || !this.settings.highlightErrors()) {
      return EMPTY_WRONG_SET;
    }
    const cells = wrongCells(current);
    return cells.size === 0 ? EMPTY_WRONG_SET : cells;
  });

  readonly remaining: Signal<Readonly<Record<Digit, number>>> = computed(() => {
    const counts: Record<Digit, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };
    const current = this.gameState();
    if (current) {
      for (const value of current.values) {
        if (value !== 0) {
          counts[value]++;
        }
      }
    }
    const result: Record<Digit, number> = { 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9, 8: 9, 9: 9 };
    for (const digit of DIGITS) {
      result[digit] = Math.max(0, SIZE - counts[digit]);
    }
    return result;
  });

  readonly fullButWrong: Signal<boolean> = computed(() => {
    const current = this.gameState();
    return current !== null && current.status !== 'won' && isFull(current);
  });

  readonly canUndo: Signal<boolean> = computed(
    () => this.phase() === 'playing' && (this.gameState()?.undoStack.length ?? 0) > 0,
  );

  readonly canRedo: Signal<boolean> = computed(
    () => this.phase() === 'playing' && (this.gameState()?.redoStack.length ?? 0) > 0,
  );

  constructor() {
    if (!this.isBrowser) {
      return;
    }

    const onVisibilityChange = (): void => {
      if (this.document.visibilityState === 'hidden') {
        this.pauseTimer();
        const current = this.gameState();
        if (current !== null) {
          this.persistGame(current);
        }
      } else if (this.document.visibilityState === 'visible') {
        this.syncTimer();
      }
    };

    const onPageHide = (): void => {
      this.flushElapsed();
      const current = this.gameState();
      if (current !== null) {
        this.persistGame(current);
      }
    };

    // Another tab saved a move. Without this, the next save here would overwrite it.
    const onStorage = (event: StorageEvent): void => {
      if (event.key !== GAME_STORAGE_KEY || event.newValue === null) {
        return;
      }
      if (this.generatingState()) {
        this.savedElsewhere = true;
        return;
      }
      this.adoptSavedGame();
    };

    const win = this.document.defaultView;
    this.document.addEventListener('visibilitychange', onVisibilityChange);
    win?.addEventListener('pagehide', onPageHide);
    win?.addEventListener('storage', onStorage);

    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.pauseTimer();
      this.document.removeEventListener('visibilitychange', onVisibilityChange);
      win?.removeEventListener('pagehide', onPageHide);
      win?.removeEventListener('storage', onStorage);
    });
  }

  start(): Promise<void> {
    if (!this.isBrowser) {
      return Promise.resolve();
    }
    if (this.startPromise !== null) {
      return this.startPromise;
    }

    this.settings.load();
    this.stats.load();
    if (this.gameState() !== null || this.generatingState()) {
      this.startPromise = Promise.resolve();
      return this.startPromise;
    }

    const saved = loadGame();
    if (saved !== null) {
      this.resetTimerState();
      this.gameState.set(saved);
      this.selectedState.set(null);
      this.notesModeState.set(false);
      this.generationFailedState.set(false);
      this.syncTimer();
      this.startPromise = Promise.resolve();
      return this.startPromise;
    }

    this.startPromise = this.newGame('easy');
    return this.startPromise;
  }

  /** A random puzzle, or the daily one when `day` is given. */
  async newGame(difficulty: Difficulty, day?: string): Promise<void> {
    this.pauseTimer();
    const requestId = ++this.generationRequestId;
    this.requestedState.set({ difficulty, day });
    this.generatingState.set(true);
    this.savedElsewhere = false;
    this.generationFailedState.set(false);

    const run = async (): Promise<void> => {
      try {
        const puzzle = await this.puzzleGenerator.generate(difficulty, day);
        if (requestId !== this.generationRequestId || this.destroyed) {
          return;
        }
        const nextGame = createGame(puzzle);
        this.resetTimerState();
        this.newBestState.set(false);
        this.gameState.set(nextGame);
        this.selectedState.set(null);
        this.notesModeState.set(false);
        this.generationFailedState.set(false);
        this.generatingState.set(false);
        this.persistGame(nextGame);
        this.syncTimer();
      } catch {
        if (requestId !== this.generationRequestId || this.destroyed) {
          return;
        }
        this.generationFailedState.set(true);
        this.generatingState.set(false);
        if (this.savedElsewhere) {
          this.adoptSavedGame();
        }
        this.syncTimer();
      }
    };

    return run();
  }

  select(cell: number | null): void {
    if (cell === null) {
      this.selectedState.set(null);
      return;
    }
    if (!Number.isInteger(cell) || cell < 0 || cell >= CELL_COUNT) {
      return;
    }
    this.selectedState.set(cell);
  }

  toggleNotesMode(): void {
    this.notesModeState.update((active) => !active);
  }

  enter(digit: Digit, asNote?: boolean): void {
    if (this.phase() !== 'playing') {
      return;
    }
    const cell = this.selectedState();
    if (cell === null) {
      return;
    }
    this.flushElapsed();
    const current = this.gameState();
    if (!current) {
      return;
    }

    const useNotes = asNote ?? this.notesModeState();
    const next = useNotes
      ? toggleNote(current, cell, digit)
      : enterDigit(current, cell, digit, this.settings.autoRemoveNotes());

    if (next !== current) {
      this.commitMove(next);
    }
  }

  erase(): void {
    if (this.phase() !== 'playing') {
      return;
    }
    const cell = this.selectedState();
    if (cell === null) {
      return;
    }
    this.flushElapsed();
    const current = this.gameState();
    if (!current) {
      return;
    }

    const next = eraseCell(current, cell);
    if (next !== current) {
      this.commitMove(next);
    }
  }

  undo(): void {
    if (this.phase() !== 'playing') {
      return;
    }
    this.flushElapsed();
    const current = this.gameState();
    if (!current) {
      return;
    }

    const next = undo(current);
    if (next !== current) {
      this.commitMove(next);
    }
  }

  redo(): void {
    if (this.phase() !== 'playing') {
      return;
    }
    this.flushElapsed();
    const current = this.gameState();
    if (!current) {
      return;
    }

    const next = redo(current);
    if (next !== current) {
      this.commitMove(next);
    }
  }

  hint(): void {
    if (this.phase() !== 'playing') {
      return;
    }
    this.flushElapsed();
    const current = this.gameState();
    if (!current) {
      return;
    }

    const target = findHintCell(current.values, current.puzzle.solution, this.selectedState());
    if (target === null) {
      return;
    }

    const next = revealCell(current, target, this.settings.autoRemoveNotes());
    if (next !== current) {
      this.selectedState.set(target);
      this.commitMove(next);
    }
  }

  /** Replaces the game with the saved one, keeping the selection when it is the same puzzle. */
  private adoptSavedGame(): void {
    const saved = loadGame();
    if (saved === null) {
      return;
    }
    const givens = this.gameState()?.puzzle.givens;
    const samePuzzle = saved.puzzle.givens.every((value, cell) => value === givens?.[cell]);
    this.resetTimerState();
    this.newBestState.set(false);
    this.gameState.set(saved);
    if (!samePuzzle) {
      this.selectedState.set(null);
      this.notesModeState.set(false);
      this.generationFailedState.set(false);
    }
    this.syncTimer();
  }

  private commitMove(next: GameState): void {
    // Moves only happen while playing, so a won game here has just been won.
    if (next.status === 'won') {
      this.newBestState.set(this.stats.record(next));
    }
    this.gameState.set(next);
    this.syncTimer();
    this.persistGame(next);
  }

  private persistGame(state: GameState): void {
    if (!this.isBrowser) {
      return;
    }
    saveGame(state);
    this.dirtyTimer = false;
    this.lastTimerSaveMs = performance.now();
  }

  private resetTimerState(): void {
    this.pauseTimer();
    this.carryMs = 0;
    this.dirtyTimer = false;
    this.lastTimerSaveMs = this.isBrowser ? performance.now() : 0;
  }

  private shouldRunTimer(): boolean {
    return (
      this.isBrowser &&
      !this.destroyed &&
      this.phase() === 'playing' &&
      this.document.visibilityState === 'visible'
    );
  }

  private syncTimer(): void {
    if (this.shouldRunTimer()) {
      if (this.timerId === null) {
        this.lastSampleMs = performance.now();
        this.timerId = setInterval(() => this.onTimerInterval(), TIMER_TICK_MS);
      }
      return;
    }
    this.pauseTimer();
  }

  private pauseTimer(): void {
    this.flushElapsed();
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.lastSampleMs = null;
  }

  private flushElapsed(): void {
    if (this.lastSampleMs === null) {
      return;
    }
    const now = performance.now();
    const deltaMs = Math.min(MAX_SAMPLE_MS, Math.max(0, now - this.lastSampleMs));
    this.lastSampleMs = now;

    const current = this.gameState();
    if (!current || current.status !== 'playing' || this.generatingState()) {
      return;
    }

    const totalMs = this.carryMs + deltaMs;
    const wholeSeconds = Math.floor(totalMs / 1000);
    this.carryMs = totalMs % 1000;

    if (wholeSeconds > 0) {
      const next = tick(current, wholeSeconds);
      if (next !== current) {
        this.gameState.set(next);
        this.dirtyTimer = true;
      }
    }
  }

  private onTimerInterval(): void {
    if (!this.shouldRunTimer()) {
      this.pauseTimer();
      return;
    }
    this.flushElapsed();
    if (this.dirtyTimer && performance.now() - this.lastTimerSaveMs >= TIMER_SAVE_INTERVAL_MS) {
      const current = this.gameState();
      if (current !== null) {
        this.persistGame(current);
      }
    }
  }
}
