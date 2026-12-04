import { useRef, useState } from 'react';
import { readClipboardImage } from '../images/clipboard.ts';
import { errorMessage } from './errorMessage.ts';

interface PhotoPickerProps {
  /** Eine Bilddatei wurde gewählt, aufgenommen oder eingefügt. Verarbeitet wird sie von der Form. */
  onFile: (file: Blob) => void;
  disabled: boolean;
}

/** Foto aufnehmen, aus der Mediathek wählen oder aus der Zwischenablage einfügen. */
export function PhotoPicker({ onFile, disabled }: PhotoPickerProps) {
  const [error, setError] = useState<string>();
  const cameraInput = useRef<HTMLInputElement>(null);
  const libraryInput = useRef<HTMLInputElement>(null);

  function fromInput(input: HTMLInputElement | null) {
    const file = input?.files?.[0];
    if (input) {
      input.value = '';
    }
    if (file) {
      setError(undefined);
      onFile(file);
    }
  }

  async function fromClipboard() {
    setError(undefined);
    try {
      onFile(await readClipboardImage());
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <div className="photo-picker">
      <div className="photo-picker__buttons">
        <button
          type="button"
          className="button"
          disabled={disabled}
          onClick={() => cameraInput.current?.click()}
        >
          Foto aufnehmen
        </button>
        <button
          type="button"
          className="button"
          disabled={disabled}
          onClick={() => libraryInput.current?.click()}
        >
          Mediathek
        </button>
        <button
          type="button"
          className="button"
          disabled={disabled}
          onClick={() => void fromClipboard()}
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
      {error !== undefined && (
        <p className="note note--error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
