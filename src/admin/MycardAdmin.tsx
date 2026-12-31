import { useEffect, useState } from 'react';
import { Check, Copy, Crown, Download, Gift, Image as ImageIcon, PencilLine, RotateCcw, Search, Undo2 } from 'lucide-react';
import { getPlayer, money, ovr } from '../game';
import { CUSTOM_CARD_IDS } from '../custom-cards';
import { adminMycardEvent, adminMycardGrant, adminMycardList, adminMycardPhoto, adminMycardReturn, adminMycardUse } from '../wallet';
import type { MycardAdminPlayer, MycardAdminState } from '../wallet';
import { MYCARD_KIND_NAME, MYCARD_MAX_OVR, mycardNormalTickets, mycardRound } from '../mycard';
import type { MycardRequest } from '../mycard';
import { mycardSeasonLabel, mycardTeamColor } from '../mycard-labels';
import { goldTraitIcon, goldTraitName } from '../gold-traits';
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

const REQUEST_STATUS: Record<MycardRequest['status'], string> = { pending: 'Chờ tạo thẻ', returned: 'Chờ người chơi sửa', done: 'Đã tạo thẻ' };

// Thông tin người chơi điền trên trang sự kiện (202612250003). Ảnh nặng nên chỉ tải khi bấm.
function RequestBox({ player, r, busy, onReturn }: { player: string; r: MycardRequest; busy: boolean; onReturn: () => void }) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { setPhoto(null); setNote(''); }, [r.id, r.at]);
  const open = async () => {
    setLoading(true); setNote('');
    try { const url = await adminMycardPhoto(r.id); if (url) setPhoto(url); else setNote('Không còn ảnh.'); } catch (e) { setNote((e as Error).message); } finally { setLoading(false); }
  };
  const copy = async () => {
    const text = [`HLV: ${player} (${MYCARD_KIND_NAME[r.kind].toLowerCase()})`, `Tên trên thẻ: ${r.name}`, `Vị trí: ${r.pos}`, `OVR (+1): ${r.ovr}`, `Mùa thẻ: ${mycardSeasonLabel(r.season)}`, `Chỉ số ẩn vàng: ${goldTraitName(r.gold) || r.gold}`, ...(mycardTeamColor(r) ? [`Team color: ${mycardTeamColor(r)}`] : []), ...(r.note ? [`Ghi chú: ${r.note}`] : [])].join('\n');
    try { await navigator.clipboard.writeText(text); setNote('Đã chép.'); } catch { setNote('Trình duyệt không cho chép.'); }
  };
  return <div className={`pa-mycard-request is-${r.status}`}>
    <div className="pa-mycard-request-head"><b>{REQUEST_STATUS[r.status]}</b><small>{day(r.at)}</small></div>
    <div className="pa-mycard-request-body">
      {photo && <img className="pa-mycard-photo" src={photo} alt={`Mini face của ${r.name}`}/>}
      <dl>
        <div><dt>Tên trên thẻ</dt><dd>{r.name}</dd></div><div><dt>Vị trí</dt><dd>{r.pos}</dd></div><div><dt>OVR (+1)</dt><dd>{r.ovr}</dd></div>
        <div><dt>Mùa thẻ</dt><dd>{mycardSeasonLabel(r.season)}</dd></div>
        <div><dt>Chỉ số ẩn vàng</dt><dd>{goldTraitName(r.gold) ? <><img src={goldTraitIcon(r.gold)} alt="" width="20" height="20"/>{goldTraitName(r.gold)}</> : r.gold}</dd></div>
        {mycardTeamColor(r) && <div><dt>Team color</dt><dd>{mycardTeamColor(r)}</dd></div>}
        {r.note && <div className="is-wide"><dt>Ghi chú</dt><dd>{r.note}</dd></div>}
        {r.status === 'returned' && <div className="is-wide"><dt>Yêu cầu sửa</dt><dd>{r.reason}</dd></div>}
      </dl>
    </div>
    <div className="pa-mycard-request-actions">
      {photo ? <a className="secondary-button pa-gift-random" href={photo} download={`mini-face-${r.name.replace(/[\\/:*?"<>|\s]+/g, '-')}.${photo.slice(11, photo.indexOf(';')).replace('jpeg', 'jpg')}`}><Download size={14}/>Tải ảnh</a>
        : r.photo && <button type="button" className="secondary-button pa-gift-random" disabled={loading} onClick={() => void open()}><ImageIcon size={14}/>{loading ? 'Đang tải…' : 'Xem ảnh'}</button>}
      <button type="button" className="secondary-button pa-gift-random" onClick={() => void copy()}><Copy size={14}/>Chép thông tin</button>
      {r.status !== 'done' && <button type="button" className="secondary-button pa-gift-random" disabled={busy} onClick={onReturn}><PencilLine size={14}/>Yêu cầu sửa</button>}
      {note && <small role="status">{note}</small>}
    </div>
  </div>;
}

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
  const requestOf = (p: MycardAdminPlayer, kind: Kind) => p.requests?.find(r => r.kind === kind) ?? null;
  const pendingOf = (p: MycardAdminPlayer) => p.requests?.filter(r => r.status === 'pending') ?? [];
  // Người chơi đã điền thông tin thì điền sẵn OVR + ghi chú theo đó.
  const filled = (p: MycardAdminPlayer, kind: Kind) => { const r = requestOf(p, kind); return r && r.status !== 'done' ? { ovr: String(Math.min(r.ovr, MYCARD_MAX_OVR)), note: `${r.name} · ${r.pos} · ${mycardSeasonLabel(r.season)}` } : null; };
  const field = (p: MycardAdminPlayer, kind: Kind) => draft[key(p, kind)] ?? filled(p, kind) ?? { ovr: kind === 'normal' && p.maxOvr ? String(p.maxOvr) : '', note: '' };
  const setField = (p: MycardAdminPlayer, kind: Kind, patch: Partial<{ ovr: string; note: string }>) => setDraft({ ...draft, [key(p, kind)]: { ...field(p, kind), ...patch } });
  const use = (p: MycardAdminPlayer, kind: Kind) => {
    const f = field(p, kind), ovr = f.ovr ? Number(f.ovr) : null;
    if (ovr !== null && (!Number.isInteger(ovr) || ovr < 1 || ovr > 200)) return setStatus({ kind: 'error', text: 'OVR phải là số nguyên 1–200.' });
    const left = kind === 'normal' ? mycardNormalTickets(p) - 1 : 0;
    // Xoá ô đã nhập: vé kế tiếp của người này (nếu còn) phải điền lại từ đầu.
    void run(async () => { const next = await adminMycardUse(p.id, kind, true, ovr, f.note.trim()); setDraft(d => { const { [key(p, kind)]: _, ...rest } = d; return rest; }); return next; },
      `Đã đánh dấu ${p.name} dùng ${kind === 'normal' ? 'vé tạo thẻ' : 'vé vạn năng'}.${left > 0 && p.round !== undefined && p.fc >= 40_000 ? ` Còn ${left} vé.` : ''}`);
  };
  const giveBack = (p: MycardAdminPlayer, r: MycardRequest) => {
    const reason = prompt(`Cần ${p.name} sửa gì? (người chơi sẽ thấy dòng này)`)?.trim();
    if (!reason) return;
    if (reason.length > 200) return setStatus({ kind: 'error', text: 'Lý do tối đa 200 ký tự.' });
    void run(() => adminMycardReturn(r.id, reason), `Đã yêu cầu ${p.name} sửa thông tin.`);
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
  const players = (state?.players ?? []).filter(p => !q || p.name.toLowerCase().includes(q))
    .sort((a, b) => (pendingOf(b).length ? 1 : 0) - (pendingOf(a).length ? 1 : 0) || (pendingOf(a)[0]?.at ?? 0) - (pendingOf(b)[0]?.at ?? 0));   // gửi thông tin trước lên đầu
  const pending = (state?.players ?? []).reduce((n, p) => n + pendingOf(p).length, 0);
  const ticket = (p: MycardAdminPlayer, kind: Kind) => {
    const used = kind === 'normal' ? p.normalUsed : p.universalUsed;
    const has = kind === 'normal' ? p.maxOvr !== null : p.universal;
    const label = kind === 'normal' ? <>Vé tạo thẻ{p.maxOvr ? <b> · OVR ≤ {p.maxOvr}{mycardNormalTickets(p) > 1 ? ` · còn ${mycardNormalTickets(p)} vé` : ''}</b> : null}</> : <><Crown size={13}/>Vé vạn năng</>;
    // Vé thường: bấm Đã tạo thẻ thì máy chủ trừ một vòng 40.000 FC, chưa đủ vòng thì về 0 (202612310002). Còn vé hoặc có vé mới → hiện ô nhập, lần trước ghi kèm nút trả vé.
    if (used && (kind === 'universal' || !has)) return <div className="pa-mycard-ticket is-used"><span>{label}</span><small>Đã tạo{used.ovr ? ` OVR ${used.ovr}` : ''} · {day(used.at)}</small>
      <button type="button" className="icon-button" aria-label="Trả lại vé" title="Trả lại vé" disabled={busy} onClick={() => undo(p, kind)}><Undo2 size={15}/></button></div>;
    if (!has) return null;
    const f = field(p, kind);
    return <div className="pa-mycard-ticket"><span>{label}{used ? <small>Lần trước: OVR {used.ovr ?? '—'} · {day(used.at)}</small> : null}</span>
      <input aria-label="OVR thẻ đã tạo" inputMode="numeric" placeholder="OVR" value={f.ovr} onChange={e => setField(p, kind, { ovr: e.target.value.replace(/\D/g, '').slice(0, 3) })}/>
      <input aria-label="Ghi chú" placeholder="Ghi chú (tên thẻ, mùa…)" maxLength={200} value={f.note} onChange={e => setField(p, kind, { note: e.target.value })}/>
      <button type="button" className="secondary-button pa-gift-random" disabled={busy} onClick={() => use(p, kind)}><Check size={14}/>Đã tạo thẻ</button>
      {used && p.round !== undefined && <button type="button" className="icon-button" aria-label="Trả lại vé lần trước" title="Trả lại vé lần trước" disabled={busy} onClick={() => undo(p, kind)}><Undo2 size={15}/></button>}</div>;
  };

  const request = (p: MycardAdminPlayer, kind: Kind) => {
    const r = requestOf(p, kind), has = kind === 'normal' ? p.maxOvr !== null : p.universal && !p.universalUsed;
    // Thông tin của thẻ đã tạo ẩn đi khi người chơi có vé mới.
    return r && (r.status !== 'done' || !has) ? <RequestBox player={p.name} r={r} busy={busy} onReturn={() => giveBack(p, r)}/> : null;
  };

  return <section className="pa-gift pa-mycard" aria-label="Tạo thẻ cầu thủ của bạn">
    <div className="pa-form">
      <div className="pa-row"><h2 className="pa-gift-title">Tạo thẻ cầu thủ của bạn</h2><button type="button" className="secondary-button pa-gift-random" disabled={busy} onClick={load}><RotateCcw size={15}/>Tải lại</button></div>
      {status && <p className={`pa-message is-${status.kind}`} role={status.kind === 'error' ? 'alert' : 'status'}>{status.text}</p>}
      <p className="pa-gift-note">Vé tạo thẻ: FC nạp (sổ cái lý do nạp, như ô Đã nạp) trong khung giờ dưới đây ≥ 10.000 FC → OVR tối đa 130, mỗi 10.000 FC thêm +2, tối đa 136. Vé vạn năng: hạng Luxury trở lên, OVR tối đa 136. Dựng thẻ xong bấm <b>Đã tạo thẻ</b> để đánh dấu vé đã dùng — mỗi 40.000 FC là một vòng: đủ vòng thì chỉ trừ 40.000 FC và giữ phần nạp vượt cho vòng sau, chưa đủ vòng thì thanh tích luỹ về 0 (Trả lại vé thì khôi phục số FC cũ).</p>
      <div className="pa-row">
        <label className="pa-field"><span>Tính nạp từ</span><input type="datetime-local" value={starts} onChange={e => setStarts(e.target.value)}/></label>
        <label className="pa-field"><span>Đến <small>bỏ trống = chưa kết thúc</small></span><input type="datetime-local" value={ends} onChange={e => setEnds(e.target.value)}/></label>
      </div>
      <div className="pa-actions"><button type="button" className="secondary-button pa-gift-random" disabled={busy || !state} onClick={saveEvent}>Lưu khung giờ</button></div>
      {CUSTOM_CARDS.length > 0 && <label className="pa-field"><span>Thẻ riêng để tặng <small>bấm Tặng thẻ ở dòng người chơi</small></span>
        <select value={card} onChange={e => setCard(Number(e.target.value))}>{CUSTOM_CARDS.map(c => <option key={c.id} value={c.id}>{c.name} · {c.pos} · OVR {ovr({ playerId: c.id, level: 1 })} (#{c.id})</option>)}</select></label>}
    </div>
    <div className="pa-gift-list">
      <div className="pa-row"><h2 className="pa-gift-title">Người chơi có vé {state ? `(${state.players.length})` : ''}{pending > 0 && <span className="pa-mycard-pending">{pending} thông tin chờ tạo thẻ</span>}</h2>
        <label className="pa-mycard-search"><Search size={14} aria-hidden="true"/><input aria-label="Tìm người chơi" placeholder="Tìm tên…" value={query} onChange={e => setQuery(e.target.value)}/></label></div>
      {state && !players.length && <p className="pa-empty">{state.players.length ? 'Không có ai khớp.' : 'Chưa có người chơi nào đủ điều kiện.'}</p>}
      {players.map(p => <div key={p.id} className="pa-gift-item pa-mycard-item">
        <div><b>{p.name}</b><small>{ACCOUNT_TIERS[accountTierOf(p.tier)]} · {p.round !== undefined ? `vòng ${p.round} · ${money(mycardRound(p).fc)} / 40.000 FC${mycardRound(p).full ? ` · đủ ${mycardRound(p).full} vòng chưa tạo thẻ` : ''}` : `${p.resetAt ? 'đã nạp từ lần tạo thẻ trước' : 'đã nạp trong sự kiện'} ${money(p.fc)} FC`}</small></div>
        <div className="pa-mycard-tickets">{request(p, 'normal')}{ticket(p, 'normal')}{request(p, 'universal')}{ticket(p, 'universal')}
          {CUSTOM_CARDS.length > 0 && <button type="button" className="secondary-button pa-gift-random" disabled={busy} onClick={() => void grant(p)}><Gift size={14}/>Tặng thẻ</button>}</div>
      </div>)}
    </div>
  </section>;
}
