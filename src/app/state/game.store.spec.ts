import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { createGame, enterDigit, tick, toggleNote } from '../game/game-state';
import { CELL_COUNT, CellValue, Difficulty, Grid, Puzzle, hasNote } from '../game/model';
import { GameStore } from './game.store';
import { PuzzleGenerator } from './puzzle-generator';
import { SettingsStore } from './settings.store';
import { StatsStore } from './stats.store';
import {
  EMPTY_STATS,
  GAME_STORAGE_KEY,
  loadGame,
  loadStats,
  saveGame,
  saveSettings,
  saveStats,
} from './storage';

const SOLUTION: Grid = [
  5, 3, 4, 6, 7, 8, 9, 1, 2, 6, 7, 2, 1, 9, 5, 3, 4, 8, 1, 9, 8, 3, 4, 2, 5, 6, 7, 8, 5, 9, 7, 6, 1,
  4, 2, 3, 4, 2, 6, 8, 5, 3, 7, 9, 1, 7, 1, 3, 9, 2, 4, 8, 5, 6, 9, 6, 1, 5, 3, 7, 2, 8, 4, 2, 8, 7,
  4, 1, 9, 6, 3, 5, 3, 4, 5, 2, 8, 6, 1, 7, 9,
];

const GIVENS: Grid = [
  5, 3, 0, 0, 7, 0, 0, 0, 0, 6, 0, 0, 1, 9, 5, 0, 0, 0, 0, 9, 8, 0, 0, 0, 0, 6, 0, 8, 0, 0, 0, 6, 0,
  0, 0, 3, 4, 0, 0, 8, 0, 3, 0, 0, 1, 7, 0, 0, 0, 2, 0, 0, 0, 6, 0, 6, 0, 0, 0, 0, 2, 8, 0, 0, 0, 0,
  4, 1, 9, 0, 0, 5, 0, 0, 0, 0, 8, 0, 0, 7, 9,
];

function makePuzzle(difficulty: Difficulty, missingCells?: readonly number[]): Puzzle {
  if (!missingCells) {
    return { difficulty, givens: GIVENS, solution: SOLUTION };
  }
  const givens: CellValue[] = [...SOLUTION];
  for (const cell of missingCells) {
    givens[cell] = 0;
  }
  return { difficulty, givens, solution: SOLUTION };
}

interface DeferredPuzzle {
  readonly difficulty: Difficulty;
  readonly promise: Promise<Puzzle>;
  resolve(puzzle: Puzzle): void;
  reject(reason?: unknown): void;
}

class FakePuzzleGenerator {
  readonly calls: Difficulty[] = [];
  readonly days: (string | undefined)[] = [];
  private readonly queue: (() => Promise<Puzzle>)[] = [];

  enqueueResolved(puzzle: Puzzle): void {
    this.queue.push(() => Promise.resolve(puzzle));
  }

  enqueueRejected(error: unknown = new Error('generation failed')): void {
    this.queue.push(() =>
      Promise.reject(error instanceof Error ? error : new Error(String(error))),
    );
  }

  enqueueDeferred(expectedDifficulty?: Difficulty): DeferredPuzzle {
    let resolveFn!: (puzzle: Puzzle) => void;
    let rejectFn!: (reason?: unknown) => void;
    const promise = new Promise<Puzzle>((res, rej) => {
      resolveFn = res;
      rejectFn = rej;
    });
    const deferred: DeferredPuzzle = {
      difficulty: expectedDifficulty ?? 'easy',
      promise,
      resolve: resolveFn,
      reject: rejectFn,
    };
    this.queue.push(() => promise);
    return deferred;
  }

  generate(difficulty: Difficulty, day?: string): Promise<Puzzle> {
    this.calls.push(difficulty);
    this.days.push(day);
    const next = this.queue.shift();
    if (next) {
      return next();
    }
    return Promise.resolve(makePuzzle(difficulty));
  }
}

function setVisibility(state: DocumentVisibilityState): void {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('GameStore', () => {
  let fakeGenerator: FakePuzzleGenerator;

  function configure(platformId = 'browser'): {
    store: GameStore;
    settings: SettingsStore;
    generator: FakePuzzleGenerator;
  } {
    fakeGenerator = new FakePuzzleGenerator();
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: platformId },
        { provide: PuzzleGenerator, useValue: fakeGenerator },
      ],
    });
    return {
      store: TestBed.inject(GameStore),
      settings: TestBed.inject(SettingsStore),
      generator: fakeGenerator,
    };
  }

  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.clear();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
  });

  it('starts idle with null selection, false notesMode, empty wrong set, and 9 remaining per digit', () => {
    const { store } = configure();
    expect(store.phase()).toBe('idle');
    expect(store.game()).toBeNull();
    expect(store.selected()).toBeNull();
    expect(store.notesMode()).toBe(false);
    expect(store.wrong().size).toBe(0);
    expect(store.remaining()).toEqual({ 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9, 8: 9, 9: 9 });
    expect(store.fullButWrong()).toBe(false);
    expect(store.canUndo()).toBe(false);
    expect(store.canRedo()).toBe(false);
    expect(store.generationFailed()).toBe(false);
  });

  it('does nothing on the server platform (no storage, no generator, no timers)', async () => {
    vi.useFakeTimers();
    saveGame(createGame(makePuzzle('hard')));
    const { store, generator } = configure('server');

    await store.start();
    expect(store.phase()).toBe('idle');
    expect(store.game()).toBeNull();
    expect(generator.calls).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('generates an easy game on start() when storage is empty or corrupt, and is idempotent', async () => {
    localStorage.setItem(GAME_STORAGE_KEY, '{corrupt');
    saveSettings({ highlightErrors: false, showTimer: false, autoRemoveNotes: false });

    const { store, settings, generator } = configure();
    const deferred = generator.enqueueDeferred('easy');

    const p1 = store.start();
    const p2 = store.start();
    expect(store.phase()).toBe('generating');
    expect(settings.showTimer()).toBe(false);
    expect(generator.calls).toEqual(['easy']);

    deferred.resolve(makePuzzle('easy'));
    await Promise.all([p1, p2]);

    expect(store.phase()).toBe('playing');
    expect(store.game()?.puzzle.difficulty).toBe('easy');

    // Re-calling start() (as when navigating / -> /es) is a no-op
    await store.start();
    expect(generator.calls).toEqual(['easy']);
  });

  it('restores saved playing and won games on start(), including undo history, notes, hints, and time', async () => {
    let saved = createGame(makePuzzle('hard'));
    saved = toggleNote(saved, 3, 6);
    saved = enterDigit(saved, 2, 4, true);
    saved = tick(saved, 95);
    saveGame(saved);

    const { store, generator } = configure();
    await store.start();

    expect(generator.calls).toEqual([]);
    expect(store.phase()).toBe('playing');
    expect(store.game()).toEqual(saved);
    expect(store.canUndo()).toBe(true);
    expect(store.selected()).toBeNull();

    // Undo works on the restored history and persists immediately
    store.undo();
    expect(store.game()?.values[2]).toBe(0);
    expect(store.canRedo()).toBe(true);
    expect(loadGame()?.values[2]).toBe(0);

    // Also restores a saved won game with no active timer
    TestBed.resetTestingModule();
    vi.useFakeTimers();
    const won = enterDigit(createGame(makePuzzle('medium', [2])), 2, 4, true);
    expect(won.status).toBe('won');
    saveGame(won);

    const second = configure();
    await second.store.start();
    expect(second.store.phase()).toBe('won');
    expect(second.store.canUndo()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('handles selection, notesMode, enter, erase, undo, redo, hint, wrong, fullButWrong, and remaining', async () => {
    const { store, settings, generator } = configure();
    // Missing cells 2 (solution 4) and 3 (solution 6)
    generator.enqueueResolved(makePuzzle('easy', [2, 3]));
    await store.start();

    // Selection starts null; enter and erase require selection
    store.enter(4);
    store.erase();
    expect(store.game()?.values[2]).toBe(0);

    // Out-of-range selections are ignored; given cells can be selected
    store.select(-1);
    store.select(CELL_COUNT);
    expect(store.selected()).toBeNull();
    store.select(0);
    expect(store.selected()).toBe(0);
    store.enter(9);
    expect(store.game()?.values[0]).toBe(5);

    // Notes mode and asNote override
    store.select(3);
    store.toggleNotesMode();
    expect(store.notesMode()).toBe(true);
    store.enter(4);
    store.enter(6);
    expect(hasNote(store.game()!.notes[3], 4)).toBe(true);
    expect(hasNote(store.game()!.notes[3], 6)).toBe(true);

    // Explicit asNote=false enters a digit even while notesMode is true, and autoRemoveNotes removes 4 from peer cell 3
    store.select(2);
    store.enter(4, false);
    expect(store.game()?.values[2]).toBe(4);
    expect(hasNote(store.game()!.notes[3], 4)).toBe(false);
    expect(hasNote(store.game()!.notes[3], 6)).toBe(true);

    // Fill cell 3 with a wrong digit (1 instead of 6): board is now full but wrong!
    store.select(3);
    store.enter(1, false);
    expect(store.fullButWrong()).toBe(true);
    expect([...store.wrong()]).toEqual([3]);

    // Turning highlightErrors off hides wrong cells, while fullButWrong stays true
    settings.update({ highlightErrors: false });
    expect(store.wrong().size).toBe(0);
    expect(store.fullButWrong()).toBe(true);
    settings.update({ highlightErrors: true });
    expect([...store.wrong()]).toEqual([3]);

    // Remaining counts givens + player digits and clamps at 0 (ten 1s on the board right now)
    expect(store.remaining()[1]).toBe(0);
    expect(store.remaining()[6]).toBe(1);

    // Erase cell 3, deselect, and call hint(): finds cell 3, reveals 6, selects cell 3, and wins!
    store.erase();
    expect(store.game()?.values[3]).toBe(0);
    store.select(0); // given cell (already matches solution), so hint picks remaining wrong/empty cell 3
    store.hint();
    expect(store.selected()).toBe(3);
    expect(store.game()?.values[3]).toBe(6);
    expect(store.game()?.hintsUsed).toBe(1);
    expect(store.phase()).toBe('won');
    expect(store.fullButWrong()).toBe(false);
    expect(store.canUndo()).toBe(false);
    expect(loadGame()?.status).toBe('won');
  });

  it('resolves newGame races so only the latest request counts, keeping old game while ignoring edits', async () => {
    const { store, generator } = configure();
    generator.enqueueResolved(makePuzzle('easy'));
    await store.start();

    store.select(2);
    store.enter(4);
    const snapshotWhileGenerating = store.game();

    const first = generator.enqueueDeferred('medium');
    const second = generator.enqueueDeferred('hard');

    const p1 = store.newGame('medium');
    expect(store.phase()).toBe('generating');
    expect(store.game()).toBe(snapshotWhileGenerating);
    expect(store.canUndo()).toBe(false);

    // Edits while generating are ignored
    store.select(3);
    store.enter(6);
    store.erase();
    store.undo();
    store.redo();
    store.hint();
    expect(store.game()).toBe(snapshotWhileGenerating);

    const p2 = store.newGame('hard');

    // Resolve first AFTER second was issued: first must be ignored!
    first.resolve(makePuzzle('medium', [2]));
    await p1;
    expect(store.phase()).toBe('generating');
    expect(store.game()).toBe(snapshotWhileGenerating);

    second.resolve(makePuzzle('hard', [2, 3]));
    await p2;
    expect(store.phase()).toBe('playing');
    expect(store.game()?.puzzle.difficulty).toBe('hard');
    expect(store.selected()).toBeNull();
    expect(store.notesMode()).toBe(false);
    expect(loadGame()?.puzzle.difficulty).toBe('hard');
  });

  it('handles newGame failures cleanly without unhandled rejections, both with and without an existing game', async () => {
    const { store, generator } = configure();
    generator.enqueueRejected(new Error('worker crashed'));

    await expect(store.start()).resolves.toBeUndefined();
    expect(store.phase()).toBe('failed');
    expect(store.game()).toBeNull();
    expect(store.generationFailed()).toBe(true);

    // Recover with a successful newGame
    generator.enqueueResolved(makePuzzle('easy'));
    await store.newGame('easy');
    expect(store.phase()).toBe('playing');
    expect(store.generationFailed()).toBe(false);
    const activeGame = store.game();

    // Now fail a newGame while an existing playing game is active: reverts to 'playing' and sets generationFailed
    generator.enqueueRejected(new Error('timeout'));
    await expect(store.newGame('hard')).resolves.toBeUndefined();
    expect(store.phase()).toBe('playing');
    expect(store.game()).toBe(activeGame);
    expect(store.generationFailed()).toBe(true);

    // Also ignores stale failure if superseded by a newer newGame
    const staleFail = generator.enqueueDeferred('medium');
    const freshOk = generator.enqueueDeferred('hard');
    const pStale = store.newGame('medium');
    const pFresh = store.newGame('hard');
    staleFail.reject(new Error('stale error'));
    await pStale;
    expect(store.phase()).toBe('generating');
    expect(store.generationFailed()).toBe(false);

    freshOk.resolve(makePuzzle('hard'));
    await pFresh;
    expect(store.phase()).toBe('playing');
    expect(store.generationFailed()).toBe(false);
    expect(store.game()?.puzzle.difficulty).toBe('hard');
  });

  it('resumes the timer when newGame fails with a game in play', async () => {
    vi.useFakeTimers();
    const { store, generator } = configure();
    await store.newGame('easy');
    generator.enqueueRejected();
    await store.newGame('hard');
    expect(store.requested()).toEqual({ difficulty: 'hard', day: undefined });
    vi.advanceTimersByTime(3000);
    expect(store.game()?.elapsedSeconds).toBe(3);
  });

  it('does not count the time the computer slept', async () => {
    vi.useFakeTimers();
    const { store } = configure();
    await store.newGame('easy');
    vi.advanceTimersByTime(2000);
    const now = performance.now();
    vi.spyOn(performance, 'now').mockReturnValue(now + 3_600_000);
    vi.advanceTimersByTime(1000);
    expect(store.game()?.elapsedSeconds).toBeLessThanOrEqual(7);
  });

  describe('with the game open in another tab', () => {
    function saveInOtherTab(state: ReturnType<typeof createGame>): void {
      saveGame(state);
      const newValue = localStorage.getItem(GAME_STORAGE_KEY);
      window.dispatchEvent(new StorageEvent('storage', { key: GAME_STORAGE_KEY, newValue }));
    }

    it('takes over its moves instead of overwriting them', async () => {
      vi.useFakeTimers();
      const { store } = configure();
      await store.newGame('easy');
      store.select(2);
      const game = store.game();
      if (!game) throw new Error('no game');

      saveInOtherTab(enterDigit(game, 3, 6, true));
      expect(store.game()?.values[3]).toBe(6);
      expect(store.selected()).toBe(2);

      vi.advanceTimersByTime(6000);
      expect(loadGame()?.values[3]).toBe(6);
      expect(loadGame()?.elapsedSeconds).toBeGreaterThanOrEqual(5);
    });

    it('drops the selection when the other tab started a different puzzle', async () => {
      const { store } = configure();
      await store.newGame('easy');
      store.select(2);
      saveInOtherTab(createGame(makePuzzle('hard', [2, 3])));
      expect(store.game()?.puzzle.difficulty).toBe('hard');
      expect(store.selected()).toBeNull();
    });

    it('lets a new game win, but takes over the moves if generating it fails', async () => {
      const { store, generator } = configure();
      await store.newGame('easy');
      const game = store.game();
      if (!game) throw new Error('no game');

      const deferred = generator.enqueueDeferred();
      const pending = store.newGame('hard');
      saveInOtherTab(enterDigit(game, 3, 6, true));
      expect(store.game()?.values[3]).toBe(0);
      deferred.reject(new Error('no'));
      await pending;
      expect(store.game()?.values[3]).toBe(6);
      expect(store.generationFailed()).toBe(true);
    });

    it('ignores other keys, cleared storage and damaged saves', async () => {
      const { store } = configure();
      await store.newGame('easy');
      const game = store.game();
      for (const init of [
        { key: 'other', newValue: 'x' },
        { key: GAME_STORAGE_KEY, newValue: null },
      ]) {
        window.dispatchEvent(new StorageEvent('storage', init));
      }
      localStorage.setItem(GAME_STORAGE_KEY, '{broken');
      const broken = { key: GAME_STORAGE_KEY, newValue: '{broken' };
      window.dispatchEvent(new StorageEvent('storage', broken));
      expect(store.game()).toBe(game);
    });
  });

  it('counts monotonic visible playing time, throttles timer saves to 5s, and flushes on hide/pagehide/destroy', async () => {
    vi.useFakeTimers();
    const { store, generator } = configure();
    generator.enqueueResolved(makePuzzle('easy', [2]));

    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    await store.start();
    expect(vi.getTimerCount()).toBe(1);
    // Initial newGame saved once
    setItemSpy.mockClear();

    // Seconds 1..4 tick in memory without writing localStorage
    vi.advanceTimersByTime(4000);
    expect(store.game()?.elapsedSeconds).toBe(4);
    expect(setItemSpy).not.toHaveBeenCalled();

    // At 5s, timer persists once
    vi.advanceTimersByTime(1000);
    expect(store.game()?.elapsedSeconds).toBe(5);
    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(loadGame()?.elapsedSeconds).toBe(5);
    setItemSpy.mockClear();

    // Advance 2.6s (elapsedSeconds = 7, 600ms sub-second carry), then hide tab: pauses timer and saves immediately
    vi.advanceTimersByTime(2600);
    expect(store.game()?.elapsedSeconds).toBe(7);
    expect(setItemSpy).not.toHaveBeenCalled();

    setVisibility('hidden');
    expect(vi.getTimerCount()).toBe(0);
    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(loadGame()?.elapsedSeconds).toBe(7);
    setItemSpy.mockClear();

    // Hidden time (30s) is not counted
    vi.advanceTimersByTime(30_000);
    expect(store.game()?.elapsedSeconds).toBe(7);
    expect(setItemSpy).not.toHaveBeenCalled();

    // Return to visible: 1 interval resumes, and 600ms carry + 1400ms = 2.0s -> elapsedSeconds = 9
    setVisibility('visible');
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(1000);
    expect(store.game()?.elapsedSeconds).toBe(8);
    vi.advanceTimersByTime(400);
    window.dispatchEvent(new Event('pagehide'));
    expect(store.game()?.elapsedSeconds).toBe(9);
    expect(loadGame()?.elapsedSeconds).toBe(9);
    setItemSpy.mockClear();

    // Simulate a throttled background interval where performance.now() jumped 4s before a single interval callback fired
    const baseNow = performance.now();
    const nowSpy = vi.spyOn(performance, 'now').mockReturnValue(baseNow + 4000);
    vi.advanceTimersByTime(600); // triggers the next scheduled 1000ms interval tick
    expect(store.game()?.elapsedSeconds).toBe(13);
    nowSpy.mockRestore();

    // Winning stops the timer immediately
    store.select(2);
    store.enter(4);
    expect(store.phase()).toBe('won');
    expect(vi.getTimerCount()).toBe(0);

    // Destroy cleans up intervals on a playing store too
    TestBed.resetTestingModule();
    localStorage.clear();
    const second = configure();
    await second.store.start();
    expect(vi.getTimerCount()).toBe(1);
    TestBed.resetTestingModule();
    expect(vi.getTimerCount()).toBe(0);
  });

  describe('statistics', () => {
    async function win(store: GameStore) {
      store.select(2);
      store.enter(4);
      expect(store.phase()).toBe('won');
      await Promise.resolve();
    }

    const oneMissing = (day?: string): Puzzle => ({ ...makePuzzle('medium', [2]), day });

    it('counts a win once and tells when it beats the best time', async () => {
      saveStats({
        ...EMPTY_STATS,
        levels: { ...EMPTY_STATS.levels, medium: { won: 1, bestSeconds: 90 } },
      });
      const { store, generator } = configure();
      generator.enqueueResolved(oneMissing());
      await store.start();
      expect(store.newBest()).toBe(false);
      await win(store);
      expect(store.newBest()).toBe(true);
      expect(loadStats()?.levels.medium).toEqual({ won: 2, bestSeconds: 0 });

      generator.enqueueResolved(oneMissing());
      await store.newGame('medium');
      expect(store.newBest()).toBe(false);
    });

    it('does not count again a won game that it finds saved', async () => {
      const { store, generator } = configure();
      generator.enqueueResolved(oneMissing());
      await store.start();
      await win(store);

      TestBed.resetTestingModule();
      const second = configure();
      await second.store.start();
      expect(second.store.phase()).toBe('won');
      expect(loadStats()?.levels.medium.won).toBe(1);
      expect(TestBed.inject(StatsStore).stats().levels.medium.won).toBe(1);
    });

    it('asks for the daily puzzle of a day, and remembers it when that fails', async () => {
      const { store, generator } = configure();
      await store.start();
      generator.enqueueRejected();
      await store.newGame('medium', '2027-01-01');
      expect(generator.days.at(-1)).toBe('2027-01-01');
      expect(store.requested()).toEqual({ difficulty: 'medium', day: '2027-01-01' });

      generator.enqueueResolved(oneMissing('2027-01-01'));
      await store.newGame('medium', '2027-01-01');
      await win(store);
      expect(loadStats()?.daily).toEqual({ won: 1, streak: 1, lastDay: '2027-01-01' });
    });
  });
});
