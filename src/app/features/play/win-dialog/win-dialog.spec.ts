import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { Difficulty } from '../../../game/model';
import { WinDialog } from './win-dialog';

@Component({
  imports: [WinDialog],
  template: `
    <app-win-dialog
      [difficulty]="difficulty()"
      [elapsedSeconds]="elapsedSeconds()"
      [hintsUsed]="hintsUsed()"
      [dailyStreak]="dailyStreak()"
      [newBest]="newBest()"
      (newGame)="started.push($event)"
      (dismiss)="dismissed = dismissed + 1"
    />
  `,
})
class WinHost {
  readonly difficulty = signal<Difficulty>('medium');
  readonly elapsedSeconds = signal(185);
  readonly hintsUsed = signal(2);
  readonly dailyStreak = signal<number | null>(null);
  readonly newBest = signal(false);
  readonly started: Difficulty[] = [];
  dismissed = 0;
}

describe('WinDialog', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WinHost],
      providers: [provideRouter([{ path: 'es', children: [] }]), provideTaiga()],
    }).compileComponents();
  });

  async function setup(url = '/') {
    const fixture = TestBed.createComponent(WinHost);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, host: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
  }

  it('shows congratulation, difficulty, formatted time with spoken label, and hints used', async () => {
    const { fixture, el } = await setup('/');
    expect(el.textContent).toContain('Puzzle solved!');
    expect(el.textContent).toContain('Medium');
    expect(el.textContent).toContain('3:05');
    expect(el.textContent).toContain('2');

    const timeEl = el.querySelector<HTMLElement>('[aria-label="3 minutes, 5 seconds"]');
    expect(timeEl?.textContent?.trim()).toBe('3:05');

    await TestBed.inject(Router).navigateByUrl('/es');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('¡Tablero resuelto!');
    expect(el.textContent).toContain('Medio');
    expect(el.querySelector('[aria-label="3 minutos, 5 segundos"]')).not.toBeNull();
  });

  it('emits newGame for each difficulty and dismiss when closing', async () => {
    const { host, el } = await setup('/');
    const levelButtons = Array.from(
      el.querySelectorAll<HTMLButtonElement>('button.actions__level'),
    );
    expect(levelButtons.length).toBe(3);

    levelButtons[0].click();
    levelButtons[2].click();
    expect(host.started).toEqual(['easy', 'hard']);

    const dismissBtn = el.querySelector<HTMLButtonElement>('button.actions__dismiss')!;
    dismissBtn.click();
    expect(host.dismissed).toBe(1);
  });

  it('tells a new best time and the daily streak only when there is one', async () => {
    const { fixture, host, el } = await setup('/');
    expect(el.textContent).not.toContain('New best time!');
    expect(el.textContent).not.toContain('Streak');

    host.newBest.set(true);
    host.dailyStreak.set(3);
    await fixture.whenStable();
    expect(el.textContent).toContain('New best time!');
    expect(el.textContent).toContain('Streak: 3 days.');

    await TestBed.inject(Router).navigateByUrl('/es');
    await fixture.whenStable();
    expect(el.textContent).toContain('¡Nuevo mejor tiempo!');
    expect(el.textContent).toContain('Racha: 3 días.');
  });
});
