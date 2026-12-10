import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import './event-menu.css';

// Bảng chọn sự kiện (người dùng 2026-12-09: "khi nhấn vào nút sự kiện thì sẽ hiện ra menu banner để chọn chơi sự kiện nào").
// Nút "Sự kiện" ở thanh dưới mở bảng này khi đang có từ 2 sự kiện trở lên (Đường chuyền siêu sao, G.O.A.T…); mỗi sự kiện một banner
// (cùng banner 268 × 150 ở trang chủ, phóng to), bấm banner là vào sự kiện. Esc / bấm nền / nút X để đóng.
export type EventMenuItem = { id: string; name: string; preview?: boolean; banner: ReactNode };

export default function EventMenu({ events, onClose }: { events: EventMenuItem[]; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);
  return <div className="em-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="em" role="dialog" aria-modal="true" aria-labelledby="em-title">
      <header className="em-head">
        <h2 id="em-title">Sự kiện</h2>
        <p>Chọn sự kiện để tham gia</p>
        <button type="button" className="em-close" onClick={onClose} aria-label="Đóng"><X aria-hidden="true"/></button>
      </header>
      <ul className="em-list">
        {events.map(ev => <li key={ev.id} className="em-item">
          <div className="em-slot"><div className="em-banner">{ev.banner}</div></div>
          <p className="em-name">{ev.name}{ev.preview && <small>Đang dựng · bản chạy thử</small>}</p>
        </li>)}
      </ul>
    </div>
  </div>;
}
