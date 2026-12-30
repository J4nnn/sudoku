import {
  CELL_COUNT,
  CellChange,
  CellValue,
  Digit,
  GameState,
  Grid,
  Move,
  NO_NOTES,
  Notes,
  PEERS,
  Puzzle,
  noteBit,
} from './model';

function isValidCell(cell: number): boolean {
  return Number.isInteger(cell) && cell >= 0 && cell < CELL_COUNT;
}

function isEditableCell(state: GameState, cell: number): boolean {
  return state.status !== 'won' && isValidCell(cell) && state.puzzle.givens[cell] === 0;
}

function isSolved(values: Grid, solution: Grid): boolean {
  for (let i = 0; i < CELL_COUNT; i++) {
    if (values[i] !== solution[i]) {
      return false;
    }
  }
  return true;
}

function placeDigitMove(
  state: GameState,
  cell: number,
  digit: Digit,
  autoRemoveNotes: boolean,
): { readonly values: CellValue[]; readonly notes: Notes[]; readonly move: Move } {
  const values = [...state.values];
  const notes = [...state.notes];
  const changes: CellChange[] = [
    {
      cell,
      before: { value: state.values[cell], notes: state.notes[cell] },
      after: { value: digit, notes: NO_NOTES },
    },
  ];

  values[cell] = digit;
  notes[cell] = NO_NOTES;

  if (autoRemoveNotes) {
    const bit = noteBit(digit);
    for (const peer of PEERS[cell]) {
      const peerNotes = state.notes[peer];
      if ((peerNotes & bit) !== 0) {
        const nextPeerNotes = peerNotes & ~bit;
        notes[peer] = nextPeerNotes;
        changes.push({
          cell: peer,
          before: { value: state.values[peer], notes: peerNotes },
          after: { value: state.values[peer], notes: nextPeerNotes },
        });
      }
    }
  }

  return { values, notes, move: changes };
}

export function createGame(puzzle: Puzzle): GameState {
  const givens = [...puzzle.givens];
  const solution = [...puzzle.solution];
  const values = [...givens];
  return {
    puzzle: {
      difficulty: puzzle.difficulty,
      givens,
      solution,
    },
    values,
    notes: Array.from({ length: CELL_COUNT }, () => NO_NOTES),
    undoStack: [],
    redoStack: [],
    hintsUsed: 0,
    elapsedSeconds: 0,
    status: isSolved(values, solution) ? 'won' : 'playing',
  };
}

export function enterDigit(
  state: GameState,
  cell: number,
  digit: Digit,
  autoRemoveNotes: boolean,
): GameState {
  if (!isEditableCell(state, cell)) {
    return state;
  }

  if (state.values[cell] === digit) {
    const values = [...state.values];
    const notes = [...state.notes];
    const move: Move = [
      {
        cell,
        before: { value: digit, notes: state.notes[cell] },
        after: { value: 0, notes: NO_NOTES },
      },
    ];
    values[cell] = 0;
    notes[cell] = NO_NOTES;

    return {
      ...state,
      values,
      notes,
      undoStack: [...state.undoStack, move],
      redoStack: [],
      status: isSolved(values, state.puzzle.solution) ? 'won' : 'playing',
    };
  }

  const { values, notes, move } = placeDigitMove(state, cell, digit, autoRemoveNotes);
  return {
    ...state,
    values,
    notes,
    undoStack: [...state.undoStack, move],
    redoStack: [],
    status: isSolved(values, state.puzzle.solution) ? 'won' : 'playing',
  };
}

export function toggleNote(state: GameState, cell: number, digit: Digit): GameState {
  if (!isEditableCell(state, cell) || state.values[cell] !== 0) {
    return state;
  }

  const prevNotes = state.notes[cell];
  const nextNotes = prevNotes ^ noteBit(digit);
  const notes = [...state.notes];
  notes[cell] = nextNotes;

  const move: Move = [
    {
      cell,
      before: { value: 0, notes: prevNotes },
      after: { value: 0, notes: nextNotes },
    },
  ];

  return {
    ...state,
    notes,
    undoStack: [...state.undoStack, move],
    redoStack: [],
  };
}

export function eraseCell(state: GameState, cell: number): GameState {
  if (!isEditableCell(state, cell)) {
    return state;
  }

  const prevValue = state.values[cell];
  const prevNotes = state.notes[cell];
  if (prevValue === 0 && prevNotes === NO_NOTES) {
    return state;
  }

  let values = state.values;
  if (prevValue !== 0) {
    const nextValues = [...state.values];
    nextValues[cell] = 0;
    values = nextValues;
  }

  let notes = state.notes;
  if (prevNotes !== NO_NOTES) {
    const nextNotes = [...state.notes];
    nextNotes[cell] = NO_NOTES;
    notes = nextNotes;
  }

  const move: Move = [
    {
      cell,
      before: { value: prevValue, notes: prevNotes },
      after: { value: 0, notes: NO_NOTES },
    },
  ];

  return {
    ...state,
    values,
    notes,
    undoStack: [...state.undoStack, move],
    redoStack: [],
  };
}

export function revealCell(state: GameState, cell: number, autoRemoveNotes: boolean): GameState {
  if (!isEditableCell(state, cell)) {
    return state;
  }

  const solutionDigit = state.puzzle.solution[cell];
  if (solutionDigit === 0 || state.values[cell] === solutionDigit) {
    return state;
  }

  const { values, notes, move } = placeDigitMove(state, cell, solutionDigit, autoRemoveNotes);
  return {
    ...state,
    values,
    notes,
    undoStack: [...state.undoStack, move],
    redoStack: [],
    hintsUsed: state.hintsUsed + 1,
    status: isSolved(values, state.puzzle.solution) ? 'won' : 'playing',
  };
}

export function undo(state: GameState): GameState {
  if (state.status === 'won' || state.undoStack.length === 0) {
    return state;
  }

  const move = state.undoStack[state.undoStack.length - 1];
  const values = [...state.values];
  const notes = [...state.notes];

  for (let i = move.length - 1; i >= 0; i--) {
    const change = move[i];
    values[change.cell] = change.before.value;
    notes[change.cell] = change.before.notes;
  }

  return {
    ...state,
    values,
    notes,
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, move],
    status: isSolved(values, state.puzzle.solution) ? 'won' : 'playing',
  };
}

export function redo(state: GameState): GameState {
  if (state.status === 'won' || state.redoStack.length === 0) {
    return state;
  }

  const move = state.redoStack[state.redoStack.length - 1];
  const values = [...state.values];
  const notes = [...state.notes];

  for (const change of move) {
    values[change.cell] = change.after.value;
    notes[change.cell] = change.after.notes;
  }

  return {
    ...state,
    values,
    notes,
    undoStack: [...state.undoStack, move],
    redoStack: state.redoStack.slice(0, -1),
    status: isSolved(values, state.puzzle.solution) ? 'won' : 'playing',
  };
}

export function tick(state: GameState, seconds: number): GameState {
  if (state.status === 'won' || !Number.isFinite(seconds)) {
    return state;
  }

  const delta = Math.floor(seconds);
  if (delta <= 0) {
    return state;
  }

  return {
    ...state,
    elapsedSeconds: state.elapsedSeconds + delta,
  };
}

export function wrongCells(state: GameState): ReadonlySet<number> {
  const wrong = new Set<number>();
  for (let i = 0; i < CELL_COUNT; i++) {
    const value = state.values[i];
    if (value !== 0 && state.puzzle.givens[i] === 0 && value !== state.puzzle.solution[i]) {
      wrong.add(i);
    }
  }
  return wrong;
}

export function isFull(state: GameState): boolean {
  if (state.values.length !== CELL_COUNT) {
    return false;
  }
  for (let i = 0; i < CELL_COUNT; i++) {
    if (state.values[i] === 0) {
      return false;
    }
  }
  return true;
}
