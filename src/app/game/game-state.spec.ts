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
} from './game-state';
import {
  CELL_COUNT,
  CellValue,
  DIGITS,
  Digit,
  Grid,
  NO_NOTES,
  PEERS,
  Puzzle,
  hasNote,
  noteBit,
} from './model';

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

const SAMPLE_PUZZLE: Puzzle = {
  difficulty: 'easy',
  givens: GIVENS,
  solution: SOLUTION,
};

function makeAlmostSolvedPuzzle(missingCells: readonly number[]): Puzzle {
  const givens: CellValue[] = [...SOLUTION];
  for (const cell of missingCells) {
    givens[cell] = 0;
  }
  return {
    difficulty: 'easy',
    givens,
    solution: SOLUTION,
  };
}

function wrongDigitFor(cell: number): Digit {
  const right = SOLUTION[cell] as Digit;
  return right === 9 ? 1 : ((right + 1) as Digit);
}

describe('game-state', () => {
  it('creates an initial playing game with defensive copies', () => {
    const givensCopy: CellValue[] = [...GIVENS];
    const solutionCopy: CellValue[] = [...SOLUTION];
    const state = createGame({
      difficulty: 'medium',
      givens: givensCopy,
      solution: solutionCopy,
    });

    givensCopy[2] = 9;
    solutionCopy[2] = 1;

    expect(state.puzzle.difficulty).toBe('medium');
    expect(state.puzzle.givens[2]).toBe(0);
    expect(state.puzzle.solution[2]).toBe(4);
    expect(state.values).toEqual(GIVENS);
    expect(state.notes).toHaveLength(CELL_COUNT);
    expect(state.notes.every((n) => n === NO_NOTES)).toBe(true);
    expect(state.undoStack).toEqual([]);
    expect(state.redoStack).toEqual([]);
    expect(state.hintsUsed).toBe(0);
    expect(state.elapsedSeconds).toBe(0);
    expect(state.status).toBe('playing');
  });

  it('returns the exact same reference when nothing changes', () => {
    const initial = createGame(SAMPLE_PUZZLE);

    // Given cell (index 0 holds given 5)
    expect(enterDigit(initial, 0, 4, true)).toBe(initial);
    expect(toggleNote(initial, 0, 4)).toBe(initial);
    expect(eraseCell(initial, 0)).toBe(initial);
    expect(revealCell(initial, 0, true)).toBe(initial);

    // Out-of-bounds cell indices
    expect(enterDigit(initial, -1, 4, true)).toBe(initial);
    expect(enterDigit(initial, 81, 4, true)).toBe(initial);
    expect(toggleNote(initial, 1.5, 4)).toBe(initial);
    expect(eraseCell(initial, NaN)).toBe(initial);
    expect(revealCell(initial, 99, true)).toBe(initial);

    // Empty cell erase, empty undo/redo stacks, non-advancing ticks
    expect(eraseCell(initial, 2)).toBe(initial);
    expect(undo(initial)).toBe(initial);
    expect(redo(initial)).toBe(initial);
    expect(tick(initial, 0)).toBe(initial);
    expect(tick(initial, -3)).toBe(initial);
    expect(tick(initial, 0.8)).toBe(initial);
    expect(tick(initial, NaN)).toBe(initial);
    expect(tick(initial, Infinity)).toBe(initial);

    // Note on a player-filled cell & reveal on an already-correct player cell
    const filledRight = enterDigit(initial, 2, SOLUTION[2] as Digit, false);
    expect(toggleNote(filledRight, 2, 1)).toBe(filledRight);
    expect(revealCell(filledRight, 2, true)).toBe(filledRight);

    // Won game ignores every transition
    const almost = createGame(makeAlmostSolvedPuzzle([2]));
    const won = enterDigit(almost, 2, SOLUTION[2] as Digit, true);
    expect(won.status).toBe('won');
    expect(enterDigit(won, 2, 1, true)).toBe(won);
    expect(toggleNote(won, 2, 1)).toBe(won);
    expect(eraseCell(won, 2)).toBe(won);
    expect(revealCell(won, 2, true)).toBe(won);
    expect(undo(won)).toBe(won);
    expect(redo(won)).toBe(won);
    expect(tick(won, 5)).toBe(won);
  });

  it('enters, replaces, and toggles off digits while clearing the cell notes and redo stack', () => {
    const s0 = createGame(SAMPLE_PUZZLE);
    const s1 = toggleNote(toggleNote(s0, 2, 4), 2, 6);
    expect(hasNote(s1.notes[2], 4)).toBe(true);
    expect(hasNote(s1.notes[2], 6)).toBe(true);

    // Put an item on redoStack, then enter a digit
    const s2 = undo(s1);
    expect(s2.redoStack).toHaveLength(1);

    const s3 = enterDigit(s2, 2, 4, false);
    expect(s3.values[2]).toBe(4);
    expect(s3.notes[2]).toBe(NO_NOTES);
    expect(s3.redoStack).toEqual([]);
    // Original states remain untouched
    expect(s2.values[2]).toBe(0);
    expect(hasNote(s2.notes[2], 4)).toBe(true);

    // Replace 4 with 6
    const s4 = enterDigit(s3, 2, 6, false);
    expect(s4.values[2]).toBe(6);

    // Re-entering 6 clears the cell without removing 6 from peer notes
    const withPeerNote = toggleNote(s4, 3, 6);
    const s5 = enterDigit(withPeerNote, 2, 6, true);
    expect(s5.values[2]).toBe(0);
    expect(hasNote(s5.notes[3], 6)).toBe(true);
  });

  it('auto-removes peer notes in a single undoable move when enabled and leaves them when disabled', () => {
    let state = createGame(SAMPLE_PUZZLE);
    // Cell 2 (row 0, col 2, box 0): peers include 3 (same row), 11 (same box/col), 29 (same col); non-peer 40
    state = toggleNote(state, 3, 4);
    state = toggleNote(state, 3, 2);
    state = toggleNote(state, 11, 4);
    state = toggleNote(state, 29, 4);
    state = toggleNote(state, 40, 4);

    const withoutAuto = enterDigit(state, 2, 4, false);
    expect(hasNote(withoutAuto.notes[3], 4)).toBe(true);
    expect(hasNote(withoutAuto.notes[11], 4)).toBe(true);
    expect(hasNote(withoutAuto.notes[29], 4)).toBe(true);

    const withAuto = enterDigit(state, 2, 4, true);
    expect(withAuto.values[2]).toBe(4);
    expect(hasNote(withAuto.notes[3], 4)).toBe(false);
    expect(hasNote(withAuto.notes[3], 2)).toBe(true);
    expect(hasNote(withAuto.notes[11], 4)).toBe(false);
    expect(hasNote(withAuto.notes[29], 4)).toBe(false);
    expect(hasNote(withAuto.notes[40], 4)).toBe(true);
    expect(withAuto.undoStack[withAuto.undoStack.length - 1]).toHaveLength(4);

    const undone = undo(withAuto);
    expect(undone.values[2]).toBe(0);
    expect(hasNote(undone.notes[3], 4)).toBe(true);
    expect(hasNote(undone.notes[3], 2)).toBe(true);
    expect(hasNote(undone.notes[11], 4)).toBe(true);
    expect(hasNote(undone.notes[29], 4)).toBe(true);

    const redone = redo(undone);
    expect(redone.values).toEqual(withAuto.values);
    expect(redone.notes).toEqual(withAuto.notes);
  });

  it('erases digits or pencil notes and restores them on undo', () => {
    const s0 = createGame(SAMPLE_PUZZLE);
    const withNotes = toggleNote(toggleNote(s0, 2, 1), 2, 9);
    const notesErased = eraseCell(withNotes, 2);
    expect(notesErased.notes[2]).toBe(NO_NOTES);
    expect(undo(notesErased).notes[2]).toBe(noteBit(1) | noteBit(9));

    const withDigit = enterDigit(s0, 2, 4, false);
    const digitErased = eraseCell(withDigit, 2);
    expect(digitErased.values[2]).toBe(0);
    expect(undo(digitErased).values[2]).toBe(4);
  });

  it('reveals hints, clears notes and peer notes, keeps hintsUsed across undo/redo, and wins on final hint', () => {
    let state = createGame(makeAlmostSolvedPuzzle([2, 3]));
    // Cell 2 solution is 4; cell 3 solution is 6 (peers in row 0)
    state = toggleNote(state, 2, 1);
    state = toggleNote(state, 3, 4);
    state = toggleNote(state, 3, 6);

    const hinted = revealCell(state, 2, true);
    expect(hinted.values[2]).toBe(4);
    expect(hinted.notes[2]).toBe(NO_NOTES);
    expect(hasNote(hinted.notes[3], 4)).toBe(false);
    expect(hasNote(hinted.notes[3], 6)).toBe(true);
    expect(hinted.hintsUsed).toBe(1);
    expect(hinted.status).toBe('playing');

    // Revealing an already-correct cell does nothing and does not charge a hint or clear redo
    const undone = undo(hinted);
    expect(undone.values[2]).toBe(0);
    expect(hasNote(undone.notes[2], 1)).toBe(true);
    expect(hasNote(undone.notes[3], 4)).toBe(true);
    expect(undone.hintsUsed).toBe(1);
    expect(undone.redoStack).toHaveLength(1);

    const redone = redo(undone);
    expect(redone.values[2]).toBe(4);
    expect(redone.hintsUsed).toBe(1);
    expect(revealCell(redone, 2, true)).toBe(redone);

    // Reveal over a wrong digit on the final cell completes the solution and wins
    const withWrongFinal = enterDigit(redone, 3, wrongDigitFor(3), false);
    const wonByHint = revealCell(withWrongFinal, 3, true);
    expect(wonByHint.values[3]).toBe(6);
    expect(wonByHint.hintsUsed).toBe(2);
    expect(wonByHint.status).toBe('won');
  });

  it('tracks wrongCells, isFull, and tick whole seconds accurately', () => {
    let state = createGame(makeAlmostSolvedPuzzle([2, 3]));
    expect(isFull(state)).toBe(false);
    expect(wrongCells(state).size).toBe(0);

    state = enterDigit(state, 2, SOLUTION[2] as Digit, false);
    state = enterDigit(state, 3, wrongDigitFor(3), false);
    expect(isFull(state)).toBe(true);
    expect(state.status).toBe('playing');
    expect([...wrongCells(state)]).toEqual([3]);

    const ticked = tick(tick(state, 3), 2.9);
    expect(ticked.elapsedSeconds).toBe(5);
  });

  it('round-trips long random sequences of moves through full undo and full redo', () => {
    const editableCells: number[] = [];
    for (let i = 0; i < CELL_COUNT; i++) {
      if (GIVENS[i] === 0) {
        editableCells.push(i);
      }
    }
    // Keep one editable cell reserved untouched so random moves never accidentally win and lock undo.
    const reservedCell = editableCells[editableCells.length - 1];
    const activeCells = editableCells.slice(0, -1);

    for (let seed = 1; seed <= 5; seed++) {
      let rngState = seed * 123457;
      const nextInt = (max: number): number => {
        rngState = (rngState * 1103515245 + 12345) & 0x7fffffff;
        return rngState % max;
      };

      const initial = createGame(SAMPLE_PUZZLE);
      let current = initial;

      for (let step = 0; step < 250; step++) {
        const op = nextInt(7);
        const cell = activeCells[nextInt(activeCells.length)];
        const digit = DIGITS[nextInt(DIGITS.length)];

        if (op <= 1) {
          current = enterDigit(current, cell, digit, op === 0);
        } else if (op === 2) {
          current = toggleNote(current, cell, digit);
        } else if (op === 3) {
          current = eraseCell(current, cell);
        } else if (op === 4) {
          current = revealCell(current, cell, nextInt(2) === 0);
        } else if (op === 5) {
          current = undo(current);
        } else {
          current = redo(current);
        }

        expect(current.values[reservedCell]).toBe(0);
        expect(current.status).toBe('playing');
        // Invariant: no cell ever holds both a value and notes
        for (let c = 0; c < CELL_COUNT; c++) {
          if (current.values[c] !== 0) {
            expect(current.notes[c]).toBe(NO_NOTES);
          }
          if (GIVENS[c] !== 0) {
            expect(current.values[c]).toBe(GIVENS[c]);
          }
        }
      }

      // Add one final move if redoStack is non-empty so we also exercise full stack unwind from a fresh move,
      // and test unwinding even when mid-history.
      const finalValues = [...current.values];
      const finalNotes = [...current.notes];
      const totalSteps = current.undoStack.length + current.redoStack.length;

      let rewound = current;
      while (rewound.undoStack.length > 0) {
        rewound = undo(rewound);
      }
      expect(rewound.values).toEqual(initial.values);
      expect(rewound.notes).toEqual(initial.notes);
      expect(rewound.redoStack).toHaveLength(totalSteps);

      // Re-apply up to current's position, and also all the way to the tip of redoStack
      let replayed = rewound;
      for (let i = 0; i < current.undoStack.length; i++) {
        replayed = redo(replayed);
      }
      expect(replayed.values).toEqual(finalValues);
      expect(replayed.notes).toEqual(finalNotes);

      // Now clear redoStack with a fresh move on a peer-rich cell, then undo all & redo all
      let branched = toggleNote(
        replayed,
        PEERS[activeCells[0]][0] === 0 ? activeCells[1] : activeCells[0],
        5,
      );
      if (branched === replayed) {
        branched = enterDigit(replayed, activeCells[0], wrongDigitFor(activeCells[0]), true);
      }
      expect(branched.redoStack).toEqual([]);
      const branchedValues = [...branched.values];
      const branchedNotes = [...branched.notes];

      let backToStart = branched;
      while (backToStart.undoStack.length > 0) {
        backToStart = undo(backToStart);
      }
      expect(backToStart.values).toEqual(initial.values);
      expect(backToStart.notes).toEqual(initial.notes);

      let forwardToEnd = backToStart;
      while (forwardToEnd.redoStack.length > 0) {
        forwardToEnd = redo(forwardToEnd);
      }
      expect(forwardToEnd.values).toEqual(branchedValues);
      expect(forwardToEnd.notes).toEqual(branchedNotes);
    }
    // Thousands of moves: the default 5 s is too tight on a busy machine.
  }, 20_000);
});
