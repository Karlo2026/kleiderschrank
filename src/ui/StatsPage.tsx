import { useState } from 'react';
import { CATEGORIES } from '../domain/config.ts';
import { localDateOf } from '../domain/dates.ts';
import { garmentTitle } from '../domain/garment.ts';
import type { Category } from '../domain/model.ts';
import { garmentStats } from '../domain/stats.ts';
import { GarmentThumb } from './GarmentThumb.tsx';
import { useGarments } from './useGarments.ts';
import { useWearEntries } from './useWearEntries.ts';
import { WearHistory } from './WearHistory.tsx';
import { wornText } from './wornText.ts';

type Tab = 'garments' | 'history';

/** Statistik: welche Teile lange nicht getragen wurden, und der Verlauf aller Einträge. */
export function StatsPage() {
  const { garments, error: garmentsError } = useGarments();
  const { entries, error: entriesError, reload } = useWearEntries();
  const [tab, setTab] = useState<Tab>('garments');
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const [today] = useState(() => localDateOf(new Date()));

  const error = garmentsError ?? entriesError;
  const stats =
    garments && entries
      ? garmentStats(garments, entries, today, filter === 'all' ? undefined : filter)
      : undefined;

  return (
    <section className="page">
      <h1 className="page__title">Statistik</h1>

      {error !== undefined && (
        <p className="note note--error" role="alert">
          {error}
        </p>
      )}

      <div className="chips" role="group" aria-label="Ansicht">
        <button
          type="button"
          className="chip"
          aria-pressed={tab === 'garments'}
          onClick={() => {
            setTab('garments');
          }}
        >
          Teile
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={tab === 'history'}
          onClick={() => {
            setTab('history');
          }}
        >
          Verlauf
        </button>
      </div>

      {tab === 'garments' && (
        <>
          <div
            className="chips chips--scroll chips--spaced"
            role="group"
            aria-label="Nach Art filtern"
          >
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
          {stats?.length === 0 && (
            <p className="page__hint">
              {filter === 'all'
                ? 'Noch keine Teile. Erfasse sie im Schrank.'
                : 'In dieser Auswahl ist nichts.'}
            </p>
          )}
          <ul className="stats">
            {stats?.map(({ garment, summary }) => (
              <li key={garment.id} className="stat">
                <div className="stat__thumb">
                  <GarmentThumb garment={garment} />
                </div>
                <div className="stat__text">
                  <span className="stat__title">{garmentTitle(garment)}</span>
                  <span className="stat__note">{wornText(summary)}</span>
                </div>
                <div className="stat__count">
                  <span className="stat__number">{summary.count}</span>
                  <span className="stat__unit">getragen</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === 'history' && garments && entries && (
        <WearHistory entries={entries} garments={garments} onChanged={reload} />
      )}
    </section>
  );
}
