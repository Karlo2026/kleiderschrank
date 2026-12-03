import { useRef, useState } from 'react';
import type { GarmentImages } from '../domain/model.ts';
import { readClipboardImage } from '../images/clipboard.ts';
import { processImageFile } from '../images/process.ts';
import { errorMessage } from './errorMessage.ts';

/** Foto aufnehmen, aus der Mediathek wählen oder aus der Zwischenablage einfügen. */
interface PhotoPickerProps {
  onImages: (images: GarmentImages) => void;
  /** Meldet, ob gerade ein Foto verarbeitet wird (dann sollte noch nicht gespeichert werden). */
  onBusyChange: (busy: boolean) => void;
}

export function PhotoPicker({ onImages, onBusyChange }: PhotoPickerProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const cameraInput = useRef<HTMLInputElement>(null);
  const libraryInput = useRef<HTMLInputElement>(null);

  async function handle(read: () => Promise<Blob | undefined>) {
    setBusy(true);
    onBusyChange(true);
    setError(undefined);
    try {
      const file = await read();
      if (file) {
        onImages(await processImageFile(file));
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }

  function fromInput(input: HTMLInputElement | null) {
    void handle(() => {
      const file = input?.files?.[0];
      if (input) {
        input.value = '';
      }
      return Promise.resolve(file);
    });
  }

  return (
    <div className="photo-picker">
      <div className="photo-picker__buttons">
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => cameraInput.current?.click()}
        >
          Foto aufnehmen
        </button>
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => libraryInput.current?.click()}
        >
          Mediathek
        </button>
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => void handle(readClipboardImage)}
        >
          Einfügen
        </button>
      </div>
      <input
        ref={cameraInput}
        className="visually-hidden"
        type="file"
        accept="image/*"
        capture="environment"
        tabIndex={-1}
        onChange={() => {
          fromInput(cameraInput.current);
        }}
      />
      <input
        ref={libraryInput}
        className="visually-hidden"
        type="file"
        accept="image/*"
        tabIndex={-1}
        onChange={() => {
          fromInput(libraryInput.current);
        }}
      />
      {busy && <p className="note">Das Foto wird verarbeitet …</p>}
      {error !== undefined && (
        <p className="note note--error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
