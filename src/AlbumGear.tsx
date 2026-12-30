import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { Plus } from 'lucide-react';
import { getPlayer } from './game';
import type { Card, Save } from './game';
import { LINEUP_NAMES, getLineups, lineupSlots, lineupTeamColor, playerClubs, squadCards } from './squad';
import { faceOf } from './portraits';
import { fitNames, fits, gearBonus, isPersonal, ovrText } from './album-gear';
import type { AlbumGear as Gear } from './album-gear';
import { allCards, cardMap, countOf } from './album';
import type { AlbumCard, AlbumState, GearSpot } from './album';
import AlbumCardView from './AlbumCardView';

// Gắn lá bài cho cầu thủ / đội hình (người dùng 2026-12-30): sân bên trái chọn chỗ gắn, danh sách lá hợp bên phải.
// Mỗi cầu thủ đá chính một lá riêng, mỗi đội hình một lá chung; gắn không mất lá, một lá chỉ ở một chỗ.
// want: lá vừa bấm Gắn thẻ ở bảng xem lá → chọn sẵn cầu thủ hợp (hoặc báo cầu thủ đó chưa đá chính).
type Props = { want?: AlbumCard | null; state: AlbumState; gear: Gear | undefined; save: Save; busy: boolean; onAttach: (card: number, to: GearSpot) => void; onDetach: (card: number) => void };

const Pitch = () => <svg className="al-pitch-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
  <path vectorEffect="non-scaling-stroke" d="M1 1h98v98H1zM1 50h98M28 1v15h44V1M28 99V84h44v15M40 1v5h20V1M40 99v-5h20v5"/><ellipse vectorEffect="non-scaling-stroke" cx="50" cy="50" rx="11" ry="13"/>
</svg>;

export default function AlbumGear({ want, state, gear, save, busy, onAttach, onDetach }: Props) {
  const lineups = getLineups(save), [set, setSet] = useState(lineups.active);
  const lineup = lineups.sets[set], slots = lineupSlots(lineup), byUid = new Map(squadCards(save).map(c => [c.uid, c]));
  const starters = lineup.slots.map(uid => uid ? byUid.get(uid) ?? null : null), here = starters.filter((c): c is Card => !!c);
  const map = useMemo(() => cardMap(state), [state]), usable = useMemo(() => allCards(state).filter(c => c.fit?.length).sort((a, b) => b.rarity - a.rarity || a.id - b.id), [state]);
  const wanted = want && isPersonal(want.fit) ? here.find(c => fits(want.fit, getPlayer(c), [])) : undefined;
  const [spot, choose] = useState<string | null>(wanted?.uid ?? null), [hint, setHint] = useState(want && isPersonal(want.fit) && !wanted ? `${fitNames(want.fit!).join(', ')} chưa đá chính ở đội hình này. Đưa cầu thủ vào sân rồi quay lại gắn lá.` : '');
  const setSpot = (uid: string | null) => { choose(uid); setHint(''); };
  const on = gear?.on ?? [], rate = (c: AlbumCard) => state.rules.gear?.ovr[c.rarity - 1] ?? 0, max = state.rules.gear?.max ?? 0;
  const plus = (c: Card) => { const p = getPlayer(c); return gearBonus(gear, set, c.uid, p, playerClubs(p)); };
  const colors = new Map(lineupTeamColor({ ...save, lineups: { ...lineups, active: set }, gear } as Save, lineup).players.map(r => [r.playerId, r]));
  const total = here.reduce((n, c) => n + plus(c), 0);
  const picked = here.find(c => c.uid === spot) ?? null, who = picked && getPlayer(picked);
  const target: GearSpot = picked ? { uid: picked.uid } : { set };
  const current = on.find(g => picked ? g.uid === picked.uid : g.set === set);
  const good = (c: AlbumCard) => who ? isPersonal(c.fit) && fits(c.fit, who, []) : !isPersonal(c.fit) && members(c) > 0;
  const members = (c: AlbumCard) => here.filter(k => { const p = getPlayer(k); return fits(c.fit, p, playerClubs(p)); }).length;
  const list = usable.filter(good).sort((a, b) => who ? 0 : rate(b) * members(b) - rate(a) * members(a));
  const mine = list.filter(c => countOf(state, c.id) > 0), missing = list.filter(c => !countOf(state, c.id) && !c.hidden);
  // Lá đang gắn ở chỗ khác: báo trước để người chơi biết là sẽ chuyển.
  const place = (id: number) => { const g = on.find(x => x.card === id); if (!g || g === current) return ''; if (g.set !== undefined) return `Đang ở đội ${LINEUP_NAMES[g.set]}`; const c = save.cards.find(x => x.uid === g.uid); return c ? `Đang ở thẻ +${c.level}` : ''; };
  const general = on.find(g => g.set === set), generalCard = general && map.get(general.card);

  return <div className="al-gear">
    <section className="al-field" aria-label={`Đội hình ${LINEUP_NAMES[set]}`}>
      <header>
        <div className="al-seg" role="tablist" aria-label="Chọn đội hình">{LINEUP_NAMES.map((name, i) => <button key={name} type="button" role="tab" aria-selected={i === set} onClick={() => { setSet(i); setSpot(null); }}>{name}</button>)}</div>
        <button type="button" className="al-team" aria-pressed={!picked} onClick={() => setSpot(null)}>
          {generalCard ? <AlbumCardView card={generalCard}/> : <i><Plus size={20} aria-hidden="true"/></i>}
          <span>Lá chung<b>{generalCard ? `${ovrText(rate(generalCard))} × ${members(generalCard)}` : 'Chưa gắn'}</b></span>
        </button>
        <p>OVR đội <b>{ovrText(total / 11)}</b></p>
      </header>
      <div className="al-turf"><Pitch/>
        {slots.map((slot, i) => {
          const c = starters[i], style = { left: `${slot.x}%`, top: `${5 + slot.y * .84}%` } as CSSProperties;
          if (!c) return <span key={i} className="al-man is-empty" style={style}>{slot.label}</span>;
          const p = getPlayer(c), g = on.find(x => x.uid === c.uid), card = g && map.get(g.card), bonus = plus(c), can = usable.some(k => isPersonal(k.fit) && countOf(state, k.id) > 0 && fits(k.fit, p, []));
          return <button key={i} type="button" className="al-man" style={style} aria-pressed={picked === c} onClick={() => setSpot(c.uid)} aria-label={`${p.name}, OVR ${colors.get(c.uid)?.finalOvr}${bonus ? `, lá bài ${ovrText(bonus)}` : ''}${card ? `, đang gắn ${card.name}` : ''}`}>
            <span className="al-man-top"><span className={`al-man-face${faceOf(p).portrait ? ' is-portrait' : ''}`}><img src={faceOf(p).src} alt="" draggable={false}/></span>
              {card ? <AlbumCardView card={card}/> : can && <i className="al-man-free"><Plus size={14} aria-hidden="true"/></i>}</span>
            <span className="al-man-name">{p.name}</span>
            <span className="al-man-ovr">{colors.get(c.uid)?.finalOvr}{bonus > 0 && <b>{ovrText(bonus)}</b>}</span>
          </button>;
        })}
      </div>
    </section>
    <aside className="al-fits" aria-live="polite">
      <header><h2>{who ? who.name : `Lá chung của đội ${LINEUP_NAMES[set]}`}</h2>
        <p>{who ? 'Lá mang tên cầu thủ này. Mỗi cầu thủ gắn một lá.' : 'Lá về CLB, đội tuyển, sân đấu hoặc huấn luyện viên. Chỉ cầu thủ thuộc đội trên lá được cộng.'} Tối đa {ovrText(max)} OVR mỗi cầu thủ.</p></header>
      <div className="al-fits-list">
        {hint && <p className="al-fits-hint" role="status">{hint}</p>}
        {mine.length ? <ul>{mine.map(c => { const used = current?.card === c.id, where = place(c.id); return <li key={c.id} className={used ? 'is-on' : ''}>
          <button type="button" disabled={busy} onClick={() => used ? onDetach(c.id) : onAttach(c.id, target)} aria-label={`${used ? 'Tháo' : 'Gắn'} ${c.name}, ${ovrText(rate(c))} OVR${where ? `, ${where}` : ''}`}>
            <AlbumCardView card={c}/>
            <span className="al-fit-text"><b>{ovrText(rate(c))} OVR</b><span>{who ? c.name : `${members(c)} cầu thủ ${fitNames(c.fit!).slice(0, 2).join(', ')}`}</span>{where && <small>{where}</small>}</span>
            <em>{used ? 'Tháo' : where ? 'Chuyển' : 'Gắn'}</em></button></li>; })}</ul>
          : <p className="al-empty">{!here.length ? 'Đội hình này chưa có ai đá chính.' : who ? missing.length ? `Bạn chưa có lá nào của ${who.name}.` : `Bộ sưu tập chưa có lá nào về ${who.name}.` : 'Bạn chưa có lá chung nào hợp với đội này.'}</p>}
        {!!missing.length && <><h3>Chưa có trong sổ</h3><ul className="is-missing">{missing.slice(0, 12).map(c => <li key={c.id}><AlbumCardView card={c} className="is-missing"/><span>{ovrText(rate(c))}</span></li>)}</ul></>}
      </div>
    </aside>
  </div>;
}
