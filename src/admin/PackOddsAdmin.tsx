import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { CopyPlus, RotateCcw, Save, Search, Send, Power } from 'lucide-react';
import { MAX_LEVEL, isPackAvailable, packs } from '../game';
import type { Pack } from '../game';
import { compile, defaultRules, describe } from '../pack-odds/engine';
import type { Compiled, Rules } from '../pack-odds/engine';
import { allCards, configurable, currentRules, starterRules } from '../pack-odds/cards';
import { adminOddsDisable, adminOddsDraft, adminOddsGet, adminOddsList, adminOddsPublish, adminOddsRestore, adminOddsRules } from '../pack-odds/api';
import type { AdminOdds, AdminOddsList } from '../pack-odds/api';
import { MODE_NAMES, count, when } from '../pack-odds/format';
import { MISSING_FUNCTION } from '../wallet-state';
import { matchesSearch, packGroup } from './pack-groups';
import { BandTable, Conditions, DupTable, LevelTable, PlayerTable, SeasonTable, Weighting } from './PackOddsTables';
import type { Change } from './PackOddsTables';
import { Preview, Simulator } from './PackOddsPreview';
import './pack-odds-admin.css';

// Quản lý tỷ lệ mở thẻ (supabase/migrations/202612240009_fco_pack_odds.sql). Trang này chỉ soạn luật và gửi bản đã tính;
// máy chủ kiểm tra lại quyền, tổng tỷ lệ, từng thẻ và giá trước khi nhận. Gói chưa có cấu hình vẫn theo tỷ lệ gốc của game.
type Filter = 'all' | 'active' | 'draft' | 'none';
type Status = { kind: 'ok' | 'error'; text: string } | null;
const NOT_READY = 'Máy chủ chưa có hệ thống tỷ lệ. Hãy chạy migration 202612240009_fco_pack_odds.sql trên Supabase. Bạn vẫn soạn thử và mô phỏng được ở đây.';
const problem = (e: unknown) => (e as Error).message === MISSING_FUNCTION ? NOT_READY : (e as Error).message;
const EMPTY = (pack: string): AdminOdds => ({ pack, active: null, draft: null, held: 0, versions: [] });
const list = packs.filter(p => configurable(p) && isPackAvailable(p));
const like = (p: Pack) => ({ ...p, published: true });
const PAGE = 14;

export default function PackOddsAdmin() {
  const [info, setInfo] = useState<AdminOddsList>({}), [error, setError] = useState('');
  const [query, setQuery] = useState(''), [filter, setFilter] = useState<Filter>('all'), [sort, setSort] = useState<'game' | 'name' | 'price' | 'version'>('game'), [page, setPage] = useState(0);
  const [picked, setPicked] = useState<Pack | null>(null), dirty = useRef(false);
  const refresh = useCallback(() => { adminOddsList().then(l => { setInfo(l); setError(''); }, e => setError(problem(e))); }, []);
  useEffect(refresh, [refresh]);
  const has = (p: Pack, f: Filter) => { const i = info[p.id]; return f === 'all' || (f === 'active' ? i?.active != null : f === 'draft' ? !!i?.draft : i?.active == null); };
  const found = list.filter(p => matchesSearch(like(p), query)), rows = found.filter(p => has(p, filter));
  if (sort === 'name') rows.sort((a, b) => a.name.localeCompare(b.name, 'vi')); else if (sort === 'price') rows.sort((a, b) => b.price - a.price); else if (sort === 'version') rows.sort((a, b) => (info[b.id]?.latest ?? 0) - (info[a.id]?.latest ?? 0));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE)), at = Math.min(page, pages - 1);
  const pick = (p: Pack) => { if (p.id === picked?.id) return; if (dirty.current && !confirm('Bỏ các thay đổi chưa lưu của gói đang sửa?')) return; dirty.current = false; setPicked(p); };
  return <div className="poa">
    <h2 className="pa-gift-title">Quản lý tỷ lệ mở thẻ</h2>
    {error && <p className="pa-message is-error" role="alert">{error} {error !== NOT_READY && <button type="button" className="poa-link" onClick={refresh}>Tải lại</button>}</p>}
    <div className="poa-layout">
      <nav className="poa-packs" aria-label="Danh sách gói thẻ">
        <label className="pa-search"><Search size={14} aria-hidden="true"/><input value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} placeholder="Tìm tên hoặc mã gói" aria-label="Tìm gói thẻ"/></label>
        <div className="pa-filters">{([['all', 'Tất cả'], ['active', 'Đang áp dụng'], ['draft', 'Có bản nháp'], ['none', 'Tỷ lệ gốc']] as [Filter, string][]).map(([f, label]) => <button key={f} type="button" className={filter === f ? 'is-on' : ''} aria-pressed={filter === f} onClick={() => { setFilter(f); setPage(0); }}>{label} <small>{found.filter(p => has(p, f)).length}</small></button>)}</div>
        <select value={sort} onChange={e => setSort(e.target.value as typeof sort)} aria-label="Sắp xếp gói"><option value="game">Thứ tự trong game</option><option value="name">Tên A đến Z</option><option value="price">Giá FC cao trước</option><option value="version">Nhiều phiên bản trước</option></select>
        <ul>{rows.slice(at * PAGE, (at + 1) * PAGE).map(p => { const i = info[p.id]; return <li key={p.id}><button type="button" className="poa-pack" aria-pressed={picked?.id === p.id} onClick={() => pick(p)}><b>{p.name}</b><small>{p.id} · {p.eventOnly ? packGroup(like(p)) : `${count(p.price)} FC`}</small><span>{i?.active != null ? <em className="is-live">Phiên bản {i.active}</em> : <em>Tỷ lệ gốc</em>}{i?.draft && <em className="is-draft">Nháp</em>}</span></button></li>; })}</ul>
        {!rows.length && <p className="pa-empty">Không có gói nào khớp.</p>}
        <div className="pa-account-pages"><button type="button" className="secondary-button" disabled={!at} onClick={() => setPage(at - 1)}>Trước</button><span>{at + 1} / {pages}</span><button type="button" className="secondary-button" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Sau</button></div>
      </nav>
      {picked ? <Editor key={picked.id} pack={picked} info={info} onChanged={refresh} dirty={dirty}/> : <p className="pa-empty poa-none">Chọn một gói ở danh sách để xem và chỉnh tỷ lệ.</p>}
    </div>
  </div>;
}

function Editor({ pack, info, onChanged, dirty: dirtyRef }: { pack: Pack; info: AdminOddsList; onChanged: () => void; dirty: { current: boolean } }) {
  const [detail, setDetail] = useState<AdminOdds>(() => EMPTY(pack.id)), [rules, setRules] = useState<Rules | null>(null), [origin, setOrigin] = useState(''), [dirty, setDirtyState] = useState(false);
  const [tab, setTab] = useState<'config' | 'sim' | 'versions'>('config'), [status, setStatus] = useState<Status>(null), [busy, setBusy] = useState(false), [note, setNote] = useState('');
  const top = useRef<HTMLDivElement>(null);
  const show = (next: typeof tab) => { setTab(next); top.current?.scrollIntoView({ block: 'start' }); };
  const setDirty = useCallback((v: boolean) => { dirtyRef.current = v; setDirtyState(v); }, [dirtyRef]);
  const use = useCallback((r: Rules, from: string, changed = false) => { setRules({ ...defaultRules(pack.id), ...r }); setOrigin(from); setDirty(changed); }, [pack.id, setDirty]);
  // Mở gói: bản nháp nếu có, không thì phiên bản đang áp dụng, không nữa thì mẫu khởi đầu (chưa áp dụng cho ai).
  useEffect(() => {
    let alive = true;
    (async () => {
      const d = await adminOddsGet(pack.id); if (!alive) return; setDetail(d);
      if (d.draft) return use(d.draft.rules, `bản nháp lưu lúc ${when(d.draft.at)}`);
      if (d.active !== null) { const r = await adminOddsRules(pack.id, d.active); if (alive) use(r, `phiên bản ${d.active} đang áp dụng`); return; }
      use(starterRules(pack), 'mẫu khởi đầu, chưa áp dụng cho người chơi');
    })().catch(e => { if (!alive) return; use(starterRules(pack), 'mẫu khởi đầu, chưa áp dụng cho người chơi'); if ((e as Error).message !== MISSING_FUNCTION) setStatus({ kind: 'error', text: problem(e) }); });
    return () => { alive = false; };
  }, [pack, use]);
  useEffect(() => { if (!dirty) return; const warn = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', warn); return () => removeEventListener('beforeunload', warn); }, [dirty]);
  // Màn hẹp: phần sửa nằm dưới danh sách gói, chọn gói xong thì cuộn tới đó.
  const ready = !!rules;
  useEffect(() => { if (ready && matchMedia('(max-width: 800px)').matches) top.current?.scrollIntoView({ block: 'start' }); }, [ready]);
  const change = useCallback<Change>(patch => { setRules(r => r && { ...r, ...patch }); setDirty(true); }, [setDirty]);
  const slow = useDeferredValue(rules);
  const result = useMemo(() => slow && compile(slow, allCards(), MAX_LEVEL), [slow]);
  const described = useMemo(() => result?.compiled ? describe(result.compiled) : null, [result]);
  if (!rules || !result) return <p className="pa-empty poa-none" role="status">Đang tải cấu hình…</p>;
  const compiled = result.compiled, latest = detail.versions[0]?.version ?? 0, stale = slow !== rules;
  const act = async (work: () => Promise<AdminOdds>, done: string, after?: (d: AdminOdds) => void | Promise<void>) => {
    setBusy(true); setStatus(null);
    try { const d = await work(); setDetail(d); await after?.(d); setStatus({ kind: 'ok', text: done }); onChanged(); }
    catch (e) { setStatus({ kind: 'error', text: problem(e) }); }
    finally { setBusy(false); top.current?.scrollIntoView({ block: 'start' }); }
  };
  const replace = (r: Rules, from: string) => { if (dirty && !confirm('Thay toàn bộ cấu hình đang sửa?')) return; use({ ...r, pool: pack.id }, from, true); };
  const saveDraft = () => void act(() => adminOddsDraft(pack.id, rules), 'Đã lưu bản nháp. Người chơi chưa bị ảnh hưởng.', d => { setOrigin(`bản nháp lưu lúc ${when(d.draft!.at)}`); setDirty(false); });
  const publish = (c: Compiled) => {
    if (!confirm(`Xuất bản phiên bản ${latest + 1} cho ${pack.name}?\n\n${count(described!.cards)} cầu thủ, ${MODE_NAMES[c.dup.mode].toLowerCase()}.\nGói nhận từ bây giờ mở theo tỷ lệ này. Gói người chơi đang giữ vẫn mở theo tỷ lệ cũ.`)) return;
    void act(() => adminOddsPublish(pack.id, rules, c, latest, note), `Đã xuất bản phiên bản ${latest + 1}.`, d => { setNote(''); setOrigin(`phiên bản ${d.active} đang áp dụng`); setDirty(false); });
  };
  const copyFrom = async (id: string) => {
    setBusy(true); setStatus(null);
    try { const d = await adminOddsGet(id), v = d.active ?? d.versions[0]?.version, r = v ? await adminOddsRules(id, v) : d.draft?.rules; if (r) replace(r, `chép từ gói ${packs.find(p => p.id === id)?.name ?? id}, chưa lưu`); }
    catch (e) { setStatus({ kind: 'error', text: problem(e) }); } finally { setBusy(false); }
  };
  const openVersion = async (v: number) => { setBusy(true); setStatus(null); try { const r = await adminOddsRules(pack.id, v); if (dirty && !confirm('Thay cấu hình đang sửa?')) return; use(r, `chép từ phiên bản ${v}, chưa lưu`, true); show('config'); } catch (e) { setStatus({ kind: 'error', text: problem(e) }); } finally { setBusy(false); } };
  const restore = (v: number) => { if (confirm(`Khôi phục phiên bản ${v}?\n\nHệ thống tạo phiên bản ${latest + 1} giống hệt phiên bản ${v}. Các phiên bản khác vẫn còn.`)) void act(() => adminOddsRestore(pack.id, v, latest, `Khôi phục phiên bản ${v}`), `Đã khôi phục phiên bản ${v} thành phiên bản ${latest + 1}.`, async d => { if (d.active !== null) use(await adminOddsRules(pack.id, d.active), `phiên bản ${d.active} đang áp dụng`); }); };
  const disable = () => { if (confirm(`Đưa ${pack.name} về tỷ lệ gốc của game?\n\nGói nhận từ bây giờ theo tỷ lệ gốc. Gói đang giữ vẫn theo phiên bản cũ. Mọi phiên bản vẫn còn để khôi phục.`)) void act(() => adminOddsDisable(pack.id), 'Đã đưa gói về tỷ lệ gốc.'); };
  const others = packs.filter(p => p.id !== pack.id && configurable(p) && info[p.id]);
  return <div className="poa-editor" ref={top}>
    <header className="poa-head">
      <dl className="poa-meta"><div><dt>Tên gói thẻ</dt><dd>{pack.name}</dd></div><div><dt>Mã gói</dt><dd>{pack.id}</dd></div><div><dt>Trạng thái hoạt động</dt><dd className={detail.active !== null ? 'is-live' : ''}>{detail.active !== null ? 'Đang áp dụng cấu hình' : 'Tỷ lệ gốc'}</dd></div><div><dt>Phiên bản cấu hình</dt><dd>{detail.active ?? 'Chưa có'}</dd></div><div><dt>Gói còn theo tỷ lệ cũ</dt><dd>{count(detail.held)}</dd></div></dl>
      <p className="poa-origin">Đang sửa: {origin}{dirty && <b> · có thay đổi chưa lưu</b>}</p>
      <div className="poa-tabs" role="tablist">{([['config', 'Cấu hình'], ['sim', 'Mô phỏng mở thẻ'], ['versions', `Phiên bản (${detail.versions.length})`]] as const).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => show(id)}>{label}</button>)}</div>
    </header>
    {status && <p className={`pa-message is-${status.kind}`} role={status.kind === 'error' ? 'alert' : 'status'}>{status.text}</p>}
    {tab === 'config' && <div className="poa-columns"><div className="poa-form">
      <div className="poa-copy"><span>Bắt đầu từ</span><button type="button" onClick={() => replace(starterRules(pack), 'mẫu khuyên dùng, chưa lưu')}>Mẫu khuyên dùng</button><button type="button" onClick={() => replace(currentRules(pack), 'chép tỷ lệ gốc của game, chưa lưu')}><CopyPlus size={13}/>Chép tỷ lệ gốc</button>
        <select value="" aria-label="Chép cấu hình từ gói khác" disabled={busy || !others.length} onChange={e => { if (e.target.value) void copyFrom(e.target.value); }}><option value="">{others.length ? 'Chép từ gói khác…' : 'Chưa có gói khác để chép'}</option>{others.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
      <Conditions rules={rules} change={change}/><Weighting rules={rules} change={change}/>
      <SeasonTable rules={rules} change={change}/><BandTable rules={rules} change={change} type="ovr"/><LevelTable rules={rules} change={change}/><BandTable rules={rules} change={change} type="rank"/>
      <PlayerTable packId={pack.id} rules={rules} change={change} info={described} raw={result.raw}/><DupTable rules={rules} change={change}/>
    </div><Preview rules={rules} compiled={compiled} issues={result.issues} info={described} stale={stale}/></div>}
    {tab === 'sim' && <Simulator compiled={compiled}/>}
    {tab === 'versions' && <div className="poa-versions">{!detail.versions.length ? <p className="pa-empty">Chưa có phiên bản nào. Gói đang theo tỷ lệ gốc của game.</p> : <div className="poa-table"><table><thead><tr><th>Phiên bản</th><th>Thời gian</th><th>Người xuất bản</th><th>Chống trùng</th><th>Thẻ</th><th>Ghi chú</th><th/></tr></thead><tbody>{detail.versions.map(v => <tr key={v.version}><td><b>{v.version}</b>{v.version === detail.active && <em className="is-live"> đang áp dụng</em>}</td><td>{when(v.at)}</td><td>{v.admin ?? ''}</td><td>{MODE_NAMES[v.mode]}</td><td>{count(v.cards)}</td><td className="poa-note">{v.source ? `Từ phiên bản ${v.source}. ` : ''}{v.note}</td>
      <td className="poa-inline"><button type="button" className="secondary-button" disabled={busy} onClick={() => void openVersion(v.version)}>Mở để sửa</button><button type="button" className="secondary-button" disabled={busy || v.version === detail.active} onClick={() => restore(v.version)}><RotateCcw size={13}/>Khôi phục</button></td></tr>)}</tbody></table></div>}</div>}
    <footer className="poa-foot"><input value={note} maxLength={300} onChange={e => setNote(e.target.value)} placeholder="Ghi chú cho phiên bản (không bắt buộc)" aria-label="Ghi chú phiên bản"/>
      {detail.draft && <button type="button" className="secondary-button" disabled={busy} onClick={() => { if (confirm('Xoá bản nháp đã lưu của gói này?')) void act(() => adminOddsDraft(pack.id, null), 'Đã xoá bản nháp.', () => setDirty(true)); }}>Xoá nháp</button>}
      {detail.active !== null && <button type="button" className="secondary-button" disabled={busy} onClick={disable}><Power size={14}/>Về tỷ lệ gốc</button>}
      <button type="button" className="secondary-button" disabled={busy || !dirty} onClick={saveDraft}><Save size={14}/>Lưu nháp</button>
      <button type="button" className="primary-button" disabled={busy || stale || !compiled} title={!compiled ? 'Sửa các lỗi ở khung xem trước để xuất bản' : undefined} onClick={() => compiled && publish(compiled)}><Send size={14}/>{busy ? 'Đang xử lý…' : 'Xuất bản'}</button></footer>
  </div>;
}
