import { describe, expect, it } from 'vitest';
import { createRandom } from './random.ts';

describe('createRandom', () => {
  it('liefert bei gleichem Seed dieselbe Folge', () => {
    const a = createRandom(42);
    const b = createRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('liefert bei anderem Seed eine andere Folge', () => {
    expect(createRandom(1)()).not.toBe(createRandom(2)());
  });

  it('bleibt zwischen 0 (einschließlich) und 1 (ausgeschlossen) und verteilt sich', () => {
    const next = createRandom(7);
    const values = Array.from({ length: 2000 }, () => next());
    expect(values.every((value) => value >= 0 && value < 1)).toBe(true);
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    expect(mean).toBeGreaterThan(0.45);
    expect(mean).toBeLessThan(0.55);
  });
});
