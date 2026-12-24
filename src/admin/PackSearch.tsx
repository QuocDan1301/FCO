import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { packGroup, searchPacks } from './pack-groups';
import type { PackOption } from './pack-groups';

// Ô chọn gói gõ được tên (người dùng 2026-12-25: "Thêm nhập tên gói ở phần tặng quà cho admin"): hơn 1.000 gói, kéo danh sách thả xuống rất lâu.
// Gõ không cần dấu, nhiều từ thì phải khớp đủ; nhiều gói sự kiện trùng tên nên mỗi dòng kèm nhóm và mã gói.
const SHOWN = 60;
export default function PackSearch({ packs, value, onChange, label = 'Gói', showLabel = true }: { packs: readonly PackOption[]; value: string; onChange: (id: string) => void; label?: string; showLabel?: boolean }) {
  const id = useId(), input = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null);
  const [text, setText] = useState(''), [open, setOpen] = useState(false), [at, setAt] = useState(0);
  const chosen = packs.find(p => p.id === value);
  // Đã chọn thì ô hiện tên gói; gõ lại là bỏ lựa chọn cũ để không tặng nhầm gói đang không thấy trên màn hình.
  const found = useMemo(() => (open ? searchPacks(packs, chosen ? '' : text) : []), [open, packs, text, chosen]);
  const shown = found.slice(0, SHOWN), active = Math.min(at, shown.length - 1);
  // Tài khoản ở cuối bảng: cuộn cho cả danh sách lọt vào khung nhìn.
  useEffect(() => { if (open) list.current?.scrollIntoView({ block: 'nearest' }); }, [open]);
  useEffect(() => { if (open) list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [open, active]);
  const pick = (pack: PackOption) => { onChange(pack.id); setText(''); setOpen(false); };
  const type = (next: string) => { if (value) onChange(''); setText(next); setAt(0); setOpen(true); };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!open) setOpen(true); else setAt(Math.max(0, Math.min(shown.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1)))); }
    else if (e.key === 'Enter' && open) { e.preventDefault(); if (shown[active]) pick(shown[active]); }
    else if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); }
  };
  return <div className="pa-field pa-pack-search">
    {showLabel && <label htmlFor={id}>{label}</label>}
    <div className="pa-pack-box">
      <input ref={input} id={id} role="combobox" aria-label={showLabel ? undefined : label} aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={open && shown[active] ? `${id}-${active}` : undefined}
        value={chosen ? chosen.name : text} placeholder="Gõ tên gói, vd. 24ep 114" autoComplete="off" spellCheck={false}
        onChange={e => type(e.target.value)} onFocus={() => { setAt(0); setOpen(true); }} onClick={e => { setOpen(true); if (chosen) e.currentTarget.select(); }} onBlur={() => setOpen(false)} onKeyDown={key}/>
      {(chosen || text) && <button type="button" className="pa-pack-clear" aria-label="Bỏ chọn gói" onMouseDown={e => e.preventDefault()} onClick={() => { type(''); input.current?.focus(); }}><X size={15}/></button>}
      {open && <ul ref={list} id={`${id}-list`} className="pa-pack-list" role="listbox" aria-label={label} onMouseDown={e => e.preventDefault()}>
        {shown.map((p, i) => <li key={p.id} id={`${id}-${i}`} role="option" aria-selected={i === active} onMouseMove={() => { if (i !== active) setAt(i); }} onClick={() => pick(p)}><b>{p.name}</b><small>{packGroup(p)} · {p.id}</small></li>)}
        {!shown.length && <li className="pa-pack-none">Không có gói nào khớp "{text.trim()}".</li>}
        {found.length > SHOWN && <li className="pa-pack-none">Còn {found.length - SHOWN} gói, gõ thêm để lọc.</li>}
      </ul>}
    </div>
    {chosen && <small>{packGroup(chosen)} · {chosen.id}</small>}
  </div>;
}
