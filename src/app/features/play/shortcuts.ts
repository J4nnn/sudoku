import { CELL_COUNT, Digit, SIZE, columnOf, rowOf } from '../../game/model';

export type MoveDirection =
  'up' | 'down' | 'left' | 'right' | 'rowStart' | 'rowEnd' | 'first' | 'last';

export interface MoveCommand {
  readonly type: 'move';
  readonly direction: MoveDirection;
}

export interface DigitCommand {
  readonly type: 'digit';
  readonly digit: Digit;
  /** True when Shift was held to enter in the opposite of the current notes mode. */
  readonly invertNotes: boolean;
}

export type ShortcutCommand =
  | MoveCommand
  | DigitCommand
  | { readonly type: 'erase' }
  | { readonly type: 'notes' }
  | { readonly type: 'hint' }
  | { readonly type: 'undo' }
  | { readonly type: 'redo' };

export type ShortcutKeyEvent = Pick<
  KeyboardEvent,
  'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'
>;

const ROW_DIGIT_RE = /^Digit([1-9])$/;
const NUMPAD_DIGIT_RE = /^Numpad([1-9])$/;
const KEY_DIGIT_RE = /^[1-9]$/;

const ARROW_DIRECTIONS: Readonly<Record<string, MoveDirection>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

function parseDigit(event: ShortcutKeyEvent): Digit | null {
  // `code` finds the digit when Shift or the layout changes `key`. On the numpad it only counts with
  // Shift: otherwise a `key` that isn't a digit means NumLock is off and the key is PageDown etc.
  const fromCode =
    ROW_DIGIT_RE.exec(event.code) ?? (event.shiftKey ? NUMPAD_DIGIT_RE.exec(event.code) : null);
  if (fromCode) return Number(fromCode[1]) as Digit;
  if (KEY_DIGIT_RE.test(event.key)) return Number(event.key) as Digit;
  return null;
}

/**
 * Maps a keyboard event to a Sudoku command, or null when the key should be
 * ignored by the game. Never captures unrecognized Ctrl/Meta/Alt shortcuts.
 */
export function commandFor(event: ShortcutKeyEvent, isRepeat = false): ShortcutCommand | null {
  if (event.altKey) return null;

  const { key, code, ctrlKey, metaKey, shiftKey } = event;
  const lowerKey = key.toLowerCase();

  // Ctrl / Cmd shortcuts
  if (ctrlKey || metaKey) {
    if (ctrlKey && !metaKey && !shiftKey) {
      if (key === 'Home') return isRepeat ? null : { type: 'move', direction: 'first' };
      if (key === 'End') return isRepeat ? null : { type: 'move', direction: 'last' };
      if (lowerKey === 'y') return { type: 'redo' };
    }
    if (lowerKey === 'z') {
      return shiftKey ? { type: 'redo' } : { type: 'undo' };
    }
    return null;
  }

  // Arrows repeat smoothly when held; other single-shot actions ignore key repeat.
  const arrow = ARROW_DIRECTIONS[key];
  if (arrow && !shiftKey) {
    return { type: 'move', direction: arrow };
  }

  if (isRepeat) return null;

  if (!shiftKey) {
    if (key === 'Home') return { type: 'move', direction: 'rowStart' };
    if (key === 'End') return { type: 'move', direction: 'rowEnd' };
  }

  const digit = parseDigit(event);
  if (digit !== null) {
    return { type: 'digit', digit, invertNotes: shiftKey };
  }

  if (
    key === 'Backspace' ||
    key === 'Delete' ||
    (!shiftKey && (key === '0' || code === 'Digit0'))
  ) {
    return { type: 'erase' };
  }

  if (!shiftKey) {
    if (lowerKey === 'n') return { type: 'notes' };
    if (lowerKey === 'h') return { type: 'hint' };
  }

  return null;
}

/** Computes the next cell index for a movement command, clamping at grid edges. */
export function moveCell(from: number | null, command: MoveCommand): number {
  if (from === null || from < 0 || from >= CELL_COUNT) {
    if (command.direction === 'last') return CELL_COUNT - 1;
    if (command.direction === 'rowEnd') return SIZE - 1;
    return 0;
  }

  const row = rowOf(from);
  const col = columnOf(from);

  switch (command.direction) {
    case 'up':
      return row > 0 ? from - SIZE : from;
    case 'down':
      return row < SIZE - 1 ? from + SIZE : from;
    case 'left':
      return col > 0 ? from - 1 : from;
    case 'right':
      return col < SIZE - 1 ? from + 1 : from;
    case 'rowStart':
      return row * SIZE;
    case 'rowEnd':
      return row * SIZE + SIZE - 1;
    case 'first':
      return 0;
    case 'last':
      return CELL_COUNT - 1;
  }
}
