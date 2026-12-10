import { useEffect, useState } from 'react';
import { Copy, Plus, Power, RotateCcw, Trash2 } from 'lucide-react';
import { adminVerifyCodes, adminVerifyCreate, adminVerifyDelete, adminVerifyRequired } from '../wallet';
import type { VerifyAdminState, VerifyCodeRow } from '../wallet';

// Mã xác nhận tài khoản (202612100020, người dùng 2026-12-10): tài khoản chưa xác nhận bị chặn ngay khi vào game tới khi nhập đúng
// một mã ở đây. Mã dùng 1 lần, ai nhập trước được. Máy chủ chỉ lưu mã băm nên mã nguyên văn chỉ hiện một lần lúc tạo.
type Status = { kind: 'ok' | 'error'; text: string } | null;
const when = (ms: number) => new Date(ms).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const copy = (text: string) => void navigator.clipboard?.writeText(text);

export default function VerifyCodeAdmin() {
  const [state, setState] = useState<VerifyAdminState | null>(null);
  const [count, setCount] = useState('1');
  const [note, setNote] = useState('');
  const [created, setCreated] = useState<string[]>([]);
  const [filter, setFilter] = useState<'all' | 'free' | 'used'>('all');
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  const run = async (task: () => Promise<VerifyAdminState>, done = '') => {
    setBusy(true);
    try { const next = await task(); setState(next); if (done) setStatus({ kind: 'ok', text: done }); else setStatus(null); return next; }
    catch (e) { setStatus({ kind: 'error', text: (e as Error).message }); return null; }
    finally { setBusy(false); }
  };
  const load = () => void run(adminVerifyCodes);
  useEffect(load, []);

  const create = async () => {
    const n = Number(count);
    if (!Number.isInteger(n) || n < 1 || n > 100) return setStatus({ kind: 'error', text: 'Số mã phải từ 1 đến 100.' });
    setCreated([]);
    const next = await run(() => adminVerifyCreate(n, note.trim()), '');
    if (next?.created?.length) { setCreated(next.created); setStatus({ kind: 'ok', text: `Đã tạo ${next.created.length} mã. Hãy chép lại ngay: mã chỉ hiện một lần.` }); setNote(''); }
  };
  const remove = (row: VerifyCodeRow) => {
    if (!confirm(`Xoá mã ${row.hint}? Người chơi sẽ không dùng được mã này nữa.`)) return;
    void run(() => adminVerifyDelete(row.hash), `Đã xoá mã ${row.hint}.`);
  };
  const toggle = () => {
    if (!state) return;
    const next = !state.required;
    if (!confirm(next ? 'Bật bắt buộc mã xác nhận? Mọi tài khoản chưa xác nhận (trừ admin) sẽ bị chặn ngay tới khi nhập mã.' : 'Tắt bắt buộc mã xác nhận? Mọi tài khoản vào game bình thường mà không cần mã.')) return;
    void run(() => adminVerifyRequired(next), next ? 'Đã bật bắt buộc mã xác nhận.' : 'Đã tắt bắt buộc mã xác nhận.');
  };

  const codes = state?.codes ?? [];
  const free = codes.filter(c => !c.usedAt).length;
  const shown = codes.filter(c => filter === 'all' || (filter === 'free') === !c.usedAt);
  return <section className="pa-gift pa-verify" aria-label="Mã xác nhận tài khoản">
    <div className="pa-form">
      <div className="pa-row"><h2 className="pa-gift-title">Mã xác nhận tài khoản</h2><button type="button" className="secondary-button pa-gift-random" disabled={busy} onClick={load}><RotateCcw size={15}/>Tải lại</button></div>
      {status && <p className={`pa-message is-${status.kind}`} role={status.kind === 'error' ? 'alert' : 'status'}>{status.text}</p>}
      {state && <>
        <p className={`pa-maintenance-state ${state.required ? 'is-on' : 'is-off'}`} role="status"><i aria-hidden="true"/>{state.required ? 'Đang bắt buộc: tài khoản chưa xác nhận bị chặn khi vào game' : 'Không bắt buộc: mọi tài khoản vào game bình thường'}</p>
        <p className="pa-verify-stats"><span>Đã xác nhận <b>{state.verified}</b></span><span>Chưa xác nhận <b>{state.unverified}</b></span><span>Mã chưa dùng <b>{free}</b></span></p>
        <div className="pa-actions"><button type="button" className={state.required ? 'secondary-button pa-gift-random' : 'pa-account-delete'} disabled={busy} onClick={toggle}><Power size={16}/>{state.required ? 'Tắt bắt buộc' : 'Bật bắt buộc'}</button></div>
      </>}
      <p className="pa-gift-note">Người chơi chưa xác nhận sẽ thấy popup nhập mã ngay sau khi đăng nhập (kèm nút Zalo để nhắn xin mã). Mỗi mã dùng được <b>một lần</b>, ai nhập trước được; nhập đúng là tài khoản được xác nhận vĩnh viễn. Admin không cần mã. Nhập sai 5 lần trong 15 phút thì bị khoá nhập 15 phút.</p>
      <div className="pa-row">
        <label className="pa-field pa-verify-count"><span>Số mã <small>1–100</small></span><input inputMode="numeric" value={count} onChange={e => setCount(e.target.value.replace(/\D/g, '').slice(0, 3))}/></label>
        <label className="pa-field"><span>Ghi chú <small>không bắt buộc, vd. tên người nhận</small></span><input value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder="VD: Gửi nhóm Zalo 10/12"/></label>
      </div>
      <div className="pa-actions"><button type="button" className="primary-button" disabled={busy || !state} onClick={() => void create()}><Plus size={16}/>Tạo mã</button></div>
      {created.length > 0 && <div className="pa-gift-created pa-verify-created">
        <div>{created.map(code => <b key={code}>{code}</b>)}</div>
        <button type="button" onClick={() => copy(created.join('\n'))}><Copy size={13}/>{created.length > 1 ? `Chép cả ${created.length} mã` : 'Chép'}</button>
      </div>}
    </div>
    <div className="pa-gift-list">
      <div className="pa-row"><h2 className="pa-gift-title">Mã đã tạo {state ? `(${codes.length})` : ''}</h2>
        <select aria-label="Lọc mã" value={filter} onChange={e => setFilter(e.target.value as typeof filter)}><option value="all">Tất cả</option><option value="free">Chưa dùng</option><option value="used">Đã dùng</option></select></div>
      {state && !shown.length && <p className="pa-empty">{codes.length ? 'Không có mã nào khớp bộ lọc.' : 'Chưa có mã nào.'}</p>}
      {shown.map(row => <div key={row.hash} className="pa-gift-item">
        <div><b>{row.hint}</b>{row.note && <small>{row.note}</small>}
          <small>Tạo {when(row.created)} · {row.usedAt ? <>dùng bởi <b className="pa-verify-user">{row.usedBy}</b> lúc {when(row.usedAt)}</> : 'chưa dùng'}</small></div>
        {!row.usedAt && <button type="button" className="icon-button" aria-label={`Xoá mã ${row.hint}`} disabled={busy} onClick={() => remove(row)}><Trash2 size={16}/></button>}
      </div>)}
    </div>
  </section>;
}
