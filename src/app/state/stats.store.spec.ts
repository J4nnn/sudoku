import { TestBed } from '@angular/core/testing';
import { createGame } from '../game/game-state';
import { generatePuzzle } from '../game/generator';
import { GameState } from '../game/model';
import { StatsStore } from './stats.store';
import { EMPTY_STATS, STATS_STORAGE_KEY, loadStats, saveStats } from './storage';

const MEDIUM = generatePuzzle('medium');

function won(elapsedSeconds: number, patch: { hintsUsed?: number; day?: string } = {}): GameState {
  const { hintsUsed = 0, day } = patch;
  const game = createGame({ ...MEDIUM, day });
  return { ...game, status: 'won', elapsedSeconds, hintsUsed };
}

describe('StatsStore', () => {
  let store: StatsStore;

  beforeEach(() => {
    localStorage.clear();
    store = TestBed.inject(StatsStore);
  });

  afterEach(() => localStorage.clear());

  it('counts wins and keeps the best time, telling only when an earlier one is beaten', () => {
    expect(store.record(won(300))).toBe(false);
    expect(store.record(won(300))).toBe(false);
    expect(store.record(won(200))).toBe(true);
    expect(store.record(won(250))).toBe(false);
    expect(store.stats().levels.medium).toEqual({ won: 4, bestSeconds: 200 });
    expect(store.stats().levels.easy).toEqual({ won: 0, bestSeconds: null });
    expect(loadStats()).toEqual(store.stats());
  });

  it('counts a game with hints without taking its time', () => {
    expect(store.record(won(10, { hintsUsed: 1 }))).toBe(false);
    expect(store.stats().levels.medium).toEqual({ won: 1, bestSeconds: null });
  });

  it('adds to what another tab saved meanwhile', () => {
    store.record(won(300));
    saveStats({
      ...EMPTY_STATS,
      levels: { ...EMPTY_STATS.levels, medium: { won: 7, bestSeconds: 100 } },
    });
    expect(store.record(won(200))).toBe(false);
    expect(store.stats().levels.medium).toEqual({ won: 8, bestSeconds: 100 });
  });

  it('keeps counting in memory when nothing can be saved', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    store.record(won(300));
    store.record(won(200));
    setItem.mockRestore();
    expect(localStorage.getItem(STATS_STORAGE_KEY)).toBeNull();
    expect(store.stats().levels.medium).toEqual({ won: 2, bestSeconds: 200 });
  });

  it('grows the streak on consecutive days and starts over after a gap', () => {
    store.record(won(300, { day: '2026-12-31' }));
    store.record(won(300, { day: '2027-01-01' }));
    expect(store.stats().daily).toEqual({ won: 2, streak: 2, lastDay: '2027-01-01' });
    expect(store.streakOn('2027-01-01')).toBe(2);
    expect(store.streakOn('2027-01-02')).toBe(2);
    expect(store.streakOn('2027-01-03')).toBe(0);

    store.record(won(300, { day: '2027-01-03' }));
    expect(store.stats().daily).toEqual({ won: 3, streak: 1, lastDay: '2027-01-03' });
  });

  it('does not count a daily puzzle twice, nor one from before the last solved', () => {
    store.record(won(300, { day: '2027-01-02' }));
    const before = store.stats();
    expect(store.record(won(5, { day: '2027-01-02' }))).toBe(false);
    expect(store.record(won(5, { day: '2027-01-01' }))).toBe(false);
    expect(store.stats()).toEqual(before);
    expect(store.solvedOn('2027-01-01')).toBe(true);
    expect(store.streakOn('2027-01-01')).toBe(1);
    expect(store.solvedOn('2027-01-03')).toBe(false);
  });
});
