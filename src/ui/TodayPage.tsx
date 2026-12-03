import { useEffect, useMemo, useState } from 'react';
import { CATEGORY_BY_ID, TEMPERATURES } from '../domain/config.ts';
import { localDateOf } from '../domain/dates.ts';
import type { OutfitPart, Temperature, WearEntry } from '../domain/model.ts';
import { defaultTemperature, suggestOutfits } from '../domain/outfits.ts';
import { getLastOccasionId, setLastOccasionId } from '../storage/settings.ts';
import { listWearEntries } from '../storage/wearEntries.ts';
import { errorMessage } from './errorMessage.ts';
import { GarmentThumb } from './GarmentThumb.tsx';
import { useGarments } from './useGarments.ts';
import { useOccasions } from './useOccasions.ts';

function newSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff);
}

/** Kurzer Satz dazu, wie lange ein Teil ungetragen ist – so sieht man, warum es vorgeschlagen wird. */
function wornText({ summary }: OutfitPart): string {
  if (summary.neverWorn) {
    return 'Noch nie getragen';
  }
  if (summary.daysUnworn === 0) {
    return 'Heute schon getragen';
  }
  if (summary.daysUnworn === 1) {
    return 'Gestern getragen';
  }
  return `Seit ${String(summary.daysUnworn)} Tagen nicht getragen`;
}

/** Heute: Anlass und Temperatur wählen, drei Vorschläge ansehen, neue Vorschläge holen. */
export function TodayPage() {
  const { garments, error: garmentsError } = useGarments();
  const { occasions, error: occasionsError } = useOccasions();
  const [entries, setEntries] = useState<WearEntry[]>();
  const [lastOccasionId, setLastId] = useState<string | undefined>();
  const [loadError, setLoadError] = useState<string>();
  const [occasionId, setOccasionId] = useState<string>();
  const [temperature, setTemperature] = useState<Temperature>(() =>
    defaultTemperature(new Date().getMonth() + 1),
  );
  const [seed, setSeed] = useState(newSeed);
  const [today] = useState(() => localDateOf(new Date()));

  useEffect(() => {
    Promise.all([listWearEntries(), getLastOccasionId()])
      .then(([loaded, lastId]) => {
        setEntries(loaded);
        setLastId(lastId);
      })
      .catch((caught: unknown) => {
        setLoadError(errorMessage(caught));
      });
  }, []);

  const wantedId = occasionId ?? lastOccasionId;
  const occasion = occasions?.find((entry) => entry.id === wantedId) ?? occasions?.[0];

  const suggestions = useMemo(
    () =>
      garments && entries && occasion
        ? suggestOutfits({ garments, wearEntries: entries, occasion, temperature, today, seed })
        : undefined,
    [garments, entries, occasion, temperature, today, seed],
  );

  const error = garmentsError ?? occasionsError ?? loadError;

  return (
    <section className="page">
      <h1 className="page__title">Heute</h1>

      {error !== undefined && (
        <p className="note note--error" role="alert">
          {error}
        </p>
      )}

      {occasions && occasion && (
        <>
          <div className="chips chips--scroll" role="group" aria-label="Anlass">
            {occasions.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className="chip"
                aria-pressed={entry.id === occasion.id}
                onClick={() => {
                  setOccasionId(entry.id);
                  void setLastOccasionId(entry.id);
                }}
              >
                {entry.name}
              </button>
            ))}
          </div>
          <div className="chips chips--scroll" role="group" aria-label="Temperatur">
            {TEMPERATURES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className="chip"
                aria-pressed={entry.id === temperature}
                onClick={() => {
                  setTemperature(entry.id);
                }}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </>
      )}

      {suggestions?.problems.map((problem) => (
        <p key={problem} className="note">
          {problem}
        </p>
      ))}

      <ol className="outfits">
        {suggestions?.outfits.map((outfit, index) => (
          <li key={outfit.parts.map((part) => part.garment.id).join('+')} className="outfit">
            <h2 className="outfit__title">Vorschlag {index + 1}</h2>
            <div className="outfit__parts">
              {outfit.parts.map((part) => (
                <figure key={part.garment.id} className="part">
                  <GarmentThumb garment={part.garment} />
                  <figcaption className="part__caption">
                    <span className="part__category">
                      {CATEGORY_BY_ID[part.garment.category].label}
                    </span>
                    <span className="part__note">{wornText(part)}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </li>
        ))}
      </ol>

      {suggestions && suggestions.outfits.length > 0 && (
        <div className="sticky-action">
          <button
            type="button"
            className="button button--primary"
            onClick={() => {
              setSeed(newSeed());
            }}
          >
            Neue Vorschläge
          </button>
        </div>
      )}
    </section>
  );
}
