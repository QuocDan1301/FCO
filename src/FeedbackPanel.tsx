import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Send } from 'lucide-react';
import { FEEDBACK_KINDS, FEEDBACK_MAX, feedbackClean, feedbackError } from './feedback';
import type { FeedbackKind, FeedbackState } from './feedback';
import AnnivPicks from './AnnivPicks';
import type { AnnivState } from './anniv';
import './feedback.css';

// Bảng góp ý (người dùng 2026-12-26), mở từ nút cạnh hộp quà. Bài đang viết dở được giữ lại nếu lỡ đóng bảng.
// Mục thứ ba "Cầu thủ mùa mới" (người dùng 2026-12-26) = phần nhập tên mùa kỷ niệm (AnnivPicks.tsx), chỉ có khi admin đang bật nhận tên.
type Choice = FeedbackKind | 'names';
const draft: { choice: Choice; body: string } = { choice: 'idea', body: '' };

type Names = { state: AnnivState; load: () => Promise<AnnivState>; send: (name: string) => Promise<AnnivState>; onState: (next: AnnivState) => void };
type Props = { names?: Names; load: () => Promise<FeedbackState>; send: (kind: FeedbackKind, body: string) => Promise<FeedbackState> };
export default function FeedbackPanel({ names, load, send }: Props) {
  const [state, setState] = useState<FeedbackState | null>(null);
  const [failed, setFailed] = useState('');
  const [choice, setChoice] = useState<Choice>(draft.choice);
  const kind: FeedbackKind = choice === 'names' ? 'idea' : choice, naming = choice === 'names' && !!names;
  const [body, setBody] = useState(draft.body);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [latest, setLatest] = useState(0);
  const input = useRef<HTMLTextAreaElement>(null);
  const get = () => { setFailed(''); void load().then(setState).catch(e => setFailed((e as Error).message)); };
  useEffect(() => { get(); if (matchMedia('(hover: hover)').matches) input.current?.focus(); }, []);
  useEffect(() => { draft.choice = choice; draft.body = body; }, [choice, body]);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const problem = feedbackError(body);
    if (problem) { setError(problem); input.current?.focus(); return; }
    setBusy(true); setError('');
    try { const next = await send(kind, feedbackClean(body)); setState(next); setFailed(''); setLatest(next.items[0]?.id ?? 0); setBody(''); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const out = state?.left === 0;
  const options: [Choice, string][] = [...(Object.keys(FEEDBACK_KINDS) as FeedbackKind[]).map(k => [k, FEEDBACK_KINDS[k].label] as [Choice, string]), ...(names ? [['names', 'Cầu thủ mùa mới'] as [Choice, string]] : [])];
  const current: Choice = naming ? 'names' : kind;
  return <div className="fb-wrap">
    <fieldset className="fb-kinds" disabled={busy}><legend>Bạn muốn gửi gì?</legend>
      {options.map(([k, label]) => <label key={k} className={current === k ? 'is-on' : undefined}><input type="radio" name="fb-kind" value={k} checked={current === k} onChange={() => setChoice(k)}/>{label}</label>)}</fieldset>
    {naming ? <AnnivPicks {...names} autoFocus={false}/> : <div className="fb">
    <form className="fb-form" onSubmit={submit} noValidate>
      <label htmlFor="fb-body" className="fb-label">Nội dung</label>
      <textarea id="fb-body" ref={input} value={body} maxLength={FEEDBACK_MAX} disabled={busy} rows={5} placeholder={FEEDBACK_KINDS[kind].placeholder}
        aria-invalid={!!error} aria-describedby="fb-help" onChange={e => { setBody(e.target.value); setError(''); }}/>
      <div className="fb-foot">
        <p id="fb-help" className={error ? 'is-error' : undefined} role={error ? 'alert' : undefined}>{error || (out ? 'Bạn đã gửi đủ 10 góp ý trong 24 giờ, quay lại sau nhé.' : `${body.length.toLocaleString('vi-VN')}/${FEEDBACK_MAX.toLocaleString('vi-VN')} ký tự`)}</p>
        <button type="submit" className="fb-send" disabled={busy || out || !body.trim()}><Send size={16} aria-hidden="true"/>{busy ? 'Đang gửi…' : 'Gửi'}</button>
      </div>
    </form>
    <section className="fb-sent" aria-label="Góp ý bạn đã gửi">
      <h3>Bạn đã gửi</h3>
      {failed ? <p role="alert">{failed} <button type="button" className="fb-retry" onClick={get}>Thử lại</button></p> : !state ? <p>Đang tải…</p> : !state.items.length ? <p>Chưa có góp ý nào.</p>
        : <ul aria-live="polite">{state.items.map(i => <li key={i.id} className={i.id === latest ? 'is-new' : undefined}>
          <div><b>{FEEDBACK_KINDS[i.kind].label}</b><time dateTime={new Date(i.at).toISOString()}>{new Date(i.at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</time><span className={i.seen ? 'is-seen' : undefined}>{i.seen ? 'Admin đã xem' : 'Đã gửi'}</span></div>
          <p>{i.body}</p></li>)}</ul>}
    </section>
    </div>}
  </div>;
}
