import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { PACK_LEVELS, isPackAvailable, draftCandidates, draftSize, TIERS } from './game';
import type { Pack, Tier } from './game';
import { GradeBadge, SeasonBadge } from './badges';
import { fetchPackOdds } from './pack-odds/api';
import type { PackOdds } from './pack-odds/api';
import { cardKey, describe, percent, probabilities } from './pack-odds/engine';
import type { Compiled, Dup } from './pack-odds/engine';
import { legacyCompiled, playerOf, seasonName } from './pack-odds/cards';
import { MODE_HINTS, MODE_NAMES, bpText, count, when } from './pack-odds/format';
import './pack-odds.css';

/** Tỷ lệ máy chủ đang dùng cho gói. Chưa tải xong hoặc lỗi thì data = null: không bao giờ hiện tạm tỷ lệ có thể sai. */
export function usePackOdds(pack: Pack, online: boolean, version: number | null = null) {
  const ask = online && !pack.choose && !pack.voucher;
  const [state, setState] = useState<{ data: PackOdds | null; error: string }>({ data: ask ? null : { active: null, lots: [], odds: null }, error: '' });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!ask) { setState({ data: { active: null, lots: [], odds: null }, error: '' }); return; }
    let alive = true;
    setState({ data: null, error: '' });
    fetchPackOdds(pack.id, version).then(data => { if (alive) setState({ data, error: '' }); }, e => { if (alive) setState({ data: null, error: (e as Error).message }); });
    return () => { alive = false; };
  }, [ask, pack.id, version, tries]);
  const retry = useCallback(() => setTries(n => n + 1), []);
  return { ...state, retry };
}

const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
const x = (m: number) => `×${(m / 10000).toLocaleString('vi-VN', { maximumFractionDigits: 4 })}`;
const PAGE = 40;

function DupText({ dup }: { dup: Dup }) {
  return <>
    <p><b>{MODE_NAMES[dup.mode]}.</b> {MODE_HINTS[dup.mode]}</p>
    {dup.mode === 'SOFT_ANTI_DUPLICATE' && <ul>
      <li>Tính trên {dup.window} lượt mở gần nhất của bạn ở gói này.</li>
      {dup.same && dup.same.length > 1 && <li>Đúng thẻ và đúng cấp đã ra: {dup.same.slice(1).map((m, i) => `${i + 1}${i === dup.same!.length - 2 ? '+' : ''} lần ${x(m)}`).join(' · ')}.</li>}
      {dup.repeat !== null && <li>Ra ngay ở lượt liền trước: {x(dup.repeat)}.</li>}
      {dup.other !== null && <li>Cùng thẻ nhưng khác cấp: {x(dup.other)}.</li>}
      {dup.season !== null && <li>Cùng cầu thủ ở mùa khác: {x(dup.season)}.</li>}
      <li>Chỉ áp hệ số nhỏ nhất, không nhân chồng. Tỷ lệ từng mùa, từng cấp và từng nhóm OVR / TOP không đổi.</li>
    </ul>}
    {dup.mode === 'BATCH_UNIQUE' && <ul><li>Mỗi loạt gồm {dup.batch} lượt mở liên tiếp của bạn ở gói này.</li></ul>}
  </>;
}

function Table({ title, rows }: { title: string; rows: { key: string; label: React.ReactNode; note?: string; chance: number }[] }) {
  return <section className="pov-block"><h3>{title}</h3><ul className="pov-bars">{rows.map(r => <li key={r.key}><span>{r.label}{r.note && <small>{r.note}</small>}</span><i><i style={{ width: `${Math.max(.5, r.chance * 100)}%` }}/></i><b>{percent(r.chance)}</b></li>)}</ul></section>;
}

function Body({ pack, compiled, data, held }: { pack: Pack; compiled: Compiled; data: PackOdds['odds']; held: boolean }) {
  const [query, setQuery] = useState(''), [season, setSeason] = useState(''), [level, setLevel] = useState(0), [sort, setSort] = useState<'rare' | 'easy' | 'bp'>('rare'), [shown, setShown] = useState(PAGE);
  const info = useMemo(() => describe(compiled), [compiled]);
  const dynamic = compiled.dup.mode !== 'INDEPENDENT_RANDOM';
  const now = useMemo(() => dynamic && data ? new Map(probabilities(compiled, data.recent, data.taken).map(p => [cardKey(p.item), p.now])) : null, [compiled, data, dynamic]);
  const seasons = [...info.seasons].sort((a, b) => b[1] - a[1]), levels = [...info.levels].sort((a, b) => a[0] - b[0]);
  const perSeason = useMemo(() => { const m = new Map<string, Set<number>>(); for (const r of info.rows) { const s = m.get(r.item.season) ?? new Set<number>(); s.add(r.item.id); m.set(r.item.season, s); } return m; }, [info]);
  const bands = useMemo(() => { const m = new Map<string, number>(); for (const g of info.groups) if (g.label.b) m.set(g.label.b, (m.get(g.label.b) ?? 0) + g.chance); return [...m]; }, [info]);
  const unbanded = 1 - bands.reduce((s, [, c]) => s + c, 0);
  const rows = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    const list = info.sorted.filter(({ item }) => (!season || item.season === season) && (!level || item.level === level) && (!words.length || words.every(w => fold(`${playerOf(item.id)?.name ?? ''} ${seasonName(item.season)} ${item.id}`).includes(w))));
    return sort === 'bp' ? list : [...list].sort((a, b) => sort === 'rare' ? a.base - b.base : b.base - a.base);
  }, [info, query, season, level, sort]);
  useEffect(() => setShown(PAGE), [rows]);
  const rules = data?.rules, min = rules ? rules.minOvr : pack.minOvr ?? null, max = rules?.maxOvr ?? null, top = rules ? rules.top : pack.topPrice ?? null;
  const ovrName = rules?.ovrType === 'final' ? 'OVR sau nâng cấp' : 'OVR ở +1';
  return <>
    <dl className="pov-facts">
      <div><dt>Cầu thủ có thể ra</dt><dd>{count(info.cards)}</dd></div>
      <div><dt>Mùa thẻ</dt><dd>{seasons.length}</dd></div>
      <div><dt>Mức nâng cấp</dt><dd>{levels.length === 1 ? `+${levels[0][0]}` : `+${levels[0][0]} đến +${levels[levels.length - 1][0]}`}</dd></div>
      <div><dt>Giới hạn OVR</dt><dd>{min === null && max === null ? 'Không' : `${ovrName} ${min !== null && max !== null ? `${min}–${max}` : min !== null ? `từ ${min}` : `đến ${max}`}`}</dd></div>
      <div><dt>Giới hạn TOP</dt><dd>{top ? `TOP ${top} giá BP` : 'Không'}</dd></div>
      <div><dt>Bản tỷ lệ</dt><dd>{data ? `Phiên bản ${data.version}` : 'Tỷ lệ gốc'}</dd></div>
    </dl>
    <div className="pov-cols">
      <Table title="Tỷ lệ theo mức nâng cấp" rows={levels.map(([l, chance]) => ({ key: String(l), label: <GradeBadge level={l}/>, chance }))}/>
      {bands.length > 0 && <Table title={bands[0][0].startsWith('TOP') ? 'Tỷ lệ theo hạng TOP' : `Tỷ lệ theo ${ovrName}`} rows={[...bands.map(([b, chance]) => ({ key: b, label: b, chance })), ...(unbanded > 1e-9 ? [{ key: '-', label: 'Không chia nhóm', chance: unbanded }] : [])]}/>}
      <Table title="Tỷ lệ theo mùa thẻ" rows={seasons.map(([s, chance]) => ({ key: s, label: <>{(TIERS as readonly string[]).includes(s) && <SeasonBadge tier={s as Tier}/>}{seasonName(s)}</>, note: `${perSeason.get(s)!.size} cầu thủ`, chance }))}/>
    </div>
    <section className="pov-block pov-rules"><h3>Luật trùng thẻ và cam kết</h3><DupText dup={compiled.dup}/>
      <p>{compiled.dup.mode === 'GUARANTEED_UNIQUE' ? 'Gói cam kết không trùng như trên; không có lượt nào chắc chắn ra một cầu thủ cụ thể.' : 'Gói không có lượt cam kết ra cầu thủ, mùa hay cấp nào ngoài các tỷ lệ trên.'}</p></section>
    <section className="pov-block pov-players"><h3>Tỷ lệ từng cầu thủ</h3>
      <div className="pov-tools">
        <label className="pov-search"><Search size={15} aria-hidden="true"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm cầu thủ" aria-label="Tìm cầu thủ trong gói"/></label>
        {seasons.length > 1 && <select value={season} onChange={e => setSeason(e.target.value)} aria-label="Lọc theo mùa"><option value="">Mọi mùa</option>{seasons.map(([s]) => <option key={s} value={s}>{seasonName(s)}</option>)}</select>}
        {levels.length > 1 && <select value={level} onChange={e => setLevel(Number(e.target.value))} aria-label="Lọc theo cấp"><option value={0}>Mọi cấp</option>{levels.map(([l]) => <option key={l} value={l}>+{l}</option>)}</select>}
        <select value={sort} onChange={e => setSort(e.target.value as typeof sort)} aria-label="Sắp xếp"><option value="rare">Hiếm nhất trước</option><option value="easy">Dễ ra nhất trước</option><option value="bp">Giá BP cao trước</option></select>
      </div>
      {now && <p className="pov-note">"Gốc" là tỷ lệ đã công bố. "Hiện tại" là tỷ lệ của riêng bạn ở lượt mở kế tiếp, tính theo {count(data!.recent.length)} lượt mở gần nhất, và đổi sau mỗi lần mở{held ? '' : ' gói này'}.</p>}
      <div className="pov-table"><table><thead><tr><th>Cầu thủ</th><th>Cấp</th><th>OVR</th><th className="pov-bp">BP tham chiếu</th><th>{now ? 'Gốc' : 'Tỷ lệ'}</th>{now && <th>Hiện tại</th>}</tr></thead>
        <tbody>{rows.slice(0, shown).map(({ item, base }) => { const cur = now?.get(cardKey(item)); return <tr key={cardKey(item)}>
          <td>{(TIERS as readonly string[]).includes(item.season) && <SeasonBadge tier={item.season as Tier}/>}<b>{playerOf(item.id)?.name ?? `#${item.id}`}</b></td><td><GradeBadge level={item.level}/></td><td>{item.ovr}</td><td className="pov-bp">{item.bp ? bpText(item.bp) : '—'}</td>
          <td title={`${(base * 100).toPrecision(12)}%`}>{percent(base)}</td>{now && <td className={cur !== undefined && cur < base * .999 ? 'is-down' : ''}>{cur ? percent(cur) : 'Đã nhận'}</td>}</tr>; })}</tbody></table></div>
      {!rows.length && <p className="pov-empty">Không có cầu thủ nào khớp. Người không có trong danh sách này không ra từ gói.</p>}
      {rows.length > shown && <button type="button" className="secondary-button pov-more" onClick={() => setShown(n => n + 200)}>Xem thêm ({count(rows.length - shown)})</button>}
    </section>
  </>;
}

/** Bảng "Xem tỷ lệ" của người chơi. held: mở từ Kho vật phẩm nên hiện trước tỷ lệ của gói đang giữ. */
export default function PackOddsView({ pack, online, held = false, onClose }: { pack: Pack; online: boolean; held?: boolean; onClose: () => void }) {
  const base = usePackOdds(pack, online);
  // Gói nhận trước khi đổi tỷ lệ vẫn mở theo bản cũ: mỗi bản một lựa chọn. 'now' = gói nhận từ bây giờ.
  const lots = (base.data?.lots ?? []).filter(l => l.version !== base.data!.active);
  const [picked, setPicked] = useState<string | null>(null);
  const source = picked ?? (held && lots.length ? String(lots[0].version) : 'now');
  const wanted = source === 'now' || source === 'null' ? null : Number(source);
  return <div className="pov">
    <div className="modal-heading"><div><span className="pack-preview-kicker">Tỷ lệ mở thẻ</span><h2>{pack.name}</h2></div><button className="icon-button" onClick={onClose} aria-label="Đóng bảng tỷ lệ"><X/></button></div>
    <div className="pov-scroll" tabIndex={0} role="region" aria-label={`Tỷ lệ của ${pack.name}`}>
      {pack.choose ? <Choose pack={pack}/> : !isPackAvailable(pack) ? <p className="pov-empty">Gói chưa có cầu thủ.</p>
        : base.error ? <Failed text={base.error} retry={base.retry}/> : !base.data ? <p className="pov-empty" role="status">Đang tải tỷ lệ từ máy chủ…</p> : <>
          {lots.length > 0 && <div className="pov-lots" role="group" aria-label="Chọn bản tỷ lệ">
            {lots.map(l => <button key={String(l.version)} aria-pressed={source === String(l.version)} onClick={() => setPicked(String(l.version))}>{count(l.count)} gói nhận trước khi đổi tỷ lệ<small>{l.version === null ? 'Tỷ lệ gốc' : `Phiên bản ${l.version}`} · được mở trước</small></button>)}
            <button aria-pressed={source === 'now'} onClick={() => setPicked('now')}>Gói nhận từ bây giờ<small>{base.data.active === null ? 'Tỷ lệ gốc' : `Phiên bản ${base.data.active}`}{base.data.odds ? ` · từ ${when(base.data.odds.at)}` : ''}</small></button>
          </div>}
          {wanted !== null ? <Old key={source} pack={pack} online={online} version={wanted}/> : source === 'null' || !base.data.odds ? <Legacy pack={pack} held={held}/> : <Body pack={pack} compiled={base.data.odds.compiled} data={base.data.odds} held={held}/>}
        </>}
    </div>
  </div>;
}
const Failed = ({ text, retry }: { text: string; retry: () => void }) => <div className="pov-empty" role="alert"><p>Chưa tải được tỷ lệ: {text}</p><button type="button" className="secondary-button" onClick={retry}>Thử lại</button></div>;
function Legacy({ pack, held }: { pack: Pack; held: boolean }) {
  const compiled = useMemo(() => legacyCompiled(pack), [pack]);
  return <Body pack={pack} compiled={compiled} data={null} held={held}/>;
}
function Old({ pack, online, version }: { pack: Pack; online: boolean; version: number }) {
  const { data, error, retry } = usePackOdds(pack, online, version);
  if (error) return <Failed text={error} retry={retry}/>;
  if (!data?.odds) return <p className="pov-empty" role="status">Đang tải tỷ lệ từ máy chủ…</p>;
  return <Body pack={pack} compiled={data.odds.compiled} data={data.odds} held/>;
}
function Choose({ pack }: { pack: Pack }) {
  const size = draftSize(pack), level = (pack.levels ?? PACK_LEVELS)[1];
  return <section className="pov-block pov-rules"><h3>Gói chỉ định</h3>
    <p>Bạn tự chọn {size} cầu thủ trong {count(draftCandidates(pack).length)} cầu thủ của gói, rồi gói ra ngẫu nhiên 1 trong {size} người đó.</p>
    <p>Mỗi người bạn chọn có tỷ lệ bằng nhau: <b>{percent(1 / size)}</b>. Mỗi lượt mở độc lập nên có thể ra lại cùng một người.</p><p>Thẻ nhận được ở cấp <b>+{level}</b>.</p></section>;
}
