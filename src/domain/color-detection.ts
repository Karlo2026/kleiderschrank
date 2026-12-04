// Erkennt die Hauptfarben eines Kleidungsstücks aus den Pixeln eines Bildes und ordnet sie der
// Farbpalette zu. Rein: Eingabe sind Pixel, Ausgabe sind Vorschläge; derselbe Seed ergibt dasselbe.
import {
  COLORS,
  COLOR_CENTER_SHARE,
  COLOR_CLUSTERS,
  COLOR_DETECTION_SEED,
  COLOR_MAX_ITERATIONS,
  COLOR_MIN_ALPHA,
  COLOR_MIN_SHARE,
  MAX_COLORS_PER_GARMENT,
} from './config.ts';
import type { ColorId, ColorShare, Pixels } from './model.ts';
import { createRandom } from './random.ts';

type Lab = readonly [number, number, number];

/** sRGB (0 bis 255) nach CIE Lab, Normlicht D65. */
export function rgbToLab(red: number, green: number, blue: number): Lab {
  const linear = (channel: number): number => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const r = linear(red);
  const g = linear(green);
  const b = linear(blue);
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const f = (t: number): number => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** Farbwert wie `#1f2f54` in RGB-Teile. */
function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;
const toDegrees = (radians: number): number => (radians * 180) / Math.PI;

/**
 * Farbabstand CIEDE2000 (ΔE00) nach Sharma, Wu und Dalal. Anders als der einfache Abstand in Lab
 * (ΔE76) gewichtet er Helligkeit, Sättigung und Farbton so, wie das Auge es tut. Das trennt dunkle
 * Töne wie Navy und Schwarz, die in Lab dicht beieinander liegen, besser.
 */
export function deltaE2000(first: Lab, second: Lab): number {
  const [l1, a1, b1] = first;
  const [l2, a2, b2] = second;
  const c1 = Math.hypot(a1, b1);
  const c2 = Math.hypot(a2, b2);
  const cMean = (c1 + c2) / 2;
  const g = 0.5 * (1 - Math.sqrt(cMean ** 7 / (cMean ** 7 + 25 ** 7)));
  const a1p = (1 + g) * a1;
  const a2p = (1 + g) * a2;
  const c1p = Math.hypot(a1p, b1);
  const c2p = Math.hypot(a2p, b2);
  const hue = (b: number, a: number): number => {
    if (a === 0 && b === 0) {
      return 0;
    }
    const angle = toDegrees(Math.atan2(b, a));
    return angle >= 0 ? angle : angle + 360;
  };
  const h1p = hue(b1, a1p);
  const h2p = hue(b2, a2p);

  const dLp = l2 - l1;
  const dCp = c2p - c1p;
  let dhp = 0;
  if (c1p * c2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) {
      dhp -= 360;
    } else if (dhp < -180) {
      dhp += 360;
    }
  }
  const dHp = 2 * Math.sqrt(c1p * c2p) * Math.sin(toRadians(dhp / 2));

  const lpMean = (l1 + l2) / 2;
  const cpMean = (c1p + c2p) / 2;
  let hpMean = h1p + h2p;
  if (c1p * c2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) {
      hpMean /= 2;
    } else if (h1p + h2p < 360) {
      hpMean = (hpMean + 360) / 2;
    } else {
      hpMean = (hpMean - 360) / 2;
    }
  }
  const t =
    1 -
    0.17 * Math.cos(toRadians(hpMean - 30)) +
    0.24 * Math.cos(toRadians(2 * hpMean)) +
    0.32 * Math.cos(toRadians(3 * hpMean + 6)) -
    0.2 * Math.cos(toRadians(4 * hpMean - 63));
  const deltaTheta = 30 * Math.exp(-(((hpMean - 275) / 25) ** 2));
  const rc = 2 * Math.sqrt(cpMean ** 7 / (cpMean ** 7 + 25 ** 7));
  const sl = 1 + (0.015 * (lpMean - 50) ** 2) / Math.sqrt(20 + (lpMean - 50) ** 2);
  const sc = 1 + 0.045 * cpMean;
  const sh = 1 + 0.015 * cpMean * t;
  const rt = -Math.sin(toRadians(2 * deltaTheta)) * rc;

  return Math.sqrt(
    (dLp / sl) ** 2 + (dCp / sc) ** 2 + (dHp / sh) ** 2 + rt * (dCp / sc) * (dHp / sh),
  );
}

/** Die Referenzfarben der Palette in Lab, einmal berechnet aus den Farbwerten in `config.ts`. */
const PALETTE_LAB: readonly { id: ColorId; lab: Lab }[] = COLORS.map((color) => ({
  id: color.id,
  lab: rgbToLab(...hexToRgb(color.hex)),
}));

/** Die Palettenfarbe, die einer Lab-Farbe am nächsten liegt. */
export function nearestPaletteColor(lab: Lab): ColorId {
  let best: ColorId | undefined;
  let bestDistance = Infinity;
  for (const entry of PALETTE_LAB) {
    const distance = deltaE2000(lab, entry.lab);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = entry.id;
    }
  }
  return best ?? 'gray';
}

/** Die zu zählenden Pixel als Lab-Werte: nicht durchsichtig, bei `whole` nur die Bildmitte. */
function samplePixels({ data, width, height }: Pixels, mode: 'cutout' | 'whole'): Lab[] {
  const margin = mode === 'whole' ? (1 - COLOR_CENTER_SHARE) / 2 : 0;
  const x0 = Math.floor(width * margin);
  const x1 = Math.ceil(width * (1 - margin));
  const y0 = Math.floor(height * margin);
  const y1 = Math.ceil(height * (1 - margin));
  const samples: Lab[] = [];
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const at = (y * width + x) * 4;
      if ((data[at + 3] ?? 0) >= COLOR_MIN_ALPHA) {
        samples.push(rgbToLab(data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0));
      }
    }
  }
  return samples;
}

const distanceSquared = (a: Lab, b: Lab): number =>
  (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** k-Means++-Startpunkte: der Zufall kommt aus dem Seed, damit das Ergebnis gleich bleibt. */
function initialCenters(samples: readonly Lab[], count: number, random: () => number): Lab[] {
  const first = samples[Math.floor(random() * samples.length)];
  const centers: Lab[] = first ? [first] : [];
  while (centers.length < count) {
    const distances = samples.map((sample) =>
      Math.min(...centers.map((center) => distanceSquared(sample, center))),
    );
    const total = distances.reduce((sum, value) => sum + value, 0);
    if (total === 0) {
      break;
    }
    let target = random() * total;
    let pick = samples.length - 1;
    for (let index = 0; index < distances.length; index++) {
      target -= distances[index] ?? 0;
      if (target <= 0) {
        pick = index;
        break;
      }
    }
    const chosen = samples[pick];
    if (chosen) {
      centers.push(chosen);
    }
  }
  return centers;
}

/** k-Means in Lab: liefert je Hauptfarbe den Mittelpunkt und die Zahl der zugehörigen Pixel. */
function cluster(samples: readonly Lab[]): { center: Lab; count: number }[] {
  const random = createRandom(COLOR_DETECTION_SEED);
  let centers = initialCenters(samples, Math.min(COLOR_CLUSTERS, samples.length), random);
  const assignment = new Int32Array(samples.length);
  for (let iteration = 0; iteration < COLOR_MAX_ITERATIONS; iteration++) {
    let changed = false;
    const sumL = new Float64Array(centers.length);
    const sumA = new Float64Array(centers.length);
    const sumB = new Float64Array(centers.length);
    const members = new Int32Array(centers.length);
    for (let index = 0; index < samples.length; index++) {
      const sample = samples[index];
      if (!sample) {
        continue;
      }
      let best = 0;
      let bestDistance = Infinity;
      for (let centerIndex = 0; centerIndex < centers.length; centerIndex++) {
        const center = centers[centerIndex];
        const distance = center ? distanceSquared(sample, center) : Infinity;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = centerIndex;
        }
      }
      if (assignment[index] !== best) {
        assignment[index] = best;
        changed = true;
      }
      sumL[best] = (sumL[best] ?? 0) + sample[0];
      sumA[best] = (sumA[best] ?? 0) + sample[1];
      sumB[best] = (sumB[best] ?? 0) + sample[2];
      members[best] = (members[best] ?? 0) + 1;
    }
    centers = centers.map((center, index): Lab => {
      const n = members[index] ?? 0;
      return n === 0
        ? center
        : [(sumL[index] ?? 0) / n, (sumA[index] ?? 0) / n, (sumB[index] ?? 0) / n];
    });
    if (!changed && iteration > 0) {
      break;
    }
  }
  const counts = centers.map(() => 0);
  for (const index of assignment) {
    counts[index] = (counts[index] ?? 0) + 1;
  }
  return centers.map((center, index) => ({ center, count: counts[index] ?? 0 }));
}

/**
 * Schlägt bis zu drei Palettenfarben für ein Kleidungsstück vor, mit ihrem Anteil an den gezählten
 * Pixeln, größte zuerst. Bei `cutout` zählt alles Nichtdurchsichtige, bei `whole` (Bild ohne
 * Freistellung) nur die Bildmitte. Anteile unter der Schwelle fallen weg; liegt keine darüber,
 * kommt die größte allein.
 */
export function detectColors(pixels: Pixels, mode: 'cutout' | 'whole'): ColorShare[] {
  const samples = samplePixels(pixels, mode);
  if (samples.length === 0) {
    return [];
  }
  const shares = new Map<ColorId, number>();
  for (const { center, count } of cluster(samples)) {
    if (count > 0) {
      const id = nearestPaletteColor(center);
      shares.set(id, (shares.get(id) ?? 0) + count);
    }
  }
  const ranked = [...shares]
    .map(([colorId, count]): ColorShare => ({ colorId, share: count / samples.length }))
    .sort((a, b) => b.share - a.share || a.colorId.localeCompare(b.colorId));
  return selectSuggestions(ranked, COLOR_MIN_SHARE);
}

/**
 * Wählt aus den nach Anteil absteigend sortierten Farben die Vorschläge: nur Anteile ab der
 * Schwelle, höchstens drei. Liegt keine darüber, kommt die mit dem größten Anteil allein.
 */
export function selectSuggestions(ranked: readonly ColorShare[], minShare: number): ColorShare[] {
  const strong = ranked.filter((entry) => entry.share >= minShare);
  return (strong.length > 0 ? strong : ranked.slice(0, 1)).slice(0, MAX_COLORS_PER_GARMENT);
}
