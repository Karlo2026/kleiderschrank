import { describe, expect, it } from 'vitest';
import {
  deltaE2000,
  detectColors,
  nearestPaletteColor,
  rgbToLab,
  selectSuggestions,
} from './color-detection.ts';
import { COLORS } from './config.ts';
import type { ColorId, Pixels } from './model.ts';

type Rgba = readonly [number, number, number, number];

function hex(value: string, alpha = 255): Rgba {
  const number = Number.parseInt(value.slice(1), 16);
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255, alpha];
}

/** Ein Bild aus einer Funktion, die für jedes Pixel (x, y) eine Farbe liefert. */
function image(width: number, height: number, color: (x: number, y: number) => Rgba): Pixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data.set(color(x, y), (y * width + x) * 4);
    }
  }
  return { data, width, height };
}

const NAVY = hex('#1f2f54');
const WHITE = hex('#f4f4f1');
const NONE: Rgba = [255, 0, 255, 0];

describe('rgbToLab', () => {
  it('rechnet Schwarz, Weiß und Rot richtig um (sRGB, D65)', () => {
    const [blackL] = rgbToLab(0, 0, 0);
    const [whiteL, whiteA, whiteB] = rgbToLab(255, 255, 255);
    const [redL, redA, redB] = rgbToLab(255, 0, 0);
    expect(blackL).toBeCloseTo(0, 3);
    expect([whiteL, whiteA, whiteB]).toEqual([
      expect.closeTo(100, 2),
      expect.closeTo(0, 2),
      expect.closeTo(0, 2),
    ]);
    expect(redL).toBeCloseTo(53.24, 1);
    expect(redA).toBeCloseTo(80.09, 1);
    expect(redB).toBeCloseTo(67.2, 1);
  });
});

describe('deltaE2000', () => {
  // Prüfwerte aus Sharma, Wu, Dalal: „The CIEDE2000 Color-Difference Formula“ (2005).
  it.each([
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
    [[50, 2.5, 0], [50, 0, -2.5], 4.3065],
    [[50, 2.5, 0], [73, 25, -18], 27.1492],
    [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
    [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
  ] as const)('liefert für %j und %j den Abstand %f', (first, second, expected) => {
    expect(deltaE2000(first, second)).toBeCloseTo(expected, 3);
    expect(deltaE2000(second, first)).toBeCloseTo(expected, 3);
  });

  it('ist für gleiche Farben 0', () => {
    expect(deltaE2000([40, 10, -20], [40, 10, -20])).toBe(0);
  });
});

describe('nearestPaletteColor', () => {
  it('ordnet jeden Farbwert der Palette sich selbst zu', () => {
    for (const color of COLORS) {
      expect(
        nearestPaletteColor(rgbToLab(...(hex(color.hex).slice(0, 3) as [number, number, number]))),
      ).toBe(color.id);
    }
  });

  it.each<[string, string, ColorId]>([
    ['Jeans, ausgewaschen', '#4f6f9c', 'denim'],
    ['Jeans, dunkel', '#3b5b88', 'denim'],
    ['Navy', '#1b2848', 'navy'],
    ['Schwarz im Foto', '#1c1c1e', 'black'],
    ['Schwarz, leicht heller', '#2b2b2b', 'black'],
    ['Weiß im Schatten', '#e6e6e2', 'white'],
    ['Weiß im Foto', '#f2f2f0', 'white'],
    ['Beige', '#d4c3a0', 'beige'],
    ['Beige, dunkler', '#c9b48e', 'beige'],
    ['Braun', '#5f4130', 'brown'],
    ['Grau', '#8e9196', 'gray'],
    ['Rot', '#b8322c', 'red'],
    ['Bordeaux', '#6a2236', 'burgundy'],
    ['Oliv', '#6c7034', 'olive'],
    ['Hellblau', '#9cc0e6', 'lightblue'],
  ])('trifft bei %s (%s) die Farbe „%s“', (_name, color, expected) => {
    expect(
      nearestPaletteColor(rgbToLab(...(hex(color).slice(0, 3) as [number, number, number]))),
    ).toBe(expected);
  });
});

describe('detectColors', () => {
  it('erkennt ein einfarbiges Navy mit etwa 100 %', () => {
    const result = detectColors(
      image(100, 100, () => NAVY),
      'cutout',
    );
    expect(result).toEqual([{ colorId: 'navy', share: 1 }]);
  });

  it('erkennt 70 % Navy und 30 % Weiß mit den richtigen Anteilen', () => {
    const result = detectColors(
      image(100, 100, (x) => (x < 70 ? NAVY : WHITE)),
      'cutout',
    );
    expect(result.map((entry) => entry.colorId)).toEqual(['navy', 'white']);
    expect(result[0]?.share).toBeCloseTo(0.7, 2);
    expect(result[1]?.share).toBeCloseTo(0.3, 2);
  });

  it('ignoriert einen transparenten Hintergrund, welche Farbe er auch hat', () => {
    const withBackground = image(100, 100, (x, y) =>
      x >= 25 && x < 75 && y >= 25 && y < 75 ? NAVY : NONE,
    );
    expect(detectColors(withBackground, 'cutout')).toEqual([{ colorId: 'navy', share: 1 }]);
    const sameButWhite = image(100, 100, (x, y) =>
      x >= 25 && x < 75 && y >= 25 && y < 75 ? NAVY : [255, 255, 255, 0],
    );
    expect(detectColors(sameButWhite, 'cutout')).toEqual(detectColors(withBackground, 'cutout'));
  });

  it('zählt Pixel ab Alpha 128 mit und darunter nicht', () => {
    expect(
      detectColors(
        image(10, 10, () => hex('#1f2f54', 127)),
        'cutout',
      ),
    ).toEqual([]);
    expect(
      detectColors(
        image(10, 10, () => hex('#1f2f54', 128)),
        'cutout',
      ),
    ).toEqual([{ colorId: 'navy', share: 1 }]);
  });

  it('gibt bei vollständig durchsichtigem oder leerem Bild nichts zurück', () => {
    expect(
      detectColors(
        image(20, 20, () => NONE),
        'cutout',
      ),
    ).toEqual([]);
    expect(detectColors({ data: new Uint8ClampedArray(), width: 0, height: 0 }, 'whole')).toEqual(
      [],
    );
  });

  it('zählt ohne Freistellung nur die Mitte des Bildes', () => {
    // Weißer Rand, Navy in der Mitte (die mittleren 60 % von Breite und Höhe).
    const framed = image(100, 100, (x, y) =>
      x >= 20 && x < 80 && y >= 20 && y < 80 ? NAVY : WHITE,
    );
    expect(detectColors(framed, 'whole')).toEqual([{ colorId: 'navy', share: 1 }]);
    const cutout = detectColors(framed, 'cutout');
    expect(cutout[0]?.colorId).toBe('white');
    expect(cutout.map((entry) => entry.colorId).sort()).toEqual(['navy', 'white']);
  });

  it('lässt Farben unter der Schwelle weg', () => {
    const result = detectColors(
      image(100, 100, (x) => (x < 92 ? NAVY : WHITE)),
      'cutout',
    );
    expect(result.map((entry) => entry.colorId)).toEqual(['navy']);
    expect(result[0]?.share).toBeCloseTo(0.92, 2);
  });

  it('liefert höchstens drei Farben, die größte zuerst', () => {
    const colors = [hex('#1f2f54'), hex('#b8322c'), hex('#f4f4f1'), hex('#1c1c1e')];
    const result = detectColors(
      image(100, 100, (x) => colors[Math.floor(x / 25)] ?? NAVY),
      'cutout',
    );
    expect(result).toHaveLength(3);
    const shares = result.map((entry) => entry.share);
    expect(shares).toEqual([...shares].sort((a, b) => b - a));
  });

  it('fasst mehrere Hauptfarben zusammen, die zur selben Palettenfarbe gehören', () => {
    // Drei leicht verschiedene Navy-Töne und ein Weiß: Navy zählt dreifach, aber nur einmal.
    const tones = [hex('#1f2f54'), hex('#22335a'), hex('#1b2b4e'), hex('#f4f4f1')];
    const result = detectColors(
      image(100, 100, (x) => tones[Math.floor(x / 25)] ?? NAVY),
      'cutout',
    );
    expect(result.map((entry) => entry.colorId)).toEqual(['navy', 'white']);
    expect(result[0]?.share).toBeCloseTo(0.75, 2);
  });

  it('kommt mit sehr wenigen Pixeln zurecht', () => {
    expect(
      detectColors(
        image(1, 1, () => NAVY),
        'cutout',
      ),
    ).toEqual([{ colorId: 'navy', share: 1 }]);
    const two = detectColors(
      image(2, 1, (x) => (x === 0 ? NAVY : WHITE)),
      'cutout',
    );
    expect(two.map((entry) => entry.colorId).sort()).toEqual(['navy', 'white']);
  });

  it('liefert für dieselbe Eingabe immer dasselbe', () => {
    const noisy = image(60, 60, (x, y) => [
      (x * 37 + y * 11) % 256,
      (x * 5 + y * 91) % 256,
      (x * y) % 256,
      255,
    ]);
    expect(detectColors(noisy, 'cutout')).toEqual(detectColors(noisy, 'cutout'));
    expect(detectColors(noisy, 'whole')).toEqual(detectColors(noisy, 'whole'));
  });

  it('braucht für 100 × 100 Pixel deutlich unter 50 ms', () => {
    const noisy = image(100, 100, (x, y) => [
      (x * 37 + y * 11) % 256,
      (x * 5 + y * 91) % 256,
      (x * y) % 256,
      255,
    ]);
    detectColors(noisy, 'cutout'); // aufwärmen
    const runs = 10;
    const start = performance.now();
    for (let run = 0; run < runs; run++) {
      detectColors(noisy, 'cutout');
    }
    expect((performance.now() - start) / runs).toBeLessThan(50);
  });
});

describe('selectSuggestions', () => {
  const ranked = [
    { colorId: 'navy', share: 0.5 },
    { colorId: 'white', share: 0.3 },
    { colorId: 'red', share: 0.12 },
    { colorId: 'olive', share: 0.08 },
  ] as const;

  it('nimmt nur Anteile ab der Schwelle', () => {
    expect(selectSuggestions(ranked, 0.15).map((entry) => entry.colorId)).toEqual([
      'navy',
      'white',
    ]);
    expect(selectSuggestions(ranked, 0.1).map((entry) => entry.colorId)).toEqual([
      'navy',
      'white',
      'red',
    ]);
  });

  it('nimmt höchstens drei', () => {
    expect(selectSuggestions(ranked, 0).map((entry) => entry.colorId)).toEqual([
      'navy',
      'white',
      'red',
    ]);
  });

  it('nimmt die größte, wenn keine die Schwelle erreicht, und nichts bei leerer Liste', () => {
    expect(selectSuggestions(ranked, 0.9)).toEqual([{ colorId: 'navy', share: 0.5 }]);
    expect(selectSuggestions([], 0.15)).toEqual([]);
  });
});
