import { useState } from 'react';
import TransferMarket from './TransferMarket';
import { PlayerCard } from './App';
import { asset } from './asset';
import { initialSave, players } from './game';

// Development-only preview: no account, RPC, real trade, or saved progress.
export default function MarketColumnPreview() {
  const query = new URLSearchParams(location.search);
  const amount = Number(query.get('balance'));
  const limited = query.has('balance') && Number.isFinite(amount) && amount >= 0;
  const [save] = useState(() => ({ ...initialSave(), balance: limited ? amount : 1000000000000, cards: players.slice(0,10).map(p => ({ uid: `preview-${p.id}`, playerId:p.id, level:1, received:0 })) }));
  return <div className="main-content" style={{ position:'fixed', inset:0, zIndex:10000, height:'100dvh', background:'#12141a' }}>
    <TransferMarket save={save} free={!limited} onTrade={() => {}} onHistory={() => {}} onOpenPacks={() => {}} renderCard={card => <PlayerCard card={card}/>} levelBadge={n => asset(`/assets/levels-v2/lv-${n}.webp`)}/>
  </div>;
}
