import { useEffect, useLayoutEffect, useRef } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { X } from 'lucide-react';
import type { AlbumCard } from './album';
import AlbumCardView, { AlbumCardBack } from './AlbumCardView';
import { useAlbumMaterial } from './album-material';

type Props = { card: AlbumCard; owned: boolean; onClose: () => void; children?: ReactNode };
type Gesture = { id: number; x: number; y: number; yaw: number; pitch: number; width: number; moved: boolean };
const clampPitch = (pitch: number) => Math.max(-65, Math.min(65, pitch));

export default function AlbumCardSpin({ card, owned, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const surface = useAlbumMaterial(card, owned && !card.hidden, true);
  const gesture = useRef<Gesture | null>(null);
  const angle = useRef({ yaw: 0, pitch: 0, back: false });
  const frame = useRef(0);
  const stop = () => { cancelAnimationFrame(frame.current); frame.current = 0; };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  // Rotate the inner surface only. The outer pointer target keeps its full width even at 90°.
  function draw(yaw: number, pitch: number) {
    const el = surface.current;
    if (!el) return;
    const back = Math.cos(yaw * Math.PI / 180) < 0;
    // Leave room for the diagonal corners and their light trails during a tilted turn.
    const scale = 1 - .16 * Math.abs(Math.sin(yaw * Math.PI / 180) * Math.sin(pitch * Math.PI / 90));
    el.style.transform = `scale3d(${scale},${scale},${scale}) rotateX(${pitch}deg) rotateY(${yaw}deg)`;
    if (back !== angle.current.back) {
      el.dataset.facing = back ? 'back' : 'front';
    }
    angle.current = { yaw, pitch, back };
  }
  function turn(yaw: number, pitch: number) {
    stop();
    const start = performance.now(), from = angle.current;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('.reduced-motion')) {
      draw(yaw, pitch);
      return;
    }
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 400));
      const k = t * t * (3 - 2 * t);
      draw(from.yaw + (yaw - from.yaw) * k, from.pitch + (pitch - from.pitch) * k);
      frame.current = t < 1 ? requestAnimationFrame(tick) : 0;
    };
    frame.current = requestAnimationFrame(tick);
  }
  const reset = () => turn(Math.round(angle.current.yaw / 360) * 360, 0);
  const flip = () => {
    const { yaw, back } = angle.current;
    const target = back ? 0 : 180;
    turn(target + 360 * Math.round((yaw - target) / 360), 0);
  };

  function startDrag(e: PointerEvent<HTMLSpanElement>) {
    if (e.button !== 0 || !e.isPrimary || gesture.current) return;
    stop();
    const el = e.currentTarget;
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId);
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: angle.current.yaw,
      pitch: angle.current.pitch, width: Math.max(1, el.getBoundingClientRect().width), moved: false };
  }
  function drag(e: PointerEvent<HTMLSpanElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.moved && Math.hypot(dx, dy) < 5) return;
    g.moved = true;
    draw(g.yaw + 180 * dx / g.width, clampPitch(g.pitch - 90 * dy / g.width));
  }
  function finish(e: PointerEvent<HTMLSpanElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    if (e.type === 'pointerup') drag(e);
    gesture.current = null;
    if (e.currentTarget.hasPointerCapture(g.id)) e.currentTarget.releasePointerCapture(g.id);
    if (!g.moved && e.type === 'pointerup') flip();
  }

  return <dialog ref={dialog} className="al-showcase" aria-modal="true" aria-label={card.name}
    onCancel={e => { e.preventDefault(); onClose(); }}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <span className="al-spin-frame">
    {card.hidden ? <AlbumCardBack rarity={card.rarity}/> :
    <span className="al-spin-target" tabIndex={0} role="button" aria-label={`${card.name}. Kéo để xoay 360°, chạm để lật. Dùng phím mũi tên để xoay, Home để đặt lại.`}
      onPointerDown={startDrag} onPointerMove={drag} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
      onClick={e => { if (e.detail === 0) flip(); }}
      onKeyDown={e => {
        if (gesture.current) return;
        const { yaw, pitch } = angle.current;
        switch (e.key) {
          case 'ArrowLeft': stop(); draw(yaw - 20, pitch); break;
          case 'ArrowRight': stop(); draw(yaw + 20, pitch); break;
          case 'ArrowUp': stop(); draw(yaw, clampPitch(pitch + 10)); break;
          case 'ArrowDown': stop(); draw(yaw, clampPitch(pitch - 10)); break;
          case 'Home': reset(); break;
          case 'Enter': case ' ': if (!e.repeat) flip(); break;
          default: return;
        }
        e.preventDefault();
        e.stopPropagation();
      }}>
      <span className="al-inspect" ref={surface}>
        <AlbumCardView card={card} className={owned ? '' : 'is-missing'}/>
        <AlbumCardBack rarity={card.rarity}/>
      </span>
    </span>}
    </span>
    {children && <div className="al-showcase-fit">{children}</div>}
    <button type="button" className="al-showcase-close" aria-label="Đóng" onClick={onClose}><X size={22}/></button>
  </dialog>;
}
