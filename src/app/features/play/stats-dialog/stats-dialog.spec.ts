import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { Stats } from '../../../state/stats.store';
import { StatsDialog } from './stats-dialog';

const STATS: Stats = {
  levels: {
    easy: { won: 12, bestSeconds: 185 },
    medium: { won: 3, bestSeconds: null },
    hard: { won: 0, bestSeconds: null },
  },
  daily: { won: 5, streak: 4, lastDay: '2027-01-01' },
};

describe('StatsDialog', () => {
  async function render(url = '/', streak = 4) {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'es', children: [] }]), provideTaiga()],
    });
    await TestBed.inject(Router).navigateByUrl(url);
    const fixture = TestBed.createComponent(StatsDialog);
    fixture.componentRef.setInput('stats', STATS);
    fixture.componentRef.setInput('streak', streak);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const texts = (el: HTMLElement, selector: string) =>
    [...el.querySelectorAll(selector)].map((node) => node.textContent.replace(/\s+/g, ' ').trim());

  it('lists every level with its wins and best time, also for screen readers', async () => {
    const el = await render();
    expect(texts(el, 'thead th')).toEqual(['Level', 'Won', 'Best time']);
    expect(texts(el, 'tbody th')).toEqual(['Easy', 'Medium', 'Hard']);
    expect(texts(el, 'tbody td')).toEqual([
      '12',
      '3:053 minutes, 5 seconds',
      '3',
      '–none yet',
      '0',
      '–none yet',
    ]);
  });

  it('shows the streak as of today, in both languages', async () => {
    expect(texts(await render('/', 1), 'dd')).toEqual(['5', '1 day']);
    TestBed.resetTestingModule();
    const el = await render('/es', 4);
    expect(texts(el, 'dt')).toEqual(['Resueltos', 'Racha actual']);
    expect(texts(el, 'dd')).toEqual(['5', '4 días']);
  });
});
