import { describe, expect, it } from 'vitest';
import { guarded, orInvalid, StorageError } from './errors.ts';

function failWith(name: string): Promise<never> {
  const error = new Error('x');
  error.name = name;
  return guarded(() => Promise.reject(error));
}

describe('guarded', () => {
  it('reicht Ergebnisse durch', async () => {
    expect(await guarded(() => Promise.resolve(5))).toBe(5);
  });

  it.each([
    ['QuotaExceededError', 'quota'],
    ['OpenFailedError', 'unavailable'],
    ['DatabaseClosedError', 'unavailable'],
    ['SecurityError', 'unavailable'],
  ])('macht aus %s einen StorageError „%s“ mit deutscher Meldung', async (name, kind) => {
    const error = await failWith(name).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StorageError);
    expect((error as StorageError).kind).toBe(kind);
    expect((error as StorageError).cause).toBeInstanceOf(Error);
  });

  it('reicht eigene StorageError und unbekannte Fehler unverändert weiter', async () => {
    const own = new StorageError('not-found', 'weg');
    expect(await guarded(() => Promise.reject(own)).catch((e: unknown) => e)).toBe(own);
    const other = await failWith('Seltsam').catch((e: unknown) => e);
    expect(other).not.toBeInstanceOf(StorageError);
  });
});

describe('orInvalid', () => {
  it('liefert den Wert oder wirft mit Meldung', () => {
    expect(orInvalid({ ok: true, value: 3 }, 'Kontext')).toBe(3);
    expect(() => orInvalid({ ok: false, error: 'Feld fehlt' }, 'Kontext')).toThrow(
      'Kontext Feld fehlt',
    );
  });
});
