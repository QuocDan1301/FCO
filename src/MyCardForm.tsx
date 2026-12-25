import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Crown, ImagePlus, Send, Ticket, X } from 'lucide-react';
import { seasons } from './game';
import type { Tier } from './game';
import { EXCLUSIVE_LABEL, EXCLUSIVE_SEASONS } from './season-names';
import { mycardSeasonLabel, mycardTeamColor } from './mycard-labels';
import TeamColorPicker, { teamColorKey } from './TeamColorPicker';
import { goldChoicesFor, goldTraitDesc, goldTraitIcon, goldTraitName } from './gold-traits';
import { MYCARD_KIND_NAME, MYCARD_LOCKED_SEASONS, MYCARD_NAME_MAX, MYCARD_NOTE_MAX, MYCARD_OVR_MIN, MYCARD_POSITIONS, mycardInfoError, mycardNoteJoin, mycardNoteSplit, mycardKinds, mycardOpenRequest, mycardOvrMax } from './mycard';
import type { MycardKind, MycardState } from './mycard';
import { PHOTO_ACCEPT, readMycardPhoto } from './mycard-photo';
import { mycardPhoto, submitMycard } from './wallet';

// Mẫu điền thông tin thẻ của sự kiện Tạo thẻ (người dùng 2026-12-25): người chơi gửi thẳng trên trang, admin nhận ở Quản trị → Tạo thẻ riêng.
type Draft = { name: string; ovr: string; pos: string; season: string; gold: string; note: string; club: string; nation: string; photo: string | null };   // photo = ảnh mới chọn (data URL)
export type MycardDrafts = Partial<Record<MycardKind, Draft>>;

// Mùa mới nhất trước; mùa độc quyền gom riêng.
const TIERS = (Object.keys(seasons) as Tier[]).reverse();

export default function MyCardForm({ state, initialKind, drafts, onClose, onSaved }: { state: MycardState; initialKind: MycardKind; drafts: MycardDrafts; onClose: () => void; onSaved: (next: MycardState) => void }) {
  const dialog = useRef<HTMLDialogElement>(null), body = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState(initialKind);
  const [saved, setSaved] = useState<Partial<Record<number, string | null>>>({});   // ảnh đã gửi trước đó, theo mã thông tin
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const kinds = mycardKinds(state), request = mycardOpenRequest(state, kind), max = mycardOvrMax(state, kind);
  const start = (k: MycardKind): Draft => {
    const r = mycardOpenRequest(state, k);
    const old = r && !r.club ? mycardNoteSplit(r.note) : null;   // máy chủ chưa chạy 202612250004: team color nằm ở dòng đầu ghi chú
    return drafts[k] ?? (r ? { name: r.name, ovr: String(r.ovr), pos: r.pos, season: r.season, gold: r.gold, note: old?.note ?? r.note, club: r.club || (old ? teamColorKey('club', old.club) : ''), nation: r.nation || old?.nation || 'Việt Nam', photo: null } : { name: '', ovr: k === 'normal' ? String(state.maxOvr ?? '') : '', pos: '', season: '', gold: '', note: '', club: '', nation: 'Việt Nam', photo: null });
  };
  const [draft, setDraftState] = useState<Draft>(() => start(initialKind));
  // Bản nháp giữ ở trang sự kiện: lỡ đóng bảng thì mở lại vẫn còn.
  const setDraft = (patch: Partial<Draft>) => { const next = { ...draft, ...patch }; drafts[kind] = next; setDraftState(next); setError(''); };
  const pickKind = (k: MycardKind) => { setKind(k); setDraftState(start(k)); setError(''); };

  useEffect(() => { const el = dialog.current!; el.showModal(); return () => el.close(); }, []);
  const requestId = request?.photo ? request.id : null;
  useEffect(() => {
    if (requestId === null || saved[requestId] !== undefined) return;
    let live = true;
    mycardPhoto(requestId).then(url => { if (live) setSaved(s => ({ ...s, [requestId]: url })); }).catch(() => { /* không tải được thì vẫn giữ ảnh cũ trên máy chủ */ });
    return () => { live = false; };
  }, [requestId]);   // eslint-disable-line react-hooks/exhaustive-deps

  const preview = draft.photo ?? (requestId !== null ? saved[requestId] ?? null : null);
  const hasPhoto = !!draft.photo || requestId !== null;
  const choices = draft.pos ? goldChoicesFor(draft.pos) : [];
  const pickPos = (pos: string) => setDraft({ pos, gold: draft.gold && goldChoicesFor(pos).includes(draft.gold) ? draft.gold : '' });
  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setReading(true); setError('');
    try { setDraft({ photo: await readMycardPhoto(file) }); } catch (e) { setError((e as Error).message); }
    finally { setReading(false); }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || reading) return;
    const info = { name: draft.name.trim(), ovr: Number(draft.ovr), pos: draft.pos, season: draft.season, gold: draft.gold, note: draft.note.trim(), club: draft.club, nation: draft.nation };
    const problem = mycardInfoError(info, max, hasPhoto, true);
    if (problem) return setError(problem);
    setBusy(true); setError('');
    try { const next = await submitMycard(kind, state.teamColor ? info : { ...info, note: mycardNoteJoin(mycardTeamColor(info), info.note) }, draft.photo); delete drafts[kind]; onSaved(next); }
    catch (e) { setError((e as Error).message || 'Không gửi được. Hãy thử lại.'); setBusy(false); }
  };

  // Ô gõ tìm team color: giá trị 'club:<khoá>' / 'nation:<tên>'. Kéo ô lên đầu khung để danh sách gợi ý đủ chỗ; Esc khi đang mở gợi ý chỉ đóng gợi ý.
  const teamPicker = (group: 'club' | 'nation', label: string) => <div className="mc-form-team" onFocus={e => { const el = e.currentTarget; if (e.target instanceof HTMLInputElement) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' })); }}
    onKeyDownCapture={e => { if (e.key === 'Escape' && (e.target as HTMLElement).getAttribute('aria-expanded') === 'true') e.preventDefault(); }}>
    <span>{label}</span><TeamColorPicker kind={group} value={draft[group] ? `${group}:${draft[group]}` : ''} ariaLabel={`Team color ${label}`} showCount={false} onChange={v => { if (!busy) setDraft({ [group]: v.slice(group.length + 1) }); }}/></div>;

  // Hủy chọn ảnh cũng phát sự kiện cancel nổi lên dialog — chỉ đóng khi chính dialog bị hủy (phím Esc / nút Quay lại).
  return <dialog className="mc-form" ref={dialog} aria-labelledby="mc-form-title" onCancel={e => { if (e.target !== e.currentTarget) return; e.preventDefault(); if (!busy) onClose(); }}>
    <form onSubmit={submit} noValidate>
      <header><h2 id="mc-form-title">Thông tin thẻ của bạn</h2><button type="button" className="icon-button" aria-label="Đóng" disabled={busy} onClick={onClose}><X/></button></header>
      <div className="mc-form-body" ref={body}>
        {request?.status === 'returned' && <p className="mc-form-reason" role="note"><b>Admin yêu cầu sửa:</b> {request.reason}</p>}
        <fieldset className="mc-form-kinds"><legend>Dùng lượt ({kinds.length} lượt tạo thẻ)</legend>
          {kinds.map(k => <label key={k} className={kind === k ? 'is-on' : ''}><input type="radio" name="mc-kind" checked={kind === k} disabled={busy} onChange={() => pickKind(k)}/>
            {k === 'normal' ? <Ticket size={16} aria-hidden="true"/> : <Crown size={16} aria-hidden="true"/>}<span><b>{MYCARD_KIND_NAME[k]}</b><small>{k === 'normal' ? `OVR tối đa ${state.maxOvr}` : 'Không giới hạn OVR'}{mycardOpenRequest(state, k) ? ' · đã gửi' : ''}</small></span></label>)}
        </fieldset>
        <div className="mc-form-main">
          <label className={`mc-form-photo${preview ? ' has-photo' : ''}`}>
            <input type="file" accept={PHOTO_ACCEPT} disabled={busy || reading} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; void pickPhoto(file); }}/>
            {preview ? <img src={preview} alt="Ảnh mini face đã chọn"/> : <ImagePlus size={30} strokeWidth={1.5} aria-hidden="true"/>}
            <span>{reading ? 'Đang đọc ảnh…' : hasPhoto ? 'Đổi ảnh' : 'Chọn ảnh mini face'}</span>
          </label>
          <div className="mc-form-fields">
            <label className="is-wide"><span>Tên trên thẻ</span><input value={draft.name} maxLength={MYCARD_NAME_MAX} autoComplete="off" disabled={busy} onChange={e => setDraft({ name: e.target.value })}/></label>
            <label><span>Vị trí</span><select value={draft.pos} disabled={busy} onChange={e => pickPos(e.target.value)}><option value="" disabled>Chọn</option>{MYCARD_POSITIONS.map(p => <option key={p}>{p}</option>)}</select></label>
            <label><span>OVR ở mức +1 <small className={Number(draft.ovr) > max ? 'is-over' : 'is-limit'}>{kind === 'normal' ? `Vé của bạn: tối đa ${max}` : Number(draft.ovr) > max ? `tối đa ${max}` : 'Vé vạn năng: không giới hạn'}</small></span><input inputMode="numeric" aria-invalid={Number(draft.ovr) > max} placeholder={kind === 'normal' ? `${MYCARD_OVR_MIN}–${max}` : 'Nhập OVR'} value={draft.ovr} autoComplete="off" disabled={busy} onChange={e => setDraft({ ovr: e.target.value.replace(/\D/g, '').slice(0, 3) })}/></label>
            <label className="is-wide"><span>Mùa thẻ</span><select value={draft.season} disabled={busy} onChange={e => setDraft({ season: e.target.value })}><option value="" disabled>Chọn mùa thẻ</option>
              <optgroup label={EXCLUSIVE_LABEL}>{TIERS.filter(t => EXCLUSIVE_SEASONS.has(t)).map(t => <option key={t} value={t} disabled={MYCARD_LOCKED_SEASONS.has(t)}>{mycardSeasonLabel(t)}{MYCARD_LOCKED_SEASONS.has(t) ? ' (chưa mở tạo thẻ)' : ''}</option>)}</optgroup>
              <optgroup label="Mùa khác">{TIERS.filter(t => !EXCLUSIVE_SEASONS.has(t)).map(t => <option key={t} value={t} disabled={MYCARD_LOCKED_SEASONS.has(t)}>{mycardSeasonLabel(t)}{MYCARD_LOCKED_SEASONS.has(t) ? ' (chưa mở tạo thẻ)' : ''}</option>)}</optgroup></select></label>
          </div>
        </div>
        <fieldset className="mc-form-teams"><legend>Team color</legend><div>{teamPicker('club', 'Câu lạc bộ')}{teamPicker('nation', 'Quốc gia')}</div></fieldset>
        <fieldset className="mc-form-gold"><legend>Chỉ số ẩn vàng</legend>
          {choices.length ? <div>{choices.map(id => <label key={id} className={draft.gold === id ? 'is-on' : ''}><input type="radio" name="mc-gold" checked={draft.gold === id} disabled={busy} onChange={() => setDraft({ gold: id })}/><img src={goldTraitIcon(id)} alt="" width="34" height="34"/><span>{goldTraitName(id)}</span></label>)}</div>
            : <p>Chọn vị trí trước để xem các chỉ số ẩn dùng được.</p>}
          {draft.gold && goldTraitDesc(draft.gold) && <p>{goldTraitDesc(draft.gold)}</p>}
        </fieldset>
        <label className="mc-form-note"><span>Ghi chú <small>không bắt buộc</small></span><textarea rows={2} maxLength={state.teamColor ? MYCARD_NOTE_MAX : MYCARD_NOTE_MAX - 80} placeholder="Chân thuận, chiều cao…" value={draft.note} disabled={busy} onChange={e => setDraft({ note: e.target.value })}/></label>
      </div>
      <footer>{error && <p role="alert">{error}</p>}
        <button type="submit" className="mc-send" disabled={busy || reading}><Send size={16} aria-hidden="true"/>{busy ? 'Đang gửi…' : request ? 'Gửi lại thông tin' : 'Gửi thông tin'}</button></footer>
    </form>
  </dialog>;
}
