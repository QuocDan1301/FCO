import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Check, Send } from 'lucide-react';
import { asset } from './asset';
import { ANNIV_NAME_MAX, annivClean, annivNameError } from './anniv';
import type { AnnivState } from './anniv';
import './anniv.css';

// Nhập tên cầu thủ muốn thêm vào mùa kỷ niệm TFC VIP (người dùng 2026-12-25). Admin bật / tắt ở Quản trị → Mùa kỷ niệm.
/** Trạng thái nhận tên: tải khi vào game rồi 5 phút một lần; máy chủ chưa có hàm hoặc lỗi mạng thì coi như chưa mở. */
export function useAnniv(load: () => Promise<AnnivState>, online: boolean) {
  const [state, setState] = useState<AnnivState | null>(null);
  useEffect(() => {
    if (!online) { setState(null); return; }
    let alive = true;
    const get = () => { void load().then(s => { if (alive) setState(s); }).catch(() => { /* lượt sau thử lại */ }); };
    get();
    const poll = window.setInterval(() => { if (document.visibilityState === 'visible') get(); }, 300_000);
    return () => { alive = false; window.clearInterval(poll); };
  }, [online]);
  return [state, setState] as const;
}

/** Banner trong băng chuyền trang chủ, cùng khổ 268 × 150 với banner sự kiện khác. */
export function AnnivHomeBanner({ onOpen }: { onOpen: () => void }) {
  return <button type="button" className="hb-anniv" onClick={onOpen} aria-haspopup="dialog" aria-label="Mùa kỷ niệm TFC VIP · bấm để nhập tên cầu thủ bạn muốn">
    <span className="hb-anniv-glow" aria-hidden="true"/>
    <img src={asset('/assets/tfc-vip-logo.webp')} alt="" draggable={false}/>
    <span className="hb-anniv-text"><small>Mùa kỷ niệm TFC VIP</small><b>BẠN MUỐN<br/>CẦU THỦ NÀO?</b></span>
    <span className="hb-anniv-foot"><span className="hb-goat-cta">NHẬP TÊN</span></span>
    <span className="hb-dcss-shine" aria-hidden="true"/>
  </button>;
}

type Props = { state: AnnivState; load: () => Promise<AnnivState>; send: (name: string) => Promise<AnnivState>; onState: (next: AnnivState) => void; autoFocus?: boolean };
export default function AnnivPicks({ state, load, send, onState, autoFocus = true }: Props) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [latest, setLatest] = useState(0);   // tên vừa gửi, tô sáng ở đầu danh sách
  const input = useRef<HTMLInputElement>(null);
  const refocus = useRef(false);
  useEffect(() => { void load().then(onState).catch(() => {}); if (autoFocus && matchMedia('(hover: hover)').matches) input.current?.focus(); }, []);
  // Ô nhập bị khoá trong lúc gửi nên phải chờ mở lại mới đưa con trỏ về được.
  useEffect(() => { if (!busy && refocus.current) { refocus.current = false; input.current?.focus(); } }, [busy]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const problem = annivNameError(name, state.names);
    if (problem) { setError(problem); input.current?.focus(); return; }
    setBusy(true); setError('');
    try { const next = await send(annivClean(name)); onState(next); setLatest(next.names[0]?.id ?? 0); setName(''); }
    catch (e) { setError((e as Error).message); await load().then(onState).catch(() => {}); }
    finally { refocus.current = true; setBusy(false); }
  };
  return <div className="av">
    {state.enabled ? <form className="av-form" onSubmit={submit} noValidate>
      <label htmlFor="av-name">Tên cầu thủ</label>
      <div className="av-row">
        <input id="av-name" ref={input} value={name} maxLength={ANNIV_NAME_MAX} disabled={busy} autoComplete="off" spellCheck={false} enterKeyHint="send" placeholder="VD: Nguyễn Quang Hải"
          aria-invalid={!!error} aria-describedby="av-help" onChange={e => { setName(e.target.value); setError(''); }}/>
        <button type="submit" className="av-send" disabled={busy || !annivClean(name)}><Send size={16} aria-hidden="true"/>{busy ? 'Đang gửi…' : 'Gửi'}</button>
      </div>
      <p id="av-help" className={error ? 'is-error' : undefined} role={error ? 'alert' : undefined}>{error || 'Mỗi lần gửi 1 cầu thủ, gửi xong nhập tiếp người khác. Không giới hạn số cầu thủ.'}</p>
    </form> : <p className="av-closed" role="status">Hiện đã đóng nhận tên cầu thủ.</p>}
    <section className="av-sent" aria-label="Cầu thủ bạn đã gửi">
      <h3>Bạn đã gửi <b>{state.total.toLocaleString('vi-VN')}</b> cầu thủ</h3>
      {state.names.length > 0 ? <ul aria-live="polite">{state.names.map(n => <li key={n.id} className={n.id === latest ? 'is-new' : undefined}><Check size={15} aria-hidden="true"/><span>{n.name}</span>
        <time dateTime={new Date(n.at).toISOString()}>{new Date(n.at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</time></li>)}</ul>
        : <p>Chưa có cầu thủ nào.</p>}
      {state.total > state.names.length && <p>Đang hiện {state.names.length} cầu thủ gửi gần nhất.</p>}
    </section>
  </div>;
}
