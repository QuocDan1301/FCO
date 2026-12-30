import { useMemo } from 'react';
import App from './App';
import { initialSave, players } from './game';
import type { Save } from './game';
import { isCustomCard } from './custom-cards';

/** DEV-only: the actual game shell with an isolated in-memory save and no account. */
export default function GameLayoutPreview() {
  const storage = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const empty = params.has('empty');
    const tier = params.get('tier') ?? 'eternal';
    const requestedPlayer = Number(params.get('player'));
    const pool = players.filter(p => p.tier === tier && !isCustomCard(p.id)).sort((a,b) => Number(b.id === requestedPlayer) - Number(a.id === requestedPlayer)).slice(0,42);
    const cards = pool.slice(0,empty ? 1 : 42).map((p,i) => ({ uid:`layout-${p.id}`, playerId:p.id, level:6+i%4, received:0 }));
    const squad = empty ? [] : cards.slice(0,15).map(c => c.uid);
    const save: Save = { ...initialSave(), balance:3039000000, fc:12500, tfc:250, stp:30, reduced:true, sound:false, cards, squad,
      lineups:{active:0,sets:[{formation:'4-3-3',slots:Array.from({length:11},(_,i)=>squad[i] ?? null),subs:squad.slice(11)}, {formation:'4-3-3',slots:Array(11).fill(null)}, {formation:'4-3-3',slots:Array(11).fill(null)}]} };
    const values = new Map<string,string>([['fco-layout-preview',JSON.stringify(save)]]);
    return { getItem:(key:string)=>values.get(key) ?? null, setItem:(key:string,value:string)=>{values.set(key,value);} };
  },[]);
  return <App storage={storage} storageKey="fco-layout-preview" accountName="HLV" online={false}/>;
}
