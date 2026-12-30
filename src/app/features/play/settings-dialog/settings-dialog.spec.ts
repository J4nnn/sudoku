import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { AppLang } from '../../../core/translations';
import { Settings } from '../../../state/settings.store';
import { SettingsDialog } from './settings-dialog';

@Component({
  imports: [SettingsDialog],
  template: `
    <app-settings-dialog
      [settings]="settings()"
      [dark]="dark()"
      [lang]="lang()"
      (settingsChange)="settingsPatches.push($event)"
      (darkChange)="darkChanges.push($event)"
      (langChange)="langChanges.push($event)"
    />
  `,
})
class SettingsHost {
  readonly settings = signal<Settings>({
    highlightErrors: true,
    showTimer: true,
    autoRemoveNotes: false,
  });
  readonly dark = signal(false);
  readonly lang = signal<AppLang>('en');
  readonly settingsPatches: Partial<Settings>[] = [];
  readonly darkChanges: boolean[] = [];
  readonly langChanges: AppLang[] = [];
}

describe('SettingsDialog', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SettingsHost],
      providers: [provideRouter([{ path: 'es', children: [] }]), provideTaiga()],
    }).compileComponents();
  });

  async function setup(url = '/') {
    const fixture = TestBed.createComponent(SettingsHost);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, host: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
  }

  it('renders radio controls for theme and language and emits changes', async () => {
    const { fixture, host, el } = await setup('/');
    const radios = Array.from(el.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    expect(radios.length).toBe(4);
    const [lightRadio, darkRadio, enRadio, esRadio] = radios;

    expect(lightRadio.checked).toBe(true);
    expect(enRadio.checked).toBe(true);

    darkRadio.click();
    fixture.detectChanges();
    expect(host.darkChanges).toEqual([true]);

    esRadio.click();
    fixture.detectChanges();
    expect(host.langChanges).toEqual(['es']);
  });

  it('renders interactive switches with descriptions and emits partial setting patches', async () => {
    const { fixture, host, el } = await setup('/');
    const switches = Array.from(el.querySelectorAll<HTMLInputElement>('input[role="switch"]'));
    expect(switches.length).toBe(3);
    expect(switches.every((sw) => !sw.disabled)).toBe(true);

    expect(switches[0].checked).toBe(true);
    expect(switches[1].checked).toBe(true);
    expect(switches[2].checked).toBe(false);

    switches[0].click();
    switches[2].click();
    fixture.detectChanges();

    expect(host.settingsPatches).toEqual([{ highlightErrors: false }, { autoRemoveNotes: true }]);
  });

  it('renders a localized keyboard shortcuts list in English and Spanish', async () => {
    const { fixture, el } = await setup('/');
    expect(el.textContent).toContain('Keyboard shortcuts');
    expect(el.querySelectorAll('.shortcuts__row').length).toBeGreaterThanOrEqual(8);

    await TestBed.inject(Router).navigateByUrl('/es');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.textContent).toContain('Atajos de teclado');
    expect(el.textContent).toContain('Resaltar errores');
  });
});
