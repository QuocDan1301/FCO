import { useState } from 'react';
import { PlayerCard } from './App';
import { players, seasons } from './game';
import { frameFor } from './card-geometry';
import type { Card, Tier } from './game';
import './card-calibration.css';

/** Only reachable via the DEV-only entry in main.tsx; no account/save writes. */
export default function CardCalibration() {
  const params = new URLSearchParams(window.location.search);
  const requestedSize = Number(params.get('size'));
  const [debug, setDebug] = useState(params.get('debug') !== '0'), [size, setSize] = useState([80,160,259].includes(requestedSize) ? requestedSize : 160), [motion, setMotion] = useState(params.get('motion') === '1');
  const [selected, setSelected] = useState(params.get('tier') ?? 'all');
  const tiers = Object.keys(seasons) as Tier[];
  return <main className={`card-calibration${motion ? '' : ' reduced-motion'}`}>
    <header><h1>Kiểm tra khung thẻ · {tiers.length} mùa</h1><p>Xanh dương: ô bố cục · Xanh lá: thân chuẩn · Hồng: vùng trang trí · Vàng: mốc tham chiếu thông tin.</p>
      <label>Kích thước <select value={size} onChange={e => setSize(Number(e.target.value))}>{[80,160,259].map(n => <option key={n} value={n}>{n}px</option>)}</select></label>
      <label><input type="checkbox" checked={debug} onChange={e => setDebug(e.target.checked)}/>Hiện mốc</label>
      <label><input type="checkbox" checked={motion} onChange={e => setMotion(e.target.checked)}/>Khung động</label>
      <label>Mùa <select value={selected} onChange={e => setSelected(e.target.value)}><option value="all">Tất cả</option>{tiers.map(t => <option key={t} value={t}>{seasons[t]}</option>)}</select></label>
    </header>
    <section className="calibration-grid" style={{ '--preview-width': `${size}px` } as React.CSSProperties}>
      {tiers.filter(t => selected === 'all' || t === selected).map(t => {
        const player = players.find(p => p.tier === t && p.id === Number(params.get('player')) && p.cardFace) ?? players.find(p => p.tier === t && p.cardFace);
        if (!player) return <article key={t}><h2>{seasons[t]}</h2><p>Không có ảnh thẻ</p></article>;
        const card: Card = { uid: `calibration-${player.id}`, playerId: player.id, level: Math.max(1, Math.min(13, Number(params.get('level')) || 8)), received: 0 };
        return <article key={t} data-calibration-tier={t}><h2>{seasons[t]}</h2><PlayerCard card={card} debug={debug}/><p>{player.name}</p><small>{frameFor(t).note}</small></article>;
      })}
    </section>
  </main>;
}
