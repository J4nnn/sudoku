import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTaiga, TUI_DARK_MODE } from '@taiga-ui/core';
import { I18nService } from '../../core/i18n.service';
import { SettingsPanel } from '../../core/settings-panel';
import { Header } from './header';

describe('Header', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [provideRouter([{ path: 'es', children: [] }]), provideTaiga()],
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function render(url: string) {
    const fixture = TestBed.createComponent(Header);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('renders a header landmark with brand link to current language home', async () => {
    const { fixture, el } = await render('/');
    expect(el.querySelector('header')).not.toBeNull();
    const brand = el.querySelector<HTMLAnchorElement>('a.brand');
    expect(brand?.textContent?.trim()).toBe('Sudoku');
    expect(brand?.getAttribute('href')).toBe('/');

    await TestBed.inject(Router).navigateByUrl('/es');
    await fixture.whenStable();
    expect(brand?.getAttribute('href')).toBe('/es');
  });

  it('links back to the portfolio in the current language, in the same tab', async () => {
    const { fixture, el } = await render('/');
    const link = el.querySelector<HTMLAnchorElement>('a.portfolio');
    expect(link?.textContent.trim()).toBe('Portfolio');
    expect(link?.getAttribute('href')).toBe('https://www.j4nn.dev/');
    expect(link?.hasAttribute('target')).toBe(false);

    await TestBed.inject(Router).navigateByUrl('/es');
    await fixture.whenStable();
    expect(link?.textContent.trim()).toBe('Portafolio');
    expect(link?.getAttribute('href')).toBe('https://www.j4nn.dev/es');
  });

  it('opens the settings panel when clicking the settings button', async () => {
    const settingsPanel = TestBed.inject(SettingsPanel);
    settingsPanel.open.set(false);
    const { el } = await render('/');

    const button = el.querySelector<HTMLButtonElement>('button.settings');
    expect(button?.textContent).toContain('Open settings');
    button?.click();

    expect(settingsPanel.open()).toBe(true);
  });

  it('remembers the chosen language when clicking the language switch', async () => {
    const remember = vi.spyOn(TestBed.inject(I18nService), 'rememberChoice');
    const { el } = await render('/');
    const langLink = el.querySelector<HTMLAnchorElement>('a.lang')!;
    expect(langLink.getAttribute('href')).toBe('/es');
    langLink.click();
    expect(remember).toHaveBeenCalledWith('es');
  });

  it('toggles dark mode and updates the theme button label', async () => {
    const darkMode = TestBed.inject(TUI_DARK_MODE);
    darkMode.set(false);
    const { fixture, el } = await render('/');
    const themeButton = el.querySelector<HTMLButtonElement>('button.theme')!;

    expect(themeButton.textContent).toContain('Switch to dark theme');
    themeButton.click();
    fixture.detectChanges();

    expect(darkMode()).toBe(true);
    expect(themeButton.textContent).toContain('Switch to light theme');
  });
});
