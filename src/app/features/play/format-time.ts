import { AppLang } from '../../core/translations';

function normalizeSeconds(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.floor(seconds);
}

function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

/** Formats elapsed seconds as `m:ss`, switching to `h:mm:ss` from one hour. */
export function formatTime(seconds: number): string {
  const total = normalizeSeconds(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hours > 0) {
    return `${hours}:${padTwo(minutes)}:${padTwo(secs)}`;
  }
  return `${minutes}:${padTwo(secs)}`;
}

interface TimeUnits {
  readonly hour: readonly [string, string];
  readonly minute: readonly [string, string];
  readonly second: readonly [string, string];
}

const UNITS: Record<AppLang, TimeUnits> = {
  en: {
    hour: ['hour', 'hours'],
    minute: ['minute', 'minutes'],
    second: ['second', 'seconds'],
  },
  es: {
    hour: ['hora', 'horas'],
    minute: ['minuto', 'minutos'],
    second: ['segundo', 'segundos'],
  },
};

function plural(value: number, forms: readonly [string, string]): string {
  return `${value} ${value === 1 ? forms[0] : forms[1]}`;
}

/** Localized spoken duration for screen readers (e.g. "1 minute, 5 seconds"). */
export function formatSpokenTime(seconds: number, lang: AppLang): string {
  const total = normalizeSeconds(seconds);
  const units = UNITS[lang];

  if (total === 0) {
    return plural(0, units.second);
  }

  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const parts: string[] = [];

  if (hours > 0) parts.push(plural(hours, units.hour));
  if (minutes > 0) parts.push(plural(minutes, units.minute));
  if (secs > 0) parts.push(plural(secs, units.second));

  return parts.join(', ');
}
