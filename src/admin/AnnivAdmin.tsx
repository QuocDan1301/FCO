import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Power, RotateCcw, Search } from 'lucide-react';
import { adminAnnivList, adminAnnivToggle } from '../wallet';
import type { AnnivAdminState } from '../anniv';

// Mùa kỷ niệm TFC VIP (202612250008): tên cầu thủ người chơi gửi, kèm tên HLV + Gmail đầy đủ của tài khoản gửi; nút bật / tắt nhận tên.
type Status = { kind: 'ok' | 'error'; text: string } | null;
const PAGE = 100;
const day = (ms: number) => new Date(ms).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const n = (v: number) => v.toLocaleString('vi-VN');

export default function AnnivAdmin() {
  const [state, setState] = useState<AnnivAdminState | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [applied, setApplied] = useState('');
  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try { await task(); } catch (e) { setStatus({ kind: 'error', text: (e as Error).message }); } finally { setBusy(false); }
  };
  const load = (search = applied) => run(async () => { setState(await adminAnnivList(search, PAGE, 0)); setApplied(search); setStatus(null); });
  useEffect(() => { void load(''); }, []);
  // Có tên mới gửi trong lúc xem thì trang sau bị lùi dòng: bỏ dòng trùng theo id.
  const more = () => run(async () => {
    const next = await adminAnnivList(applied, PAGE, state!.rows.length);
    setState(s => ({ ...next, rows: [...s!.rows, ...next.rows.filter(r => !s!.rows.some(x => x.id === r.id))] })); setStatus(null);
  });
  const toggle = () => run(async () => {
    const on = await adminAnnivToggle(!state!.enabled);
    setState(s => s && { ...s, enabled: on });
    setStatus({ kind: 'ok', text: on ? 'Đã bật. Người chơi thấy mục Cầu thủ mùa mới trong nút Góp ý, banner trang chủ hiện trong tối đa 5 phút.' : 'Đã tắt. Người chơi không gửi thêm được nữa, tên đã nhận vẫn giữ.' });
  });
  const search = (e: FormEvent) => { e.preventDefault(); void load(query.trim()); };
  return <section className="pa-gift pa-anniv" aria-label="Mùa kỷ niệm TFC VIP">
    <div className="pa-form">
      <div className="pa-row"><h2 className="pa-gift-title">Người chơi nhập tên cầu thủ</h2><button type="button" className="secondary-button pa-gift-random" disabled={busy} onClick={() => void load()}><RotateCcw size={15}/>Tải lại</button></div>
      {status && <p className={`pa-message is-${status.kind}`} role={status.kind === 'error' ? 'alert' : 'status'}>{status.text}</p>}
      {state && <>
        <p className={`pa-anniv-state${state.enabled ? ' is-on' : ''}`} role="status"><i aria-hidden="true"/>{state.enabled ? 'Đang bật: người chơi nhập được tên' : 'Đang tắt: người chơi không thấy phần nhập tên'}</p>
        <div className="pa-actions"><button type="button" className={state.enabled ? 'secondary-button' : 'primary-button'} disabled={busy} onClick={() => void toggle()}><Power size={16}/>{state.enabled ? 'Tắt nhập' : 'Bật nhập'}</button></div>
        <p className="pa-verify-stats"><span>Lượt gửi <b>{n(state.total)}</b></span><span>Cầu thủ khác nhau <b>{n(state.players)}</b></span><span>Tài khoản đã gửi <b>{n(state.people)}</b></span></p>
      </>}
    </div>
    <div className="pa-gift-list">
      <div className="pa-row"><h2 className="pa-gift-title">Tên đã nhận {state ? `(${n(state.matched)})` : ''}</h2>
        <form className="pa-mycard-search" role="search" onSubmit={search}><Search size={14} aria-hidden="true"/><input type="search" enterKeyHint="search" aria-label="Tìm tên cầu thủ, HLV hoặc Gmail" placeholder="Cầu thủ, HLV, Gmail…" value={query} onChange={e => setQuery(e.target.value)}/>
          <button type="submit" className="secondary-button" disabled={busy}>Tìm</button></form></div>
      {state && !state.rows.length && <p className="pa-empty">{applied ? 'Không có tên nào khớp.' : 'Chưa có ai gửi tên cầu thủ.'}</p>}
      {state?.rows.map(r => <div key={r.id} className="pa-gift-item pa-anniv-item">
        <div><b>{r.name}</b>{r.same > 1 && <small className="pa-anniv-same">{n(r.same)} tài khoản cùng gửi tên này</small>}</div>
        <div className="pa-anniv-from"><span>{r.coach || r.login}</span><small>{r.email ?? `Tên đăng nhập ${r.login}, chưa có Gmail`}</small></div>
        <small>{day(r.at)}</small>
      </div>)}
      {state && state.rows.length < state.matched && <button type="button" className="secondary-button pa-anniv-more" disabled={busy} onClick={() => void more()}>Xem thêm ({n(state.matched - state.rows.length)})</button>}
    </div>
  </section>;
}
