import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, BookOpen, Layers3, Link2, Minus, PackagePlus, Plus, ShoppingBag } from 'lucide-react';
import { money } from './game';
import type { Save } from './game';
import { albumApi } from './wallet';
import { asset } from './asset';
import { TFC_ICON } from './tfc';
import { SECRET, allCards, cardMap, countOf, freeLeft, mergePulls, missionTimes, missionUsed, missionText, packsToClaim, claimSources, pageReady, rarityName } from './album';
import type { AlbumApi, AlbumCard, AlbumPull, AlbumState, AlbumTrades } from './album';
import AlbumCardView, { AlbumCardBack } from './AlbumCardView';
import AlbumTrade from './AlbumTrade';
import AlbumGear from './AlbumGear';
import { fitNames, isPersonal, ovrText } from './album-gear';
import type { AlbumGear as Gear } from './album-gear';
import type { PostDraft } from './AlbumTrade';
import Book from './AlbumBook';
import AlbumCardSpin from './AlbumCardSpin';
import AlbumPackScene from './AlbumPackScene';
import AlbumFilm, { filmOf } from './AlbumFilm';
import './album.css';
import './album-book.css';
import './album-trade.css';
import './album-gear.css';

// Sổ sưu tầm (người dùng 2026-12-27). Album hai trang và mục lục tìm kiếm trong AlbumBook.tsx.
// preview: bản chạy thử lúc ALBUM_ENABLED còn tắt, dùng dữ liệu mẫu (src/album-demo.ts).
type Run = <T extends object>(task: () => Promise<T>) => Promise<T | null>;
type Tab = 'book' | 'packs' | 'shop' | 'trade' | 'gear';
// save + gear: đội hình và các lá đang gắn (tab Gắn thẻ); onGear đưa lá mới gắn lên App để mọi màn tính lại OVR. start = tab mở đầu tiên.
type Props = { preview: boolean; tfc: number; run: Run; notify: (text: string) => void; onExchange: () => void; save: Save; gear?: Gear; onGear: (gear: Gear) => void; start?: 'book' | 'gear' };


// ===== Mở pack: cảnh 3D xoay / xé / bóc / lật từng lá (AlbumPackScene.tsx) → bảng 10 lá. Mở nhiều pack thì các pack xếp hàng, xé pack đầu là các pack sau tự xé, rồi hiện bảng gộp.
// Không chạy được 3D hoặc đang giảm chuyển động: vào thẳng 10 lá úp, bấm từng lá để lật. =====
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!document.querySelector('.reduced-motion');
function Opening({ state, pulls, size, busy, onAgain, onClose }: { state: AlbumState; pulls: AlbumPull[]; size: number; busy: boolean; onAgain: (n: number) => void; onClose: () => void }) {
  const single = pulls.length <= size;
  // Bài theo từng pack; trong pack lá hiếm nằm cuối chồng để lật sau cùng.
  const opened = useMemo(() => {
    const map = cardMap(state), of = (list: AlbumPull[]) => list.flatMap(p => { const card = map.get(p.id); return card ? [{ card, isNew: p.isNew }] : []; }).sort((a, b) => a.card.rarity - b.card.rarity);
    return Array.from({ length: Math.ceil(pulls.length / size) }, (_, i) => of(pulls.slice(i * size, (i + 1) * size))).filter(p => p.length);
  }, [state, pulls, size]);
  const cards = useMemo(() => opened.flat(), [opened]);
  const [scene, setScene] = useState(() => cards.length > 0 && !calm());
  const [up, setUp] = useState<ReadonlySet<number>>(new Set());
  // Phim riêng của lá Secret: mỗi lá chiếu một lần trong lượt mở. Bấm Bỏ qua khi chưa xem thì vẫn chiếu (phim có nút bỏ qua riêng) rồi mới hiện bảng bài.
  const [film, setFilm] = useState<{ card: AlbumCard; next: () => void } | null>(null);
  const seen = useRef(new Set<number>());
  const play = (card: AlbumCard, next: () => void) => { if (seen.current.has(card.id) || !filmOf(card.image) || calm()) { next(); return; } seen.current.add(card.id); setFilm({ card, next }); };
  const reveal = () => {
    const left = calm() ? undefined : cards.find(c => c.card.rarity === SECRET && !seen.current.has(c.card.id) && filmOf(c.card.image));
    if (left) { play(left.card, reveal); return; }
    setUp(new Set(cards.keys())); setScene(false);
  };
  // Tải sẵn phim để lật tới là chiếu ngay.
  useEffect(() => {
    if (calm()) return;
    const films = [...new Set(cards.filter(c => c.card.rarity === SECRET).map(c => filmOf(c.card.image)))].slice(0, 2);
    const list = films.flatMap(f => { if (!f) return []; const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = asset(f); return [v]; });
    return () => list.forEach(v => { v.removeAttribute('src'); v.load(); });
  }, [cards]);
  const escape = useRef(onClose); escape.current = scene ? reveal : onClose;
  useEffect(() => { const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') escape.current(); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, []);
  const done = !single || up.size >= cards.length;
  const merged = useMemo(() => mergePulls(state, pulls), [state, pulls]);
  const fresh = merged.filter(m => m.isNew).length;
  const flipAll = () => cards.forEach((_, i) => window.setTimeout(() => setUp(s => new Set(s).add(i)), i * 90));
  const packs = Math.round(pulls.length / size), again = Math.min(packs, state.packs);
  return createPortal(<div className={`al-open${scene ? ' is-scene' : ''}`} role="dialog" aria-modal="true" aria-label="Mở pack">
    {scene ? <>
      <AlbumPackScene packs={opened} onSecret={play} onDone={reveal} onFail={() => setScene(false)}/>
      {!single && <p className="al-stage-many">{packs} pack</p>}
      <button type="button" className="al-btn is-quiet al-skip" onClick={reveal}>Bỏ qua</button>
    </> : <>
      <p className="al-open-title" role="status">{done ? `${pulls.length} lá bài, ${fresh ? `${fresh} lá mới dán vào sổ` : 'chưa có lá mới'}` : 'Bấm vào từng lá để lật'}</p>
      {single ? <ul className="al-reveal">{cards.map(({ card, isNew }, i) => {
        const show = up.has(i);
        return <li key={i} style={{ '--i': i } as CSSProperties}><button type="button" className={`al-flip is-r${card.rarity}${show ? ' is-up' : ''}`} onClick={() => { const turn = () => setUp(s => new Set(s).add(i)); if (card.rarity === SECRET && !show) play(card, turn); else turn(); }} aria-label={show ? `${card.name}, ${rarityName(card.rarity)}${isNew ? ', lá mới' : ''}` : `Lật lá ${i + 1}`}>
          <span className="al-flip-in"><AlbumCardBack rarity={card.rarity}/><AlbumCardView card={card} isNew={isNew} fx={show && card.rarity >= 3}/></span>
        </button></li>;
      })}</ul> : <ul className="al-summary">{merged.map(m => <li key={m.card.id}><AlbumCardView card={m.card} count={m.n} isNew={m.isNew}/></li>)}</ul>}
      <div className="al-open-actions">
        {!done && <button type="button" className="al-btn" onClick={flipAll}>Lật hết</button>}
        {done && again > 0 && <button type="button" className="al-btn" disabled={busy} onClick={() => onAgain(again)}>Mở tiếp {again} pack (còn {state.packs})</button>}
        <button type="button" className="al-btn is-quiet" onClick={onClose}>{done ? 'Về sổ' : 'Bỏ qua'}</button>
      </div>
    </>}
    {film && <AlbumFilm key={film.card.id} film={filmOf(film.card.image)!} name={film.card.name} onDone={() => { setFilm(null); film.next(); }}/>}
  </div>, document.body);
}

// ===== Nhận pack =====
function Stepper({ value, max, onChange, label }: { value: number; max: number; onChange: (n: number) => void; label: string }) {
  return <span className="al-step" role="group" aria-label={label}>
    <button type="button" disabled={value <= 1} onClick={() => onChange(value - 1)} aria-label="Bớt 1"><Minus size={16} aria-hidden="true"/></button>
    <output>{value}</output>
    <button type="button" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="Thêm 1"><Plus size={16} aria-hidden="true"/></button>
  </span>;
}
function Packs({ state, busy, onClaim }: { state: AlbumState; busy: boolean; onClaim: (sources: string[]) => void }) {
  const { rules, day: today } = state, free = freeLeft(state), total = packsToClaim(state);
  return <div className="al-sheet al-sources is-single">
    <section><header><h2>Miễn phí hôm nay</h2><button type="button" className="al-btn" disabled={busy || !total} onClick={() => onClaim(claimSources(state))}>{total ? `Nhận tất cả ${total} pack` : 'Nhận tất cả'}</button></header><ul>
      <li><div><b>Pack hằng ngày</b><span>Nhận lại sau 0h mỗi ngày</span></div><button type="button" className="al-btn" disabled={busy || !free} onClick={() => onClaim(['free'])}>{free ? `Nhận ${free} pack` : 'Đã nhận'}</button></li>
      {rules.missions.map(m => {
        // Nhiệm vụ nhận nhiều lần: thanh chạy tới pack kế tiếp, đầy khi có pack chờ nhận.
        const n = state.progress[m.kind] ?? 0, max = m.max ?? 1, used = missionUsed(state, m), times = missionTimes(state, m), got = used >= max, have = Math.min(m.need, Math.max(0, n - used * m.need));
        return <li key={m.id}><div><b>{missionText(m)}</b><span>{max > 1 ? `Đã đá ${Math.min(n, max * m.need)}/${max * m.need} trận, đã nhận ${used * m.packs}/${max * m.packs} pack hôm nay` : got ? 'Hoàn thành' : `Đã làm ${have}/${m.need}`}</span><div className="al-bar" aria-hidden="true"><i style={{ width: `${(got ? 1 : have / m.need) * 100}%` }}/></div></div>
          <button type="button" className="al-btn" disabled={busy || !times} onClick={() => onClaim([m.id])}>{got ? 'Đã nhận' : `Nhận ${(times || 1) * m.packs} pack`}</button></li>;
      })}
    </ul></section>
  </div>;
}

// ===== Shop: mua pack bằng TFC (tách khỏi tab Nhận pack, người dùng 2026-12-30) =====
function Shop({ state, busy, tfc, onBuy, onExchange }: { state: AlbumState; busy: boolean; tfc: number; onBuy: (n: number) => void; onExchange: () => void }) {
  const [n, setN] = useState(1);
  const { rules, day: today } = state, { price, limit } = rules.tfc, left = Math.max(0, limit - today.tfc);
  const count = Math.max(1, Math.min(n, left)), cost = price * count, most = Math.min(left, Math.floor(tfc / price)), short = left > 0 ? Math.max(0, cost - tfc) : 0;
  return <div className="al-sheet al-shop"><section>
    <img className="al-shop-pack" src={asset('/collection-3d/assets/tfc-pack-shop.webp')} alt="" draggable={false}/>
    <div className="al-shop-info">
      <h2>Pack Sổ sưu tầm</h2>
      <p>{rules.size} lá bài ngẫu nhiên, lá cuối chắc chắn từ Rare trở lên.</p>
      <strong className="al-shop-price"><img src={asset(TFC_ICON)} alt=""/>{money(price)} TFC <small>một pack</small></strong>
      <div className="al-shop-count"><Stepper value={count} max={left} onChange={setN} label="Số pack muốn mua"/>
        <button type="button" className="al-btn is-quiet" disabled={busy || most < 1 || count === most} onClick={() => setN(most)}>Tối đa</button>
        <span>Hôm nay còn {left}/{limit}</span></div>
      <div className="al-shop-have"><span>Bạn có <b>{money(tfc)} TFC</b>{short > 0 && <em>, còn thiếu {money(short)}</em>}</span><button type="button" className="al-btn is-quiet" onClick={onExchange}>Đổi FC sang TFC</button></div>
      <button type="button" className="al-btn al-shop-buy" disabled={busy || !left || short > 0} onClick={() => onBuy(count)}>{left ? `Mua ${count} pack · ${money(cost)} TFC` : 'Đã mua hết lượt hôm nay'}</button>
    </div>
  </section></div>;
}

export default function AlbumPage({ preview, tfc, run, notify, onExchange, save, gear, onGear, start = 'book' }: Props) {
  const [api, setApi] = useState<AlbumApi | null>(preview ? null : albumApi);
  const [state, setState] = useState<AlbumState | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>(start);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<AlbumCard | null>(null);
  const [pulls, setPulls] = useState<{ k: number; cards: AlbumPull[] } | null>(null);
  const [trades, setTrades] = useState<AlbumTrades | null>(null);
  const [draft, setDraft] = useState<PostDraft | null>(null);
  const [want, setWant] = useState<AlbumCard | null>(null);
  const lock = useRef(false), sendGear = useRef(onGear); sendGear.current = onGear;

  useEffect(() => { if (preview && import.meta.env.DEV) void import('./album-demo').then(m => setApi(m.demoAlbum())); }, [preview]);
  const load = useCallback(() => { if (!api) return; setError(''); api.state().then(r => setState(r.state)).catch(e => setError((e as Error).message)); }, [api]);
  useEffect(load, [load]);
  const canGear = !!state?.rules.gear;
  useEffect(() => { if (api && canGear) api.gear().then(r => sendGear.current(r.gear)).catch(() => { /* mở lại sổ sẽ hỏi lại */ }); }, [api, canGear]);
  const actGear = async (task: () => Promise<{ gear: Gear }>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { onGear((await task()).gear); } catch (e) { notify((e as Error).message); } finally { lock.current = false; setBusy(false); }
  };

  // Mọi lệnh đổi sổ: chặn bấm trùng, áp ví / kho (run) rồi thay trạng thái sổ.
  const act = async <T extends { state: AlbumState }>(task: () => Promise<T>): Promise<T | null> => {
    if (lock.current) return null;
    lock.current = true; setBusy(true);
    try {
      const out = preview ? await task().catch(e => { notify((e as Error).message); return null; }) : await run(task);
      if (out) setState(out.state);
      return out;
    } finally { lock.current = false; setBusy(false); }
  };
  // Nhận lần lượt từng nguồn; lỗi giữa chừng thì dừng, phần đã nhận vẫn giữ.
  const claimPacks = async (sources: string[]) => { if (api) for (const source of sources) if (!await act(() => api.claimPack(source))) break; };
  const actTrade = async (task: () => Promise<AlbumTrades>) => { const out = await act(task); if (out) setTrades(out); else if (api) void api.trades().then(t => { setTrades(t); setState(t.state); }).catch(() => {}); return out; };
  const showTrade = () => { setTab('trade'); if (api) api.trades().then(t => { setTrades(t); setState(t.state); }).catch(e => notify((e as Error).message)); };
  const openPacks = async (n: number) => { if (!api) return; const out = await act(() => api.open(n)); if (out) setPulls(p => ({ k: (p?.k ?? 0) + 1, cards: out.cards })); };

  if (!state || !api) return <section className="workspace album-page" aria-label="Sổ sưu tầm"><p className="al-empty">{error || 'Đang mở sổ…'}{error && <button type="button" className="al-btn" onClick={load}>Tải lại</button>}</p></section>;
  const cards = allCards(state), have = cards.filter(c => countOf(state, c.id)).length, claimable = packsToClaim(state), many = Math.min(10, state.packs);
  const tabs: { id: Tab; label: string; icon: ReactNode; badge: number }[] = [
    { id: 'book', label: 'Sổ bài', icon: <BookOpen size={18} aria-hidden="true"/>, badge: state.pages.filter(p => pageReady(state, p)).length },
    { id: 'packs', label: 'Nhận pack', icon: <PackagePlus size={18} aria-hidden="true"/>, badge: claimable },
    { id: 'shop', label: 'Shop', icon: <ShoppingBag size={18} aria-hidden="true"/>, badge: 0 },
    { id: 'trade', label: 'Đổi bài', icon: <ArrowLeftRight size={18} aria-hidden="true"/>, badge: state.news },
    ...(canGear ? [{ id: 'gear' as const, label: 'Gắn thẻ', icon: <Link2 size={18} aria-hidden="true"/>, badge: 0 }] : []),
  ];
  return <section className="workspace album-page" aria-label="Sổ sưu tầm">
    <header className="al-top">
      <h1>Sổ sưu tầm</h1>
      <div className="al-total"><Layers3 size={23} aria-hidden="true"/><div><strong>{have} <small>/ {cards.length} lá</small></strong>
        <div className="al-bar"><i style={{ width: `${have / Math.max(1, cards.length) * 100}%` }}/></div></div></div>
      {preview && <span className="al-sample">Dữ liệu mẫu</span>}
      <div className="al-tabs" role="tablist" aria-label="Sổ sưu tầm">{tabs.map(t => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => { setWant(null); if (t.id === 'trade') showTrade(); else setTab(t.id); }}>{t.icon}{t.label}{!!t.badge && <i className="al-badge">{t.badge}</i>}</button>)}</div>
      <div className="al-have"><span className="al-pack-count"><AlbumCardBack rarity={5}/><b>{state.packs}</b> pack</span>
        {state.packs ? <><button type="button" className="al-btn" disabled={busy} onClick={() => void openPacks(1)}>Mở 1</button>{many > 1 && <button type="button" className="al-btn" disabled={busy} onClick={() => void openPacks(many)}>Mở {many}</button>}</>
          : <button type="button" className="al-btn" onClick={() => setTab(claimable ? 'packs' : 'shop')}>{claimable ? 'Nhận pack' : 'Mua pack'}</button>}
      </div>
    </header>
    <div className="al-view">
      {tab === 'book' && <Book state={state} index={index} setIndex={setIndex} busy={busy} onCard={setDetail} onClaim={id => void act(() => api.claimPage(id))}/>}
      {tab === 'packs' && <Packs state={state} busy={busy} onClaim={sources => void claimPacks(sources)}/>}
      {tab === 'shop' && <Shop state={state} busy={busy} tfc={tfc} onBuy={count => void act(() => api.buy(count))} onExchange={onExchange}/>}
      {tab === 'trade' && <AlbumTrade state={state} list={trades} busy={busy} draft={draft} setDraft={setDraft}
        onPost={async d => !!await actTrade(() => api.post(d.want, d.give))} onPostCancel={id => void actTrade(() => api.postCancel(id))}
        onOffer={async (post, give, take) => !!await actTrade(() => api.offer(post, give, take))} onOfferCancel={id => void actTrade(() => api.offerCancel(id))}
        onAnswer={async (id, ok) => !!await actTrade(() => api.answer(id, ok))}/>}
      {tab === 'gear' && canGear && <AlbumGear want={want} state={state} gear={gear} save={save} busy={busy} onAttach={(card, to) => void actGear(() => api.attach(card, to))} onDetach={card => void actGear(() => api.detach(card))}/>}
    </div>
    {detail && createPortal(<AlbumCardSpin key={detail.id} card={detail} owned={!!countOf(state, detail.id)} onClose={() => setDetail(null)}>
      {canGear && !detail.hidden && (detail.fit?.length ? <><span><b>{ovrText(state.rules.gear!.ovr[detail.rarity - 1])} OVR</b> cho {isPersonal(detail.fit) ? '' : 'cầu thủ '}{fitNames(detail.fit).join(isPersonal(detail.fit) ? ' hoặc ' : ', ')}</span>{!!countOf(state, detail.id) && <button type="button" className="al-btn" onClick={() => { setWant(detail); setDetail(null); setTab('gear'); }}>Gắn thẻ</button>}</>
        : <span>Chưa có cầu thủ hoặc đội này trong game nên lá này chưa gắn được.</span>)}
    </AlbumCardSpin>, document.body)}
    {pulls && <Opening key={pulls.k} state={state} pulls={pulls.cards} size={state.rules.size} busy={busy} onAgain={k => void openPacks(k)} onClose={() => { setPulls(null); setTab('book'); }}/>}
  </section>;
}
