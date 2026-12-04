export type SaveResult = 'shared' | 'downloaded' | 'cancelled';

/**
 * Gibt eine Datei aus: über das Teilen-Menü des Geräts (z. B. „In Dateien sichern“), sonst als
 * Download. Muss direkt aus einem Fingertipp aufgerufen werden, sonst verweigert Safari das Teilen.
 */
export async function saveFile(blob: Blob, name: string): Promise<SaveResult> {
  const file = new File([blob], name, { type: blob.type });
  if ('canShare' in navigator && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'cancelled';
      }
      // Teilen klappt nicht: dann als Download.
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 30_000);
  return 'downloaded';
}
