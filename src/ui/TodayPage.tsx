import { useEffect, useMemo, useState } from 'react';
import { CATEGORY_BY_ID, TEMPERATURES } from '../domain/config.ts';
import { localDateOf } from '../domain/dates.ts';
import type { Outfit, Temperature } from '../domain/model.ts';
import { defaultTemperature, suggestOutfits } from '../domain/outfits.ts';
import { getLastOccasionId, setLastOccasionId } from '../storage/settings.ts';
import { createWearEntry, deleteWearEntry } from '../storage/wearEntries.ts';
import { BackupReminder } from './BackupReminder.tsx';
import { errorMessage } from './errorMessage.ts';
import { InstallHint } from './InstallHint.tsx';
import { formatDay } from './formatDay.ts';
import { GarmentThumb } from './GarmentThumb.tsx';
import { ManualOutfit } from './ManualOutfit.tsx';
import { useGarments } from './useGarments.ts';
import { useOccasions } from './useOccasions.ts';
import { useWearEntries } from './useWearEntries.ts';
import { wornText } from './wornText.ts';

function newSeed(): number {
  return Math.floor(Math.random() * 0x7fffffff);
}

function outfitKey(outfit: Outfit): string {
  return outfit.parts.map((part) => part.garment.id).join('+');
}

/** Der zuletzt gemachte Eintrag dieser Sitzung, den „Rückgängig“ wieder löscht. */
interface Notice {
  entryId: string;
  /** Der Vorschlag, aus dem der Eintrag stammt (nicht bei selbst zusammengestellten). */
  key: string | undefined;
  text: string;
}

/** Heute: Anlass und Temperatur wählen, drei Vorschläge ansehen, eintragen, neue Vorschläge holen. */
export function TodayPage({
  onNavigate,
}: {
  onNavigate: (section: 'wardrobe' | 'settings') => void;
}) {
  const { garments, error: garmentsError } = useGarments();
  const { occasions, error: occasionsError } = useOccasions();
  const { entries, error: entriesError, reload: reloadEntries } = useWearEntries();
  const [lastOccasionId, setLastId] = useState<string>();
  const [occasionId, setOccasionId] = useState<string>();
  const [temperature, setTemperature] = useState<Temperature>(() =>
    defaultTemperature(new Date().getMonth() + 1),
  );
  const [seed, setSeed] = useState(newSeed);
  const [today] = useState(() => localDateOf(new Date()));
  const [manual, setManual] = useState(false);
  const [worn, setWorn] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice>();
  const [actionError, setActionError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getLastOccasionId()
      .then(setLastId)
      .catch((caught: unknown) => {
        setActionError(errorMessage(caught));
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

  const error = actionError ?? garmentsError ?? occasionsError ?? entriesError;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setActionError(undefined);
    try {
      await action();
    } catch (caught) {
      setActionError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  /** Lädt die Einträge neu, damit die nächsten Vorschläge das schon Getragene kennen. */
  function refresh() {
    setWorn({});
    setNotice(undefined);
    void reloadEntries();
  }

  if (manual) {
    return (
      <ManualOutfit
        today={today}
        onCancel={() => {
          setManual(false);
        }}
        onSaved={(entry) => {
          setManual(false);
          setNotice({
            entryId: entry.id,
            key: undefined,
            text: `${entry.date === today ? 'Für heute' : `Für ${formatDay(entry.date)}`} eingetragen: ${String(entry.garmentIds.length)} Teile.`,
          });
        }}
      />
    );
  }

  return (
    <section className="page">
      <header className="bar">
        <h1 className="page__title">Heute</h1>
        <button
          type="button"
          className="button"
          onClick={() => {
            setManual(true);
          }}
        >
          Selbst wählen
        </button>
      </header>

      <InstallHint />
      <BackupReminder
        onOpenSettings={() => {
          onNavigate('settings');
        }}
      />

      {garments?.length === 0 && (
        <div className="welcome">
          <h2 className="welcome__title">Willkommen in deinem Kleiderschrank</h2>
          <ol className="welcome__steps">
            <li>Fotografiere deine Kleidung im Schrank, Teil für Teil.</li>
            <li>Hier bekommst du dann Vorschläge für jeden Anlass.</li>
            <li>
              Trage ein, was du anziehst, damit lange nicht getragene Teile wieder auftauchen.
            </li>
          </ol>
          <button
            type="button"
            className="button button--primary"
            onClick={() => {
              onNavigate('wardrobe');
            }}
          >
            Erstes Teil erfassen
          </button>
        </div>
      )}

      {error !== undefined && (
        <p className="note note--error" role="alert">
          {error}
        </p>
      )}

      {notice && (
        <div className="notice" role="status">
          <span>{notice.text}</span>
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={() => {
              void run(async () => {
                await deleteWearEntry(notice.entryId);
                setWorn((current) =>
                  Object.fromEntries(Object.entries(current).filter(([key]) => key !== notice.key)),
                );
                setNotice(undefined);
              });
            }}
          >
            Rückgängig
          </button>
        </div>
      )}

      {occasions && occasion && garments?.length !== 0 && (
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
                  refresh();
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
                  refresh();
                }}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </>
      )}

      {garments?.length !== 0 &&
        suggestions?.problems.map((problem) => (
          <p key={problem} className="note">
            {problem}
          </p>
        ))}

      <ol className="outfits">
        {suggestions?.outfits.map((outfit, index) => {
          const key = outfitKey(outfit);
          const entered = key in worn;
          return (
            <li key={key} className="outfit">
              <h2 className="outfit__title">Vorschlag {index + 1}</h2>
              <div className="outfit__parts">
                {outfit.parts.map((part) => (
                  <figure key={part.garment.id} className="part">
                    <GarmentThumb garment={part.garment} />
                    <figcaption className="part__caption">
                      <span className="part__category">
                        {CATEGORY_BY_ID[part.garment.category].label}
                      </span>
                      <span className="part__note">{wornText(part.summary)}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
              <button
                type="button"
                className="button outfit__wear"
                disabled={busy || entered}
                onClick={() => {
                  void run(async () => {
                    const entry = await createWearEntry({
                      date: today,
                      garmentIds: outfit.parts.map((part) => part.garment.id),
                      source: 'suggestion',
                    });
                    setWorn((current) => ({ ...current, [key]: entry.id }));
                    setNotice({ entryId: entry.id, key, text: 'Für heute eingetragen.' });
                  });
                }}
              >
                {entered ? 'Eingetragen' : 'Das ziehe ich an'}
              </button>
            </li>
          );
        })}
      </ol>

      {suggestions && suggestions.outfits.length > 0 && (
        <div className="sticky-action">
          <button
            type="button"
            className="button button--primary"
            onClick={() => {
              refresh();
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
