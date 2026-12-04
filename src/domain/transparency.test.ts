import { describe, expect, it } from 'vitest';
import type { Pixels } from './model.ts';
import { hasTransparentBackground } from './transparency.ts';

function withAlpha(total: number, transparent: number): Pixels {
  const data = new Uint8ClampedArray(total * 4).fill(255);
  for (let index = 0; index < transparent; index++) {
    data[index * 4 + 3] = 0;
  }
  return { data, width: total, height: 1 };
}

describe('hasTransparentBackground', () => {
  it('erkennt ein freigestelltes Bild', () => {
    expect(hasTransparentBackground(withAlpha(100, 40))).toBe(true);
  });

  it('hält ein deckendes Foto (JPEG) für nicht freigestellt', () => {
    expect(hasTransparentBackground(withAlpha(100, 0))).toBe(false);
  });

  it('ignoriert ein paar durchsichtige Randpixel unter der Schwelle (2 %)', () => {
    expect(hasTransparentBackground(withAlpha(1000, 19))).toBe(false);
    expect(hasTransparentBackground(withAlpha(1000, 20))).toBe(true);
  });

  it('zählt auch halb durchsichtige Pixel mit und kommt mit leerem Bild zurecht', () => {
    const half = new Uint8ClampedArray(40).fill(255);
    for (let index = 3; index < 40; index += 4) {
      half[index] = 200;
    }
    expect(hasTransparentBackground({ data: half, width: 10, height: 1 })).toBe(true);
    expect(hasTransparentBackground({ data: new Uint8ClampedArray(), width: 0, height: 0 })).toBe(
      false,
    );
  });
});
