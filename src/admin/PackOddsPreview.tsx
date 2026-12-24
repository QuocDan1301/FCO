import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Play, Square } from 'lucide-react';
import { percent } from '../pack-odds/engine';
import type { Compiled, Described, DupMode, Issue, Item, Rules, SimResult } from '../pack-odds/engine';
import { playerOf, seasonName } from '../pack-odds/cards';
import { MODE_NAMES, bpText, count } from '../pack-odds/format';
import { useSim } from '../pack-odds/useSim';

const share = (n: number, all: number) => all ? percent(n / all) : '0%';
const cardName = (i: Item) => `${playerOf(i.id)?.name ?? `#${i.id}`} ${seasonName(i.season)} +${i.level}`;
const Stat = ({ label, children, note }: { label: string; children: ReactNode; note?: string }) => <div><dt>{label}</dt><dd>{children}</dd>{note && <small>{note}</small>}</div>;
const Bars = ({ title, rows }: { title: string; rows: [string, number][] }) => <details className="poa-dist" open={rows.length <= 12}><summary>{title} <small>{rows.length}</small></summary><ul>{rows.map(([name, chance]) => <li key={name} title={`${name}: ${(chance * 100).toPrecision(12)}%`}><span>{name}</span><b>{percent(chance)}</b><i><i style={{ width: `${Math.max(.5, chance * 100)}%` }}/></i></li>)}</ul></details>;

/** Khung xem trước cập nhật theo từng thay đổi: kiểm tra lỗi, tỷ lệ, giá trị kỳ vọng. */
export function Preview({ rules, compiled, issues, info, stale }: { rules: Rules; compiled: Compiled | null; issues: Issue[]; info: Described | null; stale: boolean }) {
  const [limits, setLimits] = useState('100000000; 1000000000; 10000000000');
  const sim = useSim(), { run, cancel } = sim, dynamic = !!compiled && compiled.dup.mode !== 'INDEPENDENT_RANDOM';
  useEffect(() => {
    if (!compiled || !dynamic) { cancel(); return; }
    const t = setTimeout(() => run({ compiled, modes: [compiled.dup.mode], n: 50_000, sessions: true }), 900);
    return () => { clearTimeout(t); cancel(); };
  }, [compiled, dynamic, run, cancel]);
  const errors = issues.filter(i => i.kind === 'error'), warns = issues.filter(i => i.kind === 'warn'), done = dynamic ? sim.done : null;
  const marks = useMemo(() => limits.split(';').map(t => Number(t.replace(/[.\s]/g, ''))).filter(n => Number.isFinite(n) && n > 0).slice(0, 8), [limits]);
  const waiting = sim.busy || !done ? 'Đang mô phỏng…' : '';
  return <aside className={`poa-preview${stale ? ' is-stale' : ''}`} aria-label="Xem trước cấu hình">
    <h3>Xem trước</h3>
    {errors.length > 0 && <ul className="pa-problems" role="alert">{errors.slice(0, 6).map(e => <li key={e.text}>{e.text}</li>)}{errors.length > 6 && <li>và {errors.length - 6} lỗi nữa</li>}</ul>}
    {rules.band && rules.seasonGroups.length > 0 && errors.some(e => e.text.startsWith('Nhánh')) && <p className="pa-warning">Mỗi nhóm mùa phải có cầu thủ ở mọi khoảng {rules.band.type === 'ovr' ? 'OVR' : 'TOP'}. Bỏ dấu "Chia OVR / TOP" ở Bảng 1 cho nhóm mùa thiếu cầu thủ.</p>}
    {warns.map(w => <p key={w.text} className="pa-warning">{w.text}</p>)}
    {!info || !compiled ? <p className="pa-empty">Chưa tính được tỷ lệ. Sửa các lỗi trên trước khi xuất bản.</p> : <>
      <dl className="poa-stats">
        <Stat label="Tổng tỷ lệ">{info.total === 1 ? '100%' : percent(info.total)}</Stat><Stat label="Cầu thủ hợp lệ" note={`${count(info.rows.length)} thẻ tính theo cấp`}>{count(info.cards)}</Stat>
        <Stat label="TOP 1">{percent(info.top(1))}</Stat><Stat label="TOP 5">{percent(info.top(5))}</Stat><Stat label="TOP 10">{percent(info.top(10))}</Stat><Stat label="TOP 50">{percent(info.top(50))}</Stat>
      </dl>
      <h4>Giá trị kỳ vọng</h4>
      <dl className="poa-stats">
        <Stat label="Trung bình mỗi gói" note={dynamic ? 'tỷ lệ gốc, chưa tính chống trùng' : undefined}>{bpText(info.expected)}</Stat><Stat label="Trung vị">{bpText(info.median)}</Stat>
        <Stat label="Thấp nhất">{bpText(info.min)}</Stat><Stat label="Cao nhất">{bpText(info.max)}</Stat>
        <Stat label="10 gói" note={dynamic ? 'theo tỷ lệ gốc' : undefined}>{bpText(info.expected * 10)}</Stat><Stat label="100 gói" note={dynamic ? 'theo tỷ lệ gốc' : undefined}>{bpText(info.expected * 100)}</Stat>
        {dynamic && (done ? <>{done.sessions.map(s => <Stat key={s.size} label={`${s.size} gói đầu`} note={`mô phỏng, sai số ±${bpText(s.se * 1.96)}`}>{bpText(s.mean)}</Stat>)}<Stat label="Trung bình lâu dài" note="mô phỏng 50.000 gói">{bpText(done.results[0].average)}</Stat></> : <Stat label="Có tính lịch sử mở">{sim.error || waiting}</Stat>)}
      </dl>
      <h4>Khả năng thẻ có giá cao hơn</h4>
      <ul className="poa-above">
        <li><span>Giá gói {rules.packBp ? bpText(rules.packBp) : '(chưa nhập)'}</span><b>{rules.packBp && rules.packBp > 0 ? share(info.above(rules.packBp), 1) : 'Chưa có'}</b></li>
        {marks.map((m, i) => <li key={`${m}-${i}`}><span>{bpText(m)}</span><b>{share(info.above(m), 1)}</b></li>)}
      </ul>
      <label className="pa-field"><span>Các mốc BP <small>cách nhau bằng dấu ;</small></span><input value={limits} onChange={e => setLimits(e.target.value)} spellCheck={false}/></label>
      <h4>Trùng thẻ</h4>
      <dl className="poa-stats"><Stat label={`Trùng trong ${compiled.dup.window} lượt trước`} note="nếu rút độc lập">{percent(info.duplicate)}</Stat>
        {dynamic && <Stat label={MODE_NAMES[compiled.dup.mode]} note="mô phỏng 50.000 gói">{done ? share(done.results[0].recent, 50_000) : sim.error || waiting}</Stat>}</dl>
      <Bars title="Theo mùa thẻ" rows={[...info.seasons].sort((a, b) => b[1] - a[1]).map(([s, c]) => [seasonName(s), c])}/>
      <Bars title="Theo mức nâng cấp" rows={[...info.levels].sort((a, b) => a[0] - b[0]).map(([l, c]) => [`+${l}`, c])}/>
      <Bars title="Theo OVR nhận được" rows={[...info.ovrs].sort((a, b) => b[0] - a[0]).map(([o, c]) => [`OVR ${o}`, c])}/>
      {info.groups.length > 1 && info.groups.length <= 300 && <Bars title="Từng nhóm cuối" rows={info.groups.map(g => [[g.label.s, `+${g.label.l}`, g.label.b].filter(Boolean).join(' · ') + ` (${g.count} thẻ)`, g.chance])}/>}
    </>}
  </aside>;
}

const SIZES = [10, 100, 1000, 10_000, 100_000, 1_000_000];
// Màu theo chế độ, cố định (đã kiểm bằng validate_palette trên nền #0f141c).
const COLORS: Record<DupMode, string> = { INDEPENDENT_RANDOM: '#3987e5', SOFT_ANTI_DUPLICATE: '#d95926', BATCH_UNIQUE: '#199e70', GUARANTEED_UNIQUE: '#199e70' };
const LETTERS = ['A', 'B', 'C'];
const decade = (d: number) => `${bpText(10 ** d)} – ${bpText(10 ** (d + 1))}`;

function Chart({ title, series, modes, n }: { title: string; series: [string, number][][]; modes: DupMode[]; n: number }) {
  const names = [...new Set(series.flatMap(s => s.map(([k]) => k)))], maps = series.map(s => new Map(s)), max = Math.max(1, ...series.flatMap(s => s.map(([, v]) => v)));
  const [table, setTable] = useState(false);
  return <figure className="poa-chart"><figcaption>{title}<button type="button" className="poa-link" onClick={() => setTable(t => !t)}>{table ? 'Xem biểu đồ' : 'Xem bảng'}</button></figcaption>
    {table ? <div className="poa-table"><table><thead><tr><th/>{modes.map((m, i) => <th key={m}>{LETTERS[i]} · số lượt</th>)}{modes.map((m, i) => <th key={`${m}%`}>{LETTERS[i]} · %</th>)}</tr></thead><tbody>{names.map(k => <tr key={k}><td>{k}</td>{maps.map((m, i) => <td key={i}>{count(m.get(k) ?? 0)}</td>)}{maps.map((m, i) => <td key={i}>{share(m.get(k) ?? 0, n)}</td>)}</tr>)}</tbody></table></div>
      : <ul>{names.map(k => <li key={k}><span title={k}>{k}</span><div>{maps.map((m, i) => { const v = m.get(k) ?? 0; return <div key={i} className="poa-bar" title={`${LETTERS[i]} ${MODE_NAMES[modes[i]]} · ${k}: ${count(v)} lượt, ${share(v, n)}`}><i style={{ width: `${v / max * 100}%`, background: COLORS[modes[i]] }}/><small>{share(v, n)}</small></div>; })}</div></li>)}</ul>}
  </figure>;
}

/** Trình "Mô phỏng mở thẻ": chạy trong Web Worker, chỉ đọc cấu hình đang sửa. */
export function Simulator({ compiled }: { compiled: Compiled | null }) {
  const [n, setN] = useState(10_000), sim = useSim(), { cancel } = sim;
  const [used, setUsed] = useState<{ compiled: Compiled; modes: DupMode[]; n: number } | null>(null);
  useEffect(() => cancel, [cancel]);
  const start = () => {
    if (!compiled) return;
    const own = compiled.dup.mode, modes: DupMode[] = ['INDEPENDENT_RANDOM', 'SOFT_ANTI_DUPLICATE', ...(own === 'BATCH_UNIQUE' || own === 'GUARANTEED_UNIQUE' ? [own] : [])];
    setUsed({ compiled, modes, n }); sim.run({ compiled, modes, n });
  };
  const res = sim.done?.results, modes = used?.modes ?? [], total = used?.n ?? 0;
  const line = (label: string, get: (r: SimResult) => string) => <tr key={label}><th scope="row">{label}</th>{res!.map((r, i) => <td key={i}>{get(r)}</td>)}</tr>;
  return <section className="poa-sim" aria-label="Mô phỏng mở thẻ">
    <h3>Mô phỏng mở thẻ</h3>
    <p className="pa-gift-note">Chạy trên máy của bạn theo cấu hình đang sửa. Không trừ gói, không thêm thẻ và không ghi gì vào dữ liệu người chơi.</p>
    <div className="poa-run"><div className="pa-chips" role="group" aria-label="Số lượt mở">{SIZES.map(s => <button key={s} type="button" className={n === s ? 'is-on' : ''} aria-pressed={n === s} onClick={() => setN(s)}>{count(s)}</button>)}</div>
      {sim.busy ? <button type="button" className="secondary-button" onClick={cancel}><Square size={14}/>Dừng</button> : <button type="button" className="primary-button" disabled={!compiled} onClick={start}><Play size={14}/>Chạy mô phỏng</button>}</div>
    {!compiled && <p className="pa-warning">Cấu hình đang có lỗi. Hãy sửa ở mục Cấu hình trước.</p>}
    {sim.busy && <div className="poa-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(sim.progress * 100)}><i style={{ width: `${sim.progress * 100}%` }}/></div>}
    {sim.error && <p className="pa-message is-error" role="alert">{sim.error}</p>}
    {res && used && <>
      {used.compiled !== compiled && <p className="pa-warning">Cấu hình đã đổi sau lần chạy này. Chạy lại để có kết quả mới.</p>}
      <ul className="poa-legend">{modes.map((m, i) => <li key={m}><i style={{ background: COLORS[m] }}/>{LETTERS[i]} · {MODE_NAMES[m]}</li>)}<li>{count(total)} lượt mỗi chế độ, {(sim.done!.ms / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} giây</li></ul>
      <div className="poa-table"><table className="poa-result"><thead><tr><th/>{modes.map((m, i) => <th key={m}>{LETTERS[i]} · {MODE_NAMES[m]}</th>)}</tr></thead><tbody>
        {line('Tổng số lượt mở', r => count(r.openings))}{line('Tổng giá trị BP', r => bpText(r.totalBp))}{line('Trung bình mỗi lượt', r => bpText(r.average))}{line('Trung vị', r => bpText(r.median))}
        {line('Thẻ cao nhất', r => `${cardName(r.best)} · ${bpText(r.best.bp)}`)}{line('Thẻ thấp nhất', r => `${cardName(r.worst)} · ${bpText(r.worst.bp)}`)}
        {line('Số thẻ khác nhau', r => count(r.unique))}{line('Tổng số lượt trùng', r => count(r.duplicates))}{line('Tỷ lệ trùng', r => share(r.duplicates, r.openings))}
        {line(`Trùng trong ${used.compiled.dup.window} lượt trước`, r => share(r.recent, r.openings))}{line('Trùng liên tiếp', r => `${count(r.consecutive)} (${share(r.consecutive, r.openings)})`)}{line('Chuỗi trùng dài nhất', r => r.streak > 1 ? `${r.streak} lượt` : 'Không có')}
        {line('Ra TOP 1', r => `${count(r.top1)} (${share(r.top1, r.openings)})`)}{line('Ra TOP 5', r => `${count(r.top5)} (${share(r.top5, r.openings)})`)}{line('Ra TOP 10', r => `${count(r.top10)} (${share(r.top10, r.openings)})`)}
      </tbody></table></div>
      <div className="poa-charts">
        <Chart title="Theo mùa thẻ" modes={modes} n={total} series={res.map(r => r.seasons.map(([s, v]) => [seasonName(s), v]))}/>
        <Chart title="Theo mức nâng cấp" modes={modes} n={total} series={res.map(r => r.levels.map(([l, v]) => [`+${l}`, v]))}/>
        <Chart title="Theo OVR" modes={modes} n={total} series={res.map(r => r.ovrs.map(([o, v]) => [`OVR ${o}`, v]))}/>
        <Chart title="Theo giá trị BP" modes={modes} n={total} series={res.map(r => r.values.map(([d, v]) => [decade(d), v]))}/>
      </div></>}
  </section>;
}
