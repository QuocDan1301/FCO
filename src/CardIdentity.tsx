import { useEffect, useRef, useState } from 'react';
import { SeasonBadge } from './badges';
import type { Player } from './game';
import { watchName } from './nameMarquee';

// These seasons already have an inline badge and a clean name plate.
const INLINE_BADGE = new Set(['ch', 'db', 'el', 'my', 'naruto', 'pxr', 'bluelock', 'ts25', 'tsubasa']);
const images = new Map<string, Promise<HTMLImageElement>>();
function loadIdentityImage(source: string) {
  let result = images.get(source);
  if (!result) {
    result = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image); image.onerror = reject;
      image.src = source;
    });
    if (images.size >= 128) images.delete(images.keys().next().value!);
    images.set(source, result);
    result.catch(() => images.delete(source));
  }
  return result;
}

/** Restore the small baked badge area, then lay badge and name out as one row.
 * The original portrait, position, wage, flag and emblems stay in their native
 * artwork plane and retain the exact season-specific proportions. */
export default function CardIdentity({ player, source }: { player: Player; source?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const name = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);
  const inline = INLINE_BADGE.has(player.tier);
  useEffect(() => {
    if (inline || !source) return;
    let live = true;
    setReady(false);
    const root = name.current?.closest<HTMLElement>('.card-artwork');
    if (!root || !canvas.current) return;
    const paint = async () => {
      try {
        const image = await loadIdentityImage(source);
        if (!live || !canvas.current || !name.current || root.clientWidth < 1) return;
        const style = getComputedStyle(root), textStyle = getComputedStyle(name.current);
        const nx = parseFloat(style.getPropertyValue('--nx')) / 100;
        const ny = parseFloat(style.getPropertyValue('--ny')) / 100;
        const font = parseFloat(textStyle.fontSize) * image.naturalWidth / root.clientWidth;
        if (![nx, ny, font].every(Number.isFinite) || font < 1) return;
        const w = image.naturalWidth, h = image.naturalHeight;
        const context = canvas.current.getContext('2d', { willReadFrequently: true });
        if (!context) return;
        canvas.current.width = w; canvas.current.height = h;
        context.clearRect(0, 0, w, h);
        context.drawImage(image, 0, 0);
        // The old badge sits immediately before the pre-calibrated name.
        // ITM/IP provide exact badge coordinates; other standard cards use
        // the same text-sized badge area as the original FCO name plate.
        const ibx = parseFloat(style.getPropertyValue('--ibx')) / 100;
        const iby = parseFloat(style.getPropertyValue('--iby')) / 100;
        const exact = ['eternal', 'prime'].includes(player.tier) && Number.isFinite(ibx) && Number.isFinite(iby);
        const x0 = Math.max(2, Math.floor(exact ? ibx * w - 2 : nx * w - font * 1.8));
        const x1 = Math.min(w - 3, Math.ceil(exact ? ibx * w + w * .093 + 2 : nx * w - font * .17));
        const y0 = Math.max(0, Math.floor(exact ? iby * h - 2 : ny * h - font * 1.1));
        const y1 = Math.min(h, Math.ceil(exact ? iby * h + h * .066 + 2 : ny * h + font * .31));
        if (x1 <= x0 || y1 <= y0) return;
        const pixels = context.getImageData(0, 0, w, h);
        const patch = context.createImageData(x1 - x0, y1 - y0);
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
          const t = (x - x0 + 1) / (x1 - x0 + 1);
          const left = (y * w + x0 - 2) * 4, right = (y * w + x1 + 2) * 4;
          const offset = ((y - y0) * patch.width + x - x0) * 4;
          for (let channel = 0; channel < 4; channel++) patch.data[offset + channel] = pixels.data[left + channel] * (1 - t) + pixels.data[right + channel] * t;
        }
        context.clearRect(0, 0, w, h);
        context.putImageData(patch, x0, y0);
        if (live) setReady(true);
      } catch { /* Keep the original name/badge if an image cannot be read. */ }
    };
    void paint();
    const observer = new ResizeObserver(() => { void paint(); }); observer.observe(root);
    void document.fonts.ready.then(() => { if (live) void paint(); });
    return () => { live = false; observer.disconnect(); };
  }, [player.id, player.tier, source, inline]);
  useEffect(() => {
    const box = name.current;
    if (!box) return;
    // BL already has an inline animated badge. Fit it with the name, without a marquee.
    const fitInline = player.tier === 'bluelock';
    const stopWatching = fitInline ? undefined : watchName(box);
    if (!ready && !fitInline) return stopWatching;
    const fit = () => {
      const group = box.firstElementChild as HTMLElement | null;
      if (!group || box.clientWidth < 1) return;
      box.style.setProperty('--identity-scale', '1');
      const ratio = Math.min(1, (box.clientWidth - 2) / Math.max(1, group.scrollWidth));
      box.style.setProperty('--identity-scale', String(fitInline ? ratio : Math.max(.6, ratio)));
    };
    fit();
    const observer = new ResizeObserver(fit); observer.observe(box);
    let live = true;
    void document.fonts.ready.then(() => { if (live) fit(); });
    return () => { live = false; observer.disconnect(); stopWatching?.(); };
  }, [ready, player.name, player.tier]);
  return <>
    {!inline && <canvas ref={canvas} className="card-season-repair" aria-hidden="true" hidden={!ready}/>}
    <span ref={name} className={`face-art-name${ready ? ' face-art-identity' : ''}`} aria-hidden="true"><b>{ready && <SeasonBadge tier={player.tier}/>}<span className="card-identity-text">{player.name}</span></b></span>
  </>;
}
