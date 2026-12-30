import { ShortcutKeyEvent, commandFor, moveCell } from './shortcuts';

function keyEvent(overrides: Partial<ShortcutKeyEvent>): ShortcutKeyEvent {
  return {
    key: '',
    code: '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...overrides,
  };
}

describe('commandFor', () => {
  it('maps arrow keys, Home/End, and Ctrl+Home/End to move commands', () => {
    expect(commandFor(keyEvent({ key: 'ArrowUp', code: 'ArrowUp' }))).toEqual({
      type: 'move',
      direction: 'up',
    });
    expect(commandFor(keyEvent({ key: 'ArrowDown', code: 'ArrowDown' }))).toEqual({
      type: 'move',
      direction: 'down',
    });
    expect(commandFor(keyEvent({ key: 'ArrowLeft', code: 'ArrowLeft' }))).toEqual({
      type: 'move',
      direction: 'left',
    });
    expect(commandFor(keyEvent({ key: 'ArrowRight', code: 'ArrowRight' }))).toEqual({
      type: 'move',
      direction: 'right',
    });
    expect(commandFor(keyEvent({ key: 'Home', code: 'Home' }))).toEqual({
      type: 'move',
      direction: 'rowStart',
    });
    expect(commandFor(keyEvent({ key: 'End', code: 'End' }))).toEqual({
      type: 'move',
      direction: 'rowEnd',
    });
    expect(commandFor(keyEvent({ key: 'Home', code: 'Home', ctrlKey: true }))).toEqual({
      type: 'move',
      direction: 'first',
    });
    expect(commandFor(keyEvent({ key: 'End', code: 'End', ctrlKey: true }))).toEqual({
      type: 'move',
      direction: 'last',
    });
  });

  it('maps top-row, numpad, and Shift+digit keys using code', () => {
    expect(commandFor(keyEvent({ key: '5', code: 'Digit5' }))).toEqual({
      type: 'digit',
      digit: 5,
      invertNotes: false,
    });
    expect(commandFor(keyEvent({ key: '9', code: 'Numpad9' }))).toEqual({
      type: 'digit',
      digit: 9,
      invertNotes: false,
    });
    // Shift+Digit1 produces '!' as key on US layouts; code still identifies Digit1.
    expect(commandFor(keyEvent({ key: '!', code: 'Digit1', shiftKey: true }))).toEqual({
      type: 'digit',
      digit: 1,
      invertNotes: true,
    });
    expect(commandFor(keyEvent({ key: 'End', code: 'Numpad1', shiftKey: true }))).toEqual({
      type: 'digit',
      digit: 1,
      invertNotes: true,
    });
  });

  it('reads the numpad as navigation keys when NumLock is off', () => {
    const numpad: [string, string][] = [
      ['PageUp', 'Numpad9'],
      ['PageDown', 'Numpad3'],
      ['Clear', 'Numpad5'],
      ['Insert', 'Numpad0'],
    ];
    for (const [key, code] of numpad) expect(commandFor(keyEvent({ key, code }))).toBeNull();
    expect(commandFor(keyEvent({ key: 'ArrowUp', code: 'Numpad8' }))).toEqual({
      type: 'move',
      direction: 'up',
    });
    expect(commandFor(keyEvent({ key: 'Home', code: 'Numpad7' }))).toEqual({
      type: 'move',
      direction: 'rowStart',
    });
  });

  it('maps erase, notes, hint, undo, and redo shortcuts', () => {
    expect(commandFor(keyEvent({ key: '0', code: 'Digit0' }))).toEqual({ type: 'erase' });
    expect(commandFor(keyEvent({ key: '0', code: 'Numpad0' }))).toEqual({ type: 'erase' });
    expect(commandFor(keyEvent({ key: 'Backspace', code: 'Backspace' }))).toEqual({
      type: 'erase',
    });
    expect(commandFor(keyEvent({ key: 'Delete', code: 'Delete' }))).toEqual({ type: 'erase' });
    expect(commandFor(keyEvent({ key: 'n', code: 'KeyN' }))).toEqual({ type: 'notes' });
    expect(commandFor(keyEvent({ key: 'h', code: 'KeyH' }))).toEqual({ type: 'hint' });
    expect(commandFor(keyEvent({ key: 'z', code: 'KeyZ', ctrlKey: true }))).toEqual({
      type: 'undo',
    });
    expect(commandFor(keyEvent({ key: 'z', code: 'KeyZ', metaKey: true }))).toEqual({
      type: 'undo',
    });
    expect(commandFor(keyEvent({ key: 'Z', code: 'KeyZ', ctrlKey: true, shiftKey: true }))).toEqual(
      { type: 'redo' },
    );
    expect(commandFor(keyEvent({ key: 'z', code: 'KeyZ', metaKey: true, shiftKey: true }))).toEqual(
      { type: 'redo' },
    );
    expect(commandFor(keyEvent({ key: 'y', code: 'KeyY', ctrlKey: true }))).toEqual({
      type: 'redo',
    });
  });

  it('ignores unrecognized Ctrl, Meta, and Alt combinations', () => {
    expect(commandFor(keyEvent({ key: 'r', code: 'KeyR', ctrlKey: true }))).toBeNull();
    expect(commandFor(keyEvent({ key: '1', code: 'Digit1', metaKey: true }))).toBeNull();
    expect(commandFor(keyEvent({ key: 'y', code: 'KeyY', metaKey: true }))).toBeNull();
    expect(commandFor(keyEvent({ key: 'n', code: 'KeyN', altKey: true }))).toBeNull();
    expect(commandFor(keyEvent({ key: 'ArrowLeft', code: 'ArrowLeft', altKey: true }))).toBeNull();
    expect(
      commandFor(keyEvent({ key: 'z', code: 'KeyZ', ctrlKey: true, altKey: true })),
    ).toBeNull();
  });

  it('allows repeat for arrows and undo/redo but suppresses single-shot actions', () => {
    expect(commandFor(keyEvent({ key: 'ArrowRight', code: 'ArrowRight' }), true)).toEqual({
      type: 'move',
      direction: 'right',
    });
    expect(commandFor(keyEvent({ key: 'z', code: 'KeyZ', ctrlKey: true }), true)).toEqual({
      type: 'undo',
    });
    expect(commandFor(keyEvent({ key: '5', code: 'Digit5' }), true)).toBeNull();
    expect(commandFor(keyEvent({ key: 'n', code: 'KeyN' }), true)).toBeNull();
    expect(commandFor(keyEvent({ key: 'h', code: 'KeyH' }), true)).toBeNull();
    expect(commandFor(keyEvent({ key: 'Backspace', code: 'Backspace' }), true)).toBeNull();
  });
});

describe('moveCell', () => {
  it('moves inside the grid and stops at all four edges', () => {
    expect(moveCell(40, { type: 'move', direction: 'up' })).toBe(31);
    expect(moveCell(40, { type: 'move', direction: 'down' })).toBe(49);
    expect(moveCell(40, { type: 'move', direction: 'left' })).toBe(39);
    expect(moveCell(40, { type: 'move', direction: 'right' })).toBe(41);

    expect(moveCell(0, { type: 'move', direction: 'up' })).toBe(0);
    expect(moveCell(0, { type: 'move', direction: 'left' })).toBe(0);
    expect(moveCell(80, { type: 'move', direction: 'down' })).toBe(80);
    expect(moveCell(80, { type: 'move', direction: 'right' })).toBe(80);
    expect(moveCell(8, { type: 'move', direction: 'right' })).toBe(8);
    expect(moveCell(9, { type: 'move', direction: 'left' })).toBe(9);
  });

  it('jumps to row start/end and grid first/last cell', () => {
    expect(moveCell(22, { type: 'move', direction: 'rowStart' })).toBe(18);
    expect(moveCell(22, { type: 'move', direction: 'rowEnd' })).toBe(26);
    expect(moveCell(22, { type: 'move', direction: 'first' })).toBe(0);
    expect(moveCell(22, { type: 'move', direction: 'last' })).toBe(80);
  });

  it('handles null selection cleanly', () => {
    expect(moveCell(null, { type: 'move', direction: 'right' })).toBe(0);
    expect(moveCell(null, { type: 'move', direction: 'rowEnd' })).toBe(8);
    expect(moveCell(null, { type: 'move', direction: 'last' })).toBe(80);
  });
});
