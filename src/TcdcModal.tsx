import { useEffect, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';

// Hộp thoại chung của Thăng cấp đỉnh cao (khung kẹo + nơ, bảng tiêu đề đỏ) — đo từ ảnh thiết kế người dùng gửi 2026-12-24. Toạ độ px màn 1905 × 942.
const U = (file: string) => `${import.meta.env.BASE_URL}assets/tcdc/ui/${file}.webp`;
const s = (n: number) => `calc(var(--s) * ${n})`;
const at = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: s(x), top: s(y), width: s(w), height: s(h) });
const bg = (file: string): CSSProperties => ({ backgroundImage: `url(${U(file)})` });

// tall: hộp quà / chọn quà dùng cả phần trống phía trên; bảng Hướng dẫn giữ đúng vị trí ảnh thiết kế.
// small: khung CHÚC MỪNG thấp hơn (ảnh thiết kế 37.png).
// stage: khung dọc không tiêu đề (Quà của các tầng, ảnh thiết kế 49.png) · wheel: Vòng quay đặc biệt. Hai ảnh đó chụp ở màn cao 769 px → toạ độ × 1,225.
type Box = [x: number, y: number, w: number, h: number];
const LOOKS: Record<'guide' | 'tall' | 'small' | 'stage' | 'wheel', { frame: Box; head?: Box; body: Box; x: Box; art?: string; headArt?: string }> = {
  guide: { frame: [306, 56, 1283, 877], head: [498, 11, 886, 145], body: [410, 272, 1077, 592], x: [1622, 72, 43, 40] },
  tall: { frame: [306, 56, 1283, 877], head: [498, 11, 886, 145], body: [385, 178, 1127, 700], x: [1622, 72, 43, 40] },
  small: { frame: [403, 177, 1100, 586], head: [504, 132, 887, 145], body: [445, 300, 1016, 420], x: [1536, 195, 43, 40] },
  stage: { frame: [628, 40, 649, 861], body: [628, 40, 649, 861], x: [1218, 56, 34, 32], art: 'popup-small' },
  wheel: { frame: [300, 58, 1305, 871], head: [626, 25, 644, 105], body: [300, 58, 1305, 871], x: [1541, 72, 34, 32], headArt: 'title-wheel' },
};
// Tải trước ảnh khung để hộp mở ra không bị trống nền một nhịp.
export const preloadTcdcModal = () => ['popup', 'title-modal', 'close', 'popup-small', 'title-wheel'].forEach(f => { new Image().src = U(f); });

export default function TcdcModal({ title, tall = false, small = false, look = small ? 'small' : tall ? 'tall' : 'guide', onClose, children }: { title: string; tall?: boolean; small?: boolean; look?: keyof typeof LOOKS; onClose: () => void; children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null), close = useRef(onClose), L = LOOKS[look];
  close.current = onClose;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    body.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close.current(); } };
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('keydown', key, true); back?.focus?.({ preventScroll: true }); };
  }, []);
  return createPortal(<div className={`tcdc-modal is-${look}`} role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
    <div className="tcdc-modal-stage">
      <div className="tcdc-modal-frame" style={{ ...at(...L.frame), ...bg(L.art ?? 'popup') }} onClick={e => e.stopPropagation()}/>
      {L.head && <h2 style={{ ...at(...L.head), ...bg(L.headArt ?? 'title-modal') }} onClick={e => e.stopPropagation()}>{title}</h2>}
      <div ref={body} className="tcdc-modal-body" tabIndex={0} style={at(...L.body)} onClick={e => e.stopPropagation()}>{children}</div>
      <button type="button" className="tcdc-modal-x" style={at(...L.x)} onClick={onClose} aria-label="Đóng"><img src={U('close')} alt=""/></button>
    </div>
  </div>, document.body);
}
