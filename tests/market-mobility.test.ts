import test from 'node:test';
import assert from 'node:assert/strict';
import { players, getPlayer, ovr } from '../src/game';
import { playerStats } from '../src/player-stats';
import { marketMobility, compareMobilityValues } from '../src/market-mobility';

test('market speed and acceleration agree with player details for outfield players and goalkeepers at each enhancement', () => {
  for(const player of [players.find(p=>p.pos==='ST')!,players.find(p=>p.pos==='GK')!]) for(const level of [1,5,8,13]) {
    const card={playerId:player.id,level};
    const detail=playerStats(getPlayer(card),ovr(card)), shown=marketMobility(card);
    assert.equal(shown.speed,detail.find(s=>s.name==='Tốc độ')!.value);
    assert.equal(shown.acceleration,detail.find(s=>s.name==='Tăng tốc')!.value);
  }
});

test('mobility follows the selected enhancement, including duplicate versions of a player', () => {
  const player=players.find(p=>p.pos==='ST')!;
  const base=marketMobility({playerId:player.id,level:1}), upgraded=marketMobility({playerId:player.id,level:8});
  assert.ok(upgraded.speed!>base.speed!);
  assert.ok(upgraded.acceleration!>base.acceleration!);
  assert.deepEqual(marketMobility({playerId:player.id,level:1}),base);
});

test('numeric sorting supports both directions and puts missing attributes last', () => {
  const input=[133,null,99,135,135];
  assert.deepEqual([...input].sort((a,b)=>compareMobilityValues(a,b,true)),[135,135,133,99,null]);
  assert.deepEqual([...input].sort((a,b)=>compareMobilityValues(a,b,false)),[99,133,135,135,null]);
});
