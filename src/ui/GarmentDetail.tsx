import { useEffect, useState } from 'react';
import { CATEGORY_BY_ID, FORMALITY_LABELS, WARMTH_BY_ID } from '../domain/config.ts';
import { garmentTitle, garmentToInput } from '../domain/garment.ts';
import type { Garment } from '../domain/model.ts';
import { deleteGarment, updateGarment } from '../storage/garments.ts';
import { getGarmentImages } from '../storage/images.ts';
import { ColorDots } from './ColorDots.tsx';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { errorMessage } from './errorMessage.ts';
import { StarIcon } from './icons.tsx';
import { useObjectUrl } from './useObjectUrl.ts';

interface GarmentDetailProps {
  garment: Garment;
  onBack: () => void;
  onEdit: () => void;
  /** Das Teil wurde geändert (z. B. Lieblingsteil); die Liste soll neu laden. */
  onChanged: () => Promise<void>;
  onDeleted: () => Promise<void>;
}

export function GarmentDetail({
  garment,
  onBack,
  onEdit,
  onChanged,
  onDeleted,
}: GarmentDetailProps) {
  const [full, setFull] = useState<Blob>();
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const imageUrl = useObjectUrl(full);

  useEffect(() => {
    let cancelled = false;
    getGarmentImages(garment.id)
      .then((images) => {
        if (!cancelled) {
          setFull(images?.full);
        }
      })
      .catch((caught: unknown) => {
        setError(errorMessage(caught));
      });
    return () => {
      cancelled = true;
    };
  }, [garment.id]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught));
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  const title = garmentTitle(garment);

  return (
    <article className="detail">
      <header className="bar">
        <button type="button" className="link" onClick={onBack}>
          Zurück
        </button>
        <button
          type="button"
          className="icon-button"
          aria-pressed={garment.favorite}
          aria-label={garment.favorite ? 'Kein Lieblingsteil mehr' : 'Als Lieblingsteil merken'}
          disabled={busy}
          onClick={() => {
            void run(async () => {
              await updateGarment(garment.id, {
                ...garmentToInput(garment),
                favorite: !garment.favorite,
              });
              await onChanged();
            });
          }}
        >
          <StarIcon filled={garment.favorite} />
        </button>
      </header>

      <div className="photo">
        {imageUrl ? (
          <img className="photo__image" src={imageUrl} alt={title} />
        ) : (
          <p className="photo__empty">Kein Foto</p>
        )}
      </div>

      <h1 className="detail__title">{title}</h1>
      <dl className="facts">
        <dt>Art</dt>
        <dd>{CATEGORY_BY_ID[garment.category].label}</dd>
        <dt>Farben</dt>
        <dd>
          <ColorDots colors={garment.colors} />
        </dd>
        <dt>Förmlichkeit</dt>
        <dd>{FORMALITY_LABELS[garment.formality]}</dd>
        <dt>Wärme</dt>
        <dd>{WARMTH_BY_ID[garment.warmth].label}</dd>
      </dl>

      {garment.notes !== undefined && (
        <section className="detail__notes">
          <h2 className="page__heading">Notiz</h2>
          <p>{garment.notes}</p>
        </section>
      )}

      {error !== undefined && (
        <p className="note note--error" role="alert">
          {error}
        </p>
      )}

      <div className="detail__actions">
        <button type="button" className="button" onClick={onEdit} disabled={busy}>
          Ändern
        </button>
        <button
          type="button"
          className="button button--danger"
          onClick={() => {
            setConfirming(true);
          }}
          disabled={busy}
        >
          Löschen
        </button>
      </div>

      {confirming && (
        <ConfirmDialog
          title={`„${title}“ löschen?`}
          message="Das Teil und sein Foto werden endgültig gelöscht. Tage, an denen du es getragen hast, bleiben erhalten."
          confirmLabel="Endgültig löschen"
          busy={busy}
          onCancel={() => {
            setConfirming(false);
          }}
          onConfirm={() => {
            void run(async () => {
              await deleteGarment(garment.id);
              await onDeleted();
            });
          }}
        />
      )}
    </article>
  );
}
