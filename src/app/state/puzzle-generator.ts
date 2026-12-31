import { DestroyRef, Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { dailyPuzzle } from '../game/daily';
import { generatePuzzle } from '../game/generator';
import { Difficulty, Puzzle } from '../game/model';
import type { PuzzleReply, PuzzleRequest } from './puzzle.worker';

interface PendingCall {
  resolve(puzzle: Puzzle): void;
  reject(error: Error): void;
}

/**
 * Makes puzzles in a Web Worker so the page stays responsive, or on the main thread where workers
 * aren't available.
 */
@Injectable({ providedIn: 'root' })
export class PuzzleGenerator {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly pending = new Map<number, PendingCall>();
  private worker: Worker | null = null;
  private destroyed = false;
  private lastId = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.stop('The puzzle generator was destroyed');
    });
  }

  /** A random puzzle, or the daily one when `day` is given. */
  generate(difficulty: Difficulty, day?: string): Promise<Puzzle> {
    if (this.destroyed) {
      return Promise.reject(new Error('The puzzle generator was destroyed'));
    }
    this.worker ??= this.createWorker();
    return this.worker
      ? this.askWorker(this.worker, difficulty, day)
      : this.generateOnMainThread(difficulty, day);
  }

  private createWorker(): Worker | null {
    if (!this.isBrowser || typeof Worker === 'undefined') return null;
    let worker: Worker;
    try {
      worker = new Worker(new URL('./puzzle.worker', import.meta.url), { type: 'module' });
    } catch {
      return null;
    }
    worker.onmessage = ({ data }: MessageEvent<PuzzleReply>) => this.settle(data);
    // One failure takes every pending call down with it: a crashed worker answers none of them.
    worker.onerror = () => this.stop('The puzzle worker crashed', worker);
    worker.onmessageerror = () => this.stop('The puzzle worker sent an unreadable reply', worker);
    return worker;
  }

  private askWorker(worker: Worker, difficulty: Difficulty, day?: string): Promise<Puzzle> {
    return new Promise((resolve, reject) => {
      const request: PuzzleRequest = { id: ++this.lastId, difficulty, day };
      this.pending.set(request.id, { resolve, reject });
      try {
        worker.postMessage(request);
      } catch (error) {
        this.pending.delete(request.id);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  private async generateOnMainThread(difficulty: Difficulty, day?: string): Promise<Puzzle> {
    // Lets the browser paint the loading state before the thread is busy.
    await new Promise((resolve) => setTimeout(resolve));
    if (this.destroyed) throw new Error('The puzzle generator was destroyed');
    return day === undefined ? generatePuzzle(difficulty) : dailyPuzzle(day);
  }

  private settle(reply: PuzzleReply): void {
    const call = this.pending.get(reply.id);
    if (!call) return;
    this.pending.delete(reply.id);
    if ('puzzle' in reply) call.resolve(reply.puzzle);
    else call.reject(new Error(reply.error));
  }

  /** Drops the worker, so the next call starts a new one, and rejects what it left unanswered. */
  private stop(reason: string, source = this.worker): void {
    // A late error from a worker that was already replaced must not touch its successor.
    if (source !== this.worker) return;
    this.worker?.terminate();
    this.worker = null;
    const calls = [...this.pending.values()];
    this.pending.clear();
    for (const call of calls) call.reject(new Error(reason));
  }
}
