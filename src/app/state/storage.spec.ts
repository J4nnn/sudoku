import { createGame, enterDigit, revealCell, tick, toggleNote, undo } from '../game/game-state';
import { CellValue, Grid, Puzzle, noteBit } from '../game/model';
import {
  DEFAULT_SETTINGS,
  EMPTY_STATS,
  GAME_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
  STATS_STORAGE_KEY,
  STORAGE_VERSION,
  Stats,
  loadGame,
  loadSettings,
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

const PUZZLE: Puzzle = {
  difficulty: 'hard',
  givens: GIVENS,
  solution: SOLUTION,
};

function readRawGameRecord(): Record<string, unknown> {
  return JSON.parse(localStorage.getItem(GAME_STORAGE_KEY) ?? '{}') as Record<string, unknown>;
}

function writeRawGameRecord(patch: Record<string, unknown>): void {
  const base = readRawGameRecord();
  localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify({ ...base, ...patch }));
}

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('round-trips a game with undo/redo stacks, notes, hints, elapsed time, and difficulty', () => {
    let state = createGame(PUZZLE);
    state = toggleNote(state, 3, 4);
    state = toggleNote(state, 3, 6);
    state = enterDigit(state, 2, 4, true);
    state = revealCell(state, 6, true);
    state = toggleNote(state, 7, 1);
    state = undo(state);
    state = tick(state, 137);

    saveGame(state);

    const raw = readRawGameRecord();
    expect(raw['version']).toBe(STORAGE_VERSION);

    const loaded = loadGame();
    expect(loaded).toEqual(state);
    expect(loaded?.notes[3]).toBe(noteBit(6));
    expect(loaded?.undoStack).toHaveLength(4);
    expect(loaded?.redoStack).toHaveLength(1);
    expect(loaded?.hintsUsed).toBe(1);
    expect(loaded?.elapsedSeconds).toBe(137);
    expect(loaded?.puzzle.difficulty).toBe('hard');
  });

  it('round-trips a won game', () => {
    const givens: CellValue[] = [...SOLUTION];
    givens[2] = 0;
    let state = createGame({ difficulty: 'medium', givens, solution: SOLUTION });
    state = enterDigit(state, 2, 4, true);
    expect(state.status).toBe('won');

    saveGame(state);
    expect(loadGame()).toEqual(state);
  });

  it('rejects missing, unreadable, malformed, or unknown-version game payloads', () => {
    expect(loadGame()).toBeNull();

    localStorage.setItem(GAME_STORAGE_KEY, '{not-json');
    expect(loadGame()).toBeNull();

    localStorage.setItem(GAME_STORAGE_KEY, 'null');
    expect(loadGame()).toBeNull();

    localStorage.setItem(GAME_STORAGE_KEY, '[]');
    expect(loadGame()).toBeNull();

    saveGame(createGame(PUZZLE));
    writeRawGameRecord({ version: 2 });
    expect(loadGame()).toBeNull();

    saveGame(createGame(PUZZLE));
    writeRawGameRecord({ version: '1' });
    expect(loadGame()).toBeNull();
  });

  it('validates difficulty, grid lengths, digit ranges, and solution legality', () => {
    const base = createGame(PUZZLE);

    saveGame(base);
    writeRawGameRecord({ puzzle: null });
    expect(loadGame()).toBeNull();

    saveGame(base);
    writeRawGameRecord({ puzzle: { ...base.puzzle, difficulty: 'extreme' } });
    expect(loadGame()).toBeNull();

    saveGame(base);
    writeRawGameRecord({ puzzle: { ...base.puzzle, solution: SOLUTION.slice(0, 80) } });
    expect(loadGame()).toBeNull();

    saveGame(base);
    writeRawGameRecord({ puzzle: { ...base.puzzle, givens: GIVENS.slice(0, 80) } });
    expect(loadGame()).toBeNull();

    saveGame(base);
    writeRawGameRecord({ values: base.values.slice(0, 80) });
    expect(loadGame()).toBeNull();

    saveGame(base);
    writeRawGameRecord({ notes: base.notes.slice(0, 80) });
    expect(loadGame()).toBeNull();

    // Out-of-range digits in solution, givens, and values
    saveGame(base);
    const solutionWithZero = [...SOLUTION];
    solutionWithZero[2] = 0;
    writeRawGameRecord({ puzzle: { ...base.puzzle, solution: solutionWithZero } });
    expect(loadGame()).toBeNull();

    saveGame(base);
    const badValues = [...base.values] as number[];
    badValues[2] = 10;
    writeRawGameRecord({ values: badValues });
    expect(loadGame()).toBeNull();

    saveGame(base);
    const negativeValues = [...base.values] as number[];
    negativeValues[2] = -1;
    writeRawGameRecord({ values: negativeValues });
    expect(loadGame()).toBeNull();

    // Legal 1..9 array of length 81 that violates Sudoku rules (row/column duplicate)
    saveGame(base);
    const illegalSolution = [...SOLUTION];
    // Swap two cells in row 0
    illegalSolution[2] = SOLUTION[3];
    illegalSolution[3] = SOLUTION[2];
    writeRawGameRecord({ puzzle: { ...base.puzzle, solution: illegalSolution } });
    expect(loadGame()).toBeNull();

    // Cyclic shift grid where rows and columns have 1..9 without duplicates, but 3x3 boxes fail!
    saveGame(base);
    const badBoxesSolution: number[] = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        badBoxesSolution.push(((r + c) % 9) + 1);
      }
    }
    writeRawGameRecord({
      puzzle: {
        difficulty: 'easy',
        givens: new Array<number>(81).fill(0),
        solution: badBoxesSolution,
      },
      values: new Array<number>(81).fill(0),
    });
    expect(loadGame()).toBeNull();
  });

  it('validates givens consistency, notes bounds, value/notes mutual exclusion, numbers, and status', () => {
    const base = enterDigit(toggleNote(createGame(PUZZLE), 3, 2), 2, 4, false);

    // Givens disagree with solution
    saveGame(base);
    const wrongGiven = [...GIVENS];
    wrongGiven[0] = 9;
    const matchingValues = [...base.values];
    matchingValues[0] = 9;
    writeRawGameRecord({
      puzzle: { ...base.puzzle, givens: wrongGiven },
      values: matchingValues,
    });
    expect(loadGame()).toBeNull();

    // Values disagree with givens
    saveGame(base);
    const erasedGivenValues = [...base.values];
    erasedGivenValues[0] = 0;
    writeRawGameRecord({ values: erasedGivenValues });
    expect(loadGame()).toBeNull();

    // Notes out of 0..511 range
    saveGame(base);
    const highNotes = [...base.notes];
    highNotes[3] = 512;
    writeRawGameRecord({ notes: highNotes });
    expect(loadGame()).toBeNull();

    saveGame(base);
    const negativeNotes = [...base.notes];
    negativeNotes[3] = -1;
    writeRawGameRecord({ notes: negativeNotes });
    expect(loadGame()).toBeNull();

    // Cell with both a value and notes
    saveGame(base);
    const bothValueAndNotes = [...base.notes];
    bothValueAndNotes[2] = noteBit(1);
    writeRawGameRecord({ notes: bothValueAndNotes });
    expect(loadGame()).toBeNull();

    // Invalid hintsUsed / elapsedSeconds
    for (const bad of [-1, 1.5, '0', null]) {
      saveGame(base);
      writeRawGameRecord({ hintsUsed: bad });
      expect(loadGame()).toBeNull();

      saveGame(base);
      writeRawGameRecord({ elapsedSeconds: bad });
      expect(loadGame()).toBeNull();
    }

    // Status inconsistent with values
    saveGame(base);
    writeRawGameRecord({ status: 'won' });
    expect(loadGame()).toBeNull();

    saveGame(base);
    writeRawGameRecord({
      values: [...SOLUTION],
      notes: new Array<number>(81).fill(0),
      status: 'playing',
    });
    expect(loadGame()).toBeNull();
  });

  it('validates undoStack and redoStack moves thoroughly', () => {
    const base = createGame(PUZZLE);

    // Non-array stack
    saveGame(base);
    writeRawGameRecord({ undoStack: 'nope' });
    expect(loadGame()).toBeNull();

    // Empty move array
    saveGame(base);
    writeRawGameRecord({ undoStack: [[]] });
    expect(loadGame()).toBeNull();

    // Move touching a given cell (index 0)
    saveGame(base);
    writeRawGameRecord({
      undoStack: [[{ cell: 0, before: { value: 5, notes: 0 }, after: { value: 0, notes: 0 } }]],
    });
    expect(loadGame()).toBeNull();

    // Move with out-of-range cell
    saveGame(base);
    writeRawGameRecord({
      undoStack: [[{ cell: 81, before: { value: 0, notes: 0 }, after: { value: 4, notes: 0 } }]],
    });
    expect(loadGame()).toBeNull();

    // Duplicate cell in the same move
    saveGame(base);
    writeRawGameRecord({
      undoStack: [
        [
          { cell: 2, before: { value: 0, notes: 0 }, after: { value: 4, notes: 0 } },
          { cell: 2, before: { value: 4, notes: 0 }, after: { value: 6, notes: 0 } },
        ],
      ],
    });
    expect(loadGame()).toBeNull();

    // CellContent in a move having both value and notes
    saveGame(base);
    writeRawGameRecord({
      redoStack: [[{ cell: 2, before: { value: 0, notes: 0 }, after: { value: 4, notes: 3 } }]],
    });
    expect(loadGame()).toBeNull();

    // No-op CellChange where before === after
    saveGame(base);
    writeRawGameRecord({
      undoStack: [[{ cell: 2, before: { value: 0, notes: 4 }, after: { value: 0, notes: 4 } }]],
    });
    expect(loadGame()).toBeNull();
  });

  it('round-trips settings and defaults missing or bad individual fields', () => {
    expect(loadSettings()).toBeNull();

    saveSettings({ highlightErrors: false, showTimer: false, autoRemoveNotes: true });
    const raw = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}') as Record<
      string,
      unknown
    >;
    expect(raw['version']).toBe(STORAGE_VERSION);
    expect(loadSettings()).toEqual({
      highlightErrors: false,
      showTimer: false,
      autoRemoveNotes: true,
    });

    // Partial or corrupted fields fall back per field to DEFAULT_SETTINGS
    localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ version: 1, showTimer: false, highlightErrors: 'yes' }),
    );
    expect(loadSettings()).toEqual({
      highlightErrors: DEFAULT_SETTINGS.highlightErrors,
      showTimer: false,
      autoRemoveNotes: DEFAULT_SETTINGS.autoRemoveNotes,
    });

    // Unknown version or malformed JSON returns null
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ version: 99, showTimer: false }));
    expect(loadSettings()).toBeNull();

    localStorage.setItem(SETTINGS_STORAGE_KEY, 'not-json');
    expect(loadSettings()).toBeNull();
  });

  it('never throws when localStorage reads or writes throw', () => {
    const state = createGame(PUZZLE);

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });

    expect(() => saveGame(state)).not.toThrow();
    expect(() => saveSettings(DEFAULT_SETTINGS)).not.toThrow();
    expect(loadGame()).toBeNull();
    expect(loadSettings()).toBeNull();
  });

  it('keeps the day of a daily puzzle, and drops one that is not a day', () => {
    saveGame(createGame({ ...PUZZLE, day: '2027-01-01' }));
    expect(loadGame()?.puzzle.day).toBe('2027-01-01');

    writeRawGameRecord({ puzzle: { ...PUZZLE, day: '2027-02-30' } });
    expect(loadGame()?.puzzle).toEqual(PUZZLE);
  });

  describe('statistics', () => {
    const STATS: Stats = {
      levels: { ...EMPTY_STATS.levels, medium: { won: 4, bestSeconds: 301 } },
      daily: { won: 2, streak: 1, lastDay: '2027-01-01' },
    };

    const write = (patch: Record<string, unknown>) =>
      localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify({ version: 1, ...STATS, ...patch }));

    it('reads back what it saved, and nothing when there is nothing', () => {
      expect(loadStats()).toBeNull();
      saveStats(STATS);
      expect(loadStats()).toEqual(STATS);
    });

    it('ignores text that is not JSON and other versions', () => {
      localStorage.setItem(STATS_STORAGE_KEY, '{');
      expect(loadStats()).toBeNull();
      write({ version: 2 });
      expect(loadStats()).toBeNull();
    });

    it('reads only the damaged parts as empty', () => {
      write({ daily: { won: 2, streak: 1, lastDay: 'yesterday' } });
      expect(loadStats()).toEqual({ ...STATS, daily: EMPTY_STATS.daily });

      write({ levels: { easy: { won: -1 }, medium: { won: 4, bestSeconds: 'fast' } } });
      expect(loadStats()).toEqual({
        ...STATS,
        levels: { ...EMPTY_STATS.levels, medium: { won: 4, bestSeconds: null } },
      });
    });

    it('survives a storage that throws', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('full');
      });
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('blocked');
      });
      expect(() => saveStats(STATS)).not.toThrow();
      expect(loadStats()).toBeNull();
    });
  });
});
