import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Check, RotateCcw, Search, Undo2 } from 'lucide-react';
import { adminFeedbackList, adminFeedbackSeen } from '../wallet';
import { FEEDBACK_KINDS, feedbackPage } from '../feedback';
import type { FeedbackAdminRow, FeedbackAdminState, FeedbackKind } from '../feedback';

// Góp ý của người chơi (202612260002): đọc nội dung, đánh dấu đã xem (người gửi thấy "Admin đã xem").
type Filter = { fresh: boolean; kind: FeedbackKind | null; search: string };
const PAGE = 50;
const day = (ms: number) => new Date(ms).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const n = (v: number) => v.toLocaleString('vi-VN');

export default function FeedbackAdmin({ onChanged }: { onChanged: () => void }) {
  const [state, setState] = useState<FeedbackAdminState | null>(null);
  const [filter, setFilter] = useState<Filter>({ fresh: true, kind: null, search: '' });
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (task: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await task(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const fetch = (f: Filter, before: number | null = null) => adminFeedbackList(f.fresh, f.kind, f.search, PAGE, before);
  const load = (next: Partial<Filter> = {}) => run(async () => { const f = { ...filter, ...next }; const s = await fetch(f); setFilter(f); setState(s); });
  useEffect(() => { void load(); }, []);
  const more = () => run(async () => { const next = await fetch(filter, state!.rows.at(-1)!.id); setState(s => ({ ...next, matched: s!.rows.length + next.matched, rows: [...s!.rows, ...next.rows] })); });
  // Giữ dòng vừa đánh dấu trên màn để hoàn tác được; tải lại thì mới ẩn khỏi "Chưa xem".
  const mark = (row: FeedbackAdminRow) => run(async () => {
    const left = await adminFeedbackSeen(row.id, !row.seen);
    setState(s => s && { ...s, new: left, rows: s.rows.map(r => r.id === row.id ? { ...r, seen: !row.seen } : r) });
    onChanged();
  });
  const search = (e: FormEvent) => { e.preventDefault(); void load({ search: query.trim() }); };
  const tab = (label: string, on: boolean, next: Partial<Filter>) => <button type="button" className={on ? 'primary-button' : 'secondary-button'} aria-pressed={on} disabled={busy} onClick={() => void load(next)}>{label}</button>;
  return <section className="pa-gift pa-feedback" aria-label="Góp ý của người chơi">
    <div className="pa-gift-list">
      <div className="pa-row"><h2 className="pa-gift-title">Góp ý của người chơi</h2><button type="button" className="secondary-button pa-gift-random" disabled={busy} onClick={() => void load()}><RotateCcw size={15}/>Tải lại</button></div>
      <div className="pa-feedback-tools">
        <div role="group" aria-label="Trạng thái">{tab(`Chưa xem${state ? ` (${n(state.new)})` : ''}`, filter.fresh, { fresh: true })}{tab(`Tất cả${state ? ` (${n(state.total)})` : ''}`, !filter.fresh, { fresh: false })}</div>
        <div role="group" aria-label="Loại">{tab('Mọi loại', !filter.kind, { kind: null })}{(Object.keys(FEEDBACK_KINDS) as FeedbackKind[]).map(k => <span key={k}>{tab(FEEDBACK_KINDS[k].label, filter.kind === k, { kind: k })}</span>)}</div>
        <form className="pa-mycard-search" role="search" onSubmit={search}><Search size={14} aria-hidden="true"/><input type="search" enterKeyHint="search" aria-label="Tìm nội dung, HLV hoặc Gmail" placeholder="Nội dung, HLV, Gmail…" value={query} onChange={e => setQuery(e.target.value)}/>
          <button type="submit" className="secondary-button" disabled={busy}>Tìm</button></form>
      </div>
      {error && <p className="pa-message is-error" role="alert">{error}</p>}
      {state && !state.rows.length && <p className="pa-empty">{filter.search || filter.kind ? 'Không có góp ý nào khớp.' : filter.fresh ? 'Không còn góp ý nào chưa xem.' : 'Chưa có ai gửi góp ý.'}</p>}
      {state?.rows.map(r => <article key={r.id} className={`pa-feedback-item${r.seen ? ' is-seen' : ''}`}>
        <header><b className={`is-${r.kind}`}>{FEEDBACK_KINDS[r.kind].label}</b><span>{r.coach || r.login}</span><small>{r.email ?? `Tên đăng nhập ${r.login}`}</small></header>
        <p>{r.body}</p>
        <footer><small>{day(r.at)}{r.page && ` · gửi từ màn ${feedbackPage(r.page)}`}</small>
          <button type="button" className="secondary-button" disabled={busy} onClick={() => void mark(r)}>{r.seen ? <><Undo2 size={15}/>Để lại chưa xem</> : <><Check size={15}/>Đã xem</>}</button></footer>
      </article>)}
      {state && state.rows.length < state.matched && <button type="button" className="secondary-button pa-anniv-more" disabled={busy} onClick={() => void more()}>Xem thêm ({n(state.matched - state.rows.length)})</button>}
    </div>
  </section>;
}
