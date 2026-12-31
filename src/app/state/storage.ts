import { isDay } from '../game/daily';
import {
  ALL_NOTES,
  CELL_COUNT,
  CellChange,
  CellContent,
  CellValue,
  DIFFICULTIES,
  Difficulty,
  Digit,
  GameState,
  Grid,
  Move,
  NO_NOTES,
  Notes,
  SIZE,
  boxOf,
  columnOf,
  noteBit,
  rowOf,
} from '../game/model';

export const GAME_STORAGE_KEY = 'sudoku:game';
export const SETTINGS_STORAGE_KEY = 'sudoku:settings';
export const STATS_STORAGE_KEY = 'sudoku:stats';
export const STORAGE_VERSION = 1;

export interface Settings {
  readonly highlightErrors: boolean;
  readonly showTimer: boolean;
  readonly autoRemoveNotes: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  highlightErrors: true,
  showTimer: true,
  autoRemoveNotes: true,
};

export interface LevelStats {
  readonly won: number;
  /** Fastest win without hints, or null when there is none. */
  readonly bestSeconds: number | null;
}

export interface Stats {
  readonly levels: Readonly<Record<Difficulty, LevelStats>>;
  readonly daily: {
    readonly won: number;
    /** Days in a row up to `lastDay`. */
    readonly streak: number;
    /** The latest day whose puzzle was solved. */
    readonly lastDay: string | null;
  };
}

const NO_WINS: LevelStats = { won: 0, bestSeconds: null };

export const EMPTY_STATS: Stats = {
  levels: { easy: NO_WINS, medium: NO_WINS, hard: NO_WINS },
  daily: { won: 0, streak: 0, lastDay: null },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === 'string' && (DIFFICULTIES as readonly string[]).includes(value);
}

function isDigit(value: unknown): value is Digit {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 9;
}

function isCellValue(value: unknown): value is CellValue {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 9;
}

function isNotes(value: unknown): value is Notes {
  return (
    typeof value === 'number' && Number.isInteger(value) && value >= NO_NOTES && value <= ALL_NOTES
  );
}

function isNonNegativeWholeNumber(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value >= 0
  );
}

function parseSolutionGrid(raw: unknown): Digit[] | null {
  if (!Array.isArray(raw) || raw.length !== CELL_COUNT) {
    return null;
  }

  const rowMasks = new Array<number>(SIZE).fill(0);
  const colMasks = new Array<number>(SIZE).fill(0);
  const boxMasks = new Array<number>(SIZE).fill(0);
  const grid: Digit[] = [];

  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const value: unknown = raw[cell];
    if (!isDigit(value)) {
      return null;
    }
    const bit = noteBit(value);
    const r = rowOf(cell);
    const c = columnOf(cell);
    const b = boxOf(cell);
    if ((rowMasks[r] & bit) !== 0 || (colMasks[c] & bit) !== 0 || (boxMasks[b] & bit) !== 0) {
      return null;
    }
    rowMasks[r] |= bit;
    colMasks[c] |= bit;
    boxMasks[b] |= bit;
    grid.push(value);
  }

  for (let i = 0; i < SIZE; i++) {
    if (rowMasks[i] !== ALL_NOTES || colMasks[i] !== ALL_NOTES || boxMasks[i] !== ALL_NOTES) {
      return null;
    }
  }

  return grid;
}

function parseCellValueGrid(raw: unknown): CellValue[] | null {
  if (!Array.isArray(raw) || raw.length !== CELL_COUNT) {
    return null;
  }
  const grid: CellValue[] = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    const value: unknown = raw[i];
    if (!isCellValue(value)) {
      return null;
    }
    grid.push(value);
  }
  return grid;
}

function parseNotesArray(raw: unknown): Notes[] | null {
  if (!Array.isArray(raw) || raw.length !== CELL_COUNT) {
    return null;
  }
  const notes: Notes[] = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    const entry: unknown = raw[i];
    if (!isNotes(entry)) {
      return null;
    }
    notes.push(entry);
  }
  return notes;
}

function parseCellContent(raw: unknown): CellContent | null {
  if (!isRecord(raw)) {
    return null;
  }
  const value = raw['value'];
  const notes = raw['notes'];
  if (!isCellValue(value) || !isNotes(notes)) {
    return null;
  }
  if (value !== 0 && notes !== NO_NOTES) {
    return null;
  }
  return { value, notes };
}

function parseMove(raw: unknown, givens: Grid): Move | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > CELL_COUNT) {
    return null;
  }

  const seenCells = new Set<number>();
  const changes: CellChange[] = [];

  for (const item of raw) {
    if (!isRecord(item)) {
      return null;
    }
    const cell = item['cell'];
    if (
      typeof cell !== 'number' ||
      !Number.isInteger(cell) ||
      cell < 0 ||
      cell >= CELL_COUNT ||
      givens[cell] !== 0 ||
      seenCells.has(cell)
    ) {
      return null;
    }

    const before = parseCellContent(item['before']);
    const after = parseCellContent(item['after']);
    if (!before || !after) {
      return null;
    }
    if (before.value === after.value && before.notes === after.notes) {
      return null;
    }

    seenCells.add(cell);
    changes.push({ cell, before, after });
  }

  return changes;
}

function parseMoveStack(raw: unknown, givens: Grid): Move[] | null {
  if (!Array.isArray(raw)) {
    return null;
  }
  const stack: Move[] = [];
  for (const entry of raw) {
    const move = parseMove(entry, givens);
    if (!move) {
      return null;
    }
    stack.push(move);
  }
  return stack;
}

export function loadGame(): GameState | null {
  let raw: string | null;
  try {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    raw = localStorage.getItem(GAME_STORAGE_KEY);
  } catch {
    return null;
  }

  if (raw === null) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(parsed) || parsed['version'] !== STORAGE_VERSION) {
    return null;
  }

  const rawPuzzle = parsed['puzzle'];
  if (!isRecord(rawPuzzle)) {
    return null;
  }

  const difficulty = rawPuzzle['difficulty'];
  if (!isDifficulty(difficulty)) {
    return null;
  }

  const solution = parseSolutionGrid(rawPuzzle['solution']);
  const givens = parseCellValueGrid(rawPuzzle['givens']);
  const values = parseCellValueGrid(parsed['values']);
  const notes = parseNotesArray(parsed['notes']);
  if (!solution || !givens || !values || !notes) {
    return null;
  }

  let solved = true;
  for (let i = 0; i < CELL_COUNT; i++) {
    const given = givens[i];
    const value = values[i];
    if (given !== 0 && (given !== solution[i] || value !== given)) {
      return null;
    }
    if (value !== 0 && notes[i] !== NO_NOTES) {
      return null;
    }
    if (value !== solution[i]) {
      solved = false;
    }
  }

  const undoStack = parseMoveStack(parsed['undoStack'], givens);
  const redoStack = parseMoveStack(parsed['redoStack'], givens);
  if (!undoStack || !redoStack) {
    return null;
  }

  const hintsUsed = parsed['hintsUsed'];
  const elapsedSeconds = parsed['elapsedSeconds'];
  if (!isNonNegativeWholeNumber(hintsUsed) || !isNonNegativeWholeNumber(elapsedSeconds)) {
    return null;
  }

  const status = parsed['status'];
  if (status !== 'playing' && status !== 'won') {
    return null;
  }
  if ((status === 'won') !== solved) {
    return null;
  }

  return {
    puzzle: {
      difficulty,
      givens,
      solution,
      ...(isDay(rawPuzzle['day']) ? { day: rawPuzzle['day'] } : {}),
    },
    values,
    notes,
    undoStack,
    redoStack,
    hintsUsed: hintsUsed === 0 ? 0 : hintsUsed,
    elapsedSeconds: elapsedSeconds === 0 ? 0 : elapsedSeconds,
    status,
  };
}

export function saveGame(state: GameState): void {
  try {
    if (typeof localStorage === 'undefined') {
      return;
    }
    const payload = {
      version: STORAGE_VERSION,
      puzzle: state.puzzle,
      values: state.values,
      notes: state.notes,
      undoStack: state.undoStack,
      redoStack: state.redoStack,
      hintsUsed: state.hintsUsed,
      elapsedSeconds: state.elapsedSeconds,
      status: state.status,
    };
    localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage unavailable or quota exceeded.
  }
}

export function loadSettings(): Settings | null {
  let raw: string | null;
  try {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
  } catch {
    return null;
  }

  if (raw === null) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(parsed) || parsed['version'] !== STORAGE_VERSION) {
    return null;
  }

  return {
    highlightErrors:
      typeof parsed['highlightErrors'] === 'boolean'
        ? parsed['highlightErrors']
        : DEFAULT_SETTINGS.highlightErrors,
    showTimer:
      typeof parsed['showTimer'] === 'boolean' ? parsed['showTimer'] : DEFAULT_SETTINGS.showTimer,
    autoRemoveNotes:
      typeof parsed['autoRemoveNotes'] === 'boolean'
        ? parsed['autoRemoveNotes']
        : DEFAULT_SETTINGS.autoRemoveNotes,
  };
}

export function saveSettings(settings: Settings): void {
  try {
    if (typeof localStorage === 'undefined') {
      return;
    }
    const payload = {
      version: STORAGE_VERSION,
      highlightErrors: settings.highlightErrors,
      showTimer: settings.showTimer,
      autoRemoveNotes: settings.autoRemoveNotes,
    };
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage unavailable or quota exceeded.
  }
}

function parseLevelStats(raw: unknown): LevelStats {
  if (!isRecord(raw) || !isNonNegativeWholeNumber(raw['won'])) {
    return NO_WINS;
  }
  const best = raw['bestSeconds'];
  return { won: raw['won'], bestSeconds: isNonNegativeWholeNumber(best) ? best : null };
}

/** Damaged parts read as empty, so one bad value doesn't cost the player the rest. */
export function loadStats(): Stats | null {
  let parsed: unknown;
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (raw === null) {
      return null;
    }
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(parsed) || parsed['version'] !== STORAGE_VERSION) {
    return null;
  }

  const levels = isRecord(parsed['levels']) ? parsed['levels'] : {};
  const daily = isRecord(parsed['daily']) ? parsed['daily'] : {};
  const { won, streak, lastDay } = daily;
  return {
    levels: {
      easy: parseLevelStats(levels['easy']),
      medium: parseLevelStats(levels['medium']),
      hard: parseLevelStats(levels['hard']),
    },
    daily:
      isNonNegativeWholeNumber(won) && isNonNegativeWholeNumber(streak) && isDay(lastDay)
        ? { won, streak, lastDay }
        : EMPTY_STATS.daily,
  };
}

export function saveStats(stats: Stats): void {
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, ...stats }));
  } catch {
    // Storage unavailable or quota exceeded.
  }
}
