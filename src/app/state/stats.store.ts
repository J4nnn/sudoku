import { Injectable, Signal, signal } from '@angular/core';
import { dayBefore } from '../game/daily';
import { GameState } from '../game/model';
import { EMPTY_STATS, Stats, loadStats, saveStats } from './storage';

export { type LevelStats, type Stats } from './storage';

/** Games won and best times, kept in this browser. */
@Injectable({ providedIn: 'root' })
export class StatsStore {
  private readonly state = signal<Stats>(EMPTY_STATS);
  readonly stats: Signal<Stats> = this.state.asReadonly();

  /** Reads what is saved, which another tab may have changed. */
  load(): void {
    const saved = loadStats();
    if (saved !== null) {
      this.state.set(saved);
    }
  }

  /**
   * Adds a game that was just won. Returns whether it beat an earlier best time: only games without
   * hints set one. Solving a daily puzzle again doesn't count, or its time would mean nothing.
   */
  record({ puzzle, elapsedSeconds, hintsUsed }: GameState): boolean {
    this.load();
    const stats = this.state();
    const { day, difficulty } = puzzle;
    if (day !== undefined && this.solvedOn(day)) {
      return false;
    }

    const { won, bestSeconds } = stats.levels[difficulty];
    const isBest = hintsUsed === 0 && (bestSeconds === null || elapsedSeconds < bestSeconds);
    const next: Stats = {
      levels: {
        ...stats.levels,
        [difficulty]: { won: won + 1, bestSeconds: isBest ? elapsedSeconds : bestSeconds },
      },
      daily:
        day === undefined
          ? stats.daily
          : { won: stats.daily.won + 1, streak: this.streakBefore(day) + 1, lastDay: day },
    };
    this.state.set(next);
    saveStats(next);
    return isBest && bestSeconds !== null;
  }

  /** Daily puzzles solved in a row, as of `today`. Not having solved today's yet doesn't end it. */
  streakOn(today: string): number {
    return this.solvedOn(today) ? this.state().daily.streak : this.streakBefore(today);
  }

  /**
   * Whether the daily puzzle of `day` is done. So are the days before the last one solved: flying
   * west brings a day back.
   */
  solvedOn(day: string): boolean {
    const { lastDay } = this.state().daily;
    return lastDay !== null && day <= lastDay;
  }

  private streakBefore(day: string): number {
    const { lastDay, streak } = this.state().daily;
    return lastDay === dayBefore(day) ? streak : 0;
  }
}
