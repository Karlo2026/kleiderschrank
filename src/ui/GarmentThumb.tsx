import { useEffect, useRef, useState } from 'react';
import { CATEGORY_BY_ID, COLOR_BY_ID } from '../domain/config.ts';
import type { Garment } from '../domain/model.ts';
import { getGarmentImages } from '../storage/images.ts';
import { useObjectUrl } from './useObjectUrl.ts';

/**
 * Vorschaubild eines Teils. Es wird erst geladen, wenn es fast im Bild ist, und wieder
 * freigegeben, wenn es weit weg scrollt – so bleibt das Raster auch mit vielen Teilen flüssig.
 */
export function GarmentThumb({ garment }: { garment: Garment }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [blob, setBlob] = useState<Blob>();

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        setNear(entry?.isIntersecting ?? false);
      },
      { rootMargin: '600px 0px' },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!near || blob) {
      return;
    }
    let cancelled = false;
    getGarmentImages(garment.id)
      .then((images) => {
        if (!cancelled) {
          setBlob(images?.thumb);
        }
      })
      .catch(() => {
        // Ohne Vorschaubild zeigt die Kachel die Farbe des Teils.
      });
    return () => {
      cancelled = true;
    };
  }, [near, blob, garment.id]);

  const url = useObjectUrl(near ? blob : undefined);
  const fallback = COLOR_BY_ID[garment.colors[0] ?? 'gray'].hex;

  return (
    <div ref={ref} className="thumb" style={{ backgroundColor: fallback }}>
      {url ? (
        <img className="thumb__image" src={url} alt="" decoding="async" />
      ) : (
        <span className="thumb__label">{CATEGORY_BY_ID[garment.category].label}</span>
      )}
    </div>
  );
}
