// Rechnet Bildgrößen aus. Rein, damit es ohne Browser getestet werden kann.

/** Verkleinert Breite und Höhe so, dass die längere Kante höchstens `maxEdge` misst (nie vergrößern). */
export function fitWithin(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
