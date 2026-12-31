import {
  Component,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import {
  TuiButton,
  TuiDataList,
  TuiDialog,
  TuiDialogService,
  TuiDropdown,
  TuiIcon,
  TuiNotification,
  TuiTitle,
} from '@taiga-ui/core';
import { TUI_CONFIRM, type TuiConfirmData } from '@taiga-ui/kit';
import { TuiHeader } from '@taiga-ui/layout';
import { I18nService } from '../../core/i18n.service';
import { SettingsPanel } from '../../core/settings-panel';
import { DAILY_DIFFICULTY, dayOf } from '../../game/daily';
import {
  CELL_COUNT,
  DIFFICULTIES,
  Difficulty,
  Digit,
  Grid,
  NO_NOTES,
  Notes,
  columnOf,
  hasNote,
  rowOf,
} from '../../game/model';
import { GamePhase, GameRequest, GameStore } from '../../state/game.store';
import { SettingsStore } from '../../state/settings.store';
import { StatsStore } from '../../state/stats.store';
import { Board } from './board/board';
import { formatSpokenTime, formatTime } from './format-time';
import { Keypad } from './keypad/keypad';
import { PLAY_TRANSLATIONS } from './play.i18n';
import { ShortcutCommand, commandFor, moveCell } from './shortcuts';
import { StatsDialog } from './stats-dialog/stats-dialog';
import { WinDialog } from './win-dialog/win-dialog';

const EMPTY_GRID: Grid = Array.from({ length: CELL_COUNT }, () => 0 as const);
const EMPTY_NOTES: readonly Notes[] = Array.from({ length: CELL_COUNT }, () => NO_NOTES);

/** The game page: connects the store to the board, the keypad, the keyboard and the dialogs. */
@Component({
  selector: 'app-play',
  imports: [
    Board,
    Keypad,
    StatsDialog,
    TuiButton,
    TuiDataList,
    TuiDialog,
    TuiDropdown,
    TuiHeader,
    TuiIcon,
    TuiNotification,
    TuiTitle,
    WinDialog,
  ],
  templateUrl: './play.html',
  styleUrl: './play.scss',
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class Play {
  private readonly i18n = inject(I18nService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly settingsPanel = inject(SettingsPanel);
  protected readonly store = inject(GameStore);
  protected readonly settings = inject(SettingsStore);
  protected readonly stats = inject(StatsStore);
  protected readonly t = this.i18n.localize(PLAY_TRANSLATIONS);

  protected readonly difficulties = DIFFICULTIES;
  protected readonly emptyGrid = EMPTY_GRID;
  protected readonly emptyNotes = EMPTY_NOTES;

  protected readonly menuOpen = signal(false);
  protected readonly winOpen = signal(false);
  protected readonly statsOpen = signal(false);
  /** Read again whenever something shows it: the page can stay open past midnight. */
  protected readonly today = signal('');
  protected readonly dailySolved = computed(() => this.stats.solvedOn(this.today()));
  private readonly confirmOpen = signal(false);
  /** Read out by screen readers; the board itself doesn't report changes. */
  protected readonly announcement = signal('');

  protected readonly playing = computed(() => this.store.phase() === 'playing');
  protected readonly waiting = computed(() => {
    const phase = this.store.phase();
    return phase === 'idle' || phase === 'generating';
  });
  protected readonly time = computed(() => formatTime(this.store.game()?.elapsedSeconds ?? 0));
  protected readonly spokenTime = computed(() => {
    const spoken = formatSpokenTime(this.store.game()?.elapsedSeconds ?? 0, this.i18n.lang());
    return `${this.t().page.timerLabel}: ${spoken}`;
  });

  constructor() {
    afterNextRender(() => void this.store.start());

    let previous: GamePhase | null = null;
    effect(() => {
      const phase = this.store.phase();
      untracked(() => this.onPhaseChange(previous, phase));
      previous = phase;
    });
    effect(() => {
      if (this.menuOpen()) untracked(() => this.refreshStats());
    });
  }

  protected requestDaily(): void {
    const day = dayOf(new Date());
    if (this.playing() && this.store.game()?.puzzle.day === day) {
      // Already playing it: choosing it again must not start it over.
      this.menuOpen.set(false);
      return;
    }
    this.requestGame({ difficulty: DAILY_DIFFICULTY, day });
  }

  protected openStats(): void {
    this.refreshStats();
    this.statsOpen.set(true);
  }

  /** Asks first when there are moves to lose. */
  protected requestGame(request: GameRequest): void {
    this.menuOpen.set(false);
    const inProgress = this.playing() && (this.store.game()?.undoStack.length ?? 0) > 0;
    if (!inProgress) {
      this.newGame(request);
      return;
    }

    const { title, text, yes, no } = this.t().confirmAbandon;
    const data: TuiConfirmData = { content: text, yes, no };
    this.confirmOpen.set(true);
    this.dialogs.open<boolean>(TUI_CONFIRM, { label: title, size: 's', data }).subscribe({
      next: (confirmed) => {
        if (confirmed) this.newGame(request);
      },
      complete: () => this.confirmOpen.set(false),
    });
  }

  protected retry(): void {
    this.requestGame(this.store.requested());
  }

  protected enter(digit: Digit, invertNotes = false): void {
    const cell = this.store.selected();
    const before = this.store.game();
    if (cell === null || !before) return;
    this.store.enter(digit, this.store.notesMode() !== invertNotes);

    const after = this.store.game();
    if (!after || after.status === 'won') return;
    const [row, column] = [rowOf(cell) + 1, columnOf(cell) + 1];
    const say = this.t().announcements;
    if (after.values[cell] !== before.values[cell]) {
      if (after.values[cell] === 0) this.announce(say.erased(row, column));
      else if (this.store.wrong().has(cell)) this.announce(say.wrongDigit(digit, row, column));
      else this.announce(say.digitPlaced(digit, row, column));
    } else if (after.notes[cell] !== before.notes[cell]) {
      this.announce(
        hasNote(after.notes[cell], digit) ? say.noteAdded(digit) : say.noteRemoved(digit),
      );
    }
  }

  protected erase(): void {
    const cell = this.store.selected();
    if (cell !== null && this.changes(() => this.store.erase())) {
      this.announce(this.t().announcements.erased(rowOf(cell) + 1, columnOf(cell) + 1));
    }
  }

  protected undo(): void {
    if (this.changes(() => this.store.undo())) this.announce(this.t().announcements.undone);
  }

  protected redo(): void {
    if (this.changes(() => this.store.redo())) this.announce(this.t().announcements.redone);
  }

  protected toggleNotes(): void {
    if (!this.playing()) return;
    this.store.toggleNotesMode();
    const { notesOn, notesOff } = this.t().announcements;
    this.announce(this.store.notesMode() ? notesOn : notesOff);
  }

  protected hint(): void {
    if (!this.changes(() => this.store.hint())) return;
    const cell = this.store.selected();
    const digit = cell === null ? 0 : this.store.game()?.values[cell];
    if (cell === null || !digit || !this.playing()) return;
    this.announce(this.t().announcements.hintRevealed(digit, rowOf(cell) + 1, columnOf(cell) + 1));
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || this.overlayOpen() || !this.store.game()) return;
    const target = event.target;
    if (target instanceof Element && target.closest('input, textarea, select')) return;

    const command = commandFor(event, event.repeat);
    if (!command) return;
    // Speech input can type stray letters, and a hint can't be taken back (WCAG 2.1.4).
    const isLetter = command.type === 'notes' || command.type === 'hint';
    const inGame = target instanceof Element && target.closest('app-board, app-keypad') !== null;
    if (isLetter && !inGame) return;
    event.preventDefault();
    this.run(command);
  }

  protected newGameFromWin(difficulty: Difficulty): void {
    this.winOpen.set(false);
    this.newGame({ difficulty });
  }

  private run(command: ShortcutCommand): void {
    switch (command.type) {
      case 'move':
        return this.store.select(moveCell(this.store.selected(), command));
      case 'digit':
        return this.enter(command.digit, command.invertNotes);
      case 'erase':
        return this.erase();
      case 'notes':
        return this.toggleNotes();
      case 'hint':
        return this.hint();
      case 'undo':
        return this.undo();
      case 'redo':
        return this.redo();
    }
  }

  private newGame({ difficulty, day }: GameRequest): void {
    void this.store.newGame(difficulty, day);
  }

  private onPhaseChange(previous: GamePhase | null, phase: GamePhase): void {
    const say = this.t().announcements;
    if (previous === 'playing' && phase === 'won') {
      this.winOpen.set(true);
      this.announce(say.solved);
    } else if (previous === 'generating' && phase === 'playing' && !this.store.generationFailed()) {
      const game = this.store.game();
      if (!game) return;
      const { day, difficulty } = game.puzzle;
      this.announce(day ? say.dailyReady : say.newGameReady(difficulty));
    }
  }

  private refreshStats(): void {
    this.today.set(dayOf(new Date()));
    this.stats.load();
  }

  private overlayOpen(): boolean {
    return (
      this.settingsPanel.open() ||
      this.winOpen() ||
      this.statsOpen() ||
      this.confirmOpen() ||
      this.menuOpen()
    );
  }

  private changes(action: () => void): boolean {
    const before = this.store.game();
    action();
    const after = this.store.game();
    return after?.values !== before?.values || after?.notes !== before?.notes;
  }

  private announce(message: string): void {
    // The same text twice changes nothing on the page, so a screen reader would stay silent.
    this.announcement.update((last) => (last === message ? `${message}\u00a0` : message));
  }
}
