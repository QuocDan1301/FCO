import { useEffect, useState } from 'react';
import { Check, Crown, Gift, RotateCcw, Search, Undo2 } from 'lucide-react';
import { getPlayer, money, ovr } from '../game';
import { CUSTOM_CARD_IDS } from '../custom-cards';
import { adminMycardEvent, adminMycardGrant, adminMycardList, adminMycardUse } from '../wallet';
import type { MycardAdminPlayer, MycardAdminState } from '../wallet';
import { ACCOUNT_TIERS, accountTierOf } from '../profile';

// Sự kiện "Tạo thẻ cầu thủ của bạn" (202612100021): người chơi có vé (nạp ≥ 10.000 FC trong đợt hoặc Luxury trở lên).
// Admin dựng thẻ xong thì đánh dấu vé đã dùng (kèm OVR + ghi chú) để người chơi thấy trên trang sự kiện và không xin lần hai.
type Status = { kind: 'ok' | 'error'; text: string } | null;
type Kind = 'normal' | 'universal';
const day = (ms: number) => new Date(ms).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
// <input type="datetime-local"> theo giờ máy admin.
const toLocalInput = (ms: number) => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60_000); return d.toISOString().slice(0, 16); };
// Thẻ riêng đã dựng (custom-cards.ts), mới nhất trước — admin chọn thẻ rồi bấm Tặng thẻ ở dòng người chơi.
const CUSTOM_CARDS = [...CUSTOM_CARD_IDS].sort((a, b) => b - a).map(id => getPlayer({ playerId: id }));

export default function MycardAdmin() {
  const [state, setState] = useState<MycardAdminState | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<Record<string, { ovr: string; note: string }>>({});
  const [starts, setStarts] = useState('');
  const [ends, setEnds] = useState('');
  const [card, setCard] = useState(CUSTOM_CARDS[0]?.id ?? 0);

  const run = async (task: () => Promise<MycardAdminState>, done = '') => {
    setBusy(true);
    try { const next = await task(); setState(next); setStarts(toLocalInput(next.startsAt)); setEnds(next.endsAt ? toLocalInput(next.endsAt) : ''); setStatus(done ? { kind: 'ok', text: done } : null); }
    catch (e) { setStatus({ kind: 'error', text: (e as Error).message }); }
    finally { setBusy(false); }
  };
  const load = () => void run(adminMycardList);
  useEffect(load, []);

  const key = (p: MycardAdminPlayer, kind: Kind) => `${p.id}:${kind}`;
  const field = (p: MycardAdminPlayer, kind: Kind) => draft[key(p, kind)] ?? { ovr: kind === 'normal' && p.maxOvr ? String(p.maxOvr) : '', note: '' };
  const setField = (p: MycardAdminPlayer, kind: Kind, patch: Partial<{ ovr: string; note: string }>) => setDraft({ ...draft, [key(p, kind)]: { ...field(p, kind), ...patch } });
  const use = (p: MycardAdminPlayer, kind: Kind) => {
    const f = field(p, kind), ovr = f.ovr ? Number(f.ovr) : null;
    if (ovr !== null && (!Number.isInteger(ovr) || ovr < 1 || ovr > 200)) return setStatus({ kind: 'error', text: 'OVR phải là số nguyên 1–200.' });
    void run(() => adminMycardUse(p.id, kind, true, ovr, f.note.trim()), `Đã đánh dấu ${p.name} dùng ${kind === 'normal' ? 'vé tạo thẻ' : 'vé vạn năng'}.`);
  };
  const undo = (p: MycardAdminPlayer, kind: Kind) => {
    if (!confirm(`Trả lại ${kind === 'normal' ? 'vé tạo thẻ' : 'vé vạn năng'} cho ${p.name}? (thẻ đã dựng không tự xoá)`)) return;
    void run(() => adminMycardUse(p.id, kind, false), `Đã trả lại vé cho ${p.name}.`);
  };
  // Thẻ vào hàng chờ Quà từ Admin; game người chơi tự nhận vào kho trong ≤ 60 giây khi đang online.
  const grant = async (p: MycardAdminPlayer) => {
    const c = CUSTOM_CARDS.find(x => x.id === card);
    if (!c || !confirm(`Tặng thẻ ${c.name} +1 (OVR ${ovr({ playerId: c.id, level: 1 })}) cho ${p.name}?`)) return;
    setBusy(true);
    try { await adminMycardGrant(p.id, c.id, 1, 'Thẻ riêng sự kiện Tạo thẻ'); setStatus({ kind: 'ok', text: `Đã gửi thẻ ${c.name} +1 cho ${p.name} (chờ game nhận vào kho).` }); }
    catch (e) { setStatus({ kind: 'error', text: (e as Error).message }); }
    finally { setBusy(false); }
  };
  const saveEvent = () => {
    if (!starts) return setStatus({ kind: 'error', text: 'Chọn giờ bắt đầu.' });
    void run(() => adminMycardEvent(new Date(starts).toISOString(), ends ? new Date(ends).toISOString() : null), 'Đã lưu khung giờ sự kiện.');
  };

  const q = query.trim().toLowerCase();
  const players = (state?.players ?? []).filter(p => !q || p.name.toLowerCase().includes(q));
  const ticket = (p: MycardAdminPlayer, kind: Kind) => {
    const used = kind === 'normal' ? p.normalUsed : p.universalUsed;
    const has = kind === 'normal' ? p.maxOvr !== null : p.universal;
    const label = kind === 'normal' ? <>Vé tạo thẻ{p.maxOvr ? <b> · OVR ≤ {p.maxOvr}</b> : null}</> : <><Crown size={13}/>Vé vạn năng</>;
    // Vé thường: bấm Đã tạo thẻ thì máy chủ reset mốc nạp (202612160014); nạp đủ 10.000 FC tiếp là có vé mới → hiện ô nhập, lần trước ghi kèm.
    if (used && (kind === 'universal' || !has)) return <div className="pa-mycard-ticket is-used"><span>{label}</span><small>Đã tạo{used.ovr ? ` OVR ${used.ovr}` : ''} · {day(used.at)}</small>
      <button type="button" className="icon-button" aria-label="Trả lại vé" title="Trả lại vé" disabled={busy} onClick={() => undo(p, kind)}><Undo2 size={15}/></button></div>;
    if (!has) return null;
    const f = field(p, kind);
    return <div className="pa-mycard-ticket"><span>{label}{used ? <small>Lần trước: OVR {used.ovr ?? '—'} · {day(used.at)}</small> : null}</span>
      <input aria-label="OVR thẻ đã tạo" inputMode="numeric" placeholder="OVR" value={f.ovr} onChange={e => setField(p, kind, { ovr: e.target.value.replace(/\D/g, '').slice(0, 3) })}/>
      <input aria-label="Ghi chú" placeholder="Ghi chú (tên thẻ, mùa…)" maxLength={200} value={f.note} onChange={e => setField(p, kind, { note: e.target.value })}/>
      <button type="button" className="secondary-button pa-gift-random" disabled={busy} onClick={() => use(p, kind)}><Check size={14}/>Đã tạo thẻ</button></div>;
  };

  return <section className="pa-gift pa-mycard" aria-label="Tạo thẻ cầu thủ của bạn">
    <div className="pa-form">
      <div className="pa-row"><h2 className="pa-gift-title">Tạo thẻ cầu thủ của bạn</h2><button type="button" className="secondary-button pa-gift-random" disabled={busy} onClick={load}><RotateCcw size={15}/>Tải lại</button></div>
      {status && <p className={`pa-message is-${status.kind}`} role={status.kind === 'error' ? 'alert' : 'status'}>{status.text}</p>}
      <p className="pa-gift-note">Vé tạo thẻ: FC nạp (sổ cái lý do nạp, như ô Đã nạp) trong khung giờ dưới đây ≥ 10.000 FC → OVR tối đa 130, mỗi 10.000 FC thêm +2, tối đa 136. Vé vạn năng: hạng Luxury trở lên, không giới hạn OVR. Dựng thẻ xong bấm <b>Đã tạo thẻ</b> để đánh dấu vé đã dùng — vé tạo thẻ thì thanh tích luỹ của người đó về 0 ngay, nạp tiếp tính mốc mới cho thẻ sau (Trả lại vé thì khôi phục tiến độ cũ).</p>
      <div className="pa-row">
        <label className="pa-field"><span>Tính nạp từ</span><input type="datetime-local" value={starts} onChange={e => setStarts(e.target.value)}/></label>
        <label className="pa-field"><span>Đến <small>bỏ trống = chưa kết thúc</small></span><input type="datetime-local" value={ends} onChange={e => setEnds(e.target.value)}/></label>
      </div>
      <div className="pa-actions"><button type="button" className="secondary-button pa-gift-random" disabled={busy || !state} onClick={saveEvent}>Lưu khung giờ</button></div>
      {CUSTOM_CARDS.length > 0 && <label className="pa-field"><span>Thẻ riêng để tặng <small>bấm Tặng thẻ ở dòng người chơi</small></span>
        <select value={card} onChange={e => setCard(Number(e.target.value))}>{CUSTOM_CARDS.map(c => <option key={c.id} value={c.id}>{c.name} · {c.pos} · OVR {ovr({ playerId: c.id, level: 1 })} (#{c.id})</option>)}</select></label>}
    </div>
    <div className="pa-gift-list">
      <div className="pa-row"><h2 className="pa-gift-title">Người chơi có vé {state ? `(${state.players.length})` : ''}</h2>
        <label className="pa-mycard-search"><Search size={14} aria-hidden="true"/><input aria-label="Tìm người chơi" placeholder="Tìm tên…" value={query} onChange={e => setQuery(e.target.value)}/></label></div>
      {state && !players.length && <p className="pa-empty">{state.players.length ? 'Không có ai khớp.' : 'Chưa có người chơi nào đủ điều kiện.'}</p>}
      {players.map(p => <div key={p.id} className="pa-gift-item pa-mycard-item">
        <div><b>{p.name}</b><small>{ACCOUNT_TIERS[accountTierOf(p.tier)]} · {p.resetAt ? 'đã nạp từ lần tạo thẻ trước' : 'đã nạp trong sự kiện'} {money(p.fc)} FC</small></div>
        <div className="pa-mycard-tickets">{ticket(p, 'normal')}{ticket(p, 'universal')}
          {CUSTOM_CARDS.length > 0 && <button type="button" className="secondary-button pa-gift-random" disabled={busy} onClick={() => void grant(p)}><Gift size={14}/>Tặng thẻ</button>}</div>
      </div>)}
    </div>
  </section>;
}
