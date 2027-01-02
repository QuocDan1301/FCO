import { useState } from 'react';
import { createDuelPool } from './stat-duel-pool';
import { asset } from './asset';
import type { ReactNode } from 'react';
import type { Card } from './game';
import StatDuel from './StatDuel';
import type { DuelServer } from './stat-duel-run';

// Sân vận động 3D của màn mở thẻ (san-khau-rong-v1), cắt gần hơn và làm mờ như ảnh chụp sát đường biên.
const BG = '/assets/dau-tri-san-v2.webp';

// Banner trong bảng Sự kiện (người dùng 2027-01-02: "tạo lại banner cho đẹp hơn"): áp phích đối đầu — Messi BLUE LOCK và Ronaldo PHOENIX RISING
// hai bên bảng điện tử ghi Dứt điểm thật của hai thẻ ở +8 (160 – 156). Ảnh chụp từ thẻ thật của game; chữ và nút vẽ bằng HTML cho nét.
export function DuelBanner({onOpen}: {onOpen: () => void}) {
  return <button type="button" className="tfcduel-banner" onClick={onOpen} aria-label="Đấu trí chỉ số · bấm để chơi">
    <img src={asset('/assets/dau-tri-banner-v1.webp')} alt="" draggable={false}/>
    <strong>ĐẤU TRÍ CHỈ SỐ</strong>
    <span className="tfcduel-cta">VÀO NGAY</span>
    <span className="hb-dcss-shine" aria-hidden="true"/>
  </button>;
}

export default function StatDuelPage({onExit, renderCard, server}: {onExit: () => void; server?: DuelServer; renderCard: (card: Card) => ReactNode}) {
  const [pool] = useState(createDuelPool);
  return <StatDuel pool={pool} server={server} renderCard={p => renderCard({uid:`duel-${p.id}`,playerId:p.id,level:p.level,received:0})} logo={asset('/assets/tfc-vip-logo.webp')} stadium={asset(BG)} onExit={onExit}/>;
}

