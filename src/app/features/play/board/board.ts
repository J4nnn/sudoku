import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  output,
  viewChild,
  viewChildren,
} from '@angular/core';
import { I18nService } from '../../../core/i18n.service';
import {
  CELL_COUNT,
  CellValue,
  DIGITS,
  Digit,
  Grid,
  Notes,
  PEERS,
  SIZE,
  columnOf,
  hasNote,
  rowOf,
} from '../../../game/model';
import { PLAY_TRANSLATIONS } from '../play.i18n';

export interface BoardNoteSlot {
  readonly digit: Digit;
  readonly present: boolean;
  readonly matching: boolean;
}

export interface BoardCellView {
  readonly index: number;
  readonly value: CellValue;
  readonly isGiven: boolean;
  readonly isWrong: boolean;
  readonly isSelected: boolean;
  readonly isPeer: boolean;
  readonly isSameDigit: boolean;
  readonly noteSlots: readonly BoardNoteSlot[] | null;
  readonly tabindex: 0 | -1;
  readonly ariaLabel: string;
  readonly boxRight: boolean;
  readonly boxBottom: boolean;
  readonly lastCol: boolean;
  readonly lastRow: boolean;
}

export interface BoardRowView {
  readonly index: number;
  readonly cells: readonly BoardCellView[];
}

@Component({
  selector: 'app-board',
  templateUrl: './board.html',
  styleUrl: './board.scss',
})
export class Board {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly t = inject(I18nService).localize(PLAY_TRANSLATIONS);

  readonly values = input.required<Grid>();
  readonly givens = input.required<Grid>();
  readonly notes = input.required<readonly Notes[]>();
  readonly selected = input.required<number | null>();
  readonly wrong = input.required<ReadonlySet<number>>();
  readonly disabled = input.required<boolean>();

  readonly cellSelect = output<number>();

  private readonly gridEl = viewChild<ElementRef<HTMLElement>>('grid');
  private readonly cellEls = viewChildren<ElementRef<HTMLElement>>('cellEl');

  protected readonly rows = computed<readonly BoardRowView[]>(() => {
    const values = this.values();
    const givens = this.givens();
    const notes = this.notes();
    const selected = this.selected();
    const wrong = this.wrong();
    const disabled = this.disabled();
    const boardI18n = this.t().board;

    const validSelected =
      selected !== null && selected >= 0 && selected < CELL_COUNT ? selected : null;
    const focusTarget = validSelected ?? 0;
    const selectedValue: CellValue =
      !disabled && validSelected !== null ? (values[validSelected] ?? 0) : 0;
    const peers = !disabled && validSelected !== null ? new Set(PEERS[validSelected]) : null;

    const rows: BoardRowView[] = [];

    for (let r = 0; r < SIZE; r++) {
      const cells: BoardCellView[] = [];

      for (let c = 0; c < SIZE; c++) {
        const index = r * SIZE + c;
        const value: CellValue = values[index] ?? 0;
        const isGiven = (givens[index] ?? 0) !== 0;
        const isWrong = !disabled && wrong.has(index);
        const isSelected = !disabled && validSelected === index;
        const isPeer = !disabled && !isSelected && (peers?.has(index) ?? false);
        const isSameDigit =
          !disabled && !isSelected && selectedValue !== 0 && value === selectedValue;

        const mask = value === 0 ? (notes[index] ?? 0) : 0;
        let noteSlots: readonly BoardNoteSlot[] | null = null;
        const activeNotes: Digit[] = [];

        if (mask !== 0) {
          const slots: BoardNoteSlot[] = [];
          for (const d of DIGITS) {
            const present = hasNote(mask, d);
            if (present) activeNotes.push(d);
            slots.push({
              digit: d,
              present,
              matching: present && selectedValue === d,
            });
          }
          noteSlots = slots;
        }

        const ariaLabel = boardI18n.cellLabel({
          row: rowOf(index) + 1,
          col: columnOf(index) + 1,
          value,
          given: isGiven,
          wrong: isWrong,
          notes: activeNotes,
        });

        cells.push({
          index,
          value,
          isGiven,
          isWrong,
          isSelected,
          isPeer,
          isSameDigit,
          noteSlots,
          tabindex: !disabled && index === focusTarget ? 0 : -1,
          ariaLabel,
          boxRight: c === 2 || c === 5,
          boxBottom: r === 2 || r === 5,
          lastCol: c === SIZE - 1,
          lastRow: r === SIZE - 1,
        });
      }

      rows.push({ index: r, cells });
    }

    return rows;
  });

  constructor() {
    // Move DOM focus to the newly selected cell only when focus is already inside the grid.
    effect(() => {
      const idx = this.selected();
      const isDisabled = this.disabled();
      if (!this.isBrowser || isDisabled || idx === null || idx < 0 || idx >= CELL_COUNT) return;
      const grid = this.gridEl()?.nativeElement;
      const active = this.document.activeElement;
      if (!grid || !active || !grid.contains(active)) return;
      const target = this.cellEls()[idx]?.nativeElement;
      if (target && active !== target) {
        target.focus({ preventScroll: true });
      }
    });
  }

  protected onCellClick(index: number): void {
    if (this.disabled()) return;
    this.cellSelect.emit(index);
  }

  protected onCellFocus(index: number): void {
    if (this.disabled() || this.selected() === index) return;
    this.cellSelect.emit(index);
  }
}
