import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { SeasonBadge } from './badges';
import type { Tier } from './game';
import data from './season-guide.json';

// Bảng "Ý nghĩa các mùa thẻ" (banner sát dưới băng chuyền sự kiện ở trang chủ). Nội dung người dùng soạn ở Documents\ynghiamuathe.docx (2026-12-06):
// 54 mùa chia 3 mục (FC Online Việt Nam / máy chủ Trung Quốc / độc quyền TFC VIP), xếp theo thời gian ra mắt.
// Đổi nội dung: sửa file Word rồi chạy `python -I scripts/build-season-guide.py <file .docx>` → src/season-guide.json (đừng sửa tay file json).
export type SeasonGuideItem = { no: number; tier: Tier; name: string; date: string; text: string };
export type SeasonGuideGroup = { key: string; label: string; title: string; note: string; items: SeasonGuideItem[] };
export const SEASON_GUIDE = (data as { groups: SeasonGuideGroup[] }).groups;

// Tìm không phân biệt hoa / thường / dấu tiếng Việt, theo tên mùa, thời gian và ý nghĩa.
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
export function filterSeasonGuide(groups: readonly SeasonGuideGroup[], key: string, query: string): SeasonGuideGroup[] {
  const q = fold(query.trim());
  return groups.filter(g => key === 'all' || g.key === key)
    .map(g => ({ ...g, items: q ? g.items.filter(i => fold(`${i.name} ${i.date} ${i.text}`).includes(q)) : g.items }))
    .filter(g => g.items.length);
}
// "BOE21 (Best of Europe 21)" → dòng chính + dòng phụ; "06/2019 (bổ sung nhiều đợt)" cũng vậy.
const split = (s: string) => { const m = /^(.*?)\s*\((.+)\)$/.exec(s); return m ? [m[1], m[2]] as const : [s, ''] as const; };

export default function SeasonGuide() {
  const [key, setKey] = useState('all');
  const [query, setQuery] = useState('');
  const shown = useMemo(() => filterSeasonGuide(SEASON_GUIDE, key, query), [key, query]);
  const total = SEASON_GUIDE.reduce((n, g) => n + g.items.length, 0);
  if (!total) return <p className="sg-empty">Nội dung đang được cập nhật.</p>;
  return <div className="sg">
    <p className="sg-intro">Ý nghĩa và thời gian ra mắt của <b>{total} mùa thẻ</b>, xếp từ cũ nhất đến mới nhất.</p>
    <div className="sg-tools">
      <div className="sg-chips" role="tablist" aria-label="Nhóm mùa thẻ">
        {[{ key: 'all', label: 'Tất cả', n: total }, ...SEASON_GUIDE.map(g => ({ key: g.key, label: g.label, n: g.items.length }))].map(c =>
          <button key={c.key} type="button" role="tab" aria-selected={key === c.key} className={`sg-chip sg-chip-${c.key}${key === c.key ? ' is-on' : ''}`} onClick={() => setKey(c.key)}>{c.label}<i>{c.n}</i></button>)}
      </div>
      <label className="sg-search"><Search size={15} aria-hidden="true"/>
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm mùa thẻ…" aria-label="Tìm mùa thẻ"/>
        {query && <button type="button" aria-label="Xoá tìm kiếm" onClick={() => setQuery('')}><X size={14}/></button>}
      </label>
    </div>
    <div className="sg-body">
      {shown.length === 0 && <p className="sg-empty">Không tìm thấy mùa thẻ phù hợp.</p>}
      {shown.map(g => <section key={g.key} className={`sg-group sg-group-${g.key}`}>
        <header><h3>{g.title}<i>{g.items.length} mùa</i></h3>{g.note && <p>{g.note}</p>}</header>
        <div className="sg-head" aria-hidden="true"><span>#</span><span>Mùa thẻ</span><span>Ra mắt</span><span>Ý nghĩa</span></div>
        <ul className="sg-list">{g.items.map(item => {
          const [name, sub] = split(item.name), [date, more] = split(item.date);
          return <li key={item.tier}>
            <span className="sg-no">{String(item.no).padStart(2, '0')}</span>
            <SeasonBadge tier={item.tier}/>
            <div className="sg-name"><b>{name}</b>{sub && <small>{sub}</small>}</div>
            <div className="sg-date"><time>{date}</time>{more && <small>{more}</small>}</div>
            <p className="sg-text">{item.text}</p>
          </li>;
        })}</ul>
      </section>)}
    </div>
  </div>;
}
