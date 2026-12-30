import { formatSpokenTime, formatTime } from './format-time';

describe('formatTime', () => {
  it('formats durations under an hour as m:ss', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(5)).toBe('0:05');
    expect(formatTime(65)).toBe('1:05');
    expect(formatTime(599)).toBe('9:59');
    expect(formatTime(600)).toBe('10:00');
    expect(formatTime(3599)).toBe('59:59');
  });

  it('switches to h:mm:ss from one hour', () => {
    expect(formatTime(3600)).toBe('1:00:00');
    expect(formatTime(3661)).toBe('1:01:01');
    expect(formatTime(36000)).toBe('10:00:00');
  });

  it('normalizes negative, fractional, and non-finite inputs', () => {
    expect(formatTime(-10)).toBe('0:00');
    expect(formatTime(65.9)).toBe('1:05');
    expect(formatTime(Number.NaN)).toBe('0:00');
    expect(formatTime(Number.POSITIVE_INFINITY)).toBe('0:00');
  });
});

describe('formatSpokenTime', () => {
  it('formats English durations with proper singular and plural units', () => {
    expect(formatSpokenTime(0, 'en')).toBe('0 seconds');
    expect(formatSpokenTime(1, 'en')).toBe('1 second');
    expect(formatSpokenTime(45, 'en')).toBe('45 seconds');
    expect(formatSpokenTime(60, 'en')).toBe('1 minute');
    expect(formatSpokenTime(61, 'en')).toBe('1 minute, 1 second');
    expect(formatSpokenTime(125, 'en')).toBe('2 minutes, 5 seconds');
    expect(formatSpokenTime(3600, 'en')).toBe('1 hour');
    expect(formatSpokenTime(3661, 'en')).toBe('1 hour, 1 minute, 1 second');
    expect(formatSpokenTime(7320, 'en')).toBe('2 hours, 2 minutes');
  });

  it('formats Spanish durations with proper singular and plural units', () => {
    expect(formatSpokenTime(0, 'es')).toBe('0 segundos');
    expect(formatSpokenTime(1, 'es')).toBe('1 segundo');
    expect(formatSpokenTime(60, 'es')).toBe('1 minuto');
    expect(formatSpokenTime(61, 'es')).toBe('1 minuto, 1 segundo');
    expect(formatSpokenTime(3605, 'es')).toBe('1 hora, 5 segundos');
    expect(formatSpokenTime(7322, 'es')).toBe('2 horas, 2 minutos, 2 segundos');
  });
});
