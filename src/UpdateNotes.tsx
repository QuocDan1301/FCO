import { Megaphone } from 'lucide-react';
import type { UpdateNote } from './update-notes';

// Kiểu chữ ở src/home-banners.css (HomeEventBanners nạp sẵn). Tách file riêng, không import CSS, để test dựng được.

/** Banner "Thông tin cập nhật" ngay dưới băng chuyền, trên banner Ý nghĩa các mùa thẻ (người dùng 2026-12-06): cùng khuôn, loa vàng bên trái, ngày cập nhật ở dòng phụ,
 *  nhãn MỚI khi người chơi chưa mở bản mới nhất. Bấm mở bảng UpdateNotes. */
export function UpdateNotesBanner({ latest, fresh, onOpen }: { latest: UpdateNote | null; fresh: boolean; onOpen: () => void }) {
  return <button type="button" className="hb-season hb-news" onClick={onOpen} aria-haspopup="dialog" aria-label={`Thông tin cập nhật${latest ? ` ngày ${latest.date}` : ''}${fresh ? ' · mới' : ''} · bấm để xem`}>
    <span className="hb-news-icon" aria-hidden="true"><Megaphone/></span>
    <span className="hb-season-text"><b>THÔNG TIN CẬP NHẬT</b><small>{latest ? `Cập nhật ngày ${latest.date}` : 'Xem các thay đổi'} <i aria-hidden="true">›</i></small></span>
    {fresh && <span className="hb-news-new">MỚI</span>}
    <span className="hb-season-shine" aria-hidden="true"/>
  </button>;
}

/** Nội dung bảng Thông tin cập nhật: mỗi đợt một khối (ngày + danh sách thay đổi), mới nhất trên cùng. */
export function UpdateNotes({ notes }: { notes: readonly UpdateNote[] }) {
  if (!notes.length) return <p className="un-empty">Chưa có thông tin cập nhật.</p>;
  return <div className="un">{notes.map((n, i) => <section key={n.date} className={`un-block${i === 0 ? ' is-latest' : ''}`}>
    <h3>{n.title ?? 'Cập nhật ngày'} {n.date}{i === 0 && <em>Mới nhất</em>}</h3>
    <ul>{n.items.map(item => <li key={item}>{item}</li>)}</ul>
  </section>)}</div>;
}
