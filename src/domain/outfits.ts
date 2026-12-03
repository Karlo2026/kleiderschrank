// Die Outfit-Engine: bewertet alle möglichen Kombinationen und wählt drei verschiedene aus.
// Rein: Datum und Seed kommen als Parameter, es gibt kein Date.now() und kein Math.random().
import { daysBetween } from './dates.ts';
import {
  CATEGORY_BY_ID,
  COLORS,
  MAX_CHROMATIC_COLORS,
  MAX_SHARED_GARMENTS,
  OUTFIT_COUNT,
  OUTFIT_WEIGHTS,
  RECENT_WORN_DAYS,
  REPEAT_WINDOW_DAYS,
  TEMPERATURE_BY_MONTH,
  TEMPERATURE_BY_ID,
} from './config.ts';
import type {
  Category,
  Garment,
  Outfit,
  OutfitRequest,
  Suggestions,
  Temperature,
} from './model.ts';
import { createRandom } from './random.ts';
import { summarizeWear } from './wear.ts';

/** Jede bunte Farbe bekommt ein Bit, damit Farben eines Outfits mit einer Oder-Verknüpfung zusammenkommen. */
const CHROMATIC_BIT = new Map<string, number>(
  COLORS.filter((color) => !color.neutral).map((color, index) => [color.id, 1 << index]),
);

/** Wie viele Bits in einer Zahl gesetzt sind, für alle möglichen Mengen bunter Farben. */
const BIT_COUNT = Array.from({ length: 1 << CHROMATIC_BIT.size }, (_, value) => {
  let count = 0;
  for (let rest = value; rest > 0; rest >>= 1) {
    count += rest & 1;
  }
  return count;
});

/** Die Temperatur, die im Monat (1 bis 12) vorgewählt wird. */
export function defaultTemperature(month: number): Temperature {
  return TEMPERATURE_BY_MONTH[(month - 1) % TEMPERATURE_BY_MONTH.length] ?? 'mild';
}

function fitsWarmth(garment: Garment, temperature: Temperature): boolean {
  if (temperature === 'warm') {
    return garment.warmth !== 'warm';
  }
  if (temperature === 'cold') {
    return garment.warmth !== 'light';
  }
  return true;
}

/** Ein Teil mit allem, was für die Bewertung vorab ausgerechnet wird. */
interface Candidate {
  garment: Garment;
  /** Beitrag, der nur von diesem Teil abhängt (Lieblingsteil, Vergessenheit, zuletzt getragen, Seed). */
  score: number;
  colorBits: number;
}

/** Was in der Kategorie fehlt, damit es überhaupt Vorschläge geben kann. */
function missingMessage(
  category: Category,
  all: readonly Garment[],
  { occasion, temperature }: OutfitRequest,
): string | undefined {
  const inCategory = all.filter((garment) => garment.category === category);
  const plural = CATEGORY_BY_ID[category].plural;
  if (inCategory.length === 0) {
    return `Noch keine ${plural} im Schrank.`;
  }
  const inRange = inCategory.filter(
    (garment) => garment.formality >= occasion.min && garment.formality <= occasion.max,
  );
  if (inRange.length === 0) {
    return `Keine ${plural} für ${occasion.name}.`;
  }
  if (!inRange.some((garment) => fitsWarmth(garment, temperature))) {
    return `Keine ${plural} für ${occasion.name} bei ${TEMPERATURE_BY_ID[temperature].weather}.`;
  }
  return undefined;
}

/**
 * Liefert bis zu drei bewertete Vorschläge. Gibt es keine drei gültigen, steht in `problems`,
 * was fehlt.
 */
export function suggestOutfits(request: OutfitRequest): Suggestions {
  const { occasion, temperature, today, seed } = request;
  const garments = [...request.garments].sort((a, b) => a.id.localeCompare(b.id));

  const required: Category[] = ['top', 'bottom', 'shoes'];
  const problems = required
    .map((category) => missingMessage(category, garments, request))
    .filter((message) => message !== undefined);
  if (problems.length > 0) {
    return { outfits: [], problems };
  }

  const wear = summarizeWear(garments, request.wearEntries, today);
  const w = OUTFIT_WEIGHTS;

  // Zufallsanteil je Teil, in fester Reihenfolge, damit gleicher Seed gleiche Vorschläge ergibt.
  const random = createRandom(seed);
  const noise = new Map(garments.map((garment) => [garment.id, random()]));

  // Tage seit gestern/vorgestern: diese Teile bekommen einen leichten Abzug.
  const recentlyWorn = new Set<string>();
  const recentEntries: (readonly string[])[] = [];
  for (const entry of request.wearEntries) {
    const age = daysBetween(entry.date, today);
    if (age >= RECENT_WORN_DAYS[0] && age <= RECENT_WORN_DAYS[1]) {
      entry.garmentIds.forEach((id) => recentlyWorn.add(id));
    }
    if (age >= 0 && age <= REPEAT_WINDOW_DAYS) {
      recentEntries.push(entry.garmentIds);
    }
  }

  const eligible = garments.filter(
    (garment) =>
      garment.formality >= occasion.min &&
      garment.formality <= occasion.max &&
      fitsWarmth(garment, temperature),
  );

  const candidatesIn = (category: Category): Candidate[] =>
    eligible
      .filter((garment) => garment.category === category)
      .map((garment) => {
        const summary = wear.get(garment.id);
        let score = Math.log(1 + (summary?.daysUnworn ?? 0)) * w.forgetting;
        score += (garment.favorite ? w.favorite : 0) + (noise.get(garment.id) ?? 0) * w.jitter;
        score -= recentlyWorn.has(garment.id) ? w.recentWornPenalty : 0;
        const colorBits = garment.colors.reduce(
          (bits, id) => bits | (CHROMATIC_BIT.get(id) ?? 0),
          0,
        );
        return { garment, score, colorBits };
      });

  const tops = candidatesIn('top');
  const bottoms = candidatesIn('bottom');
  const shoes = candidatesIn('shoes');
  // Überzieher nur bei mild und kalt; gibt es einen passenden, bekommt jedes Outfit einen.
  const outerwear = temperature === 'warm' ? [] : candidatesIn('outerwear');
  const outerCount = Math.max(outerwear.length, 1);

  // Kombinationen aus Oberteil, Unterteil und Schuhen, die vor Kurzem so getragen wurden.
  const indexOf = (list: Candidate[], id: string) =>
    list.findIndex((candidate) => candidate.garment.id === id);
  const repeats = new Set<number>();
  for (const ids of recentEntries) {
    for (const id of ids) {
      const t = indexOf(tops, id);
      if (t < 0) {
        continue;
      }
      for (const bottomId of ids) {
        const b = indexOf(bottoms, bottomId);
        if (b < 0) {
          continue;
        }
        for (const shoesId of ids) {
          const s = indexOf(shoes, shoesId);
          if (s >= 0) {
            repeats.add((t * bottoms.length + b) * shoes.length + s);
          }
        }
      }
    }
  }

  // Alle Kombinationen bewerten. Index = ((Oberteil * B + Unterteil) * S + Schuhe) * Ü + Überzieher.
  const scores = new Float64Array(tops.length * bottoms.length * shoes.length * outerCount);
  let at = 0;
  for (let t = 0; t < tops.length; t++) {
    const top = tops[t];
    if (!top) {
      continue;
    }
    for (let b = 0; b < bottoms.length; b++) {
      const bottom = bottoms[b];
      if (!bottom) {
        continue;
      }
      for (let s = 0; s < shoes.length; s++) {
        const shoe = shoes[s];
        if (!shoe) {
          continue;
        }
        const repeated = repeats.has((t * bottoms.length + b) * shoes.length + s);
        const baseScore = top.score + bottom.score + shoe.score - (repeated ? w.repeatPenalty : 0);
        const baseBits = top.colorBits | bottom.colorBits | shoe.colorBits;
        const low = Math.min(
          top.garment.formality,
          bottom.garment.formality,
          shoe.garment.formality,
        );
        const high = Math.max(
          top.garment.formality,
          bottom.garment.formality,
          shoe.garment.formality,
        );
        for (let o = 0; o < outerCount; o++) {
          const outer = outerwear[o];
          const bits = baseBits | (outer?.colorBits ?? 0);
          const spread =
            Math.max(high, outer?.garment.formality ?? high) -
            Math.min(low, outer?.garment.formality ?? low);
          const chromatic = BIT_COUNT[bits] ?? 0;
          scores[at++] =
            baseScore +
            (outer?.score ?? 0) +
            (chromatic <= MAX_CHROMATIC_COLORS
              ? w.colorHarmony
              : -(chromatic - MAX_CHROMATIC_COLORS) * w.extraColorPenalty) +
            (spread <= 1 ? w.coherence : 0);
        }
      }
    }
  }

  const decode = (index: number): [number, number, number, number] => {
    const o = index % outerCount;
    const rest = Math.floor(index / outerCount);
    const s = rest % shoes.length;
    const restTop = Math.floor(rest / shoes.length);
    return [Math.floor(restTop / bottoms.length), restTop % bottoms.length, s, o];
  };

  const shared = (a: [number, number, number, number], b: [number, number, number, number]) =>
    a.filter((value, position) => value === b[position] && (position < 3 || outerwear.length > 0))
      .length;

  // Auswahl: das beste zuerst, jedes weitere teilt höchstens ein Teil mit den gewählten.
  const chosen: [number, number, number, number][] = [];
  const chosenScores: number[] = [];
  for (let pick = 0; pick < OUTFIT_COUNT; pick++) {
    let best = -1;
    let bestScore = -Infinity;
    for (let index = 0; index < scores.length; index++) {
      const score = scores[index] ?? -Infinity;
      if (score > bestScore) {
        const parts = decode(index);
        if (chosen.every((other) => shared(parts, other) <= MAX_SHARED_GARMENTS)) {
          best = index;
          bestScore = score;
        }
      }
    }
    if (best < 0) {
      break;
    }
    chosen.push(decode(best));
    chosenScores.push(bestScore);
  }

  const outfits: Outfit[] = chosen.map(([t, b, s, o], position) => {
    const list = [tops[t], bottoms[b], shoes[s], outerwear.length > 0 ? outerwear[o] : undefined];
    return {
      parts: list.flatMap((candidate) => {
        const summary = candidate ? wear.get(candidate.garment.id) : undefined;
        return candidate && summary ? [{ garment: candidate.garment, summary }] : [];
      }),
      score: chosenScores[position] ?? 0,
    };
  });

  const result: Suggestions = { outfits, problems: [] };
  if (outfits.length < OUTFIT_COUNT) {
    const count = String(outfits.length);
    result.problems.push(
      outfits.length === 1
        ? `Für ${occasion.name} gibt es mit deinen Teilen nur einen Vorschlag, der sich genug unterscheidet. Mit mehr Teilen werden es mehr.`
        : `Für ${occasion.name} gibt es mit deinen Teilen nur ${count} Vorschläge, die sich genug unterscheiden. Mit mehr Teilen werden es mehr.`,
    );
  }
  return result;
}
