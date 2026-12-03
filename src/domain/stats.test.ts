import { describe, expect, it } from 'vitest';
import type { Category, Garment, WearEntry } from './model.ts';
import { garmentStats } from './stats.ts';

const TODAY = '2026-12-03';

function id(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

function garment(
  n: number,
  category: Category = 'top',
  createdAt = '2026-10-01T12:00:00.000Z',
): Garment {
  return {
    id: id(n),
    category,
    colors: ['navy'],
    formality: 2,
    warmth: 'medium',
    favorite: false,
    createdAt,
  };
}

function entry(date: string, numbers: number[], n: number): WearEntry {
  return {
    id: `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    date,
    garmentIds: numbers.map(id),
    source: 'manual',
    createdAt: '2026-12-03T12:00:00.000Z',
  };
}

describe('garmentStats', () => {
  const garments = [
    garment(1),
    garment(2),
    garment(3),
    garment(4, 'shoes'),
    garment(5, 'top', '2026-11-20T12:00:00.000Z'),
  ];
  const entries = [
    entry('2026-11-30', [1, 4], 1),
    entry('2026-11-10', [2], 2),
    entry('2026-12-02', [1], 3),
    entry('2026-12-02', [1], 4),
  ];

  it('stellt nie getragene Teile ganz nach oben, die am längsten ungetragenen zuerst', () => {
    const order = garmentStats(garments, entries, TODAY).map((stat) => stat.garment.id);
    // Nie getragen: 3 (seit 1.10.) vor 5 (seit 20.11.); dann 2 (23 Tage), 4 (3 Tage), 1 (1 Tag).
    expect(order).toEqual([id(3), id(5), id(2), id(4), id(1)]);
  });

  it('gibt je Teil Anzahl, letztes Tragen und Tage ungetragen passend zu den Einträgen an', () => {
    const stats = new Map(
      garmentStats(garments, entries, TODAY).map((stat) => [stat.garment.id, stat.summary]),
    );
    expect(stats.get(id(1))).toEqual({
      lastWorn: '2026-12-02',
      count: 3,
      daysUnworn: 1,
      neverWorn: false,
    });
    expect(stats.get(id(2))).toEqual({
      lastWorn: '2026-11-10',
      count: 1,
      daysUnworn: 23,
      neverWorn: false,
    });
    expect(stats.get(id(3))).toMatchObject({ count: 0, neverWorn: true, daysUnworn: 63 });
    expect(stats.get(id(5))).toMatchObject({ count: 0, neverWorn: true, daysUnworn: 13 });
    const total = [...stats.values()].reduce((sum, summary) => sum + summary.count, 0);
    expect(total).toBe(entries.reduce((sum, item) => sum + item.garmentIds.length, 0));
  });

  it('filtert nach Kategorie und behält die Reihenfolge', () => {
    expect(garmentStats(garments, entries, TODAY, 'shoes').map((stat) => stat.garment.id)).toEqual([
      id(4),
    ]);
    expect(garmentStats(garments, entries, TODAY, 'top').map((stat) => stat.garment.id)).toEqual([
      id(3),
      id(5),
      id(2),
      id(1),
    ]);
    expect(garmentStats(garments, entries, TODAY, 'outerwear')).toEqual([]);
  });

  it('ignoriert Einträge mit gelöschten Teilen', () => {
    const withGhost = [...entries, entry('2026-12-01', [99, 1], 5)];
    const stats = garmentStats(garments, withGhost, TODAY);
    expect(stats).toHaveLength(5);
    expect(stats.find((stat) => stat.garment.id === id(1))?.summary.count).toBe(4);
  });

  it('ordnet bei Gleichstand das ältere Teil zuerst und ist bei leerem Schrank leer', () => {
    const twins = [
      garment(7, 'top', '2026-11-01T12:00:00.000Z'),
      garment(6, 'top', '2026-11-01T12:00:00.000Z'),
    ];
    expect(garmentStats(twins, [], TODAY).map((stat) => stat.garment.id)).toEqual([id(6), id(7)]);
    expect(garmentStats([], entries, TODAY)).toEqual([]);
  });
});
