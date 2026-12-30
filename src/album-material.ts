import { useEffect, useRef } from 'react';
import type { AlbumCard } from './album';
import { SECRET, rarityName } from './album';
import { asset } from './asset';

type Renderer = { mount: (root: HTMLElement, viewport: HTMLElement, faces: HTMLElement[]) => () => void };
const getRenderer = () => (window as Window & { TfcCollectionMaterialFx?: Renderer }).TfcCollectionMaterialFx;
let loading: Promise<Renderer> | undefined;
function renderer() {
  const ready = getRenderer();
  if (ready) return Promise.resolve(ready);
  return loading ??= new Promise<Renderer>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = asset('/collection-3d/material-fx.js?v=album2');
    script.onload = () => { const r = getRenderer(); if (r) resolve(r); else reject(new Error('Missing album renderer')); };
    script.onerror = () => reject(new Error('Album renderer unavailable'));
    document.head.appendChild(script);
  }).catch(e => { loading = undefined; throw e; });
}

// The same padded canvas renderer as the 3D gallery. Only mount it on
// active card details and pack reveals, not every thumbnail in the book.
export function useAlbumMaterial(card: AlbumCard, active: boolean, doubleSided = false) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!active || !el || card.hidden || !card.image) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const motion = () => { el.dataset.motion = media.matches || document.querySelector('.reduced-motion') ? 'off' : 'on'; };
    motion();
    media.addEventListener('change', motion);
    // Ảnh Secret có tên ngẫu nhiên: lấy chủ đề BL + thứ tự từ mã lá (3101–3105).
    const match = card.rarity === SECRET ? ['', 'BL', String(card.id % 100)] : card.image.match(/\/([A-Z]+)-(\d+)-/);
    Object.assign(el.dataset, { rarity: rarityName(card.rarity).toLowerCase(), cardTheme: match?.[1] ?? 'WC', cardIndex: String(Math.max(0, Number(match?.[2] ?? 1) - 1)), facing: 'front', frontReady: 'true' });
    let cancelled = false, dispose: (() => void) | undefined;
    renderer().then(r => {
      if (cancelled) return;
      const faces = doubleSided ? Array.from(el.querySelectorAll<HTMLElement>(':scope > .al-card')) : [el];
      dispose = r.mount(el, el, faces);
    }).catch(() => { /* Static full-card artwork remains available. */ });
    return () => { cancelled = true; media.removeEventListener('change', motion); dispose?.(); };
  }, [card.id, card.image, card.rarity, card.hidden, active, doubleSided]);
  return ref;
}
