import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { CELL_COUNT, CellValue, Grid, NO_NOTES, Notes, noteBit } from '../../../game/model';
import { Board } from './board';

function emptyGrid(): CellValue[] {
  return Array.from({ length: CELL_COUNT }, () => 0);
}

function emptyNotes(): Notes[] {
  return Array.from({ length: CELL_COUNT }, () => NO_NOTES);
}

@Component({
  imports: [Board],
  template: `
    <button type="button" class="outside">Outside</button>
    <app-board
      [values]="values()"
      [givens]="givens()"
      [notes]="notes()"
      [selected]="selected()"
      [wrong]="wrong()"
      [disabled]="disabled()"
      (cellSelect)="lastSelected.set($event)"
    />
  `,
})
class BoardHost {
  readonly values = signal<Grid>(emptyGrid());
  readonly givens = signal<Grid>(emptyGrid());
  readonly notes = signal<readonly Notes[]>(emptyNotes());
  readonly selected = signal<number | null>(null);
  readonly wrong = signal<ReadonlySet<number>>(new Set());
  readonly disabled = signal(false);
  readonly lastSelected = signal<number | null>(null);
}

describe('Board', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BoardHost],
      providers: [provideRouter([{ path: 'es', children: [] }])],
    }).compileComponents();
  });

  async function setup(url = '/') {
    const fixture = TestBed.createComponent(BoardHost);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const cells = () => Array.from(el.querySelectorAll<HTMLElement>('[role="gridcell"]'));
    return { fixture, host: fixture.componentInstance, el, cells };
  }

  it('renders a grid with 9 rows and 81 gridcells', async () => {
    const { el, cells } = await setup();
    const grid = el.querySelector('[role="grid"]');
    expect(grid?.getAttribute('aria-label')).toBe('Sudoku board');
    expect(el.querySelectorAll('[role="row"]').length).toBe(9);
    expect(cells().length).toBe(CELL_COUNT);
  });

  it('builds localized aria-labels and ARIA state attributes for cells', async () => {
    const { fixture, host, cells } = await setup('/');
    const values = emptyGrid();
    const givens = emptyGrid();
    const notes = emptyNotes();
    values[0] = 5;
    givens[0] = 5;
    values[1] = 7;
    notes[2] = noteBit(2) | noteBit(5);

    host.values.set(values);
    host.givens.set(givens);
    host.notes.set(notes);
    host.wrong.set(new Set([1]));
    host.selected.set(0);
    fixture.detectChanges();

    const list = cells();
    expect(list[0].getAttribute('aria-label')).toBe('Row 1, column 1, 5, given');
    expect(list[0].getAttribute('aria-readonly')).toBe('true');
    expect(list[0].getAttribute('aria-selected')).toBe('true');

    expect(list[1].getAttribute('aria-label')).toBe('Row 1, column 2, 7, wrong');
    expect(list[1].getAttribute('aria-invalid')).toBe('true');
    expect(list[1].getAttribute('aria-readonly')).toBeNull();

    expect(list[2].getAttribute('aria-label')).toBe('Row 1, column 3, empty, notes 2, 5');
    expect(list[3].getAttribute('aria-label')).toBe('Row 1, column 4, empty');

    await TestBed.inject(Router).navigateByUrl('/es');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(list[0].getAttribute('aria-label')).toBe('Fila 1, columna 1, 5, fijo');
    expect(list[1].getAttribute('aria-label')).toBe('Fila 1, columna 2, 7, incorrecto');
    expect(list[2].getAttribute('aria-label')).toBe('Fila 1, columna 3, vacía, notas 2, 5');
  });

  it('applies selected, peer, same-digit, wrong, and matching-note highlight classes', async () => {
    const { fixture, host, cells } = await setup();
    const values = emptyGrid();
    const notes = emptyNotes();
    values[0] = 5; // selected cell (row 0, col 0, box 0)
    values[40] = 5; // same digit in another row/col/box
    notes[1] = noteBit(3) | noteBit(5); // peer with matching note 5
    values[10] = 8; // wrong cell in box 0

    host.values.set(values);
    host.notes.set(notes);
    host.wrong.set(new Set([10]));
    host.selected.set(0);
    fixture.detectChanges();

    const list = cells();
    expect(list[0].classList.contains('cell--selected')).toBe(true);
    expect(list[1].classList.contains('cell--peer')).toBe(true);
    expect(list[9].classList.contains('cell--peer')).toBe(true);
    expect(list[20].classList.contains('cell--peer')).toBe(true); // same 3x3 box
    expect(list[40].classList.contains('cell--same-digit')).toBe(true);
    expect(list[10].classList.contains('cell--wrong')).toBe(true);
    expect(list[80].classList.contains('cell--peer')).toBe(false);

    const matchingNotes = list[1].querySelectorAll('.cell__note--match');
    expect(matchingNotes.length).toBe(1);
    expect(matchingNotes[0].textContent?.trim()).toBe('5');
  });

  it('maintains roving tabindex and emits cellSelect on click and focus', async () => {
    const { fixture, host, cells } = await setup();
    const list = cells();

    // No selection yet: only cell 0 is in tab order.
    expect(list[0].getAttribute('tabindex')).toBe('0');
    expect(list[1].getAttribute('tabindex')).toBe('-1');

    list[12].click();
    expect(host.lastSelected()).toBe(12);

    host.selected.set(12);
    fixture.detectChanges();
    expect(list[0].getAttribute('tabindex')).toBe('-1');
    expect(list[12].getAttribute('tabindex')).toBe('0');

    list[25].dispatchEvent(new FocusEvent('focus'));
    expect(host.lastSelected()).toBe(25);
  });

  it('moves focus to the new cell only when focus is already inside the grid', async () => {
    const { fixture, host, el, cells } = await setup();
    const list = cells();

    // Focus inside the grid -> changing selected moves DOM focus.
    host.selected.set(0);
    fixture.detectChanges();
    list[0].focus();
    expect(document.activeElement).toBe(list[0]);

    host.selected.set(1);
    fixture.detectChanges();
    expect(document.activeElement).toBe(list[1]);

    // Focus outside the grid -> changing selected does not steal focus.
    const outside = el.querySelector<HTMLButtonElement>('.outside')!;
    outside.focus();
    host.selected.set(2);
    fixture.detectChanges();
    expect(document.activeElement).toBe(outside);
  });

  it('renders inert and suppresses selection when disabled', async () => {
    const { fixture, host, el, cells } = await setup();
    host.disabled.set(true);
    fixture.detectChanges();

    const grid = el.querySelector('[role="grid"]')!;
    expect(grid.getAttribute('aria-disabled')).toBe('true');
    const list = cells();
    expect(list.every((c) => c.getAttribute('tabindex') === '-1')).toBe(true);

    list[5].click();
    expect(host.lastSelected()).toBeNull();
  });
});
