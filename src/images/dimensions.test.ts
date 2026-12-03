import { describe, expect, it } from 'vitest';
import { fitWithin } from './dimensions.ts';

describe('fitWithin', () => {
  it('verkleinert Querformat und Hochformat auf die längere Kante', () => {
    expect(fitWithin(8000, 6000, 1200)).toEqual({ width: 1200, height: 900 });
    expect(fitWithin(6000, 8000, 1200)).toEqual({ width: 900, height: 1200 });
  });

  it('verkleinert ein 48-Megapixel-Foto', () => {
    expect(fitWithin(8064, 6048, 1200)).toEqual({ width: 1200, height: 900 });
  });

  it('vergrößert kleine Bilder nicht', () => {
    expect(fitWithin(300, 200, 1200)).toEqual({ width: 300, height: 200 });
  });

  it('lässt nie eine Kante auf 0 fallen', () => {
    expect(fitWithin(10000, 3, 400)).toEqual({ width: 400, height: 1 });
  });
});
