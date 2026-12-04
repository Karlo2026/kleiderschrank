import { useState } from 'react';
import { CATEGORIES } from '../domain/config.ts';
import { garmentTitle } from '../domain/garment.ts';
import type { Category } from '../domain/model.ts';
import { GarmentDetail } from './GarmentDetail.tsx';
import { GarmentForm } from './GarmentForm.tsx';
import { GarmentThumb } from './GarmentThumb.tsx';
import { StarIcon } from './icons.tsx';
import { useGarments } from './useGarments.ts';

type View = { name: 'list' } | { name: 'detail'; id: string } | { name: 'form'; id?: string };

type Filter = Category | 'all';

/** Der Schrank: Raster aller Teile, Filter nach Kategorie, Anlegen, Ansehen, Ändern, Löschen. */
export function WardrobePage() {
  const { garments, error, reload } = useGarments();
  const [view, setView] = useState<View>({ name: 'list' });
  const [filter, setFilter] = useState<Filter>('all');

  const list = () => {
    setView({ name: 'list' });
  };

  if (view.name === 'form') {
    const editing = garments?.find((garment) => garment.id === view.id);
    return (
      <GarmentForm
        key={view.id ?? 'new'}
        {...(editing ? { initial: editing } : {})}
        onCancel={() => {
          setView(editing ? { name: 'detail', id: editing.id } : { name: 'list' });
        }}
        onSaved={(saved) => {
          void reload().then(() => {
            setView(editing ? { name: 'detail', id: saved.id } : { name: 'list' });
          });
        }}
      />
    );
  }

  const open =
    view.name === 'detail' ? garments?.find((garment) => garment.id === view.id) : undefined;
  if (view.name === 'detail' && open) {
    return (
      <GarmentDetail
        key={open.id}
        garment={open}
        onBack={list}
        onEdit={() => {
          setView({ name: 'form', id: open.id });
        }}
        onChanged={reload}
        onDeleted={async () => {
          await reload();
          list();
        }}
      />
    );
  }

  // Neueste zuerst, damit ein frisch angelegtes Teil oben erscheint.
  const shown = [...(garments ?? [])]
    .reverse()
    .filter((garment) => filter === 'all' || garment.category === filter);

  return (
    <section className="page">
      <header className="bar">
        <h1 className="page__title">Mein Schrank</h1>
        <button
          type="button"
          className="button button--primary"
          onClick={() => {
            setView({ name: 'form' });
          }}
        >
          Hinzufügen
        </button>
      </header>

      {error !== undefined && (
        <p className="note note--error" role="alert">
          {error}
        </p>
      )}

      <div className="chips chips--scroll" role="group" aria-label="Nach Art filtern">
        <button
          type="button"
          className="chip"
          aria-pressed={filter === 'all'}
          onClick={() => {
            setFilter('all');
          }}
        >
          Alle
        </button>
        {CATEGORIES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className="chip"
            aria-pressed={filter === entry.id}
            onClick={() => {
              setFilter(entry.id);
            }}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {garments !== undefined && shown.length === 0 && (
        <div className="empty">
          <p className="page__hint">
            {garments.length === 0
              ? 'Hier ist noch nichts. Tippe oben auf „Hinzufügen“, um dein erstes Teil zu erfassen.'
              : 'In dieser Auswahl ist nichts.'}
          </p>
          {garments.length === 0 && (
            <p className="note">
              Tipp: Fotografiere ein Teil vor ruhigem Hintergrund. Noch schöner wird es
              freigestellt: Halte in der Fotos-App das Motiv gedrückt, wähle „Kopieren“ und tippe
              beim neuen Teil auf „Einfügen“.
            </p>
          )}
        </div>
      )}

      <ul className="grid">
        {shown.map((garment) => (
          <li key={garment.id} className="grid__cell">
            <button
              type="button"
              className="tile"
              aria-label={garmentTitle(garment)}
              onClick={() => {
                setView({ name: 'detail', id: garment.id });
              }}
            >
              <GarmentThumb garment={garment} />
              {garment.favorite && (
                <span className="tile__star">
                  <StarIcon filled />
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
