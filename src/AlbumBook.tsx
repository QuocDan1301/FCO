import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Award, BookOpen, Check, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CircleCheck, Crown, Diamond, Gift, LockKeyhole, Search, Trophy, X } from 'lucide-react';
import { PER_SPREAD, RARITIES, countOf, fold, pageFull, pageHave, pageReady, rarityName, spreadsOf } from './album';
import type { AlbumCard, AlbumPageData, AlbumState, Spread } from './album';
import AlbumCardView, { AlbumCardBack } from './AlbumCardView';
import { isConstrainedDevice } from './preload';

type Props = {
  state: AlbumState; index: number; setIndex: (i: number) => void;
  onCard: (c: AlbumCard) => void; onClaim: (id: string) => void; busy: boolean;
};
const ordinal = (n: number) => String(n).padStart(2, '0');

const Pips = ({ rarity }: { rarity: number }) => <span className={`al-pips is-r${rarity}`} aria-hidden="true">{RARITIES.slice(0, 5).map((_, i) => <i key={i} className={i < rarity ? 'is-on' : ''}/>)}</span>;
// Độ nghiêng rất nhẹ của từng lá, như dán bằng tay; cố định theo mã lá.
const tilt = (id: number) => `${((id * 37 % 13) - 6) / 10}deg`;

export default function AlbumBook({ state, index, setIndex, onCard, onClaim, busy }: Props) {
  const spreads = useMemo(() => spreadsOf(state.pages), [state.pages]);
  const at = Math.min(index, spreads.length - 1), spread = spreads[at];
  const [turn, setTurn] = useState<{ from: number; to: number; dir: 'next' | 'prev' } | null>(null);
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const touch = useRef<{x: number; y: number} | null>(null);
  const go = (i: number) => {
    if (i < 0 || i >= spreads.length || i === at) return;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && !document.querySelector('.reduced-motion')) {
      setTurn({ from: at, to: i, dir: i > at ? 'next' : 'prev' });
    }
    setIndex(i);
  };
  useEffect(() => {
    const selected = nav.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (selected) selected.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [spread?.page.id, query, collapsed]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || document.querySelector('.al-open,[aria-modal="true"]') ||
          (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable=true]'))) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(at + (e.key === 'ArrowLeft' ? -1 : 1)); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  if (!spread) return <p className="al-empty">Sổ chưa có trang nào.</p>;
  const { page } = spread, ready = pageReady(state, page);
  const term = fold(query.trim());
  const matches = state.pages.filter((p, i) => !term || fold(p.name).includes(term) || String(i + 1) === term ||
    p.cards.some(c => !c.hidden && fold(c.name + ' ' + (c.note ?? '')).includes(term)));
  const chapter = (p: AlbumPageData) => {
    const i = state.pages.indexOf(p), h = pageHave(state, p), on = p.id === page.id;
    return <button key={p.id} type="button" aria-current={on ? 'page' : undefined} className={`al-chapter${on ? ' is-on' : ''}${p.secret ? ' is-secret' : ''}`} onClick={() => go(spreads.findIndex(s => s.page.id === p.id))}>
      <em>{p.secret ? <Diamond size={16}/> : ordinal(i + 1)}</em><b>{p.name}</b>
      {pageReady(state, p) ? <Gift size={16} aria-label="Có quà chưa nhận"/> : h === p.cards.length ? <CircleCheck size={16} aria-label="Đã đủ bài"/> : null}
      <span>{h}/{p.cards.length}</span>
    </button>;
  };
  const slot = (card: AlbumCard, i: number, s: Spread) => {
    const n = countOf(state, card.id);
    const matched = term && !card.hidden && fold(card.name + ' ' + (card.note ?? '')).includes(term);
    return <li key={card.id} className={matched ? 'is-found' : undefined} style={n && !s.page.secret ? { rotate: tilt(card.id) } : undefined}><button type="button" className={`al-slot${n ? ' is-in' : ''}`} onClick={() => onCard(card)}
      aria-label={`${card.name}, ${rarityName(card.rarity)}, ${n ? `đang có ${n}` : 'chưa có'}`} title={card.name}>
      {n ? <AlbumCardView card={card} count={n}/> : <span className={`al-hole is-r${card.rarity}`}>
        {card.hidden ? <><AlbumCardBack rarity={card.rarity}/><LockKeyhole size={26}/><b>?</b><span>Secret</span></> : <><b>{ordinal(s.from + i + 1)}</b><span>{card.name}</span><Pips rarity={card.rarity}/></>}
      </span>}
    </button></li>;
  };
  // moving: tờ đang lật mang theo nửa tấm poster của trang bí mật (bình thường poster nằm chung cho cả hai trang).
  const leaf = (s: Spread, side: 'left' | 'right', moving = false, light = false) => {
    const left = side === 'left', p = s.page, h = pageHave(state, p), full = pageFull(state, p);
    const number = state.pages.indexOf(p) + 1, start = left ? 0 : PER_SPREAD / 2;
    return <div className={`al-paper is-${side}${p.secret ? ' is-secret' : ''}`}>
      {left ? <div className="al-heading"><span className="al-ribbon">{p.secret ? <Crown/> : ordinal(number)}</span>
        <h2 className={p.name.length > 24 ? 'is-long' : ''}>{p.name}{s.parts > 1 && ` (${s.part + 1}/${s.parts})`}</h2></div>
        : <div className="al-progress">
          {full ? <Trophy aria-hidden="true"/> : <BookOpen aria-hidden="true"/>}
          <div><strong>{full ? 'Đã hoàn thành' : `Còn thiếu ${p.cards.length - h} lá`}</strong>
          <div className="al-track" role="progressbar" aria-label={`Tiến độ trang ${p.name}`} aria-valuemin={0} aria-valuemax={p.cards.length} aria-valuenow={h}>
            {p.cards.map(c => <i key={c.id} className={countOf(state, c.id) ? 'filled' : ''}/>)}
          </div></div><b>{h} / {p.cards.length}</b>
        </div>}
      {!p.secret && <ul className="al-leaf">
        {s.cards.slice(start, start + PER_SPREAD / 2).map((c, j) => light ? <li key={c.id}><span className="al-slot"><span className={`al-hole is-r${c.rarity}`}><b>{ordinal(s.from + start + j + 1)}</b></span></span></li> : slot(c, start + j, s))}
        {!left && s.cards.length === 15 && <li className={`al-seal${full ? ' is-complete' : ''}`} aria-hidden="true"><div><Award/><strong>TFC</strong><span>★ ★ ★</span></div></li>}
      </ul>}
      {moving && p.secret && <div className={`al-poster-half is-${side}`}><div><ul className="al-leaf is-poster">{s.cards.map((c, i) => slot(c, i, s))}</ul></div></div>}
      <div className="al-folio" aria-hidden="true"><span>{ordinal(2 * spreads.indexOf(s) + (left ? 1 : 2))}</span><i/><Diamond size={9}/></div>
    </div>;
  };
  const old = turn && turn.to === at ? spreads[turn.from] : null;
  const next = turn?.dir === 'next';
  const sheets = old && turn ? Math.abs(turn.to - turn.from) : 0;   // lật đúng số tờ giữa hai chỗ; càng xa các tờ càng sát nhau (cả lượt ≤ ~1,9 giây)
  const gap = sheets > 1 ? Math.min(150, 1250 / (sheets - 1)) : 0;
  // Lật một tờ: cắt tờ giấy thành nhiều dải nối nhau để giấy cong thật; lật nhiều tờ một lúc thì tờ cứng cho nhẹ máy.
  const strips = sheets === 1 ? (isConstrainedDevice() ? 5 : 9) : 0;
  const bend = (front: ReactNode, back: ReactNode, k = 0): ReactNode => k < strips && <div className="al-strip" style={{ '--n': strips, '--k': k, '--m': strips - 1 - k } as CSSProperties}>
    <div className="al-face">{front}</div><div className="al-face is-back">{back}</div>{bend(front, back, k + 1)}
  </div>;
  const quick = sheets > (isConstrainedDevice() ? 4 : 10);          // lật quá nhanh để đọc: các tờ giữa chỉ vẽ ô số, không tải ảnh lá bài
  return <div className={`al-desk${collapsed ? ' is-collapsed' : ''}`}>
    <aside className="al-directory" hidden={collapsed}>
      <div className="al-index-title"><h2>Chủ đề</h2><span>{state.pages.filter(p => pageFull(state, p)).length}/{state.pages.length} hoàn thành</span></div>
      <label className="al-search"><Search size={16}/><input type="search" value={query} placeholder="Tìm chủ đề, thẻ…" aria-label="Tìm chủ đề hoặc thẻ" onChange={e => setQuery(e.target.value)}
        onKeyDown={e => { if (e.key === 'Escape') setQuery(''); if (e.key === 'Enter' && matches.length) go(spreads.findIndex(s => s.page.id === matches[0].id)); }}/>
        {query && <button type="button" aria-label="Xóa tìm kiếm" onClick={() => setQuery('')}><X size={16}/></button>}</label>
      <nav ref={nav} className="al-index" aria-label="Chủ đề">
        {matches.filter(p => !p.secret).map(chapter)}
        {!matches.length && <p className="al-empty">Không tìm thấy thẻ hay chủ đề phù hợp.</p>}
      </nav>
      {matches.filter(p => p.secret).map(chapter)}
    </aside>
    <div className="al-bookwrap">
      <div className="al-binding">
        <div className={`al-book${page.secret ? ' is-secret' : ''}`} style={{ '--read': spreads.length > 1 ? at / (spreads.length - 1) : 0 } as CSSProperties}
          onTouchStart={e => { const t = e.touches[0]; touch.current = e.touches.length === 1 ? { x:t.clientX, y:t.clientY } : null; }}
          onTouchEnd={e => { const t = e.changedTouches[0], from = touch.current; touch.current = null; if (!from) return;
            const dx = t.clientX - from.x; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(t.clientY - from.y) * 1.5) go(at + (dx < 0 ? 1 : -1)); }}>
          <i className="al-stack is-left" aria-hidden="true"/><i className="al-stack is-right" aria-hidden="true"/>
          {leaf(spread, 'left')}{leaf(spread, 'right')}
          {page.secret && <ul className="al-leaf is-poster">{spread.cards.map((c, i) => slot(c, i, spread))}</ul>}
          {/* Trang cũ phía tờ giấy sẽ đáp xuống: giữ nguyên tới khi lật xong, không để nội dung mới lộ ra trước. */}
          {old && <div key={`still-${at}`} className={`al-still is-${next ? 'left' : 'right'}`} inert aria-hidden="true">{leaf(old, next ? 'left' : 'right', true)}</div>}
          {old && <div key={`cast-${turn?.from}-${at}`} className={`al-cast is-${next ? 'next' : 'prev'}`} aria-hidden="true"/>}
          {old && turn && <div key={`${turn.from}-${at}`} className={`al-turns is-${turn.dir}`} inert aria-hidden="true">
            {Array.from({ length: sheets }, (_, i) => {   // mỗi tờ = 2 trang: mặt trước là trang đang đọc, mặt sau là trang kế
              const a = turn.from + (next ? i : -i), b = a + (next ? 1 : -1), light = quick && i > 1 && i < sheets - 2;
              const front = leaf(spreads[a], next ? 'right' : 'left', true, light), back = leaf(spreads[b], next ? 'left' : 'right', true, light);
              return <div key={i} className={`al-turn is-${turn.dir}${strips ? ' is-soft' : ''}`} onAnimationEnd={e => { if (i === sheets - 1 && e.target === e.currentTarget && e.animationName === 'al-page-turn') setTurn(null); }}
                style={{ '--at': `${Math.round(i * gap)}ms`, '--gap': `${Math.ceil(gap) + 40}ms`, '--lift': `${((sheets - i) * .2).toFixed(1)}px` } as CSSProperties}>
                {strips ? bend(front, back) : <>{front}{back}</>}
              </div>;
            })}
          </div>}
          {at > 0 && <button type="button" className="al-ear is-prev" tabIndex={-1} aria-hidden="true" title="Trang trước" onClick={() => go(at - 1)}/>}
          {at < spreads.length - 1 && <button type="button" className="al-ear is-next" tabIndex={-1} aria-hidden="true" title="Trang sau" onClick={() => go(at + 1)}/>}
          <div className="al-spine" aria-hidden="true"><i/></div>
        </div>
        <i className="al-corner tl"/><i className="al-corner tr"/><i className="al-corner bl"/><i className="al-corner br"/>
      </div>
      <footer className="al-foot">
        <button type="button" className="al-nav al-collapse" aria-label={collapsed ? 'Hiện mục lục' : 'Thu gọn mục lục'} title={collapsed ? 'Hiện mục lục' : 'Thu gọn mục lục'} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <ChevronsRight/> : <ChevronsLeft/>}</button>
        <div className="al-pager">
          <button type="button" className="al-nav" disabled={at === 0} onClick={() => go(at - 1)} aria-label="Trang trước"><ChevronLeft size={20}/></button>
          <select aria-label="Chuyển chủ đề" value={at} onChange={e => go(Number(e.target.value))}>{spreads.map((s, i) => <option key={i} value={i}>{ordinal(i+1)} · {s.page.name}{s.parts > 1 ? ` (${s.part + 1})` : ''}</option>)}</select>
          <span aria-live="polite">{at + 1} / {spreads.length}</span>
          <button type="button" className="al-nav" disabled={at === spreads.length - 1} onClick={() => go(at + 1)} aria-label="Trang sau"><ChevronRight size={20}/></button>
        </div>
        <div className="al-reward">
          <Gift size={20} aria-hidden="true"/><span>{page.rewardText ?? 'Phần thưởng đang cập nhật'}</span>
          {page.claimed ? <em><Check size={16}/>Đã nhận</em> : page.reward?.length ? <button type="button" className="al-btn" disabled={!ready || busy} onClick={() => onClaim(page.id)}>Nhận quà</button> : null}
        </div>
      </footer>
    </div>
  </div>;
}
