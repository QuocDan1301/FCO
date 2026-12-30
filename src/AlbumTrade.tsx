import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDownUp, Check, Plus, Search, TriangleAlert, X } from 'lucide-react';
import { RARITIES, canOffer, cardMap, countOf, fold, mixGaps, sparesOf, tradeWants, tradeable } from './album';
import type { AlbumCard, AlbumOffer, AlbumState, AlbumTrades } from './album';
import AlbumCardView from './AlbumCardView';

// Đổi bài (người dùng 2026-12-27): đăng tin tìm lá còn thiếu → người khác gửi đề nghị (xác nhận 1) → chủ tin xác nhận (xác nhận 2) → bài sang tay.
// Chỉ lá dư, tối đa 5 lá mỗi bên, hai bên bằng số lá ở từng độ hiếm. Máy chủ: 202612270012_fco_album_trade_confirm.sql.
// Giao diện từ 2026-12-30: bên trái là các mẩu tin, bên phải là bàn nỉ: nửa trên là phía người kia, nửa dưới là phía bạn. Chọn và xác nhận ngay trên bàn.
export type PostDraft = { want: number[]; give: number[] };
type Props = {
  state: AlbumState; list: AlbumTrades | null; busy: boolean; draft: PostDraft | null; setDraft: (d: PostDraft | null) => void;
  onPost: (d: PostDraft) => Promise<boolean>; onPostCancel: (id: number) => void; onOffer: (post: number, give: number[], take: number[]) => Promise<boolean>;
  onOfferCancel: (id: number) => void; onAnswer: (id: number, ok: boolean) => Promise<boolean>;
};
type View = 'find' | 'offers' | 'mine' | 'history';
type Tone = 'ok' | 'wait' | 'off';
type Slip = { id: number; title: string; status: string; tone: Tone; label: string; cards: AlbumCard[]; group?: string; time?: number };
const STEP = 30;
const NEWEST = -1; // vừa gửi đề nghị: mở đề nghị mới nhất của mình
const when = (ms: number) => new Date(ms).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
const SENT: Record<AlbumOffer['status'], [string, Tone]> = { pending: ['Chờ họ xác nhận', 'wait'], done: ['Đã đổi xong', 'ok'], declined: ['Bị từ chối', 'off'], cancelled: ['Bạn đã rút', 'off'], closed: ['Tin đã đóng', 'off'] };
const toggle = (ids: number[], id: number) => ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id];

// Một phía của bàn. pool = các lá chọn được (bấm để đặt lên / nhấc xuống); không có pool thì chỉ xem.
function Side({ who, title, cards, slots, state, mark, pool, blocked, empty, note, onPick }: {
  who: 'them' | 'me'; title: string; cards: AlbumCard[]; slots?: number; state: AlbumState; mark?: boolean; pool?: AlbumCard[]; blocked?: (c: AlbumCard) => string | null; empty?: string; note?: string; onPick?: (id: number) => void;
}) {
  const full = !!slots && cards.length >= slots, ids = cards.map(c => c.id), rest = pool?.filter(c => !ids.includes(c.id));
  return <section className={`al-side is-${who}${pool ? ' has-pool' : ''}`}>
    <h3>{title}{!!slots && <span>{cards.length}/{slots}</span>}</h3>
    <ul className="al-slots">
      {cards.map(c => <li key={c.id} className="al-placed">{onPick ? <button type="button" onClick={() => onPick(c.id)} aria-label={`Nhấc ${c.name} xuống`} title="Bấm để nhấc xuống"><AlbumCardView card={c} tag="Còn thiếu" isNew={mark && !countOf(state, c.id)}/></button> : <AlbumCardView card={c} tag="Còn thiếu" isNew={mark && !countOf(state, c.id)}/>}</li>)}
      {!!slots && Array.from({ length: Math.max(0, slots - cards.length) }, (_, i) => <li key={`e${i}`} className="al-spot" aria-hidden="true"/>)}
      {!slots && !cards.length && note && <li className="al-side-note">{note}</li>}
    </ul>
    {rest && <div className="al-pool">
      <p>{rest.length ? full ? `Đã đủ ${slots} lá` : note : ids.length ? 'Đã đặt hết lá lên bàn' : empty}</p>
      {!!rest.length && <ul>{rest.map(c => { const why = blocked?.(c); return <li key={c.id}><button type="button" disabled={full || !!why} onClick={() => onPick?.(c.id)} aria-label={`Đặt ${c.name} lên bàn${why ? `, ${why}` : ''}`} title={c.name}>
        <AlbumCardView card={c} count={who === 'me' ? countOf(state, c.id) : undefined} tag="Còn thiếu" isNew={mark && !countOf(state, c.id)}/>{why && <em>{why}</em>}</button></li>; })}</ul>}
    </div>}
  </section>;
}
function Bar({ tone, text, children }: { tone: Tone; text: ReactNode; children?: ReactNode }) {
  return <div className={`al-bar-mid is-${tone}`} role="status"><i aria-hidden="true">{tone === 'ok' ? <Check size={20}/> : tone === 'off' ? <TriangleAlert size={18}/> : <ArrowDownUp size={18}/>}</i><p>{text}</p>{children}</div>;
}

export default function AlbumTrade({ state, list, busy, draft, setDraft, onPost, onPostCancel, onOffer, onOfferCancel, onAnswer }: Props) {
  const [view, setView] = useState<View>('find');
  const [only, setOnly] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const [picks, setPicks] = useState<{ post: number; give: number[]; take: number[] }>({ post: 0, give: [], take: [] });
  const [sure, setSure] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [theme, setTheme] = useState('');
  const [rarity, setRarity] = useState(0);
  const [shown, setShown] = useState(STEP);
  const map = useMemo(() => cardMap(state), [state]);
  const wants = useMemo(() => tradeWants(state), [state]);
  const spares = useMemo(() => sparesOf(state), [state]);
  const pick = (ids: number[]) => ids.flatMap(id => map.get(id) ?? []);
  const { trade } = state.rules, left = Math.max(0, trade.daily - state.day.trades);
  if (state.sub) return <p className="al-empty">Acc phụ không đổi bài được.</p>;
  if (!list) return <p className="al-empty">Đang tải…</p>;

  const incoming = list.mine.flatMap(p => p.offers), waiting = incoming.filter(o => o.ok).length;
  const go = (v: View, id: number | null = null) => { setView(v); setChosen(id); setSure(null); };
  const choose = (id: number) => { setChosen(id); setSure(null); };

  // ===== Đăng tin: danh mục lá bài bên trái, bàn bên phải =====
  if (draft) {
    const term = fold(query.trim()), page = state.pages.find(p => p.id === theme), inPage = page && new Set(page.cards.map(c => c.id));
    const found = wants.filter(c => !draft.give.includes(c.id) && !draft.want.includes(c.id) && (!inPage || inPage.has(c.id)) && (!rarity || c.rarity === rarity) && (!term || !c.hidden && fold(`${c.name} ${c.note ?? ''}`).includes(term)));
    const uneven = !!draft.give.length && !!draft.want.length && !tradeable(map, draft.want, draft.give), full = draft.want.length >= trade.cards;
    const want = (id: number) => setDraft({ ...draft, want: toggle(draft.want, id) });
    const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setShown(STEP); };
    return <div className="al-trade is-draft">
      <header className="al-trade-top"><h2>Đăng tin tìm bài</h2><span className="al-trade-left">Tin tự gỡ sau {trade.days} ngày</span><button type="button" className="al-btn is-quiet" onClick={() => setDraft(null)}>Huỷ</button></header>
      <div className="al-trade-body">
        <aside className="al-catalog">
          <label className="al-search"><Search size={16} aria-hidden="true"/><input type="search" value={query} placeholder="Tìm tên lá bài…" aria-label="Tìm lá bài cần" onChange={e => reset(setQuery)(e.target.value)}/>{query && <button type="button" aria-label="Xóa tìm kiếm" onClick={() => reset(setQuery)('')}><X size={16}/></button>}</label>
          <div className="al-filters"><select aria-label="Chủ đề" value={theme} onChange={e => reset(setTheme)(e.target.value)}><option value="">Mọi chủ đề</option>{state.pages.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <select aria-label="Độ hiếm" value={rarity} onChange={e => reset(setRarity)(Number(e.target.value))}><option value={0}>Độ hiếm</option>{RARITIES.map((r, i) => <option key={r} value={i + 1}>{r}</option>)}</select></div>
          {found.length ? <div className="al-catalog-list"><ul>{found.slice(0, shown).map(c => <li key={c.id}><button type="button" disabled={full} onClick={() => want(c.id)} aria-label={`Cần ${c.name}`} title={c.name}><AlbumCardView card={c} count={countOf(state, c.id)} tag="Đã có" isNew={countOf(state, c.id) === 1}/></button></li>)}</ul>
            {found.length > shown && <button type="button" className="al-btn is-quiet" onClick={() => setShown(shown + STEP)}>Hiện thêm ({found.length - shown} lá)</button>}</div> : <p className="al-empty">Không có lá bài nào khớp bộ lọc.</p>}
        </aside>
        <div className="al-mat">
          <Side who="them" title="Lá bạn cần" cards={pick(draft.want)} slots={trade.cards} state={state} onPick={want}/>
          <Bar tone={uneven ? 'off' : draft.want.length ? 'ok' : 'wait'} text={uneven ? 'Hai bên phải có ít nhất một độ hiếm giống nhau.' : draft.want.length ? draft.give.length ? 'Đăng được rồi.' : 'Đăng được rồi. Chưa chọn lá đưa thì người khác tự chọn trong các lá dư của bạn.' : 'Chọn lá bạn cần ở danh sách bên trái.'}>
            <button type="button" className="al-btn" disabled={busy || !draft.want.length || uneven} onClick={() => void onPost(draft).then(ok => { if (ok) { setDraft(null); go('mine'); } })}>Đăng tin</button></Bar>
          <Side who="me" title="Lá bạn đưa" cards={pick(draft.give)} slots={trade.cards} state={state} pool={spares.filter(c => !draft.want.includes(c.id))} note="Lá dư của bạn, bấm để đặt lên bàn" empty="Bạn chưa có lá dư. Vẫn đăng tin được." onPick={id => setDraft({ ...draft, give: toggle(draft.give, id) })}/>
        </div>
      </div>
    </div>;
  }

  // ===== Các mẩu tin bên trái =====
  const slips: Slip[] = view === 'find' ? list.others.filter(p => !only || canOffer(state, p)).map(p => ({ id: p.id, title: p.name, label: 'Cần', cards: pick(p.want), time: p.at, ...(p.sent ? { status: 'Đã gửi đề nghị', tone: 'wait' as const } : canOffer(state, p) ? { status: 'Bạn đổi được', tone: 'ok' as const } : { status: 'Bạn chưa có lá phù hợp', tone: 'off' as const }) }))
    : view === 'offers' ? [
      ...incoming.map(o => ({ id: o.id, group: 'Gửi cho bạn', title: o.name, label: 'Đưa bạn', cards: pick(o.give), time: o.at, status: o.ok ? 'Chờ bạn xác nhận' : 'Không còn đổi được', tone: o.ok ? 'ok' as const : 'off' as const })),
      ...list.sent.map(o => { const dead = o.status === 'pending' && !o.ok; return { id: o.id, group: 'Bạn đã gửi', title: o.name, label: 'Bạn nhận', cards: pick(o.take), time: o.at, status: dead ? 'Không còn đổi được' : SENT[o.status][0], tone: dead ? 'off' as const : SENT[o.status][1] }; })]
    : view === 'mine' ? list.mine.map(p => ({ id: p.id, title: `Tin cần ${p.want.length} lá`, label: 'Cần', cards: pick(p.want), status: p.offers.some(o => o.ok) ? `${p.offers.filter(o => o.ok).length} đề nghị` : 'Chưa có đề nghị', tone: p.offers.some(o => o.ok) ? 'ok' : 'wait' }))
    : list.history.map(h => ({ id: h.id, title: h.name, label: 'Đã nhận', cards: pick(h.got), time: h.at, status: 'Đã đổi xong', tone: 'ok' }));
  const cur = slips.find(s => s.id === (chosen === NEWEST ? list.sent[0]?.id : chosen)) ?? slips[0];
  const EMPTY: Record<View, string> = {
    find: only && list.others.length ? 'Chưa có tin nào bạn đổi được. Bỏ lọc để xem tất cả.' : 'Chưa ai đăng tin tìm bài. Hãy đăng tin đầu tiên.', offers: 'Chưa có đề nghị nào. Đề nghị người khác gửi cho bạn và đề nghị bạn gửi đi sẽ nằm ở đây.',
    mine: 'Bạn chưa đăng tin nào. Đăng tin để người khác biết bạn đang cần lá gì.', history: 'Chưa có giao dịch nào.',
  };

  // ===== Bàn đổi bài =====
  const table = () => {
    if (!cur) return <p className="al-empty">{EMPTY[view]}</p>;
    if (view === 'find') {
      const post = list.others.find(p => p.id === cur.id)!, own = picks.post === post.id ? picks : { post: post.id, give: [], take: [] };
      const give = own.give.filter(id => countOf(state, id) >= 2 && post.want.includes(id)), take = own.take.filter(id => post.pool.includes(id));
      const can = canOffer(state, post), gaps = mixGaps(map, give, take), ready = !!give.length && !gaps.length, lock = post.sent || !can || !left;
      const set = (side: 'give' | 'take', id: number) => setPicks({ post: post.id, give, take, [side]: toggle(side === 'give' ? give : take, id) });
      return <>
        <Side who="them" title={`${post.name} đưa bạn`} cards={pick(take)} slots={trade.cards} state={state} mark pool={pick(post.pool)} blocked={() => lock ? '' : null} note="Chọn lá bạn muốn nhận" empty="Họ hiện chưa có lá dư." onPick={lock ? undefined : id => set('take', id)}/>
        <Bar tone={post.sent ? 'wait' : !can || !left ? 'off' : ready ? 'ok' : 'wait'} text={post.sent ? 'Bạn đã gửi đề nghị cho tin này. Xem ở mục Đề nghị.' : !can ? 'Bạn chưa có lá dư cùng độ hiếm mà họ cần.' : !left ? 'Bạn đã hết lượt đổi hôm nay.' : !give.length && !take.length ? 'Chọn lá hai bên. Số lá mỗi độ hiếm phải bằng nhau.' : gaps.length ? gaps.join(' ') : 'Hai bên đã cân. Bài chỉ đổi khi họ xác nhận.'}>
          {!post.sent && <button type="button" className="al-btn" disabled={busy || lock || !ready} onClick={() => void onOffer(post.id, give, take).then(ok => { if (ok) go('offers', NEWEST); })}>Gửi đề nghị</button>}</Bar>
        <Side who="me" title="Bạn đưa" cards={pick(give)} slots={trade.cards} state={state} pool={pick(post.want)} blocked={c => lock ? '' : countOf(state, c.id) < 2 ? 'Không dư' : null} note="Lá họ cần, chọn lá bạn có dư" onPick={lock ? undefined : id => set('give', id)}/>
      </>;
    }
    if (view === 'offers') {
      const inc = incoming.find(o => o.id === cur.id), sent = inc ? undefined : list.sent.find(o => o.id === cur.id)!;
      const [get, put] = inc ? [inc.give, inc.take] : [sent!.take, sent!.give], asking = inc && sure === inc.id;
      return <>
        <Side who="them" title={`${cur.title} đưa bạn`} cards={pick(get)} state={state} mark/>
        {inc ? <Bar tone={inc.ok ? 'ok' : 'off'} text={!inc.ok ? 'Không còn đổi được: một bên đã hết lá dư.' : !left ? 'Bạn đã hết lượt đổi hôm nay.' : asking ? `Đổi ${put.length} lá lấy ${get.length} lá? Bài sang tay ngay, không hoàn tác được.` : `${inc.name} đề nghị đổi. Xem kỹ hai bên rồi xác nhận.`}>
          {asking ? <><button type="button" className="al-btn is-quiet" disabled={busy} onClick={() => setSure(null)}>Xem lại</button><button type="button" className="al-btn" disabled={busy} onClick={() => void onAnswer(inc.id, true).then(ok => { if (ok) go('history'); else setSure(null); })}>Đổi ngay</button></>
            : <><button type="button" className="al-btn is-quiet" disabled={busy} onClick={() => void onAnswer(inc.id, false)}>{inc.ok ? 'Từ chối' : 'Xoá'}</button>{inc.ok && <button type="button" className="al-btn" disabled={busy || !left} onClick={() => setSure(inc.id)}>Xác nhận đổi</button>}</>}</Bar>
          : <Bar tone={cur.tone} text={sent!.status === 'pending' ? cur.tone === 'off' ? 'Không còn đổi được: một bên đã hết lá dư.' : `Đang chờ ${sent!.name} xác nhận.` : `${cur.status}.`}>{sent!.status === 'pending' && <button type="button" className="al-btn is-quiet" disabled={busy} onClick={() => onOfferCancel(sent!.id)}>Rút lại</button>}</Bar>}
        <Side who="me" title="Bạn đưa" cards={pick(put)} state={state}/>
      </>;
    }
    if (view === 'mine') {
      const post = list.mine.find(p => p.id === cur.id)!, some = post.offers.find(o => o.ok);
      return <>
        <Side who="them" title="Lá bạn cần" cards={pick(post.want)} state={state}/>
        <Bar tone={some ? 'ok' : 'wait'} text={some ? `Có ${post.offers.filter(o => o.ok).length} đề nghị đang chờ bạn xác nhận.` : `Đang chờ đề nghị. Tin hết hạn ${when(post.until)}.`}><button type="button" className="al-btn is-quiet" disabled={busy} onClick={() => onPostCancel(post.id)}>Gỡ tin</button>{some && <button type="button" className="al-btn" onClick={() => go('offers', some.id)}>Xem đề nghị</button>}</Bar>
        <Side who="me" title="Bạn đưa" cards={post.any ? [] : pick(post.pool)} state={state} note={post.any ? 'Bất kỳ lá dư nào của bạn. Người gửi đề nghị tự chọn, bạn duyệt sau.' : 'Các lá bạn định đưa hiện không còn dư.'}/>
      </>;
    }
    const deal = list.history.find(h => h.id === cur.id)!;
    return <><Side who="them" title={`Bạn đã nhận từ ${deal.name}`} cards={pick(deal.got)} state={state}/><Bar tone="ok" text={`Đổi xong lúc ${when(deal.at)}, mã giao dịch #${deal.id}.`}/><Side who="me" title="Bạn đã đưa" cards={pick(deal.gave)} state={state}/></>;
  };

  const tabs: [View, string, number][] = [['find', 'Tìm đổi', 0], ['offers', 'Đề nghị', waiting], ['mine', 'Tin của tôi', 0], ['history', 'Lịch sử', 0]];
  return <div className="al-trade">
    <header className="al-trade-top">
      <div className="al-seg" role="tablist" aria-label="Đổi bài">{tabs.map(([id, label, n]) => <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => go(id)}>{label}{!!n && <i className="al-badge">{n}</i>}</button>)}</div>
      <span className="al-trade-left">Còn <b>{left}/{trade.daily}</b> lượt đổi hôm nay</span>
      <button type="button" className="al-btn al-post" disabled={busy || list.mine.length >= trade.posts} onClick={() => setDraft({ want: [], give: [] })}><Plus size={18} aria-hidden="true"/>{list.mine.length >= trade.posts ? `Đã đủ ${trade.posts} tin` : 'Đăng tin tìm bài'}</button>
    </header>
    <div className="al-trade-body">
      {(!!slips.length || only) && <aside className="al-slips">
        {view === 'find' && <label className="al-only"><input type="checkbox" checked={only} onChange={e => { setOnly(e.target.checked); setChosen(null); }}/>Chỉ tin tôi đổi được</label>}
        <ul>{slips.map((s, i) => <li key={s.id}>{s.group && s.group !== slips[i - 1]?.group && <h3>{s.group}</h3>}
          <button type="button" className={`al-slip is-${s.tone}`} aria-current={s === cur || undefined} onClick={() => choose(s.id)}>
            <span className="al-slip-head"><b>{s.title}</b>{!!s.time && <time>{when(s.time)}</time>}</span>
            <span className="al-slip-cards"><small>{s.label}</small>{s.cards.slice(0, 5).map(c => <AlbumCardView key={c.id} card={c}/>)}</span>
            <span className="al-slip-tone">{s.status}</span>
          </button></li>)}</ul>
      </aside>}
      <div className={`al-mat${cur ? '' : ' is-empty'}`} key={`${view}-${cur?.id}`}>{table()}</div>
    </div>
  </div>;
}
