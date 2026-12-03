import { describe, expect, it } from 'vitest';
import type { Garment, WearEntry } from './model.ts';
import { summarizeWear } from './wear.ts';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const GONE = '00000000-0000-4000-8000-0000000000ff';

function garment(id: string, createdAt = '2026-11-01T12:00:00.000Z'): Garment {
  return {
    id,
    category: 'top',
    colors: ['navy'],
    formality: 2,
    warmth: 'medium',
    favorite: false,
    createdAt,
  };
}

function entry(date: string, garmentIds: string[], n: number): WearEntry {
  return {
    id: `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    date,
    garmentIds,
    source: 'manual',
    createdAt: '2026-12-03T12:00:00.000Z',
  };
}

describe('summarizeWear', () => {
  it('zählt für nie getragene Teile die Tage seit dem Anlegen', () => {
    const summary = summarizeWear([garment(A)], [], '2026-12-03').get(A);
    expect(summary).toEqual({ lastWorn: undefined, count: 0, daysUnworn: 32, neverWorn: true });
  });

  it('nimmt das letzte Tragen, die Anzahl und die Tage ungetragen aus den Einträgen', () => {
    const entries = [
      entry('2026-11-20', [A, B], 1),
      entry('2026-12-01', [A], 2),
      entry('2026-11-25', [A], 3),
    ];
    const summaries = summarizeWear([garment(A), garment(B)], entries, '2026-12-03');
    expect(summaries.get(A)).toEqual({
      lastWorn: '2026-12-01',
      count: 3,
      daysUnworn: 2,
      neverWorn: false,
    });
    expect(summaries.get(B)).toEqual({
      lastWorn: '2026-11-20',
      count: 1,
      daysUnworn: 13,
      neverWorn: false,
    });
  });

  it('zählt mehrere Einträge am selben Tag einzeln und kennt „heute getragen“', () => {
    const entries = [entry('2026-12-03', [A], 1), entry('2026-12-03', [A], 2)];
    const summary = summarizeWear([garment(A)], entries, '2026-12-03').get(A);
    expect(summary).toMatchObject({ count: 2, daysUnworn: 0 });
  });

  it('ignoriert Teile, die es nicht mehr gibt, und rechnet nie negativ', () => {
    const entries = [entry('2026-12-01', [GONE], 1), entry('2026-12-09', [A], 2)];
    const summaries = summarizeWear([garment(A)], entries, '2026-12-03');
    expect([...summaries.keys()]).toEqual([A]);
    expect(summaries.get(A)?.daysUnworn).toBe(0);
  });
});
