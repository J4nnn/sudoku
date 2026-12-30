import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { App } from '../../app';
import { appConfig } from '../../app.config';
import { SettingsPanel } from '../../core/settings-panel';
import { SettingsStore } from '../../state/settings.store';
import { saveSettings } from '../../state/storage';

/** With the real app providers: the page, the shell and Taiga's dialogs work together here. */
describe('Settings', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: appConfig.providers }));
  afterEach(() => document.body.replaceChildren());

  async function render(url: string) {
    const fixture = TestBed.createComponent(App);
    document.body.append(fixture.nativeElement as HTMLElement);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    return fixture;
  }

  const dialog = () => document.querySelector('app-settings-dialog');

  it('loads the saved settings on the not-found page, which has no game to do it', async () => {
    saveSettings({ highlightErrors: false, showTimer: true, autoRemoveNotes: true });
    await render('/nope');
    expect(TestBed.inject(SettingsStore).highlightErrors()).toBe(false);
  });

  it('stays open, translated, when the language changes', async () => {
    const fixture = await render('/nope');
    TestBed.inject(SettingsPanel).open.set(true);
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Theme'));

    await TestBed.inject(Router).navigateByUrl('/es/nope');
    await fixture.whenStable();
    expect(TestBed.inject(SettingsPanel).open()).toBe(true);
    expect(dialog()?.textContent).toContain('Tema');
    expect(document.querySelector('tui-dialog')?.outerHTML).toContain('Cerrar');
  });
});
