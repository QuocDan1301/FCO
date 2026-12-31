import { useEffect, useState } from 'react';
import { Check, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { money, packs } from '../game';
import { adminPackList, adminTopupDecide, adminTopupGiftEventEnd, adminTopupGiftEvents, adminTopupGiftEventSave, adminTopupEventEnd, adminTopupEvents, adminTopupEventSave, adminTopupGiftTiers, adminTopupGiftTiersSave, adminTopupOrders, adminTopupTiersSave, fetchTopupConfig } from '../wallet';
import { giftRewardText, orderGain, orderStatus } from '../topup-orders';
import './topup-admin.css';
import type { AdminTopupEvent, AdminTopupEvents, AdminTopupGifts, AdminTopupList, AdminTopupOrder, TopupConfig, TopupGiftReward, TopupGiftTier, TopupTier } from '../topup-orders';

// Quản trị FC → Đơn nạp (migration 202611200002_fco_topup_orders.sql): duyệt / từ chối đơn nạp một chạm, sửa mốc khuyến mãi.
// Duyệt = máy chủ cộng FC gốc của đơn (tính doanh thu + Top Đặc Huấn). KM tính theo tổng nạp cộng dồn, người chơi tự nhận (202611200004).
type Filter = 'open' | 'approved' | 'rejected' | 'all';
const FILTERS: { id: Filter; label: string }[] = [{ id: 'open', label: 'Chờ duyệt' }, { id: 'approved', label: 'Đã duyệt' }, { id: 'rejected', label: 'Từ chối / huỷ' }, { id: 'all', label: 'Tất cả' }];
// Giao diện làm lại 2026-12-01 (người dùng: "Nâng cấp giao diện trang nạp và quản lí nạp đẹp và rõ ràng hơn"; kiểu ở topup-admin.css, lớp ta-*):
// ba tab — Đơn nạp (việc hằng ngày) · Khuyến mãi FC (sự kiện + mốc FC) · Quà mốc (sự kiện + mốc quà) — thay cho một trang cuộn dài lẫn cả ba.
type Tab = 'orders' | 'fc' | 'gift';
const TABS: { id: Tab; label: string; note: string }[] = [{ id: 'orders', label: 'Đơn nạp', note: 'Duyệt chuyển khoản' }, { id: 'fc', label: 'Khuyến mãi FC', note: 'Sự kiện và mốc FC' }, { id: 'gift', label: 'Quà mốc', note: 'Sự kiện và mốc quà' }];
const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;
// Giờ gọn "12:17 01/12" (bỏ giây và năm) để dòng thời gian của đơn không xuống hàng.
const time = (ms: number | null) => ms ? new Date(ms).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false, hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';
export type TopupAdminApi = { list: (f: Filter, q: string) => Promise<AdminTopupList>; decide: (id: number, ok: boolean, note: string) => Promise<AdminTopupOrder>;
  config: () => Promise<TopupConfig>; saveTiers: (t: TopupTier[]) => Promise<TopupTier[]>;
  events: () => Promise<AdminTopupEvents>; saveEvent: (id: number | null, title: string, s: Date, e: Date) => Promise<AdminTopupEvents>; endEvent: (id: number) => Promise<AdminTopupEvents>;
  gifts?: () => Promise<AdminTopupGifts>; saveGifts?: (t: TopupGiftTier[]) => Promise<AdminTopupGifts>;
  // Gói máy chủ đang có (cập nhật sau mỗi lần đồng bộ dữ liệu): gói mới tạo không phải chờ build lại trang mới chọn được.
  packs?: () => Promise<{ id: string; name: string }[]>;
  // Sự kiện quà mốc riêng (202612010003): giờ bắt đầu / kết thúc và tổng tiền nạp tính riêng với sự kiện FC khuyến mãi.
  giftEvents?: () => Promise<AdminTopupEvents>; saveGiftEvent?: (id: number | null, title: string, s: Date, e: Date) => Promise<AdminTopupEvents>; endGiftEvent?: (id: number) => Promise<AdminTopupEvents> };
const LIVE: TopupAdminApi = { list: adminTopupOrders, decide: adminTopupDecide, config: fetchTopupConfig, saveTiers: adminTopupTiersSave,
  events: adminTopupEvents, saveEvent: adminTopupEventSave, endEvent: adminTopupEventEnd, gifts: adminTopupGiftTiers, saveGifts: adminTopupGiftTiersSave, packs: adminPackList,
  giftEvents: adminTopupGiftEvents, saveGiftEvent: adminTopupGiftEventSave, endGiftEvent: adminTopupGiftEventEnd };

// Sự kiện nạp tích luỹ (202611200005): ngoài thời gian sự kiện không có KM tích luỹ. Giờ nhập theo giờ máy admin (giờ Việt Nam).
const localInput = (ms: number) => { const d = new Date(ms); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const dt = (ms: number) => new Date(ms).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
function EventEditor({ api, kind = 'fc' }: { api: TopupAdminApi; kind?: 'fc' | 'gift' }) {
  const gift = kind === 'gift';
  const ops = gift ? { list: api.giftEvents, save: api.saveGiftEvent, end: api.endGiftEvent } : { list: api.events, save: api.saveEvent, end: api.endEvent };
  const [data, setData] = useState<AdminTopupEvents | null>(null);
  const [form, setForm] = useState<{ id: number | null; title: string; start: string; end: string } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const load = () => ops.list?.().then(setData).catch(e => setMsg({ ok: false, text: (e as Error).message }));
  useEffect(() => { void load(); }, []);
  if (!ops.list || !ops.save || !ops.end) return null;
  if (!data) return msg ? <p className="ta-msg is-error">{msg.text}</p> : null;
  const now = Date.now(), graceMs = data.claimDays * 86_400_000;
  const status = (e: AdminTopupEvent) => now < e.startsAt ? ['Sắp diễn ra', 'is-soon'] : now < e.endsAt ? ['Đang diễn ra', 'is-live'] : graceMs > 0 && now < e.endsAt + graceMs ? [`Đã kết thúc · nhận quà tới ${dt(e.endsAt + graceMs)}`, 'is-grace'] : ['Đã kết thúc', 'is-closed'];
  const startNew = () => { const s = Date.now(); setForm({ id: null, title: gift ? 'Quà nạp tích luỹ' : 'Nạp tích luỹ', start: localInput(s), end: localInput(s + 3 * 86_400_000) }); setMsg(null); };
  const save = () => { if (!form) return; const s = new Date(form.start), e = new Date(form.end);
    if (!(e > s)) return setMsg({ ok: false, text: 'Giờ kết thúc phải sau giờ bắt đầu.' });
    void ops.save!(form.id, form.title, s, e).then(d => { setData(d); setForm(null); setMsg({ ok: true, text: gift ? 'Đã lưu sự kiện quà mốc. Người chơi thấy thanh quà mốc khi tới giờ bắt đầu.' : 'Đã lưu sự kiện. Người chơi thấy thanh tích luỹ khi tới giờ bắt đầu.' }); }).catch(err => setMsg({ ok: false, text: (err as Error).message })); };
  const end = (e: AdminTopupEvent) => { if (!confirm(now < e.startsAt ? `Xoá sự kiện "${e.title}" (chưa bắt đầu)?` : `Kết thúc ngay "${e.title}"? Sự kiện tắt hẳn: ${gift ? 'không còn quà mốc' : 'không còn khuyến mãi tích luỹ'}, đơn chưa duyệt sẽ không được tính.`)) return;
    void ops.end!(e.id).then(d => { setData(d); setMsg({ ok: true, text: 'Đã cập nhật sự kiện.' }); }).catch(err => setMsg({ ok: false, text: (err as Error).message })); };
  return <section className="ta-block ta-events" aria-label={gift ? 'Sự kiện quà mốc nạp' : 'Sự kiện nạp tích luỹ'}>
    <header className="ta-block-head">
      <div><h3>{gift ? 'Sự kiện quà mốc' : 'Sự kiện khuyến mãi FC'}</h3>
        <p>{gift ? 'Quà mốc chỉ trao trong giờ sự kiện này và tính tổng tiền nạp trong chính khung giờ đó.' : 'FC khuyến mãi chỉ cộng trong giờ sự kiện này, theo tổng tiền người chơi nạp trong đợt.'}</p></div>
      {!form && <button type="button" className="ta-btn is-primary" onClick={startNew}><Plus size={15}/>{gift ? 'Tạo sự kiện quà mốc' : 'Tạo sự kiện KM FC'}</button>}
    </header>
    {form && <div className="ta-event-form">
      <label className="ta-field"><span>Tên sự kiện</span><input value={form.title} maxLength={60} onChange={e => setForm({ ...form, title: e.target.value })}/></label>
      <label className="ta-field"><span>Bắt đầu</span><input type="datetime-local" value={form.start} onChange={e => setForm({ ...form, start: e.target.value })}/></label>
      <label className="ta-field"><span>Kết thúc</span><input type="datetime-local" value={form.end} onChange={e => setForm({ ...form, end: e.target.value })}/></label>
      <div className="ta-row"><button type="button" className="ta-btn is-primary" onClick={save}>{form.id ? 'Lưu thay đổi' : gift ? 'Tạo sự kiện quà mốc' : 'Tạo sự kiện KM FC'}</button><button type="button" className="ta-btn" onClick={() => setForm(null)}>Huỷ</button></div>
    </div>}
    {!data.events.length && !form && <p className="ta-empty">{gift ? 'Chưa có sự kiện quà mốc nào. Hiện người chơi không nhận quà mốc nạp.' : 'Chưa có sự kiện nào. Hiện người chơi không thấy khuyến mãi tích luỹ.'}</p>}
    {data.events.length > 0 && <ul className="ta-event-list">{data.events.map(e => { const [label, cls] = status(e);
      return <li key={e.id} className={`ta-event ${cls}`}>
        <span className={`ta-status ${cls}`}>{label}</span>
        <div className="ta-event-name"><b>{e.title}</b><small>{dt(e.startsAt)} đến {dt(e.endsAt)}</small></div>
        <small className="ta-event-stats">{money(e.players)} người nhận · {money(e.claims)} lượt{gift ? ' quà' : ` · ${money(e.bonusFc)} FC KM`}</small>
        {now < e.endsAt && <div className="ta-row"><button type="button" className="ta-btn" onClick={() => setForm({ id: e.id, title: e.title, start: localInput(e.startsAt), end: localInput(e.endsAt) })}>Sửa</button>
          <button type="button" className="ta-btn is-danger" onClick={() => end(e)}>{now < e.startsAt ? 'Xoá' : 'Kết thúc ngay'}</button></div>}
      </li>; })}</ul>}
    <details className="ta-help"><summary>Lưu ý khi chạy sự kiện</summary>
      <p>Hết giờ là sự kiện tắt hẳn: hãy duyệt các đơn của người chơi trước giờ kết thúc để họ được tính. Mỗi sự kiện tính lại từ đầu. {gift ? 'Sự kiện quà mốc riêng với sự kiện khuyến mãi FC: chạy cùng lúc, lệch giờ hoặc chỉ một trong hai đều được.' : 'Quà mốc (gói, BP, STP) có sự kiện riêng ở tab Quà mốc.'}</p></details>
    {msg && <p className={`ta-msg ${msg.ok ? 'is-ok' : 'is-error'}`} role="status">{msg.text}</p>}
  </section>;
}

function TierEditor({ api }: { api: TopupAdminApi }) {
  const [rows, setRows] = useState<{ vnd: string; bonus: string }[] | null>(null);
  const [rate, setRate] = useState(5000);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const load = () => api.config().then(c => { setRate(c.vndPer1000); setRows(c.tiers.map(t => ({ vnd: t.vnd.toLocaleString('vi-VN'), bonus: t.bonus.toLocaleString('vi-VN') }))); }).catch(e => setMsg({ ok: false, text: (e as Error).message }));
  useEffect(() => { void load(); }, []);
  if (!rows) return null;
  const num = (s: string) => Number(s.replace(/[.\s]/g, ''));
  const set = (i: number, key: 'vnd' | 'bonus', v: string) => setRows(rows.map((r, j) => j === i ? { ...r, [key]: v.replace(/[^\d.]/g, '').slice(0, 13) } : r));
  const save = () => { setMsg(null); const tiers = rows.filter(r => r.vnd.trim()).map(r => ({ vnd: num(r.vnd), bonus: num(r.bonus) || 0 }));
    void api.saveTiers(tiers).then(saved => { setRows(saved.map(t => ({ vnd: t.vnd.toLocaleString('vi-VN'), bonus: t.bonus.toLocaleString('vi-VN') }))); setMsg({ ok: true, text: `Đã lưu ${saved.length} mốc. Người chơi thấy ngay ở trang nạp.` }); })
      .catch(e => setMsg({ ok: false, text: (e as Error).message })); };
  return <section className="ta-block" aria-label="Mốc khuyến mãi">
    <header className="ta-block-head"><div><h3>Mốc khuyến mãi FC</h3>
      <p>Tổng nạp trong sự kiện qua mốc nào, máy chủ tự cộng FC khuyến mãi mốc đó khi duyệt đơn. Tỉ giá {vnd(rate)} = 1.000 FC.</p></div></header>
    <div className="ta-table" role="table" aria-label="Các mốc khuyến mãi">
      <div className="ta-tr ta-th" role="row"><span role="columnheader">Mốc nạp (VND)</span><span role="columnheader">FC khuyến mãi</span><span role="columnheader">Người chơi nhận</span><span/></div>
      {rows.map((r, i) => { const v = num(r.vnd), b = num(r.bonus) || 0, base = v ? Math.floor(v * 1000 / rate) : 0;
        return <div key={i} className="ta-tr" role="row">
          <input value={r.vnd} inputMode="numeric" aria-label="Mốc nạp (VND)" onChange={e => set(i, 'vnd', e.target.value)}/>
          <input value={r.bonus} inputMode="numeric" aria-label="FC khuyến mãi" onChange={e => set(i, 'bonus', e.target.value)}/>
          <small>{v ? <>{money(base)} + {money(b)} = <b>{money(base + b)} FC</b>{base ? ` (+${Math.round(b / base * 100)}%)` : ''}</> : ''}</small>
          <button type="button" className="ta-icon" aria-label="Xoá mốc" onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 size={15}/></button>
        </div>; })}
    </div>
    <div className="ta-row"><button type="button" className="ta-btn" onClick={() => setRows([...rows, { vnd: '', bonus: '' }])}><Plus size={15}/>Thêm mốc</button>
      <button type="button" className="ta-btn is-primary" onClick={save}>Lưu mốc</button></div>
    <p className="ta-note">Các mốc này cũng là nút chọn nhanh số tiền ở trang nạp. Ngoài sự kiện, đơn nạp chỉ cộng FC gốc.</p>
    {msg && <p className={`ta-msg ${msg.ok ? 'is-ok' : 'is-error'}`} role="status">{msg.text}</p>}
  </section>;
}

// Mốc quà tích luỹ (202611250004): song song mốc FC, cùng sự kiện. Mỗi mốc 1–10 phần quà: gói cầu thủ (mã gói + số lượng), BP, STP hoặc pack Sổ sưu tầm (202612310003).
type GiftKind = 'pack' | 'bp' | 'stp' | 'album';
type GiftDraft = { kind: GiftKind; pack: string; amount: string };
const toDraft = (r: TopupGiftReward): GiftDraft => 'pack' in r ? { kind: 'pack', pack: r.pack, amount: String(r.count) } : 'bp' in r ? { kind: 'bp', pack: '', amount: String(r.bp) } : 'album' in r ? { kind: 'album', pack: '', amount: String(r.album) } : { kind: 'stp', pack: '', amount: String(r.stp) };
function GiftTierEditor({ api }: { api: TopupAdminApi }) {
  const [rows, setRows] = useState<{ vnd: string; rewards: GiftDraft[]; claims: number }[] | null>(null);
  const [eventTitle, setEventTitle] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const apply = (d: AdminTopupGifts) => { setEventTitle(d.event?.title ?? ''); setRows(d.tiers.map(t => ({ vnd: t.vnd.toLocaleString('vi-VN'), rewards: t.rewards.map(toDraft), claims: t.claims }))); };
  // Danh sách gói = gói trong bản build này (tên mới nhất theo src/packs.json) + gói chỉ máy chủ có (tạo sau lần build trang này).
  // Tên lấy theo bản build trước: máy chủ chỉ đổi tên khi đồng bộ dữ liệu, chưa đồng bộ thì còn tên cũ (vd. "Gói EL All" đã đổi thành "Gói EL 133+").
  const [serverPacks, setServerPacks] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => { void api.gifts?.().then(apply).catch(e => setMsg({ ok: false, text: (e as Error).message })); void api.packs?.().then(setServerPacks).catch(() => {}); }, []);
  const packList = [...packs.map(p => ({ id: p.id, name: p.name })), ...serverPacks.filter(s => !packs.some(p => p.id === s.id))];
  const packLabel = (id: string) => packList.find(p => p.id === id)?.name ?? id;
  if (!api.gifts || !api.saveGifts) return null;
  if (!rows) return msg ? <p className="ta-msg is-error">{msg.text}</p> : null;
  const num = (s: string) => Number(s.replace(/[.\s]/g, ''));
  const setRow = (i: number, patch: Partial<(typeof rows)[number]>) => setRows(rows.map((r, j) => j === i ? { ...r, ...patch } : r));
  const setGift = (i: number, k: number, patch: Partial<GiftDraft>) => setRow(i, { rewards: rows[i].rewards.map((g, j) => j === k ? { ...g, ...patch } : g) });
  const toReward = (g: GiftDraft): TopupGiftReward => g.kind === 'pack' ? { pack: g.pack.trim(), count: num(g.amount) || 1 } : g.kind === 'bp' ? { bp: num(g.amount) } : g.kind === 'album' ? { album: num(g.amount) } : { stp: num(g.amount) };
  const save = () => { setMsg(null);
    const tiers = rows.filter(r => r.vnd.trim()).map(r => ({ vnd: num(r.vnd), rewards: r.rewards.filter(g => g.kind === 'pack' ? g.pack.trim() : num(g.amount) > 0).map(toReward) }));
    if (tiers.some(t => !t.rewards.length)) return setMsg({ ok: false, text: 'Mỗi mốc cần ít nhất một phần quà.' });
    if (tiers.some(t => t.rewards.some(r => 'album' in r && !(Number.isInteger(r.album) && r.album <= 1000)))) return setMsg({ ok: false, text: 'Mỗi phần quà tối đa 1.000 pack Sổ sưu tầm.' });
    const unknown = tiers.flatMap(t => t.rewards).filter((r): r is { pack: string; count: number } => 'pack' in r && !packList.some(p => p.id === r.pack));
    if (unknown.length) return setMsg({ ok: false, text: `Không có gói: ${unknown.map(r => r.pack).join(', ')}.` });
    void api.saveGifts!(tiers).then(d => { apply(d); setMsg({ ok: true, text: `Đã lưu ${d.tiers.length} mốc quà. Người chơi thấy ở trang nạp khi đang có sự kiện.` }); }).catch(e => setMsg({ ok: false, text: (e as Error).message })); };
  return <section className="ta-block" aria-label="Mốc quà tích luỹ">
    <header className="ta-block-head"><div><h3>Mốc quà</h3>
      <p>Tổng nạp trong sự kiện quà qua mốc nào, máy chủ tự trao quà mốc đó khi duyệt đơn: gói và BP vào kho khi người chơi vào game, STP và pack Sổ sưu tầm cộng thẳng.{eventTitle && <> Số người đã nhận tính theo sự kiện gần nhất: <b>{eventTitle}</b>.</>}</p></div></header>
    <datalist id="tpa-gift-packs">{packList.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</datalist>
    <div className="ta-gifts">
      {rows.map((r, i) => <div key={i} className="ta-gift">
        <div className="ta-gift-head">
          <label className="ta-field"><span>Mốc nạp (VND)</span><input value={r.vnd} inputMode="numeric" onChange={e => setRow(i, { vnd: e.target.value.replace(/[^\d.]/g, '').slice(0, 13) })}/></label>
          <small>{r.claims ? `${money(r.claims)} người đã nhận` : 'Chưa ai nhận'}</small>
          <button type="button" className="ta-icon" aria-label="Xoá mốc" onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 size={15}/></button>
        </div>
        {r.rewards.map((g, k) => <div key={k} className={`ta-reward is-${g.kind}`}>
          <select value={g.kind} aria-label="Loại quà" onChange={e => setGift(i, k, { kind: e.target.value as GiftKind })}><option value="pack">Gói / phiếu</option><option value="bp">BP</option><option value="stp">STP</option><option value="album">Pack sưu tầm</option></select>
          {g.kind === 'pack' && <input className="ta-reward-pack" list="tpa-gift-packs" value={g.pack} placeholder="Mã gói" aria-label="Mã gói" onChange={e => setGift(i, k, { pack: e.target.value.trim().slice(0, 64) })}/>}
          <input className="ta-reward-qty" value={g.amount} inputMode="numeric" placeholder={g.kind === 'pack' ? 'Số gói' : g.kind === 'bp' ? 'Số BP' : g.kind === 'album' ? 'Số pack' : 'Số STP'} aria-label="Số lượng" onChange={e => setGift(i, k, { amount: e.target.value.replace(/[^\d.]/g, '').slice(0, 19) })}/>
          <small>{g.kind === 'pack' ? (g.pack ? packLabel(g.pack) : 'Gõ để tìm gói') : giftRewardText(toReward(g))}</small>
          <button type="button" className="ta-icon" aria-label="Xoá phần quà" onClick={() => setRow(i, { rewards: r.rewards.filter((_, j) => j !== k) })}><X size={14}/></button>
        </div>)}
        {r.rewards.length < 10 && <button type="button" className="ta-btn is-ghost" onClick={() => setRow(i, { rewards: [...r.rewards, { kind: 'pack', pack: '', amount: '1' }] })}><Plus size={14}/>Thêm phần quà</button>}
      </div>)}
    </div>
    <div className="ta-row"><button type="button" className="ta-btn" onClick={() => setRows([...rows, { vnd: '', rewards: [{ kind: 'pack', pack: '', amount: '1' }], claims: 0 }])}><Plus size={15}/>Thêm mốc quà</button>
      <button type="button" className="ta-btn is-primary" onClick={save}>Lưu mốc quà</button></div>
    {msg && <p className={`ta-msg ${msg.ok ? 'is-ok' : 'is-error'}`} role="status">{msg.text}</p>}
  </section>;
}

export default function TopupOrdersAdmin({ api = LIVE, onChanged }: { api?: TopupAdminApi; onChanged?: () => void }) {
  const [tab, setTab] = useState<Tab>('orders');
  const [filter, setFilter] = useState<Filter>('open');
  const [query, setQuery] = useState('');
  const [data, setData] = useState<AdminTopupList | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const load = (f = filter, q = query) => api.list(f, q.trim()).then(d => { setData(d); setError(''); }).catch(e => setError((e as Error).message));
  useEffect(() => { void load(); const t = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 20_000); return () => clearInterval(t); }, [filter]);
  const decide = (o: AdminTopupOrder, approve: boolean) => {
    let note = '';
    if (approve) { if (!confirm(`Duyệt đơn ${o.code}?\n${o.login} chuyển ${vnd(o.vnd)} → cộng ${orderGain(o)}${o.bonusFc ? ` + ${money(o.bonusFc)} FC khuyến mãi` : ''}.`)) return; }
    else { const r = prompt(`Từ chối đơn ${o.code} (${vnd(o.vnd)} của ${o.login})? Lý do người chơi sẽ thấy:`, 'Chưa nhận được tiền'); if (r === null) return; note = r; }
    setBusyId(o.id); setNotice(''); setError('');
    void api.decide(o.id, approve, note).then(r => { setNotice(r.repeat ? `Đơn ${o.code} đã được xử lý trước đó (${orderStatus(r)}).` : approve ? `Đã duyệt ${o.code}: +${o.tfc ? orderGain(o) : `${money(o.baseFc + o.bonusFc)} FC`} cho ${o.login}.` : `Đã từ chối ${o.code}.`); onChanged?.(); return load(); })
      .catch(e => setError((e as Error).message)).finally(() => setBusyId(null));
  };
  const c = data?.counts;
  const openCount = c ? c.paid + c.pending : 0;
  return <section className="ta" aria-label="Quản lý nạp">
    <nav className="ta-tabs" role="tablist" aria-label="Phần quản lý">
      {TABS.map(t => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : undefined} onClick={() => setTab(t.id)}>
        <span>{t.label}</span>{t.id === 'orders' && openCount > 0 && <b>{openCount}</b>}<small>{t.note}</small></button>)}
    </nav>
    {tab === 'orders' && <div className="ta-pane" role="tabpanel" aria-label="Đơn nạp">
      {c && <dl className="ta-stats">
        <div className={c.paid ? 'is-hot' : undefined}><dt>Đã báo chuyển, chờ duyệt</dt><dd>{c.paid}</dd></div>
        <div><dt>Chưa báo chuyển</dt><dd>{c.pending}</dd></div>
        <div><dt>Duyệt hôm nay</dt><dd>{c.approvedToday}</dd></div>
        <div><dt>Tiền hôm nay</dt><dd>{vnd(c.vndToday)}</dd>{!!c.tfcVndAll && <small>Trong đó nạp TFC {vnd(c.tfcVndToday ?? 0)} · TFC từ trước tới nay {vnd(c.tfcVndAll)}</small>}</div>
      </dl>}
      <div className="ta-toolbar">
        <div className="ta-filter" role="group" aria-label="Lọc đơn">
          {FILTERS.map(f => <button key={f.id} type="button" className={filter === f.id ? 'is-on' : undefined} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}{f.id === 'open' && openCount > 0 ? <b>{openCount}</b> : null}</button>)}
        </div>
        <form className="ta-search" onSubmit={e => { e.preventDefault(); void load(); }}>
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm mã đơn hoặc Gmail" aria-label="Tìm mã đơn hoặc Gmail" spellCheck={false}/>
          <button type="submit" className="ta-btn"><Search size={15}/>Tìm</button>
          <button type="button" className="ta-btn" onClick={() => void load()}><RotateCcw size={15}/>Tải lại</button>
        </form>
      </div>
      {error && <p className="ta-msg is-error" role="alert">{error}</p>}
      {notice && <p className="ta-msg is-ok" role="status">{notice}</p>}
      {data && !data.orders.length && <p className="ta-empty">Không có đơn nào trong mục này.</p>}
      <div className="ta-orders">
        {data?.orders.map(o => <article key={o.id} className={`ta-order is-${o.status}`}>
          <div className="ta-order-money"><b>{vnd(o.vnd)}</b><span className="ta-code">{o.code}</span></div>
          <div className="ta-order-who"><b>{o.name}</b><small>{o.login}</small></div>
          <div className={`ta-order-fc${o.tfc ? ' is-tfc' : ''}`}><b>{orderGain(o)}</b>{o.bonusFc > 0 && <em>+ {money(o.bonusFc)} FC KM</em>}</div>
          <div className="ta-order-state"><span className={`ta-chip is-${o.status}`}>{orderStatus(o)}</span>
            <small>Tạo {time(o.createdAt)}{o.paidAt ? ` · báo chuyển ${time(o.paidAt)}` : ''}{o.decidedAt ? ` · xử lý ${time(o.decidedAt)}` : ''}{o.adminNote ? ` · ${o.adminNote}` : ''}</small></div>
          {(o.status === 'pending' || o.status === 'paid') && <div className="ta-order-actions">
            <button type="button" className="ta-btn is-approve" disabled={busyId !== null} onClick={() => decide(o, true)}><Check size={16}/>Duyệt</button>
            <button type="button" className="ta-btn is-danger" disabled={busyId !== null} onClick={() => decide(o, false)}><X size={16}/>Từ chối</button>
          </div>}
        </article>)}
      </div>
    </div>}
    {tab === 'fc' && <div className="ta-pane" role="tabpanel" aria-label="Khuyến mãi FC"><EventEditor api={api}/><TierEditor api={api}/></div>}
    {tab === 'gift' && <div className="ta-pane" role="tabpanel" aria-label="Quà mốc"><EventEditor api={api} kind="gift"/><GiftTierEditor api={api}/></div>}
  </section>;
}
