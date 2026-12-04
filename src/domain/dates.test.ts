import { describe, expect, it } from 'vitest';
import { daysBetween, isAfterToday, localDateOf } from './dates.ts';

describe('daysBetween', () => {
  it('zählt Tage, auch über Monats- und Jahresgrenzen', () => {
    expect(daysBetween('2026-12-03', '2026-12-03')).toBe(0);
    expect(daysBetween('2026-12-01', '2026-12-03')).toBe(2);
    expect(daysBetween('2026-11-28', '2026-12-03')).toBe(5);
    expect(daysBetween('2025-12-31', '2026-01-01')).toBe(1);
    expect(daysBetween('2026-01-01', '2027-01-01')).toBe(365);
  });

  it('zählt über Schalttag und Zeitumstellung richtig', () => {
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
  });

  it('wird negativ, wenn das Ende früher liegt', () => {
    expect(daysBetween('2026-12-03', '2026-12-01')).toBe(-2);
  });
});

describe('localDateOf', () => {
  it('schreibt den lokalen Kalendertag mit führenden Nullen', () => {
    expect(localDateOf(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(localDateOf(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31');
    expect(localDateOf(new Date(2026, 8, 9, 12))).toBe('2026-09-09');
  });
});

describe('isAfterToday', () => {
  it('ist nur für spätere Tage wahr', () => {
    expect(isAfterToday('2026-12-04', '2026-12-03')).toBe(true);
    expect(isAfterToday('2027-01-01', '2026-12-31')).toBe(true);
    expect(isAfterToday('2026-12-03', '2026-12-03')).toBe(false);
    expect(isAfterToday('2026-11-30', '2026-12-03')).toBe(false);
  });
});
