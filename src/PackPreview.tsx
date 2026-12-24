import { useMemo, useState } from 'react';
import { ovrStyle } from './ovr-color';
import { ChevronDown, ChevronUp, Percent, ShoppingBag, X, Zap } from 'lucide-react';
import { money, ovr, packOdds } from './game';
import type { Card, Pack } from './game';
import { marketQuote } from './market';
import { GradeBadge, PositionBadge } from './badges';
import { CardFaceImage } from './CardGeometry';
import { usePackOdds } from './PackOddsView';
import { describe } from './pack-odds/engine';
import type { Compiled } from './pack-odds/engine';
import { playerOf } from './pack-odds/cards';
import { MODE_HINTS } from './pack-odds/format';

// onPlayer: bấm một cầu thủ để xem Thông tin cầu thủ (thẻ ở cấp thấp nhất gói ra; thẻ xem thử, không thuộc kho).
type Props = { pack: Pack; count: number; free: boolean; balance: number; onBuy: () => void; onOpenNow: () => void; onClose: () => void; onPlayer?: (card: Card) => void; online?: boolean; onOdds?: () => void };

const TOP = 10;
// Tỷ lệ (0–1) ra phần trăm: từ 1% trở lên 1 chữ số thập phân, nhỏ hơn giữ 2 chữ số có nghĩa (0,00032%).
// Tạo bộ định dạng một lần (mỗi dòng tỉ lệ đều gọi percent).
const bigPercent = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }), smallPercent = new Intl.NumberFormat('vi-VN', { maximumSignificantDigits: 2 });
const percent = (chance: number) => {
  const value = chance * 100;
  return `${(value >= 1 ? bigPercent : smallPercent).format(value)}%`;
};

// Gói có cấu hình trên máy chủ (Quản lý tỷ lệ mở thẻ): gộp về từng cầu thủ, kèm cấp thấp nhất người đó ra được.
function configuredOdds(compiled: Compiled) {
  const players = new Map<number, { chance: number; level: number }>(), info = describe(compiled);
  for (const { item, base } of info.rows) { const p = players.get(item.id); if (p) { p.chance += base; p.level = Math.min(p.level, item.level); } else players.set(item.id, { chance: base, level: item.level }); }
  return { pool: [...players].flatMap(([id, p]) => { const player = playerOf(id); return player ? [{ player, ...p }] : []; }), levels: [...info.levels].sort((a, b) => a[0] - b[0]).map(([level, chance]) => ({ level, chance })) };
}

// Xem trước gói ở Shop: tỷ lệ công bố theo packOdds (OVR cao / giá +1 đắt thì hiếm hơn), tỷ lệ cấp cộng và 10 cầu thủ OVR (+1) cao nhất.
export default function PackPreview({ pack, count, free, balance, onBuy, onOpenNow, onClose, onPlayer, online = false, onOdds }: Props) {
  const [all, setAll] = useState(false);
  const server = usePackOdds(pack, online), config = server.data?.odds ?? null;
  const { pool, levels } = useMemo(() => { if (config) return configuredOdds(config.compiled); const legacy = packOdds(pack); return { ...legacy, pool: legacy.pool.map(row => ({ ...row, level: legacy.levels[0].level })) }; }, [pack, config]);
  // OVR / giá hiện ở cấp thấp nhất gói có thể ra: gói cấp cố định (26TS +5) đúng cấp đó, gói +6~+8 theo +6, gói (ALL) theo +1.
  const shownLevel = levels[0].level;
  const rows = pool.map(({ player, chance, level }) => { const card = { playerId: player.id, level }; return { player, chance, level, value: ovr(card), price: marketQuote(card).price }; });
  const sorted = [...rows].sort((a, b) => b.value - a.value || (b.price ?? 0) - (a.price ?? 0) || a.player.name.localeCompare(b.player.name));
  const top = all ? sorted : sorted.slice(0, TOP);
  const open = (playerId: number, level: number) => onPlayer?.({ uid: `preview-${pack.id}-${playerId}`, playerId, level, received: 0 });
  const low = config ? Math.min(...rows.map(r => Number(r.value))) : 0, high = config ? Math.max(...rows.map(r => Number(r.value))) : 0;
  const likeliest = rows.reduce((best, row) => row.chance > best.chance ? row : best, rows[0]);
  const cost = count * pack.price, affordable = free || balance >= cost, single = levels.length === 1;
  return <div className="pack-preview" data-pack={pack.id} data-tone={pack.tone ?? pack.id}>
    <div className="modal-heading"><div><span className="pack-preview-kicker">Xem trước gói</span><h2>{pack.name}</h2></div><button className="icon-button" onClick={onClose} aria-label="Đóng xem trước gói"><X/></button></div>
    {server.error ? <p className="pack-preview-sub" role="alert"><span>Chưa tải được tỷ lệ: {server.error}</span><button type="button" className="secondary-button" onClick={server.retry}>Thử lại</button></p> : !server.data ? <p className="pack-preview-sub" role="status"><span>Đang tải tỷ lệ…</span></p> : <>
    <p className="pack-preview-sub"><span><b>{rows.length}</b> cầu thủ</span><span>OVR <b>{config ? low === high ? low : `${low}–${high}` : pack.range}</b></span>{single && <span>Thẻ <b>+{levels[0].level}</b></span>}{likeliest && <span>Dễ ra nhất <b>{likeliest.player.name} {percent(likeliest.chance)}</b></span>}</p>
    {/* Gói chỉ ra một cấp (gói ALL ra +1) thì không cần dòng tỷ lệ cấp. */}
    {!single && <div className="pack-preview-levels" aria-label="Tỷ lệ cấp thẻ">{levels.map(({ level, chance }) => <span key={level}><GradeBadge level={level}/><b>{percent(chance)}</b></span>)}</div>}
    <h3 className="pack-preview-title">{all ? `Tất cả ${rows.length} cầu thủ` : `Top ${top.length} OVR cao nhất`}{onPlayer && <small> · bấm cầu thủ để xem thông tin</small>}</h3>
    <ol className={`pack-preview-list${all ? ' is-all' : ''}`}>{top.map(({ player, value, price, chance, level }, index) => <li key={player.id}
      {...(onPlayer ? { className: 'is-link', role: 'button', tabIndex: 0, title: `Xem thông tin ${player.name}`, onClick: () => open(player.id, level), onKeyDown: (e: { key: string; preventDefault: () => void }) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(player.id, level); } } } : {})}>
      <span className="pack-preview-rank">{index + 1}</span>
      <CardFaceImage player={player}/>
      <PositionBadge pos={player.pos}/>
      <b className="pack-preview-name">{player.name}</b>
      <strong className="pack-preview-ovr" style={ovrStyle(Number(value))} aria-label={`OVR ${value}`}>{value}</strong>
      <span className="pack-preview-chance" aria-label={`Tỷ lệ ${percent(chance)}`}>{percent(chance)}</span>
      <span className="pack-preview-price">{price === null ? '—' : `${money(price)} BP`}</span>
    </li>)}</ol>
    {rows.length > TOP && <button type="button" className="secondary-button pack-preview-more" onClick={() => setAll(v => !v)}>{all ? <><ChevronUp size={16}/>Thu gọn</> : <><ChevronDown size={16}/>Xem tất cả {rows.length} cầu thủ</>}</button>}
    <p className="fine-print">{config ? `Mỗi gói ra 1 thẻ. ${MODE_HINTS[config.compiled.dup.mode]}` : single ? `Mỗi gói ra 1 thẻ +${levels[0].level}. Cầu thủ OVR càng cao so với mức thấp nhất của gói và giá +1 càng đắt thì càng hiếm.` : `Mỗi gói ra 1 thẻ. Cầu thủ OVR càng cao so với mức thấp nhất của gói và giá +1 càng đắt thì càng hiếm; cấp cộng rút riêng, mỗi cấp hiếm hơn cấp trước khoảng ${(levels[0].chance / levels[1].chance).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} lần. Tỷ lệ cầu thủ tính cho mọi cấp.`} Giá là giá thẻ {config && !single ? 'ở cấp thấp nhất cầu thủ đó ra được' : `+${shownLevel}`} ở TTCN. Đây là tỷ lệ của trò chơi giả lập, không phải tỷ lệ chính thức của FC Online.</p>
    </>}
    {onOdds && <button type="button" className="secondary-button pack-preview-more" onClick={onOdds}><Percent size={15}/>Xem tỷ lệ</button>}
    <div className="shop-actions pack-preview-actions">
      <button className="shop-buy" disabled={!affordable} onClick={onBuy}><ShoppingBag size={17}/>Mua {count} gói · {money(cost)} FC</button>
      <button className="shop-open-now" disabled={!affordable} onClick={onOpenNow} aria-label={`Mua và mở ngay ${count} ${pack.name}`}><Zap size={16}/>Mở ngay</button>
    </div>
  </div>;
}
