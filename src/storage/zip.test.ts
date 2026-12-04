import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { StorageError } from './errors.ts';
import { unzipLimited, zipFiles, type UnzipRules } from './zip.ts';

const text = (value: string) => new TextEncoder().encode(value);

const rules: UnzipRules = {
  maxFiles: 5,
  maxTotalBytes: 1000,
  limitFor: (path) => (path.startsWith('ok/') ? 500 : undefined),
};

function messageOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(StorageError);
    expect((error as StorageError).kind).toBe('invalid-data');
    return (error as StorageError).message;
  }
  return '';
}

describe('zipFiles und unzipLimited', () => {
  it('geben Dateien unverändert zurück', () => {
    const files = {
      'ok/a.txt': text('Hallo'),
      'ok/b.jpg': new Uint8Array([255, 216, 255, 1, 2, 3]),
    };
    const result = unzipLimited(zipFiles(files), rules);
    expect([...result.keys()].sort()).toEqual(['ok/a.txt', 'ok/b.jpg']);
    expect(result.get('ok/a.txt')).toEqual(files['ok/a.txt']);
    expect(result.get('ok/b.jpg')).toEqual(files['ok/b.jpg']);
  });

  it('liest auch viele kleine Dateien (4000 Bilder-Pfade) ohne Überlauf', () => {
    const files = Object.fromEntries(
      Array.from({ length: 4000 }, (_, index) => [
        `ok/${String(index)}`,
        new Uint8Array([index % 256]),
      ]),
    );
    const result = unzipLimited(zipFiles(files), { ...rules, maxFiles: 4001, maxTotalBytes: 1e6 });
    expect(result.size).toBe(4000);
    expect(result.get('ok/3999')).toEqual(new Uint8Array([3999 % 256]));
  });

  it('kommt mit einem leeren ZIP und leeren Dateien zurecht', () => {
    expect(unzipLimited(zipFiles({}), rules).size).toBe(0);
    expect(
      unzipLimited(zipFiles({ 'ok/leer.txt': new Uint8Array() }), rules).get('ok/leer.txt'),
    ).toEqual(new Uint8Array());
  });
});

describe('unzipLimited: Grenzen', () => {
  it('lehnt zu viele Dateien ab', () => {
    const files = Object.fromEntries(
      Array.from({ length: 6 }, (_, i) => [`ok/${String(i)}`, text('x')]),
    );
    expect(messageOf(() => unzipLimited(zipFiles(files), rules))).toContain('zu viele Dateien');
  });

  it('lehnt Dateien mit unerwartetem Namen ab', () => {
    expect(messageOf(() => unzipLimited(zipFiles({ 'virus.exe': text('x') }), rules))).toContain(
      'nicht hingehört',
    );
    expect(messageOf(() => unzipLimited(zipFiles({ '../ok/a': text('x') }), rules))).toContain(
      'nicht hingehört',
    );
  });

  it('lehnt eine zu große Datei ab, auch wenn sie als ZIP winzig ist (ZIP-Bombe)', () => {
    const bomb = zipFiles({ 'ok/bombe.txt': new Uint8Array(50_000_000) });
    expect(bomb.length).toBeLessThan(100_000);
    expect(messageOf(() => unzipLimited(bomb, rules))).toContain('zu große Datei');
  });

  it('lehnt ab, wenn alle Dateien zusammen entpackt zu groß sind', () => {
    const files = Object.fromEntries(
      Array.from({ length: 4 }, (_, i) => [`ok/${String(i)}`, new Uint8Array(400)]),
    );
    expect(messageOf(() => unzipLimited(zipFiles(files), rules))).toContain('entpackt zu groß');
  });

  it('lässt Dateien genau an der Grenze durch', () => {
    expect(
      unzipLimited(zipFiles({ 'ok/a': new Uint8Array(500), 'ok/b': new Uint8Array(500) }), rules)
        .size,
    ).toBe(2);
  });

  it('glaubt der Größenangabe in der Datei nicht', () => {
    const forged = zipSync({ 'ok/a': new Uint8Array(100_000) });
    // Die Angaben zur entpackten Größe im Kopf (lokal und im Verzeichnis) auf 10 Byte fälschen.
    const view = new DataView(forged.buffer, forged.byteOffset, forged.byteLength);
    for (let i = 0; i + 4 < forged.length; i++) {
      if (view.getUint32(i, true) === 0x04034b50) {
        view.setUint32(i + 22, 10, true);
      }
      if (view.getUint32(i, true) === 0x02014b50) {
        view.setUint32(i + 24, 10, true);
      }
    }
    expect(messageOf(() => unzipLimited(forged, rules))).not.toBe('');
  });

  it('meldet Müll und abgeschnittene Dateien als ungültiges Backup', () => {
    expect(messageOf(() => unzipLimited(text('das ist kein zip'), rules))).toContain(
      'kein gültiges Backup',
    );
    const valid = zipFiles({ 'ok/a.txt': text('Hallo Welt, ein etwas längerer Text') });
    // Mitten in den Daten der Datei abgeschnitten.
    expect(messageOf(() => unzipLimited(valid.slice(0, 45), rules))).toContain(
      'kein gültiges Backup',
    );
    // Nur das Inhaltsverzeichnis am Ende fehlt: Alle Dateien sind vollständig da.
    expect(unzipLimited(valid.slice(0, valid.length - 30), rules).size).toBe(1);
  });
});
