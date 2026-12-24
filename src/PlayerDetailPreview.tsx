import { useState } from 'react';
import PlayerDetail from './PlayerDetail';
import { asset } from './asset';
import { MAX_LEVEL, players } from './game';
import type { Card } from './game';

/** Isolated, DEV-only player sheet. Never reads or writes an account save. */
export default function PlayerDetailPreview() {
  const query = new URLSearchParams(location.search);
  const tier = query.get('tier') ?? 'uc';
  const player = players.find(p => p.id === Number(query.get('player'))) ?? players.find(p => p.tier === tier && p.name === 'L. Messi') ?? players.find(p => p.tier === tier)!;
  const card: Card = { uid: 'detail-preview', playerId: player.id, level: 1, received: 0 };
  const cards = query.has('empty') ? [] : [card, ...players.filter(p => p.tier === 'uc' && p.id !== player.id).slice(0, 5).map((p, i) => ({ uid: `compare-${p.id}`, playerId: p.id, level: i + 3, received: 0 }))];
  const [favorites, setFavorites] = useState<number[]>([]);
  const [closed, setClosed] = useState(false);
  return closed ? <button onClick={() => setClosed(false)}>Mở lại thông tin cầu thủ</button> : <div className="modal-backdrop pd-modal" role="dialog" aria-modal="true" aria-label="Thông tin cầu thủ">
    <div className="modal-panel"><PlayerDetail card={card} maxLevel={MAX_LEVEL} levelBadge={lv => asset(`/assets/levels-v2/lv-${lv}.webp`)} renderCard={() => null} onClose={() => setClosed(true)} favorites={favorites} onFavorite={id => setFavorites(current => current.includes(id) ? current.filter(n => n !== id) : [...current, id])} compareCards={cards}/></div>
  </div>;
}
