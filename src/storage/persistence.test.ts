import { afterEach, describe, expect, it, vi } from 'vitest';
import { getStorageUsage, requestPersistentStorage } from './persistence.ts';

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

describe('getStorageUsage', () => {
  it('gibt belegten und verfügbaren Platz zurück', async () => {
    vi.stubGlobal('navigator', {
      storage: { estimate: () => Promise.resolve({ usage: 1000, quota: 50000 }) },
    });
    expect(await getStorageUsage()).toEqual({ usage: 1000, quota: 50000 });
  });

  it('gibt nichts zurück, wenn der Browser es nicht kann oder nicht verrät', async () => {
    vi.stubGlobal('navigator', {});
    expect(await getStorageUsage()).toBeUndefined();
    vi.stubGlobal('navigator', { storage: { estimate: () => Promise.resolve({}) } });
    expect(await getStorageUsage()).toBeUndefined();
    vi.stubGlobal('navigator', { storage: { estimate: () => Promise.reject(new Error('x')) } });
    expect(await getStorageUsage()).toBeUndefined();
    vi.stubGlobal('navigator', undefined);
    expect(await getStorageUsage()).toBeUndefined();
  });
});
