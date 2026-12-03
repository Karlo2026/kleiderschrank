import { describe, expect, it } from 'vitest';
import { OUTFIT_WEIGHTS } from './config.ts';
import type {
  Category,
  ColorId,
  Formality,
  Garment,
  Occasion,
  OutfitRequest,
  Temperature,
  Warmth,
  WearEntry,
} from './model.ts';
import { defaultTemperature, suggestOutfits } from './outfits.ts';

const TODAY = '2026-12-03';
const OLD = '2026-01-01T12:00:00.000Z';

const leisure: Occasion = { id: 'o1', name: 'Freizeit', min: 1, max: 3 };
const work: Occasion = { id: 'o2', name: 'Arbeit', min: 2, max: 4 };
const anything: Occasion = { id: 'o3', name: 'Alles', min: 1, max: 5 };

function id(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

interface Spec {
  n: number;
  category: Category;
  colors?: ColorId[];
  formality?: Formality;
  warmth?: Warmth;
  favorite?: boolean;
  createdAt?: string;
}

function garment(spec: Spec): Garment {
  return {
    id: id(spec.n),
    category: spec.category,
    colors: spec.colors ?? ['navy'],
    formality: spec.formality ?? 2,
    warmth: spec.warmth ?? 'medium',
    favorite: spec.favorite ?? false,
    createdAt: spec.createdAt ?? OLD,
  };
}

function entry(date: string, numbers: number[], n = numbers[0] ?? 0): WearEntry {
  return {
    id: `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    date,
    garmentIds: numbers.map(id),
    source: 'manual',
    createdAt: '2026-12-03T12:00:00.000Z',
  };
}

function request(garments: Garment[], overrides: Partial<OutfitRequest> = {}): OutfitRequest {
  return {
    garments,
    wearEntries: [],
    occasion: leisure,
    temperature: 'mild',
    today: TODAY,
    seed: 1,
    ...overrides,
  };
}

/** Ein Schrank mit je `count` Teilen pro Kategorie (Oberteile 1..count, Unterteile 11.., Schuhe 21.., Überzieher 31..). */
function wardrobe(count: number, extra: Partial<Spec> = {}): Garment[] {
  const bases: [Category, number][] = [
    ['top', 0],
    ['bottom', 10],
    ['shoes', 20],
    ['outerwear', 30],
  ];
  return bases.flatMap(([category, base]) =>
    Array.from({ length: count }, (_, index) =>
      garment({ n: base + index + 1, category, ...extra }),
    ),
  );
}

function ids(outfit: { parts: { garment: Garment }[] }): string[] {
  return outfit.parts.map((part) => part.garment.id);
}

/** Der Punktestand des einzigen möglichen Vorschlags. */
function onlyScore(garments: Garment[], overrides: Partial<OutfitRequest> = {}): number {
  const { outfits } = suggestOutfits(request(garments, overrides));
  expect(outfits).toHaveLength(1);
  return outfits[0]?.score ?? Number.NaN;
}

const basic: Spec[] = [
  { n: 1, category: 'top' },
  { n: 11, category: 'bottom' },
  { n: 21, category: 'shoes' },
];

function basicWardrobe(patch: Record<number, Partial<Spec>> = {}): Garment[] {
  return basic.map((spec) => garment({ ...spec, ...patch[spec.n] }));
}

describe('suggestOutfits: Auswahl', () => {
  const garments = wardrobe(5);

  it('liefert drei Vorschläge aus Oberteil, Unterteil, Schuhen und (bei mild) Überzieher', () => {
    const { outfits, problems } = suggestOutfits(request(garments));
    expect(problems).toEqual([]);
    expect(outfits).toHaveLength(3);
    for (const outfit of outfits) {
      expect(outfit.parts.map((part) => part.garment.category)).toEqual([
        'top',
        'bottom',
        'shoes',
        'outerwear',
      ]);
    }
  });

  it('sortiert das beste Outfit nach vorn', () => {
    const { outfits } = suggestOutfits(request(garments));
    const scores = outfits.map((outfit) => outfit.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('lässt jeden weiteren Vorschlag höchstens ein Teil mit den früheren teilen', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { outfits } = suggestOutfits(request(garments, { seed }));
      for (let later = 1; later < outfits.length; later++) {
        for (let earlier = 0; earlier < later; earlier++) {
          const a = ids(outfits[earlier] ?? { parts: [] });
          const b = ids(outfits[later] ?? { parts: [] });
          expect(a.filter((value) => b.includes(value)).length).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('liefert bei gleichem Seed dasselbe, unabhängig von der Reihenfolge der Teile', () => {
    const first = suggestOutfits(request(garments, { seed: 9 }));
    const again = suggestOutfits(request([...garments].reverse(), { seed: 9 }));
    expect(again.outfits.map(ids)).toEqual(first.outfits.map(ids));
    expect(again.outfits.map((outfit) => outfit.score)).toEqual(
      first.outfits.map((outfit) => outfit.score),
    );
  });

  it('entscheidet bei Gleichstand nach dem Seed: ein neuer Seed gibt eine andere Auswahl', () => {
    const base = JSON.stringify(suggestOutfits(request(garments, { seed: 1 })).outfits.map(ids));
    const others = [2, 3, 4, 5, 6].map((seed) =>
      JSON.stringify(suggestOutfits(request(garments, { seed })).outfits.map(ids)),
    );
    expect(others.some((other) => other !== base)).toBe(true);
  });
});

describe('suggestOutfits: harte Filter', () => {
  it('nimmt nur Teile, deren Formalität im Bereich des Anlasses liegt', () => {
    const garments = [
      ...wardrobe(4),
      ...wardrobe(4, { formality: 5 }).map((g) => ({
        ...g,
        id: id(Number(g.id.slice(-12)) + 100),
      })),
    ];
    const { outfits } = suggestOutfits(request(garments, { occasion: leisure }));
    expect(outfits).toHaveLength(3);
    for (const outfit of outfits) {
      for (const part of outfit.parts) {
        expect(part.garment.formality).toBeLessThanOrEqual(3);
      }
    }
  });

  it('lässt bei warm keine warmen Teile und keine Überzieher zu', () => {
    const garments = [
      ...wardrobe(4),
      garment({ n: 50, category: 'top', warmth: 'warm' }),
      garment({ n: 51, category: 'bottom', warmth: 'warm' }),
    ];
    for (let seed = 1; seed <= 10; seed++) {
      const { outfits } = suggestOutfits(request(garments, { temperature: 'warm', seed }));
      for (const outfit of outfits) {
        expect(outfit.parts).toHaveLength(3);
        expect(outfit.parts.every((part) => part.garment.warmth !== 'warm')).toBe(true);
      }
    }
  });

  it('lässt bei kalt keine leichten Teile zu und nimmt einen Überzieher dazu', () => {
    const garments = [
      ...wardrobe(4, { warmth: 'warm' }),
      garment({ n: 60, category: 'top', warmth: 'light' }),
      garment({ n: 61, category: 'outerwear', warmth: 'light' }),
    ];
    for (let seed = 1; seed <= 10; seed++) {
      const { outfits } = suggestOutfits(request(garments, { temperature: 'cold', seed }));
      expect(outfits.length).toBeGreaterThan(0);
      for (const outfit of outfits) {
        expect(outfit.parts.every((part) => part.garment.warmth !== 'light')).toBe(true);
        expect(outfit.parts.at(-1)?.garment.category).toBe('outerwear');
      }
    }
  });

  it('kommt bei mild ohne passenden Überzieher ohne aus', () => {
    const { outfits } = suggestOutfits(
      request(wardrobe(4).filter((g) => g.category !== 'outerwear')),
    );
    expect(outfits).toHaveLength(3);
    expect(outfits.every((outfit) => outfit.parts.length === 3)).toBe(true);
  });
});

describe('suggestOutfits: was fehlt', () => {
  it('sagt, wenn es eine Kategorie noch gar nicht gibt', () => {
    const garments = wardrobe(3).filter((g) => g.category !== 'shoes');
    expect(suggestOutfits(request(garments))).toEqual({
      outfits: [],
      problems: ['Noch keine Schuhe im Schrank.'],
    });
  });

  it('sagt, wenn nichts zum Anlass passt, und nennt alle fehlenden Kategorien', () => {
    const garments = [
      garment({ n: 1, category: 'top', formality: 5 }),
      garment({ n: 11, category: 'bottom', formality: 1 }),
      garment({ n: 21, category: 'shoes' }),
    ];
    expect(suggestOutfits(request(garments, { occasion: work })).problems).toEqual([
      'Keine Oberteile für Arbeit.',
      'Keine Unterteile für Arbeit.',
    ]);
  });

  it('sagt, wenn nur die Temperatur ein Teil ausschließt', () => {
    const garments = [
      garment({ n: 1, category: 'top' }),
      garment({ n: 11, category: 'bottom' }),
      garment({ n: 21, category: 'shoes', warmth: 'warm' }),
    ];
    expect(suggestOutfits(request(garments, { temperature: 'warm' })).problems).toEqual([
      'Keine Schuhe für Freizeit bei warmem Wetter.',
    ]);
    expect(suggestOutfits(request(garments, { temperature: 'warm' })).outfits).toEqual([]);
  });

  it('liefert alles Mögliche, wenn es weniger als drei verschiedene Vorschläge gibt', () => {
    const one = suggestOutfits(request(basicWardrobe()));
    expect(one.outfits).toHaveLength(1);
    expect(one.problems).toEqual([
      'Für Freizeit gibt es mit deinen Teilen nur einen Vorschlag, der sich genug unterscheidet. Mit mehr Teilen werden es mehr.',
    ]);

    const two = suggestOutfits(
      request([
        garment({ n: 1, category: 'top' }),
        garment({ n: 2, category: 'top' }),
        garment({ n: 11, category: 'bottom' }),
        garment({ n: 12, category: 'bottom' }),
        garment({ n: 21, category: 'shoes' }),
      ]),
    );
    expect(two.outfits).toHaveLength(2);
    expect(two.problems[0]).toContain('nur 2 Vorschläge');
  });

  it('meldet nichts, wenn es drei gibt', () => {
    expect(suggestOutfits(request(wardrobe(3))).problems).toEqual([]);
  });

  it('kommt mit einem leeren Schrank zurecht', () => {
    expect(suggestOutfits(request([])).outfits).toEqual([]);
    expect(suggestOutfits(request([])).problems).toHaveLength(3);
  });
});

describe('suggestOutfits: Bewertung', () => {
  const w = OUTFIT_WEIGHTS;
  const never = Math.log(1 + 336);

  it('belohnt wenige bunte Farben und bestraft jede bunte Farbe über zwei', () => {
    const colors = (top: ColorId, bottom: ColorId, shoes: ColorId) =>
      onlyScore(
        basicWardrobe({ 1: { colors: [top] }, 11: { colors: [bottom] }, 21: { colors: [shoes] } }),
      );
    const allNeutral = colors('black', 'white', 'gray');
    const twoColorful = colors('red', 'green', 'black');
    const threeColorful = colors('red', 'green', 'blue');
    expect(twoColorful).toBeCloseTo(allNeutral, 10);
    expect(allNeutral - threeColorful).toBeCloseTo(w.colorHarmony + w.extraColorPenalty, 10);
  });

  it('zählt dieselbe bunte Farbe nur einmal und die Farben aller Teile zusammen', () => {
    const sameRed = onlyScore(
      basicWardrobe({
        1: { colors: ['red', 'green'] },
        11: { colors: ['red'] },
        21: { colors: ['green'] },
      }),
    );
    const neutral = onlyScore(basicWardrobe());
    expect(sameRed).toBeCloseTo(neutral, 10);
  });

  it('belohnt Formalitäten, die höchstens 1 auseinander liegen', () => {
    const close = onlyScore(basicWardrobe({ 11: { formality: 3 } }), { occasion: anything });
    const far = onlyScore(basicWardrobe({ 11: { formality: 4 } }), { occasion: anything });
    expect(close - far).toBeCloseTo(w.coherence, 10);
  });

  it('gibt für Lieblingsteile einen kleinen Bonus', () => {
    const plain = onlyScore(basicWardrobe());
    const favorite = onlyScore(basicWardrobe({ 1: { favorite: true }, 21: { favorite: true } }));
    expect(favorite - plain).toBeCloseTo(2 * w.favorite, 10);
  });

  it('belohnt mit log(1 + Tage) je Teil, für nie getragene seit dem Anlegen', () => {
    expect(onlyScore(basicWardrobe())).toBeCloseTo(
      3 * never * w.forgetting + w.colorHarmony + w.coherence + jitterOf(basicWardrobe()),
      10,
    );
    const worn = [entry('2026-11-13', [1, 11, 21], 1)];
    const lastMonth = onlyScore(basicWardrobe(), { wearEntries: worn });
    expect(onlyScore(basicWardrobe()) - lastMonth).toBeCloseTo(3 * (never - Math.log(1 + 20)), 10);
  });

  it('bestraft dieselbe Kombination der letzten 14 Tage stark – am 15. Tag nicht mehr', () => {
    const inside = onlyScore(basicWardrobe(), { wearEntries: [entry('2026-11-19', [1, 11, 21])] });
    const outside = onlyScore(basicWardrobe(), { wearEntries: [entry('2026-11-18', [1, 11, 21])] });
    const forgetting = 3 * (Math.log(1 + 15) - Math.log(1 + 14)) * w.forgetting;
    expect(outside - inside).toBeCloseTo(w.repeatPenalty + forgetting, 10);
  });

  it('bestraft die Kombination nur, wenn alle drei Teile zusammen getragen wurden', () => {
    const together = onlyScore(basicWardrobe(), {
      wearEntries: [entry('2026-11-25', [1, 11, 21])],
    });
    const apart = onlyScore(basicWardrobe(), {
      wearEntries: [entry('2026-11-25', [1, 11], 1), entry('2026-11-25', [21], 2)],
    });
    expect(apart - together).toBeCloseTo(w.repeatPenalty, 10);
  });

  it('bestraft Teile von gestern und vorgestern leicht, ältere nicht', () => {
    const wornAt = (date: string) =>
      onlyScore(basicWardrobe(), {
        wearEntries: [entry(date, [1], 1), entry(date, [11], 2), entry(date, [21], 3)],
      });
    const yesterday = wornAt('2026-12-02');
    const twoDaysAgo = wornAt('2026-12-01');
    const threeDaysAgo = wornAt('2026-11-30');
    const gain = (from: number, to: number) => 3 * (Math.log(1 + to) - Math.log(1 + from));
    expect(twoDaysAgo - yesterday).toBeCloseTo(gain(1, 2), 10);
    expect(threeDaysAgo - twoDaysAgo).toBeCloseTo(gain(2, 3) + 3 * w.recentWornPenalty, 10);
  });

  it('ignoriert Teile, die es nicht mehr gibt', () => {
    const withGhost = onlyScore(basicWardrobe(), {
      wearEntries: [entry('2026-12-02', [99, 98, 97])],
    });
    expect(withGhost).toBeCloseTo(onlyScore(basicWardrobe()), 10);
  });

  function jitterOf(garments: Garment[]): number {
    // Der Zufallsanteil ist klein und begrenzt: höchstens `jitter` je Teil.
    expect(OUTFIT_WEIGHTS.jitter * garments.length).toBeGreaterThan(0);
    const total = onlyScore(garments) - (3 * never * w.forgetting + w.colorHarmony + w.coherence);
    expect(total).toBeGreaterThanOrEqual(0);
    expect(total).toBeLessThanOrEqual(3 * w.jitter);
    return total;
  }
});

describe('suggestOutfits: lange nicht getragene Teile', () => {
  it('nimmt ein lange ungetragenes Teil deutlich öfter als ein gerade getragenes', () => {
    const tops = [1, 2, 3, 4, 5, 6].map((n) => garment({ n, category: 'top' }));
    const rest = wardrobe(5).filter((g) => g.category !== 'top');
    const garments = [...tops, ...rest];
    // Oberteil 1 war nie dran; die anderen wurden vor Kurzem getragen.
    const entries = [2, 3, 4, 5, 6].map((n) => entry('2026-11-28', [n], n));
    let withForgotten = 0;
    let withRecent = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { outfits } = suggestOutfits(request(garments, { wearEntries: entries, seed }));
      const first = outfits[0];
      withForgotten += first?.parts.some((part) => part.garment.id === id(1)) ? 1 : 0;
      withRecent += first?.parts.some((part) => part.garment.id === id(2)) ? 1 : 0;
    }
    expect(withForgotten).toBe(40);
    expect(withRecent).toBeLessThan(5);
  });

  it('gibt zu jedem Teil mit, wie lange es nicht getragen wurde', () => {
    const entries = [entry('2026-11-23', [1], 1)];
    const { outfits } = suggestOutfits(request(basicWardrobe(), { wearEntries: entries }));
    const parts = outfits[0]?.parts ?? [];
    expect(parts.map((part) => part.summary.daysUnworn)).toEqual([10, 336, 336]);
    expect(parts.map((part) => part.summary.neverWorn)).toEqual([false, true, true]);
  });
});

describe('suggestOutfits: Geschwindigkeit', () => {
  it('bleibt bei 50 Oberteilen, 30 Unterteilen, 15 Schuhen und 10 Überziehern deutlich unter 100 ms', () => {
    const colors: ColorId[] = ['navy', 'red', 'black', 'olive', 'white', 'pink', 'denim'];
    const make = (category: Category, count: number, base: number) =>
      Array.from({ length: count }, (_, index) =>
        garment({
          n: base + index,
          category,
          colors: [
            colors[index % colors.length] ?? 'navy',
            colors[(index * 3 + 1) % colors.length] ?? 'red',
          ],
          formality: ((index % 3) + 1) as Formality,
          favorite: index % 7 === 0,
        }),
      );
    const garments = [
      ...make('top', 50, 1),
      ...make('bottom', 30, 100),
      ...make('shoes', 15, 200),
      ...make('outerwear', 10, 300),
    ];
    const entries = Array.from({ length: 60 }, (_, index) =>
      entry(
        '2026-11-' + String(10 + (index % 20)),
        [1 + (index % 50), 100 + (index % 30), 200 + (index % 15)],
        index + 1,
      ),
    );
    suggestOutfits(request(garments, { wearEntries: entries })); // aufwärmen
    const runs = 5;
    const start = performance.now();
    for (let seed = 1; seed <= runs; seed++) {
      expect(
        suggestOutfits(request(garments, { wearEntries: entries, seed })).outfits,
      ).toHaveLength(3);
    }
    const average = (performance.now() - start) / runs;
    expect(average).toBeLessThan(100);
  });
});

describe('defaultTemperature', () => {
  it('wählt nach Monat: Winter kalt, Sommer warm, dazwischen mild', () => {
    const byMonth = Array.from({ length: 12 }, (_, index) => defaultTemperature(index + 1));
    expect(byMonth).toEqual([
      'cold',
      'cold',
      'mild',
      'mild',
      'mild',
      'warm',
      'warm',
      'warm',
      'mild',
      'mild',
      'cold',
      'cold',
    ] satisfies Temperature[]);
  });
});
