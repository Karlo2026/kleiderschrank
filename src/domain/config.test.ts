import { describe, expect, it } from 'vitest';
import {
  CATEGORIES,
  CATEGORY_BY_ID,
  COLOR_BY_ID,
  COLORS,
  DEFAULT_FORMALITY,
  DEFAULT_OCCASIONS,
  FORMALITY_LABELS,
  FORMALITY_LEVELS,
  TEMPERATURE_BY_ID,
  TEMPERATURE_BY_MONTH,
  TEMPERATURES,
  WARMTH_BY_ID,
  WARMTH_LEVELS,
  WEAR_SOURCE_LABELS,
  WEAR_SOURCES,
} from './config.ts';

function hasDuplicates(values: readonly (string | number)[]): boolean {
  return new Set(values).size !== values.length;
}

describe('config', () => {
  it('hat vier Kategorien mit eindeutigen Kennungen', () => {
    expect(CATEGORIES.map((category) => category.id)).toEqual([
      'top',
      'bottom',
      'shoes',
      'outerwear',
    ]);
  });

  it('hat eindeutige Farben, Wärmestufen und Quellen', () => {
    expect(hasDuplicates(COLORS.map((color) => color.id))).toBe(false);
    expect(hasDuplicates(COLORS.map((color) => color.hex))).toBe(false);
    expect(hasDuplicates(WARMTH_LEVELS.map((level) => level.id))).toBe(false);
    expect(hasDuplicates(WEAR_SOURCES)).toBe(false);
  });

  it('kennzeichnet genau die vorgegebenen Farben als neutral', () => {
    const neutral = COLORS.filter((color) => color.neutral).map((color) => color.id);
    expect(neutral).toEqual(['black', 'white', 'gray', 'navy', 'beige', 'brown', 'denim']);
    expect(COLORS.length - neutral.length).toBeGreaterThanOrEqual(10);
  });

  it('hat Farben mit gültigem Farbwert', () => {
    for (const color of COLORS) {
      expect(color.hex).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('hat eine Vorgabe-Formalität innerhalb der Stufen', () => {
    expect(FORMALITY_LEVELS).toEqual([1, 2, 3, 4, 5]);
    expect(FORMALITY_LEVELS).toContain(DEFAULT_FORMALITY);
  });

  it('hat für jede Formalitätsstufe eine Beschreibung', () => {
    for (const level of FORMALITY_LEVELS) {
      expect(FORMALITY_LABELS[level]).not.toBe('');
    }
  });

  it('findet Einträge über ihre Kennung', () => {
    expect(CATEGORY_BY_ID.shoes.label).toBe('Schuhe');
    expect(COLOR_BY_ID.denim.neutral).toBe(true);
    expect(WARMTH_BY_ID.warm.label).toBe('Warm');
    expect(Object.keys(COLOR_BY_ID)).toHaveLength(COLORS.length);
  });

  it('hat Vorgabe-Anlässe mit gültigem Bereich', () => {
    expect(DEFAULT_OCCASIONS.map((occasion) => occasion.name)).toEqual([
      'Freizeit',
      'Arbeit',
      'Feiern',
    ]);
    for (const occasion of DEFAULT_OCCASIONS) {
      expect(FORMALITY_LEVELS).toContain(occasion.min);
      expect(FORMALITY_LEVELS).toContain(occasion.max);
      expect(occasion.min).toBeLessThanOrEqual(occasion.max);
    }
  });

  it('ordnet jedem Monat eine bekannte Temperatur zu', () => {
    expect(TEMPERATURE_BY_MONTH).toHaveLength(12);
    const ids = TEMPERATURES.map((temperature) => temperature.id);
    for (const temperature of TEMPERATURE_BY_MONTH) {
      expect(ids).toContain(temperature);
    }
    expect(TEMPERATURE_BY_ID.cold.label).toBe('Kalt');
  });

  it('hat für jede Quelle eines Eintrags eine Bezeichnung', () => {
    for (const source of WEAR_SOURCES) {
      expect(WEAR_SOURCE_LABELS[source]).not.toBe('');
    }
  });
});
