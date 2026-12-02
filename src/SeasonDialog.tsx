import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Search, X } from 'lucide-react';
import { SeasonBadge } from './badges';
import { normalizeSearch } from './SearchPicker';
import type { Tier } from './game';
import './season-dialog.css';

// Bảng chọn mùa của TTCN (người dùng 2026-12-01, theo ảnh FC Online): tiêu đề "Mùa" + nút đóng, ô gõ từ khóa, lưới 3 cột huy hiệu + tên mùa,
// dưới cùng "Tạo lại" (bỏ hết lựa chọn) và "Xác nhận". Chọn nhiều mùa; chỉ áp dụng khi bấm Xác nhận — đóng bằng ✕ / Esc / bấm ra ngoài thì giữ bộ lọc cũ.
// Dùng chung cho nút "Mùa thẻ độc quyền TFC VIP" (title riêng; ít mùa thì bảng tự thấp lại, lớp is-short).
// Gắn thẳng vào body để không dính luật riêng của trang TTCN (không bo góc, phủ dưới thanh tím).
export type SeasonChoice = { value: string; text: string; key?: string };
export default function SeasonDialog({ value, list, onConfirm, onClose, title = 'Mùa' }: { value: string; list: SeasonChoice[]; onConfirm: (v: string) => void; onClose: () => void; title?: string }) {
  const [draft, setDraft] = useState<string[]>(() => value ? value.split(',') : []);
  const [query, setQuery] = useState('');
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', key, true);
    return () => document.removeEventListener('keydown', key, true);
  }, [onClose]);
  const needle = normalizeSearch(query);
  const shown = useMemo(() => needle ? list.filter(o => (o.key ?? normalizeSearch(`${o.text} ${o.value}`)).includes(needle)) : list, [list, needle]);
  const toggle = (id: string) => setDraft(d => d.includes(id) ? d.filter(x => x !== id) : [...d, id]);
  // Giữ thứ tự mùa như danh sách để bộ lọc đã lưu không đổi theo thứ tự bấm.
  const confirm = () => { onConfirm(list.filter(o => draft.includes(o.value)).map(o => o.value).join(',')); onClose(); };
  return createPortal(<div className="ssd-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className={`ssd${list.length <= 9 ? ' is-short' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <header><h2>{title}</h2><button type="button" className="ssd-x" aria-label="Đóng" onClick={onClose}><X size={30} strokeWidth={1.6}/></button></header>
      <form className="ssd-search" role="search" onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}>
        <input type="search" enterKeyHint="search" autoComplete="off" aria-label="Tìm mùa" placeholder="Vui lòng nhập từ khóa tìm kiếm." value={query} onChange={e => setQuery(e.target.value.slice(0, 40))}/>
        <button type="submit" aria-label="Tìm"><Search size={24} strokeWidth={2.6}/></button>
      </form>
      <div className="ssd-grid" role="listbox" aria-multiselectable="true" aria-label="Mùa thẻ">
        {shown.map(o => { const on = draft.includes(o.value);
          return <button type="button" role="option" aria-selected={on} className={on ? 'is-on' : undefined} key={o.value} onClick={() => toggle(o.value)}>
            <SeasonBadge tier={o.value as Tier}/><span>{o.text}</span>{on && <Check size={20} strokeWidth={3} aria-hidden="true"/>}</button>; })}
        {!shown.length && <p className="ssd-empty">Không có mùa nào khớp “{query.trim()}”.</p>}
      </div>
      <footer>
        <button type="button" className="ssd-reset" disabled={!draft.length && !query} onClick={() => { setDraft([]); setQuery(''); }}>Tạo lại</button>
        <span role="status">{draft.length ? `Đã chọn ${draft.length} mùa` : 'Chưa chọn mùa nào'}</span>
        <button type="button" className="ssd-ok" onClick={confirm}>Xác nhận</button>
      </footer>
    </div>
  </div>, document.body);
}
