import { describe, expect, it } from 'vitest';
import ndarray from '../build/ndarrayShim.ts';

describe('ndarray-Ersatz', () => {
  it('legt Daten zeilenweise ab und rechnet die Schrittweiten wie ndarray', () => {
    const array = ndarray(new Uint8Array(24), [2, 3, 4]);
    expect(array.shape).toEqual([2, 3, 4]);
    expect(array.stride).toEqual([12, 4, 1]);
    expect(array.data).toHaveLength(24);
  });

  it('liest und schreibt mit set und get (3 Achsen: Höhe, Breite, Kanal)', () => {
    const array = ndarray(new Uint8Array(24), [2, 3, 4]);
    expect(array.set(1, 2, 3, 200)).toBe(200);
    expect(array.get(1, 2, 3)).toBe(200);
    expect(array.data[1 * 12 + 2 * 4 + 3]).toBe(200);
    expect(array.get(0, 0, 0)).toBe(0);
  });

  it('kennt auch 1, 2 und 4 Achsen und mehr', () => {
    const one = ndarray(new Float32Array(5), [5]);
    one.set(3, 1.5);
    expect(one.get(3)).toBe(1.5);

    const two = ndarray(new Uint8Array(6), [2, 3]);
    two.set(1, 2, 9);
    expect(two.data[5]).toBe(9);
    expect(two.get(1, 2)).toBe(9);

    const four = ndarray(new Float32Array(1 * 3 * 2 * 2), [1, 3, 2, 2]);
    four.set(0, 2, 1, 1, 0.25);
    expect(four.data[11]).toBe(0.25);
    expect(four.get(0, 2, 1, 1)).toBe(0.25);

    const five = ndarray(new Uint8Array(32), [2, 2, 2, 2, 2]);
    five.set(1, 0, 1, 0, 1, 7);
    expect(five.get(1, 0, 1, 0, 1)).toBe(7);
    expect(five.data[16 + 4 + 1]).toBe(7);
  });

  it('teilt die Daten mit dem Zahlenfeld, das man übergibt', () => {
    const data = new Uint8Array([1, 2, 3, 4]);
    const array = ndarray(data, [2, 2]);
    array.set(0, 1, 99);
    expect(data[1]).toBe(99);
    expect(array.data).toBe(data);
  });
});
