import { AppLang } from '../../core/translations';
import { CellValue, Difficulty, Digit } from '../../game/model';

export interface ShortcutHelpItem {
  readonly keys: string;
  readonly action: string;
}

export interface CellLabelArgs {
  readonly row: number;
  readonly col: number;
  readonly value: CellValue;
  readonly given: boolean;
  readonly wrong: boolean;
  readonly notes: readonly Digit[];
}

export interface PlayTranslations {
  readonly page: {
    readonly title: string;
    readonly newGame: string;
    readonly stats: string;
    readonly timerLabel: string;
    readonly loading: string;
    readonly generationFailed: string;
    readonly retry: string;
    readonly fullButWrong: string;
  };
  readonly difficulties: Readonly<Record<Difficulty, string>>;
  readonly daily: {
    readonly title: string;
    /** Takes the level's place next to the timer. */
    readonly badge: string;
    readonly solved: string;
    readonly days: (count: number) => string;
  };
  readonly stats: {
    readonly level: string;
    readonly won: string;
    readonly best: string;
    readonly noBest: string;
    readonly bestHint: string;
    readonly dailyWon: string;
    readonly streak: string;
  };
  readonly confirmAbandon: {
    readonly title: string;
    readonly text: string;
    readonly yes: string;
    readonly no: string;
  };
  readonly announcements: {
    readonly digitPlaced: (digit: Digit, row: number, col: number) => string;
    readonly wrongDigit: (digit: Digit, row: number, col: number) => string;
    readonly erased: (row: number, col: number) => string;
    readonly hintRevealed: (digit: Digit, row: number, col: number) => string;
    readonly noteAdded: (digit: Digit) => string;
    readonly noteRemoved: (digit: Digit) => string;
    readonly undone: string;
    readonly redone: string;
    readonly notesOn: string;
    readonly notesOff: string;
    readonly newGameReady: (difficulty: Difficulty) => string;
    readonly dailyReady: string;
    readonly solved: string;
  };
  readonly board: {
    readonly label: string;
    readonly cellLabel: (args: CellLabelArgs) => string;
  };
  readonly keypad: {
    readonly regionLabel: string;
    readonly digitsLabel: string;
    readonly toolsLabel: string;
    readonly digitLabel: (digit: Digit, remaining: number) => string;
    readonly undo: string;
    readonly redo: string;
    readonly erase: string;
    readonly notes: string;
    readonly notesOnBadge: string;
    readonly hint: string;
  };
  readonly settings: {
    readonly title: string;
    readonly themeLabel: string;
    readonly light: string;
    readonly dark: string;
    readonly languageLabel: string;
    readonly english: string;
    readonly spanish: string;
    readonly highlightErrors: string;
    readonly highlightErrorsDesc: string;
    readonly showTimer: string;
    readonly showTimerDesc: string;
    readonly autoRemoveNotes: string;
    readonly autoRemoveNotesDesc: string;
    readonly shortcutsTitle: string;
    readonly shortcuts: readonly ShortcutHelpItem[];
  };
  readonly win: {
    readonly title: string;
    readonly subtitle: string;
    readonly dailySubtitle: (streak: number) => string;
    readonly newBest: string;
    readonly difficultyLabel: string;
    readonly timeLabel: string;
    readonly hintsLabel: string;
    readonly playAgain: string;
    readonly dismiss: string;
  };
}

const EN_DIFFICULTIES: Readonly<Record<Difficulty, string>> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

const ES_DIFFICULTIES: Readonly<Record<Difficulty, string>> = {
  easy: 'Fácil',
  medium: 'Medio',
  hard: 'Difícil',
};

const enDays = (count: number): string => `${count} ${count === 1 ? 'day' : 'days'}`;
const esDays = (count: number): string => `${count} ${count === 1 ? 'día' : 'días'}`;

export const PLAY_TRANSLATIONS: Record<AppLang, PlayTranslations> = {
  en: {
    page: {
      title: 'Sudoku',
      newGame: 'New game',
      stats: 'Statistics',
      timerLabel: 'Elapsed time',
      loading: 'Generating puzzle…',
      generationFailed: 'Could not generate a puzzle.',
      retry: 'Try again',
      fullButWrong: 'The board is full, but at least one digit is wrong.',
    },
    difficulties: EN_DIFFICULTIES,
    daily: {
      title: 'Daily puzzle',
      badge: 'Daily',
      solved: 'Solved',
      days: enDays,
    },
    stats: {
      level: 'Level',
      won: 'Won',
      best: 'Best time',
      noBest: 'none yet',
      bestHint: 'Only games without hints set a best time.',
      dailyWon: 'Solved',
      streak: 'Current streak',
    },
    confirmAbandon: {
      title: 'Start a new game?',
      text: 'Your current progress will be lost.',
      yes: 'Start new game',
      no: 'Keep playing',
    },
    announcements: {
      digitPlaced: (digit, row, col) => `Placed ${digit} at row ${row}, column ${col}`,
      wrongDigit: (digit, row, col) => `${digit} at row ${row}, column ${col} is wrong`,
      erased: (row, col) => `Cleared row ${row}, column ${col}`,
      hintRevealed: (digit, row, col) => `Hint: placed ${digit} at row ${row}, column ${col}`,
      noteAdded: (digit) => `Note ${digit} added`,
      noteRemoved: (digit) => `Note ${digit} removed`,
      undone: 'Undone',
      redone: 'Redone',
      notesOn: 'Notes mode on',
      notesOff: 'Notes mode off',
      newGameReady: (difficulty) => `New ${EN_DIFFICULTIES[difficulty].toLowerCase()} puzzle ready`,
      dailyReady: 'Daily puzzle ready',
      solved: 'Puzzle solved!',
    },
    board: {
      label: 'Sudoku board',
      cellLabel: ({ row, col, value, given, wrong, notes }) => {
        const parts = [`Row ${row}`, `column ${col}`, value === 0 ? 'empty' : String(value)];
        if (given) parts.push('given');
        if (value === 0 && notes.length > 0) parts.push(`notes ${notes.join(', ')}`);
        if (wrong) parts.push('wrong');
        return parts.join(', ');
      },
    },
    keypad: {
      regionLabel: 'Number pad and tools',
      digitsLabel: 'Digits',
      toolsLabel: 'Tools',
      digitLabel: (digit, remaining) =>
        remaining <= 0 ? `${digit}, 0 left` : `${digit}, ${remaining} left`,
      undo: 'Undo',
      redo: 'Redo',
      erase: 'Erase',
      notes: 'Notes',
      notesOnBadge: 'ON',
      hint: 'Hint',
    },
    settings: {
      title: 'Settings',
      themeLabel: 'Theme',
      light: 'Light',
      dark: 'Dark',
      languageLabel: 'Language',
      english: 'English',
      spanish: 'Español',
      highlightErrors: 'Highlight errors',
      highlightErrorsDesc: 'Mark digits that do not match the solution.',
      showTimer: 'Show timer',
      showTimerDesc: 'Display elapsed time while you play.',
      autoRemoveNotes: 'Auto-remove notes',
      autoRemoveNotesDesc: 'Clear matching notes in the same row, column, and box.',
      shortcutsTitle: 'Keyboard shortcuts',
      shortcuts: [
        { keys: 'Arrows', action: 'Move between cells' },
        { keys: 'Home / End', action: 'Row start or end' },
        { keys: 'Ctrl+Home / End', action: 'First or last cell' },
        { keys: '1–9', action: 'Enter a digit or note' },
        { keys: 'Shift+1–9', action: 'Enter in opposite mode' },
        { keys: '0 / Backspace / Del', action: 'Erase cell' },
        { keys: 'N', action: 'Toggle notes mode' },
        { keys: 'H', action: 'Use a hint' },
        { keys: 'Ctrl+Z', action: 'Undo' },
        { keys: 'Ctrl+Shift+Z / Ctrl+Y', action: 'Redo' },
      ],
    },
    win: {
      title: 'Puzzle solved!',
      subtitle: 'Nicely done. Ready for another round?',
      dailySubtitle: (streak) => `Streak: ${enDays(streak)}. There is a new puzzle every day.`,
      newBest: 'New best time!',
      difficultyLabel: 'Difficulty',
      timeLabel: 'Time',
      hintsLabel: 'Hints',
      playAgain: 'Play again',
      dismiss: 'Close',
    },
  },
  es: {
    page: {
      title: 'Sudoku',
      newGame: 'Nuevo juego',
      stats: 'Estadísticas',
      timerLabel: 'Tiempo transcurrido',
      loading: 'Generando tablero…',
      generationFailed: 'No se pudo generar el tablero.',
      retry: 'Intentar de nuevo',
      fullButWrong: 'El tablero está lleno, pero al menos un número es incorrecto.',
    },
    difficulties: ES_DIFFICULTIES,
    daily: {
      title: 'Sudoku del día',
      badge: 'Del día',
      solved: 'Resuelto',
      days: esDays,
    },
    stats: {
      level: 'Nivel',
      won: 'Ganados',
      best: 'Mejor tiempo',
      noBest: 'ninguno todavía',
      bestHint: 'Solo cuentan los juegos sin pistas.',
      dailyWon: 'Resueltos',
      streak: 'Racha actual',
    },
    confirmAbandon: {
      title: '¿Empezar un juego nuevo?',
      text: 'Se perderá tu progreso actual.',
      yes: 'Empezar juego nuevo',
      no: 'Seguir jugando',
    },
    announcements: {
      digitPlaced: (digit, row, col) => `${digit} colocado en fila ${row}, columna ${col}`,
      wrongDigit: (digit, row, col) => `${digit} en fila ${row}, columna ${col} es incorrecto`,
      erased: (row, col) => `Celda vacía en fila ${row}, columna ${col}`,
      hintRevealed: (digit, row, col) => `Pista: ${digit} en fila ${row}, columna ${col}`,
      noteAdded: (digit) => `Nota ${digit} agregada`,
      noteRemoved: (digit) => `Nota ${digit} quitada`,
      undone: 'Acción deshecha',
      redone: 'Acción rehecha',
      notesOn: 'Modo notas activado',
      notesOff: 'Modo notas desactivado',
      newGameReady: (difficulty) =>
        `Tablero nuevo listo, nivel ${ES_DIFFICULTIES[difficulty].toLowerCase()}`,
      dailyReady: 'Sudoku del día listo',
      solved: '¡Tablero resuelto!',
    },
    board: {
      label: 'Tablero de Sudoku',
      cellLabel: ({ row, col, value, given, wrong, notes }) => {
        const parts = [`Fila ${row}`, `columna ${col}`, value === 0 ? 'vacía' : String(value)];
        if (given) parts.push('fijo');
        if (value === 0 && notes.length > 0) parts.push(`notas ${notes.join(', ')}`);
        if (wrong) parts.push('incorrecto');
        return parts.join(', ');
      },
    },
    keypad: {
      regionLabel: 'Teclado numérico y herramientas',
      digitsLabel: 'Números',
      toolsLabel: 'Herramientas',
      digitLabel: (digit, remaining) => {
        if (remaining <= 0) return `${digit}, quedan 0`;
        return remaining === 1 ? `${digit}, queda 1` : `${digit}, quedan ${remaining}`;
      },
      undo: 'Deshacer',
      redo: 'Rehacer',
      erase: 'Borrar',
      notes: 'Notas',
      notesOnBadge: 'ON',
      hint: 'Pista',
    },
    settings: {
      title: 'Ajustes',
      themeLabel: 'Tema',
      light: 'Claro',
      dark: 'Oscuro',
      languageLabel: 'Idioma',
      english: 'English',
      spanish: 'Español',
      highlightErrors: 'Resaltar errores',
      highlightErrorsDesc: 'Marca los números que no coinciden con la solución.',
      showTimer: 'Mostrar cronómetro',
      showTimerDesc: 'Muestra el tiempo transcurrido mientras juegas.',
      autoRemoveNotes: 'Limpiar notas automáticamente',
      autoRemoveNotesDesc: 'Borra las notas iguales en la misma fila, columna y cuadro.',
      shortcutsTitle: 'Atajos de teclado',
      shortcuts: [
        { keys: 'Flechas', action: 'Moverte entre celdas' },
        { keys: 'Inicio / Fin', action: 'Inicio o fin de fila' },
        { keys: 'Ctrl+Inicio / Fin', action: 'Primera o última celda' },
        { keys: '1–9', action: 'Escribir número o nota' },
        { keys: 'Mayús+1–9', action: 'Escribir en modo opuesto' },
        { keys: '0 / Retroceso / Supr', action: 'Borrar celda' },
        { keys: 'N', action: 'Activar o desactivar notas' },
        { keys: 'H', action: 'Pedir una pista' },
        { keys: 'Ctrl+Z', action: 'Deshacer' },
        { keys: 'Ctrl+Mayús+Z / Ctrl+Y', action: 'Rehacer' },
      ],
    },
    win: {
      title: '¡Tablero resuelto!',
      subtitle: '¡Bien hecho! ¿Listo para otra partida?',
      dailySubtitle: (streak) => `Racha: ${esDays(streak)}. Cada día hay un sudoku nuevo.`,
      newBest: '¡Nuevo mejor tiempo!',
      difficultyLabel: 'Dificultad',
      timeLabel: 'Tiempo',
      hintsLabel: 'Pistas',
      playAgain: 'Jugar de nuevo',
      dismiss: 'Cerrar',
    },
  },
};
