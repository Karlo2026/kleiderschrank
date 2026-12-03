import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestPersistentStorage } from './persistence.ts';

function stubStorage(storage: {
  persisted: () => Promise<boolean>;
  persist: () => Promise<boolean>;
}) {
  vi.stubGlobal('navigator', { storage });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('requestPersistentStorage', () => {
  it('meldet „persistent“, wenn der Speicher schon dauerhaft ist, ohne neu zu fragen', async () => {
    const persist = vi.fn(() => Promise.resolve(false));
    stubStorage({ persisted: () => Promise.resolve(true), persist });
    expect(await requestPersistentStorage()).toBe('persistent');
    expect(persist).not.toHaveBeenCalled();
  });

  it('fragt nach und meldet die Entscheidung des Browsers', async () => {
    stubStorage({ persisted: () => Promise.resolve(false), persist: () => Promise.resolve(true) });
    expect(await requestPersistentStorage()).toBe('persistent');
    stubStorage({ persisted: () => Promise.resolve(false), persist: () => Promise.resolve(false) });
    expect(await requestPersistentStorage()).toBe('not-persistent');
  });

  it('meldet „not-persistent“, wenn die Anfrage scheitert', async () => {
    stubStorage({
      persisted: () => Promise.resolve(false),
      persist: () => Promise.reject(new Error('nein')),
    });
    expect(await requestPersistentStorage()).toBe('not-persistent');
  });

  it('meldet „unsupported“ ohne Speicher-Schnittstelle', async () => {
    vi.stubGlobal('navigator', {});
    expect(await requestPersistentStorage()).toBe('unsupported');
    vi.stubGlobal('navigator', undefined);
    expect(await requestPersistentStorage()).toBe('unsupported');
  });
});
