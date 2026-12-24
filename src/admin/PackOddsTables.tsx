import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Download, Plus, Search, Trash2, Upload } from 'lucide-react';
import { MAX_LEVEL, seasons as SEASONS } from '../game';
import type { Tier } from '../game';
import { cardKey, percent, pctSum } from '../pack-odds/engine';
import type { BandRow, Cand, Described, DupMode, DupRules, LevelRow, Method, Rules, SeasonGroup } from '../pack-odds/engine';
import { allCards, percents, playerOf, seasonIds, seasonName } from '../pack-odds/cards';
import { ALPHAS, LEVEL_5_10, OVR110, SEASON_MIX, TOP100, TOPS, scaleBands } from '../pack-odds/presets';
import { MODE_HINTS, MODE_NAMES, bpText, count } from '../pack-odds/format';
import { fromCsv, toCsv } from '../pack-odds/csv';

// Các bảng của mục Quản lý tỷ lệ mở thẻ. Mọi bảng chỉ sửa bộ luật (Rules) trong bộ nhớ; xuất bản mới gửi lên máy chủ.
export type Change = (patch: Partial<Rules>) => void;
const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
const show = (n: number | null) => n === null || !Number.isFinite(n) ? '' : String(n).replace('.', ',');
/** Ô số nhận cả dấu phẩy lẫn dấu chấm. Trống = null; gõ sai = NaN (bộ kiểm tra báo lỗi, không tự sửa). */
export function Num({ value, onChange, label, width, placeholder, disabled }: { value: number | null; onChange: (n: number | null) => void; label: string; width?: number; placeholder?: string; disabled?: boolean }) {
  const [text, setText] = useState(show(value)), last = useRef(value);
  useEffect(() => { if (!Object.is(value, last.current)) { last.current = value; setText(show(value)); } }, [value]);
  const bad = value !== null && !Number.isFinite(value);
  return <input className={`poa-num${bad ? ' is-bad' : ''}`} style={width ? { width } : undefined} inputMode="decimal" aria-label={label} aria-invalid={bad} placeholder={placeholder} disabled={disabled} value={text} onChange={e => {
    const raw = e.target.value, t = raw.trim().replace(',', '.'), n = t === '' ? null : /^-?\d*\.?\d+(e-?\d+)?$|^-?\d+\.$/i.test(t) ? Number(t) : NaN;
    setText(raw); last.current = n; onChange(n);
  }}/>;
}
const pct = (n: number | null) => n === null ? NaN : n;

/** Dòng tổng của bảng tỷ lệ, kèm chia đều và chuẩn hoá về đúng 100 %. */
function Total<T extends { pct: number }>({ rows, onChange }: { rows: T[]; onChange: (rows: T[]) => void }) {
  const sum = rows.every(r => Number.isFinite(r.pct)) ? pctSum(rows) : NaN, ok = sum === 100;
  const spread = (shares: number[]) => { const p = percents(shares); onChange(rows.map((r, i) => ({ ...r, pct: p[i] }))); };
  return <div className="poa-total"><span className={ok ? 'is-ok' : 'is-bad'}>Tổng <b>{Number.isFinite(sum) ? `${sum.toLocaleString('vi-VN', { maximumFractionDigits: 10 })}%` : 'chưa hợp lệ'}</b></span>
    <button type="button" disabled={!rows.length} onClick={() => spread(rows.map(() => 1))}>Chia đều</button>
    <button type="button" disabled={ok || !(sum > 0) || rows.some(r => r.pct < 0)} onClick={() => spread(rows.map(r => r.pct))}>Quy về 100%</button></div>;
}
export function Section({ n, title, note, tools, children }: { n?: number; title: string; note?: string; tools?: ReactNode; children: ReactNode }) {
  return <section className="poa-section" aria-label={title}><header><h3>{n ? `Bảng ${n}. ` : ''}{title}</h3>{tools && <div className="poa-tools">{tools}</div>}</header>{note && <p className="pa-gift-note">{note}</p>}{children}</section>;
}

function SeasonPicker({ value, taken, onChange }: { value: string[]; taken?: Set<string>; onChange: (next: string[]) => void }) {
  const [query, setQuery] = useState('');
  const list = seasonIds.filter(s => !query || fold(`${seasonName(s)} ${s}`).includes(fold(query)));
  return <div className="poa-seasons"><label className="pa-search"><Search size={14} aria-hidden="true"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm mùa thẻ" aria-label="Tìm mùa thẻ"/></label>
    <div className="pa-chips">{list.map(s => { const on = value.includes(s); return <button key={s} type="button" className={on ? 'is-on' : ''} aria-pressed={on} disabled={!on && taken?.has(s)} title={!on && taken?.has(s) ? 'Mùa này đã ở nhóm khác' : s} onClick={() => onChange(on ? value.filter(x => x !== s) : [...value, s])}>{SEASONS[s as Tier]}</button>; })}</div></div>;
}

/** Điều kiện chung + danh sách cầu thủ. */
export function Conditions({ rules, change }: { rules: Rules; change: Change }) {
  const custom = rules.top !== null && !TOPS.includes(rules.top), [topCustom, setTopCustom] = useState(custom);
  const [query, setQuery] = useState('');
  const seasons = rules.seasonGroups.length ? rules.seasonGroups.flatMap(g => g.seasons) : rules.seasons;
  const found = useMemo(() => { const words = fold(query).split(/\s+/).filter(Boolean); return words.length ? allCards().filter(c => seasons.includes(c.season) && words.every(w => fold(`${playerOf(c.id)?.name ?? ''} ${seasonName(c.season)} ${c.id}`).includes(w))).slice(0, 30) : []; }, [query, seasons.join()]);
  const chips = (key: 'include' | 'exclude') => <div className="pa-chips">{rules[key].slice(0, 40).map(id => <button key={id} type="button" title="Bỏ khỏi danh sách" onClick={() => change({ [key]: rules[key].filter(x => x !== id) })}>{playerOf(id)?.name ?? `#${id}`} · {seasonName(playerOf(id)?.tier ?? '')} ×</button>)}{rules[key].length > 40 && <span>và {count(rules[key].length - 40)} thẻ nữa</span>}</div>;
  return <Section title="Điều kiện của gói">
    <div className="poa-grid">
      <label className="pa-field"><span>Loại OVR dùng để lọc</span><select value={rules.ovrType} onChange={e => change({ ovrType: e.target.value as Rules['ovrType'] })}><option value="base">OVR gốc (thẻ +1)</option><option value="final">OVR sau nâng cấp</option></select></label>
      <label className="pa-field"><span>OVR tối thiểu</span><Num label="OVR tối thiểu" value={rules.minOvr} placeholder="Không giới hạn" onChange={n => change({ minOvr: n })}/></label>
      <label className="pa-field"><span>OVR tối đa</span><Num label="OVR tối đa" value={rules.maxOvr} placeholder="Không giới hạn" onChange={n => change({ maxOvr: n })}/></label>
      <label className="pa-field"><span>Xếp hạng TOP</span><select value={topCustom ? 'x' : rules.top ?? ''} onChange={e => { if (e.target.value === 'x') { setTopCustom(true); return; } setTopCustom(false); change({ top: e.target.value ? Number(e.target.value) : null }); }}><option value="">Không giới hạn</option>{TOPS.map(t => <option key={t} value={t}>TOP {t} giá BP</option>)}<option value="x">Số khác</option></select></label>
      {topCustom && <label className="pa-field"><span>TOP tự nhập</span><Num label="TOP tự nhập" value={rules.top} onChange={n => change({ top: n })}/></label>}
    </div>
    <div className="pa-field"><span>Danh sách mùa thẻ <small>{rules.seasonGroups.length ? 'đang lấy theo Bảng 1' : `đã chọn ${rules.seasons.length}`}</small></span>
      {!rules.seasonGroups.length && <SeasonPicker value={rules.seasons} onChange={s => change({ seasons: s })}/>}</div>
    <div className="pa-field"><span>Danh sách cầu thủ <small>{rules.include.length ? `chỉ ${count(rules.include.length)} thẻ được chọn` : 'mọi cầu thủ hợp lệ trong các mùa đã chọn'}{rules.exclude.length ? ` · loại ${count(rules.exclude.length)} thẻ` : ''}</small></span>
      <label className="pa-search"><Search size={14} aria-hidden="true"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm cầu thủ để chỉ lấy hoặc loại khỏi gói" aria-label="Tìm cầu thủ"/></label>
      {found.length > 0 && <ul className="poa-found">{found.map(c => <li key={c.id}><span><b>{playerOf(c.id)?.name}</b> {seasonName(c.season)} · OVR {c.ovrs[0]} · #{c.id}</span>
        <button type="button" disabled={rules.include.includes(c.id)} onClick={() => change({ include: [...rules.include, c.id], exclude: rules.exclude.filter(x => x !== c.id) })}>Chỉ lấy</button>
        <button type="button" disabled={rules.exclude.includes(c.id)} onClick={() => change({ exclude: [...rules.exclude, c.id], include: rules.include.filter(x => x !== c.id) })}>Loại</button></li>)}</ul>}
      {rules.include.length > 0 && <div className="poa-chosen"><span>Chỉ lấy</span>{chips('include')}<button type="button" onClick={() => change({ include: [] })}>Lấy lại mọi cầu thủ</button></div>}
      {rules.exclude.length > 0 && <div className="poa-chosen"><span>Đã loại</span>{chips('exclude')}<button type="button" onClick={() => change({ exclude: [] })}>Khôi phục tất cả</button></div>}
    </div>
  </Section>;
}

export function Weighting({ rules, change }: { rules: Rules; change: Change }) {
  return <Section title="Cách tính trọng số từng cầu thủ" note="Áp dụng trong từng nhóm. Trọng số riêng ở Bảng 5 luôn được ưu tiên.">
    <div className="poa-grid"><label className="pa-field"><span>Phương pháp tính tỷ lệ</span><select value={rules.method} onChange={e => change({ method: e.target.value as Method })}><option value="bp">Theo giá BP (đắt thì hiếm)</option><option value="uniform">Đồng đều</option><option value="custom">Tự nhập trọng số</option></select></label>
      {rules.method === 'bp' && <label className="pa-field"><span>Hệ số Alpha <small>0 đến 5</small></span><Num label="Hệ số Alpha" value={rules.alpha} onChange={n => change({ alpha: pct(n) })}/></label>}
      <label className="pa-field"><span>Giá gói quy ra BP <small>để so với thẻ nhận được</small></span><Num label="Giá gói quy ra BP" value={rules.packBp} placeholder="Gói bán bằng FC nên cần tự nhập" onChange={n => change({ packBp: n })}/></label></div>
    {rules.method === 'bp' && <div className="pa-chips" aria-label="Mức Alpha gợi ý">{ALPHAS.map(a => <button key={a.value} type="button" className={rules.alpha === a.value ? 'is-on' : ''} aria-pressed={rules.alpha === a.value} onClick={() => change({ alpha: a.value })}>{show(a.value)} · {a.label}</button>)}</div>}
    <p className="pa-gift-note">{rules.method === 'bp' ? 'Trọng số = (giá rẻ nhất nhóm ÷ giá thẻ) mũ Alpha. Alpha 0 là đồng đều; Alpha càng lớn thì thẻ đắt càng hiếm.' : rules.method === 'uniform' ? 'Mọi thẻ trong nhóm có tỷ lệ bằng nhau.' : 'Thẻ chưa nhập trọng số riêng được tính là 1.'}</p>
  </Section>;
}

export function SeasonTable({ rules, change }: { rules: Rules; change: Change }) {
  const rows = rules.seasonGroups, [open, setOpen] = useState(-1);
  const set = (next: SeasonGroup[]) => change({ seasonGroups: next }), edit = (i: number, patch: Partial<SeasonGroup>) => set(rows.map((r, k) => k === i ? { ...r, ...patch } : r));
  const taken = new Set(rows.flatMap(r => r.seasons));
  const split = () => { const p = percents(rules.seasons.map(() => 1)); set(rules.seasons.map((s, i) => ({ name: seasonName(s), seasons: [s], pct: p[i] }))); };
  return <Section n={1} title="Tỷ lệ theo mùa thẻ" note={rows.length ? undefined : 'Chưa chia: mọi mùa đã chọn nằm chung một nhóm, tỷ lệ mùa do số cầu thủ và giá BP quyết định.'} tools={<>
    {!rows.length && <button type="button" disabled={!rules.seasons.length} onClick={split}>Chia mỗi mùa một dòng</button>}
    <button type="button" onClick={() => set(SEASON_MIX.map(g => ({ ...g, seasons: [...g.seasons] })))}>Mẫu trộn mùa</button>
    <button type="button" onClick={() => { set([...rows, { name: `Nhóm ${rows.length + 1}`, seasons: [], pct: 0 }]); setOpen(rows.length); }}><Plus size={13}/>Thêm nhóm</button>
    {rows.length > 0 && <button type="button" onClick={() => change({ seasons: [...taken], seasonGroups: [] })}>Bỏ chia theo mùa</button>}</>}>
    {rows.length > 0 && <><div className="poa-table"><table><thead><tr><th>Tên nhóm</th><th>Mùa thẻ</th><th>Tỷ lệ %</th><th>Mức nâng cấp</th><th>Chia OVR / TOP</th><th/></tr></thead><tbody>{rows.map((r, i) => [
      <tr key={i}><td><input className="poa-text" value={r.name} aria-label={`Tên nhóm ${i + 1}`} onChange={e => edit(i, { name: e.target.value })}/></td>
        <td><button type="button" className="poa-link" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>{r.seasons.length ? r.seasons.map(seasonName).join(', ') : 'Chọn mùa'}</button></td>
        <td><Num label={`Tỷ lệ nhóm ${r.name}`} width={96} value={r.pct} onChange={n => edit(i, { pct: pct(n) })}/></td>
        <td><select value={r.level ?? ''} aria-label={`Mức nâng cấp nhóm ${r.name}`} onChange={e => edit(i, { level: e.target.value ? Number(e.target.value) : null })}><option value="">Theo Bảng 3</option>{Array.from({ length: MAX_LEVEL }, (_, k) => <option key={k} value={k + 1}>Luôn +{k + 1}</option>)}</select></td>
        <td><input type="checkbox" aria-label={`Nhóm ${r.name} chia theo bảng OVR hoặc TOP`} disabled={!rules.band} checked={!!rules.band && r.band !== false} onChange={e => edit(i, { band: e.target.checked })}/></td>
        <td><button type="button" className="poa-icon" aria-label={`Xoá nhóm ${r.name}`} onClick={() => { set(rows.filter((_, k) => k !== i)); setOpen(-1); }}><Trash2 size={14}/></button></td></tr>,
      open === i && <tr key={`${i}-s`}><td colSpan={6}><SeasonPicker value={r.seasons} taken={taken} onChange={s => edit(i, { seasons: s })}/></td></tr>,
    ])}</tbody></table></div><Total rows={rows} onChange={set}/></>}
  </Section>;
}

export function LevelTable({ rules, change }: { rules: Rules; change: Change }) {
  const rows = rules.levels, set = (next: LevelRow[]) => change({ levels: next }), edit = (i: number, patch: Partial<LevelRow>) => set(rows.map((r, k) => k === i ? { ...r, ...patch } : r));
  const next = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).find(l => l > Math.max(0, ...rows.map(r => r.level)) ) ?? Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).find(l => !rows.some(r => r.level === l));
  return <Section n={3} title="Tỷ lệ theo mức nâng cấp" tools={<><button type="button" onClick={() => set(LEVEL_5_10.map(r => ({ ...r })))}>Mẫu +5 đến +10</button><button type="button" disabled={!next} onClick={() => next && set([...rows, { level: next, pct: 0 }])}><Plus size={13}/>Thêm cấp</button></>}>
    <div className="poa-table is-narrow"><table><thead><tr><th>Mức nâng cấp</th><th>Tỷ lệ %</th><th/></tr></thead><tbody>{rows.map((r, i) => <tr key={i}>
      <td><select value={r.level} aria-label={`Cấp dòng ${i + 1}`} onChange={e => edit(i, { level: Number(e.target.value) })}>{Array.from({ length: MAX_LEVEL }, (_, k) => <option key={k} value={k + 1}>+{k + 1}</option>)}</select></td>
      <td><Num label={`Tỷ lệ +${r.level}`} width={110} value={r.pct} onChange={n => edit(i, { pct: pct(n) })}/></td>
      <td><button type="button" className="poa-icon" aria-label={`Xoá cấp +${r.level}`} onClick={() => set(rows.filter((_, k) => k !== i))}><Trash2 size={14}/></button></td></tr>)}</tbody></table></div>
    <Total rows={rows} onChange={set}/>
  </Section>;
}

export function BandTable({ rules, change, type }: { rules: Rules; change: Change; type: 'ovr' | 'rank' }) {
  const on = rules.band?.type === type, rows = on ? rules.band!.rows : [], what = type === 'ovr' ? 'OVR' : 'TOP';
  const set = (next: BandRow[]) => change({ band: { type, rows: next } }), edit = (i: number, patch: Partial<BandRow>) => set(rows.map((r, k) => k === i ? { ...r, ...patch } : r));
  const preset = (list: BandRow[]) => set(list.map(r => ({ ...r })));
  const last = rows[rows.length - 1], from = !last ? type === 'ovr' ? 110 : 1 : (last.to ?? last.from) + 1;
  return <Section n={type === 'ovr' ? 2 : 4} title={type === 'ovr' ? 'Tỷ lệ theo khoảng OVR' : 'Tỷ lệ theo hạng TOP'}
    note={!on ? rules.band ? `Đang chia theo ${type === 'ovr' ? 'hạng TOP' : 'khoảng OVR'}. Bật bảng này sẽ thay bảng đó.` : 'Chưa dùng.' : type === 'ovr' ? `Tính theo ${rules.ovrType === 'base' ? 'OVR gốc (thẻ +1)' : 'OVR sau nâng cấp'}. Ô "đến" để trống là không giới hạn.` : 'Hạng 1 là thẻ có giá BP cao nhất ở cấp thấp nhất của gói; bằng giá thì xét OVR, rồi mã thẻ.'}
    tools={<>{type === 'ovr' ? <button type="button" onClick={() => preset(OVR110)}>Mẫu OVR 110+</button> : <button type="button" onClick={() => { preset(rules.top && rules.top !== 100 && rules.top >= 7 ? scaleBands(rules.top) : TOP100); if (!rules.top) change({ top: 100, band: { type, rows: TOP100.map(r => ({ ...r })) } }); }}>Mẫu TOP {rules.top && rules.top >= 7 ? rules.top : 100}</button>}
      <button type="button" onClick={() => set([...rows, { from, to: null, pct: rows.length ? 0 : 100 }])}><Plus size={13}/>Thêm khoảng</button>{on && <button type="button" onClick={() => change({ band: null })}>Tắt bảng</button>}</>}>
    {on && rows.length > 0 && <><div className="poa-table"><table><thead><tr><th>{what} từ</th><th>đến</th><th>Tỷ lệ %</th><th>Trong nhóm</th><th>Alpha</th><th/></tr></thead><tbody>{rows.map((r, i) => <tr key={i}>
      <td><Num label={`${what} từ, dòng ${i + 1}`} width={80} value={r.from} onChange={n => edit(i, { from: pct(n) })}/></td><td><Num label={`${what} đến, dòng ${i + 1}`} width={80} value={r.to} placeholder="∞" onChange={n => edit(i, { to: n })}/></td>
      <td><Num label={`Tỷ lệ dòng ${i + 1}`} width={100} value={r.pct} onChange={n => edit(i, { pct: pct(n) })}/></td>
      <td><select value={r.method ?? ''} aria-label={`Cách tính trong nhóm, dòng ${i + 1}`} onChange={e => edit(i, { method: (e.target.value || undefined) as Method | undefined })}><option value="">Như chung</option><option value="bp">Theo giá BP</option><option value="uniform">Đồng đều</option><option value="custom">Tự nhập</option></select></td>
      <td><Num label={`Alpha dòng ${i + 1}`} width={70} value={r.alpha ?? null} placeholder={show(rules.alpha)} disabled={(r.method ?? rules.method) !== 'bp'} onChange={n => edit(i, { alpha: n ?? undefined })}/></td>
      <td><button type="button" className="poa-icon" aria-label={`Xoá dòng ${i + 1}`} onClick={() => set(rows.filter((_, k) => k !== i))}><Trash2 size={14}/></button></td></tr>)}</tbody></table></div><Total rows={rows} onChange={set}/></>}
  </Section>;
}

type SortKey = 'bp' | 'ovr' | 'chance' | 'name' | 'level' | 'weight';
const SIZE = 25;
export function PlayerTable({ packId, rules, change, info, raw }: { packId: string; rules: Rules; change: Change; info: Described | null; raw: Map<string, number> }) {
  const [query, setQuery] = useState(''), [season, setSeason] = useState(''), [level, setLevel] = useState(0), [own, setOwn] = useState(false), [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: 'bp', down: true }), [page, setPage] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set()), [bulk, setBulk] = useState<number | null>(null), [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null), file = useRef<HTMLInputElement>(null);
  const weightOf = (id: number, l: number) => rules.weights[`${id}:${l}`] ?? rules.weights[String(id)] ?? null;
  const seasons = useMemo(() => info ? [...info.seasons.keys()] : [], [info]), levels = useMemo(() => info ? [...info.levels.keys()].sort((a, b) => a - b) : [], [info]);
  const rows = useMemo(() => {
    if (!info) return [];
    const words = fold(query).split(/\s+/).filter(Boolean);
    const list = info.sorted.filter(({ item: i }) => (!season || i.season === season) && (!level || i.level === level) && (!own || weightOf(i.id, i.level) !== null || rules.bp[cardKey(i)] !== undefined) && (!words.length || words.every(w => fold(`${playerOf(i.id)?.name ?? ''} ${seasonName(i.season)} ${i.id}`).includes(w))));
    const value = (r: typeof list[number]) => sort.key === 'bp' ? r.item.bp : sort.key === 'ovr' ? r.item.ovr : sort.key === 'level' ? r.item.level : sort.key === 'weight' ? raw.get(cardKey(r.item)) ?? 0 : r.base;
    if (sort.key === 'name') return [...list].sort((a, b) => (playerOf(a.item.id)?.name ?? '').localeCompare(playerOf(b.item.id)?.name ?? '', 'vi') * (sort.down ? -1 : 1));
    return [...list].sort((a, b) => (value(a) - value(b)) * (sort.down ? -1 : 1));
  }, [info, raw, query, season, level, own, sort, rules.weights, rules.bp]);
  const pages = Math.max(1, Math.ceil(rows.length / SIZE)), at = Math.min(page, pages - 1), view = rows.slice(at * SIZE, (at + 1) * SIZE);
  useEffect(() => setPage(0), [query, season, level, own]);
  const chosen = rows.filter(r => picked.has(cardKey(r.item))), target = chosen.length ? chosen : rows;
  const setWeights = (list: typeof rows, next: (key: string, now: number) => number | null) => { const w = { ...rules.weights }; for (const { item } of list) { const key = cardKey(item), v = next(key, raw.get(key) ?? 1); if (v === null) { delete w[key]; delete w[String(item.id)]; } else w[key] = v; } change({ weights: w }); setPicked(new Set()); };
  const setOne = <K extends 'weights' | 'bp'>(field: K, key: string, id: number, n: number | null) => { const next = { ...rules[field] } as Record<string, number>; if (n === null) { delete next[key]; if (field === 'weights') delete next[String(id)]; } else next[key] = n; change({ [field]: next }); };
  const zero = Object.entries(rules.weights).filter(([, w]) => w === 0).map(([k]) => k);
  const head = (key: SortKey, label: string) => <th aria-sort={sort.key === key ? sort.down ? 'descending' : 'ascending' : undefined}><button type="button" onClick={() => setSort(s => ({ key, down: s.key === key ? !s.down : key !== 'name' }))}>{label}{sort.key === key ? sort.down ? ' ↓' : ' ↑' : ''}</button></th>;
  const save = () => {
    if (!info) return;
    const url = URL.createObjectURL(new Blob([toCsv(info.sorted, id => playerOf(id)?.name ?? `#${id}`, seasonName, rules.weights)], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a');
    a.href = url; a.download = `ty-le-${packId}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const load = async (f: File) => {
    if (f.size > 5_000_000) { setMessage({ ok: false, text: 'Tệp CSV lớn hơn 5 MB.' }); return; }
    const r = fromCsv(await f.text(), allCards() as Cand[], MAX_LEVEL);
    if (r.errors.length) { setMessage({ ok: false, text: `Chưa nhập dòng nào vì có ${r.errors.length} lỗi:\n${r.errors.slice(0, 8).join('\n')}${r.errors.length > 8 ? '\n…' : ''}` }); return; }
    change({ weights: { ...rules.weights, ...r.weights }, bp: { ...rules.bp, ...r.bp } });
    setMessage({ ok: true, text: `Đã nhập ${count(r.rows)} dòng: ${count(Object.keys(r.weights).length)} trọng số riêng, ${count(Object.keys(r.bp).length)} giá BP sửa tay.` });
  };
  return <Section n={5} title="Trọng số từng cầu thủ" note={'Trọng số thẻ rẻ nhất của nhóm là 1. Để trống ô trọng số là tính tự động, nhập 0 là loại thẻ. Giá BP tham chiếu lấy từ bảng giá chuẩn, không theo giá đang dao động ở TTCN.'} tools={<>
    <button type="button" disabled={!info} onClick={save}><Download size={13}/>Xuất CSV</button><button type="button" onClick={() => file.current?.click()}><Upload size={13}/>Nhập CSV</button>
    <input ref={file} type="file" accept=".csv,text/csv" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void load(f); }}/></>}>
    {message && <p className={`pa-message is-${message.ok ? 'ok' : 'error'}`} role={message.ok ? 'status' : 'alert'}>{message.text}</p>}
    {!info ? <p className="pa-empty">Sửa các lỗi ở khung xem trước để hiện danh sách cầu thủ.</p> : <>
      <div className="poa-filter"><label className="pa-search"><Search size={14} aria-hidden="true"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tên, mùa hoặc mã thẻ" aria-label="Tìm trong bảng cầu thủ"/></label>
        <select value={season} onChange={e => setSeason(e.target.value)} aria-label="Lọc mùa"><option value="">Mọi mùa</option>{seasons.map(s => <option key={s} value={s}>{seasonName(s)}</option>)}</select>
        <select value={level} onChange={e => setLevel(Number(e.target.value))} aria-label="Lọc cấp"><option value={0}>Mọi cấp</option>{levels.map(l => <option key={l} value={l}>+{l}</option>)}</select>
        <label className="poa-check"><input type="checkbox" checked={own} onChange={e => setOwn(e.target.checked)}/>Chỉ thẻ đã sửa tay</label></div>
      <div className="poa-bulk"><span>{chosen.length ? `Áp cho ${count(chosen.length)} thẻ đã chọn` : `Áp cho cả ${count(rows.length)} thẻ đang lọc`}</span><Num label="Số dùng để sửa hàng loạt" width={90} value={bulk} placeholder="Số" onChange={setBulk}/>
        <button type="button" disabled={bulk === null || !(bulk >= 0) || !target.length} onClick={() => setWeights(target, () => bulk)}>Đặt trọng số</button>
        <button type="button" disabled={bulk === null || !(bulk > 0) || !target.length} onClick={() => setWeights(target, (_, now) => now * bulk!)}>Nhân trọng số</button>
        <button type="button" disabled={!target.length} onClick={() => setWeights(target, () => null)}>Về tự động</button>
        <button type="button" disabled={!chosen.length} onClick={() => setWeights(chosen, () => 0)}>Loại thẻ đã chọn</button></div>
      <div className="poa-table"><table className="poa-players"><thead><tr><th><input type="checkbox" aria-label="Chọn cả trang" checked={view.length > 0 && view.every(r => picked.has(cardKey(r.item)))} onChange={e => setPicked(s => { const n = new Set(s); for (const r of view) { if (e.target.checked) n.add(cardKey(r.item)); else n.delete(cardKey(r.item)); } return n; })}/></th>
        {head('name', 'Cầu thủ')}<th>Mùa thẻ</th>{head('level', 'Cấp')}{head('ovr', 'OVR')}{head('bp', 'BP tham chiếu')}{head('weight', 'Trọng số')}{head('chance', 'Tỷ lệ')}</tr></thead>
        <tbody>{view.map(({ item: i, base }) => { const key = cardKey(i), name = playerOf(i.id)?.name ?? `#${i.id}`; return <tr key={key}><td><input type="checkbox" aria-label={`Chọn ${name} +${i.level}`} checked={picked.has(key)} onChange={() => setPicked(s => { const n = new Set(s); if (!n.delete(key)) n.add(key); return n; })}/></td>
          <td title={`Mã thẻ ${i.id}`}><b>{name}</b></td><td>{seasonName(i.season)}</td><td>+{i.level}</td><td>{i.ovr}</td>
          <td><Num label={`BP tham chiếu ${name} +${i.level}`} width={150} value={rules.bp[key] ?? null} placeholder={bpText(i.bp)} onChange={n => setOne('bp', key, i.id, n)}/></td>
          <td><Num label={`Trọng số ${name} +${i.level}`} width={100} value={weightOf(i.id, i.level)} placeholder={(raw.get(key) ?? 0).toLocaleString('vi-VN', { maximumSignificantDigits: 4 })} onChange={n => setOne('weights', key, i.id, n)}/></td><td title={`${(base * 100).toPrecision(12)}%`}>{percent(base)}</td></tr>; })}</tbody></table></div>
      <div className="pa-account-pages"><button type="button" className="secondary-button" disabled={at === 0} onClick={() => setPage(at - 1)}>Trước</button><span>Trang {at + 1} / {pages} · {count(rows.length)} thẻ</span><button type="button" className="secondary-button" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Sau</button></div></>}
    {zero.length > 0 && <div className="poa-chosen"><span>Trọng số 0</span><div className="pa-chips">{zero.slice(0, 40).map(k => { const [id, l] = k.split(':'); return <button key={k} type="button" title="Đưa lại vào gói" onClick={() => { const w = { ...rules.weights }; delete w[k]; change({ weights: w }); }}>{playerOf(Number(id))?.name ?? `#${id}`}{l ? ` +${l}` : ''} ×</button>; })}{zero.length > 40 && <span>và {count(zero.length - 40)} thẻ nữa</span>}</div>
      <button type="button" onClick={() => change({ weights: Object.fromEntries(Object.entries(rules.weights).filter(([, w]) => w !== 0)) })}>Đưa lại tất cả</button></div>}
  </Section>;
}

const WINDOWS = [5, 10, 20, 50];
export function DupTable({ rules, change }: { rules: Rules; change: Change }) {
  const d = rules.dup, set = (patch: Partial<DupRules>) => change({ dup: { ...d, ...patch } }), soft = d.mode === 'SOFT_ANTI_DUPLICATE', [customWindow, setCustomWindow] = useState(!WINDOWS.includes(d.window));
  const single = (key: 'repeat' | 'other' | 'season', label: string, start: number, letter: string) => <tr key={key}><td><label className="poa-check"><input type="checkbox" checked={d[key] !== null} onChange={e => set({ [key]: e.target.checked ? start : null })}/>{label}</label></td><td>{letter}</td><td><Num label={label} width={90} value={d[key]} placeholder="Tắt" disabled={d[key] === null} onChange={n => set({ [key]: n ?? NaN })}/></td></tr>;
  return <Section n={6} title="Chống trùng">
    <div className="poa-grid"><label className="pa-field"><span>Chế độ chống trùng</span><select value={d.mode} onChange={e => set({ mode: e.target.value as DupMode })}>{(Object.keys(MODE_NAMES) as DupMode[]).map(m => <option key={m} value={m}>{MODE_NAMES[m]}{m === 'SOFT_ANTI_DUPLICATE' ? ' (khuyên dùng)' : ''}</option>)}</select></label>
      {soft && <label className="pa-field"><span>Số lượt lưu lịch sử</span><select value={customWindow ? 'x' : d.window} onChange={e => { if (e.target.value === 'x') setCustomWindow(true); else { setCustomWindow(false); set({ window: Number(e.target.value) }); } }}>{WINDOWS.map(w => <option key={w} value={w}>{w} lượt gần nhất</option>)}<option value="x">Số khác</option></select></label>}
      {soft && customWindow && <label className="pa-field"><span>Số lượt tự nhập <small>1 đến 200</small></span><Num label="Số lượt tự nhập" value={d.window} onChange={n => set({ window: pct(n) })}/></label>}
      {d.mode === 'BATCH_UNIQUE' && <label className="pa-field"><span>Số lượt mỗi loạt <small>2 đến 500</small></span><Num label="Số lượt mỗi loạt" value={d.batch} onChange={n => set({ batch: pct(n) })}/></label>}
      <label className="pa-field"><span>Mã nhóm lịch sử</span><input value={rules.pool} spellCheck={false} onChange={e => change({ pool: e.target.value.trim() })}/></label></div>
    <p className="pa-gift-note">{MODE_HINTS[d.mode]} Các gói cùng mã nhóm lịch sử dùng chung lịch sử mở của người chơi.</p>
    {soft && <div className="poa-table is-narrow"><table><thead><tr><th>Trường hợp</th><th>Loại</th><th>Hệ số</th></tr></thead><tbody>
      <tr><td><label className="poa-check"><input type="checkbox" checked={d.same !== null} onChange={e => set({ same: e.target.checked ? [1, .6, .3, .1, .03, .01] : null })}/>Đúng thẻ, đúng cấp (theo số lần đã ra)</label></td><td>A</td><td>{d.same ? '' : 'Tắt'}</td></tr>
      {d.same?.map((m, i) => <tr key={i}><td className="is-indent">Đã ra {i}{i === d.same!.length - 1 ? '+' : ''} lần</td><td>A</td><td className="poa-inline"><Num label={`Hệ số khi đã ra ${i} lần`} width={90} value={m} disabled={i === 0} onChange={n => set({ same: d.same!.map((v, k) => k === i ? pct(n) : v) })}/>{i > 1 && i === d.same!.length - 1 && <button type="button" className="poa-icon" aria-label="Bỏ dòng cuối" onClick={() => set({ same: d.same!.slice(0, -1) })}><Trash2 size={14}/></button>}{i === d.same!.length - 1 && i < 19 && <button type="button" className="poa-icon" aria-label="Thêm một dòng" onClick={() => set({ same: [...d.same!, m] })}><Plus size={14}/></button>}</td></tr>)}
      {single('repeat', 'Trùng liên tiếp (ra ngay lượt trước)', .2, 'A')}{single('other', 'Cùng thẻ, khác cấp', .6, 'B')}{single('season', 'Cùng cầu thủ, khác mùa', .9, 'C')}
      <tr><td>Khác cầu thủ, cùng mùa</td><td>D</td><td>1</td></tr><tr><td>Khác cầu thủ, cùng OVR</td><td>E</td><td>1</td></tr></tbody></table></div>}
    {soft && <p className="pa-gift-note">Hệ số nhân vào trọng số trong nhóm, lấy hệ số nhỏ nhất, không nhân chồng. Tỷ lệ mùa, cấp và nhóm OVR / TOP không đổi.</p>}
  </Section>;
}
