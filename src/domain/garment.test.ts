import { describe, expect, it } from 'vitest';
import { garmentTitle, garmentToInput } from './garment.ts';
import type { Garment } from './model.ts';

const garment: Garment = {
  id: '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
  category: 'top',
  colors: ['navy'],
  formality: 2,
  warmth: 'medium',
  favorite: true,
  createdAt: '2026-12-03T12:00:00.000Z',
};

describe('garmentToInput', () => {
  it('lässt Kennung und Erstellzeitpunkt weg und behält alles andere', () => {
    expect(garmentToInput({ ...garment, name: 'Hemd', notes: 'weich' })).toEqual({
      category: 'top',
      colors: ['navy'],
      formality: 2,
      warmth: 'medium',
      favorite: true,
      name: 'Hemd',
      notes: 'weich',
    });
  });

  it('erfindet keine fehlenden Felder', () => {
    expect(garmentToInput(garment)).not.toHaveProperty('name');
  });
});

describe('garmentTitle', () => {
  it('nimmt den Namen, wenn es einen gibt', () => {
    expect(garmentTitle({ ...garment, name: 'Lieblingshemd' })).toBe('Lieblingshemd');
  });

  it('beschreibt sonst Kategorie und Farben', () => {
    expect(garmentTitle(garment)).toBe('Oberteil, Navy');
    expect(garmentTitle({ ...garment, category: 'shoes', colors: ['black', 'white'] })).toBe(
      'Schuhe, Schwarz und Weiß',
    );
    expect(garmentTitle({ ...garment, colors: ['red', 'green', 'blue'] })).toBe(
      'Oberteil, Rot, Grün und Blau',
    );
  });
});
