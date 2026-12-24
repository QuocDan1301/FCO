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
// Tải trước ảnh khung để hộp mở ra không bị trống nền một nhịp.
export const preloadTcdcModal = () => ['popup', 'title-modal', 'close'].forEach(f => { new Image().src = U(f); });

export default function TcdcModal({ title, tall = false, small = false, onClose, children }: { title: string; tall?: boolean; small?: boolean; onClose: () => void; children: ReactNode }) {
  const body = useRef<HTMLDivElement>(null), close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    body.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close.current(); } };
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('keydown', key, true); back?.focus?.({ preventScroll: true }); };
  }, []);
  return createPortal(<div className="tcdc-modal" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
    <div className="tcdc-modal-stage">
      <div className="tcdc-modal-frame" style={{ ...(small ? at(403, 177, 1100, 586) : at(306, 56, 1283, 877)), ...bg('popup') }} onClick={e => e.stopPropagation()}/>
      <h2 style={{ ...(small ? at(504, 132, 887, 145) : at(498, 11, 886, 145)), ...bg('title-modal') }} onClick={e => e.stopPropagation()}>{title}</h2>
      <div ref={body} className="tcdc-modal-body" tabIndex={0} style={small ? at(445, 300, 1016, 420) : tall ? at(385, 178, 1127, 700) : at(410, 272, 1077, 592)} onClick={e => e.stopPropagation()}>{children}</div>
      <button type="button" className="tcdc-modal-x" style={small ? at(1536, 195, 43, 40) : at(1622, 72, 43, 40)} onClick={onClose} aria-label="Đóng"><img src={U('close')} alt=""/></button>
    </div>
  </div>, document.body);
}
