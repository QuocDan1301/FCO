import { useEffect, useRef } from 'react';
import { Ban, X } from 'lucide-react';
import { SeasonBadge } from './badges';
import { getPlayer, seasons, type Tier } from './game';
import { LINEUP_NAMES } from './squad';
import { RANKED_WAGE_CAP, type RankedWeek, type WeeklyDraft, type weeklyLineup } from './ranked';

// Máy chủ trả tên mùa; đổi ngược sang mã mùa để vẽ huy hiệu. Mùa game chưa biết thì vẫn hiện chữ.
const TIER_OF = new Map(Object.entries(seasons).map(([tier, name]) => [name, tier as Tier]));

export function WeeklyBans({ rules }: { rules: RankedWeek }) {
  const next = new Date(rules.endsAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
  return <div className="rkd-bans">
    <strong><Ban size={16}/>{rules.bans.length} mùa bị cấm tuần này</strong>
    <ul>{rules.bans.map(season => { const tier = TIER_OF.get(season); return tier
      ? <li key={season} className="is-badge"><SeasonBadge tier={tier}/></li> : <li key={season}>{season}</li>; })}</ul>
    <small>Đổi lúc 0h thứ Hai, {next} (giờ VN)</small>
  </div>;
}

export default function WeeklyLineup({ rules, lineup, onDraft, onClose, onLineup }: {
  rules: RankedWeek; lineup: ReturnType<typeof weeklyLineup>;
  onDraft: (draft: WeeklyDraft) => void; onClose: () => void; onLineup: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const { index, slots, spots, team, options } = lineup;
  const loadSet = (i: number) => onDraft({ week: rules.week, index: i, slots: [] });
  const pick = (i: number, uid: string) => {
    const next = [...slots];
    next[i] = uid || null;
    onDraft({ week: rules.week, index, slots: next });
  };
  return <dialog className="rkd-editor" ref={dialog} onCancel={onClose} aria-labelledby="weekly-title">
    <header><h2 id="weekly-title">Đội hình GLXH 2.0</h2>
      <button type="button" className="icon-button" aria-label="Đóng" onClick={onClose}><X/></button></header>
    <WeeklyBans rules={rules}/>
    <div className="rkd-source">Lấy đội hình mẫu
      {LINEUP_NAMES.map((name, i) => <button type="button" key={name} aria-pressed={index === i} onClick={() => loadSet(i)}>{name}</button>)}
      <b>{team.formation} · {team.filled}/11</b>
    </div>
    <p>Chọn từ cầu thủ đã đăng ký. Thẻ bị cấm được bỏ khỏi bản sao. Đội hình thường vẫn giữ nguyên.</p>
    <div className="rkd-picks">
      {spots.map((spot, i) => <label key={i} className={!slots[i] ? 'is-empty' : undefined}>
        <b>{spot.label}</b>
        <select value={slots[i] ?? ''} onChange={e => pick(i, e.target.value)} aria-label={`Vị trí ${i + 1} · ${spot.label}`}>
          <option value="">Chọn cầu thủ</option>
          {options(i).map(({ card, value }) => {
            const player = getPlayer(card);
            return <option key={card.uid} value={card.uid}>{value} · {player.name} +{card.level} · {seasons[player.tier]} · {player.pos}</option>;
          })}
        </select>
      </label>)}
    </div>
    <footer><button type="button" className="secondary-button" onClick={onLineup}>Quản lý đội hình</button>
      {team.ready && <span className={team.overWage ? 'rkd-warn' : undefined}>Lương {team.wage}/{RANKED_WAGE_CAP}</span>}
      <button type="button" className="rkd-apply" onClick={onClose}>Xong</button></footer>
  </dialog>;
}
