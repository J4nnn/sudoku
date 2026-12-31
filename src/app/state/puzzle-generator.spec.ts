import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { dailyPuzzle } from '../game/daily';
import { generatePuzzle } from '../game/generator';
import { grade } from '../game/grader';
import { Difficulty, Puzzle } from '../game/model';
import { PuzzleGenerator } from './puzzle-generator';
import type { PuzzleReply, PuzzleRequest } from './puzzle.worker';

const PUZZLES: Readonly<Record<Difficulty, Puzzle>> = {
  easy: generatePuzzle('easy'),
  medium: generatePuzzle('medium'),
  hard: generatePuzzle('hard'),
};

/** Records requests and answers only when told to. */
class FakeWorker {
  static created: FakeWorker[] = [];

  onmessage: ((event: MessageEvent<PuzzleReply>) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  readonly requests: PuzzleRequest[] = [];
  terminated = false;

  constructor(
    readonly url: URL,
    readonly options: WorkerOptions,
  ) {
    FakeWorker.created.push(this);
  }

  postMessage(request: PuzzleRequest): void {
    this.requests.push(request);
  }

  terminate(): void {
    this.terminated = true;
  }

  reply(data: PuzzleReply): void {
    this.onmessage?.(new MessageEvent('message', { data }));
  }

  answer(request: PuzzleRequest): void {
    this.reply({ id: request.id, puzzle: PUZZLES[request.difficulty] });
  }
}

function createService(platformId = 'browser'): PuzzleGenerator {
  TestBed.configureTestingModule({
    providers: [{ provide: PLATFORM_ID, useValue: platformId }],
  });
  return TestBed.inject(PuzzleGenerator);
}

describe('PuzzleGenerator', () => {
  beforeEach(() => {
    FakeWorker.created = [];
    vi.stubGlobal('Worker', FakeWorker);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('starts one module worker, on the first call', async () => {
    const service = createService();
    expect(FakeWorker.created).toHaveLength(0);

    const first = service.generate('easy');
    const [worker] = FakeWorker.created;
    expect(worker.options).toEqual({ type: 'module' });
    worker.answer(worker.requests[0]);
    await expect(first).resolves.toBe(PUZZLES.easy);

    const second = service.generate('hard');
    worker.answer(worker.requests[1]);
    await expect(second).resolves.toBe(PUZZLES.hard);
    expect(FakeWorker.created).toHaveLength(1);
  });

  it('gives each concurrent call its own answer, in any order', async () => {
    const service = createService();
    const calls = [service.generate('easy'), service.generate('medium'), service.generate('hard')];
    const [worker] = FakeWorker.created;
    for (const request of [...worker.requests].reverse()) worker.answer(request);
    await expect(Promise.all(calls)).resolves.toEqual([PUZZLES.easy, PUZZLES.medium, PUZZLES.hard]);
  });

  it('rejects only the call the worker reports an error for, and keeps the worker', async () => {
    const service = createService();
    const failing = service.generate('easy');
    const working = service.generate('medium');
    const [worker] = FakeWorker.created;
    worker.reply({ id: worker.requests[0].id, error: 'No luck' });
    worker.answer(worker.requests[1]);
    await expect(failing).rejects.toThrow('No luck');
    await expect(working).resolves.toBe(PUZZLES.medium);
    expect(worker.terminated).toBe(false);
  });

  it('asks the worker for the puzzle of a day', async () => {
    const call = createService().generate('medium', '2027-01-01');
    const [worker] = FakeWorker.created;
    expect(worker.requests[0]).toMatchObject({ difficulty: 'medium', day: '2027-01-01' });
    worker.answer(worker.requests[0]);
    await call;
  });

  it('ignores replies to calls it does not know', async () => {
    const service = createService();
    const call = service.generate('easy');
    const [worker] = FakeWorker.created;
    worker.reply({ id: 999, puzzle: PUZZLES.hard });
    worker.answer(worker.requests[0]);
    await expect(call).resolves.toBe(PUZZLES.easy);
  });

  it.each(['onerror', 'onmessageerror'] as const)(
    'rejects every pending call on %s and starts a new worker next time',
    async (event) => {
      const service = createService();
      const calls = [service.generate('easy'), service.generate('hard')];
      const [crashed] = FakeWorker.created;
      crashed[event]?.();
      for (const call of calls) await expect(call).rejects.toThrow('worker');
      expect(crashed.terminated).toBe(true);

      const next = service.generate('medium');
      expect(FakeWorker.created).toHaveLength(2);
      const fresh = FakeWorker.created[1];
      fresh.answer(fresh.requests[0]);
      await expect(next).resolves.toBe(PUZZLES.medium);
    },
  );

  it('ignores a late error from a worker that was already replaced', async () => {
    const service = createService();
    const lost = service.generate('easy');
    const [crashed] = FakeWorker.created;
    crashed.onerror?.();
    await expect(lost).rejects.toThrow('crashed');

    const next = service.generate('medium');
    crashed.onerror?.();
    const fresh = FakeWorker.created[1];
    expect(fresh.terminated).toBe(false);
    fresh.answer(fresh.requests[0]);
    await expect(next).resolves.toBe(PUZZLES.medium);
  });

  it('terminates the worker and rejects open and later calls when destroyed', async () => {
    const service = createService();
    const open = service.generate('easy');
    TestBed.resetTestingModule();
    expect(FakeWorker.created[0].terminated).toBe(true);
    await expect(open).rejects.toThrow('destroyed');
    await expect(service.generate('easy')).rejects.toThrow('destroyed');
    expect(FakeWorker.created).toHaveLength(1);
  });

  describe('on the main thread', () => {
    afterEach(() => vi.useRealTimers());

    it('generates after yielding once when there is no Worker', async () => {
      vi.stubGlobal('Worker', undefined);
      vi.useFakeTimers();
      const done = vi.fn();
      const call = createService()
        .generate('medium')
        .then((puzzle) => {
          done();
          return puzzle;
        });
      await Promise.resolve();
      expect(done).not.toHaveBeenCalled();
      await vi.runAllTimersAsync();
      expect(grade((await call).givens)).toBe('medium');
    });

    it('makes the puzzle of a day', async () => {
      vi.stubGlobal('Worker', undefined);
      const puzzle = await createService().generate('medium', '2027-01-01');
      expect(puzzle).toEqual(dailyPuzzle('2027-01-01'));
    });

    it('rejects instead of generating once destroyed', async () => {
      vi.stubGlobal('Worker', undefined);
      const call = createService().generate('easy');
      TestBed.resetTestingModule();
      await expect(call).rejects.toThrow('destroyed');
    });

    it('generates when the worker cannot be constructed', async () => {
      vi.stubGlobal(
        'Worker',
        class {
          constructor() {
            throw new Error('Blocked');
          }
        },
      );
      const puzzle = await createService().generate('easy');
      expect(puzzle.difficulty).toBe('easy');
    });

    it('never creates a worker outside the browser', async () => {
      const puzzle = await createService('server').generate('easy');
      expect(puzzle.difficulty).toBe('easy');
      expect(FakeWorker.created).toHaveLength(0);
    });
  });
});

describe('puzzle.worker', () => {
  it('answers each request with its id, with a puzzle or an error', async () => {
    const postMessage = vi.fn<(reply: PuzzleReply) => void>();
    vi.stubGlobal('postMessage', postMessage);
    await import('./puzzle.worker');

    dispatchEvent(new MessageEvent('message', { data: { id: 7, difficulty: 'hard' } }));
    dispatchEvent(new MessageEvent('message', { data: { id: 8, difficulty: 'impossible' } }));
    const daily = { id: 9, difficulty: 'medium', day: '2027-01-01' };
    dispatchEvent(new MessageEvent('message', { data: daily }));
    vi.unstubAllGlobals();

    const [[made], [failed], [ofDay]] = postMessage.mock.calls;
    expect(made.id).toBe(7);
    expect('puzzle' in made && grade(made.puzzle.givens)).toBe('hard');
    expect(failed).toEqual({ id: 8, error: expect.any(String) as string });
    expect(ofDay).toEqual({ id: 9, puzzle: dailyPuzzle('2027-01-01') });
  });
});
