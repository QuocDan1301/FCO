import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCard, players } from '../src/game.ts';
import type { Save } from '../src/game.ts';
import { initialSave } from './stocked-save.ts';
import { addToSquad, getLineups, membersOf, normalizeSquad, samePersonKey, setReserve, SQUAD_RULES_VERSION } from '../src/squad.ts';

// Người dùng 2026-12-21: "1 cầu thủ nhưng khác mùa cũng không thể vào chung 1 đội hình" — mỗi bộ đội hình chỉ một thẻ của mỗi người (tên + quốc tịch, thủ môn tách riêng).
const twoSeasons = () => {
  const seen = new Map<string, number>();
  for (const p of players) {
    const k = samePersonKey(p), prev = seen.get(k);
    if (prev !== undefined && players.find(q => q.id === prev)!.tier !== p.tier) return [prev, p.id] as const;
    if (prev === undefined) seen.set(k, p.id);
  }
  throw new Error('không tìm thấy cầu thủ có 2 mùa');
};
const fresh = (cards: ReturnType<typeof makeCard>[]): Save => { const b = initialSave(); return { ...b, cards: [...b.cards, ...cards], squad: [], lineups: undefined, squadRules: SQUAD_RULES_VERSION } as Save; };

test('Cùng cầu thủ khác mùa: thêm thẻ thứ hai vào cùng bộ bị chặn, bộ khác vẫn được', () => {
  const [a, b] = twoSeasons(), ca = makeCard(a), cb = makeCard(b);
  let state = addToSquad(fresh([ca, cb]), ca.uid);
  assert.throws(() => addToSquad(state, cb.uid), /khác mùa cũng không được/);
  state = { ...state, lineups: { ...getLineups(state), active: 1 } };
  state = addToSquad(state, cb.uid);
  assert.ok(membersOf(getLineups(state).sets[1]).includes(cb.uid), 'bộ B là đội riêng, nhận thẻ mùa khác');
});

test('Người khác nhau trùng tên (khác quốc tịch) vẫn vào chung được', () => {
  const byName = new Map<string, typeof players[number]>();
  const pair = players.flatMap(p => { const q = byName.get(p.name); if (q && q.nation !== p.nation && q.pos !== 'GK' && p.pos !== 'GK') return [[q, p] as const]; byName.set(p.name, p); return []; })[0];
  if (!pair) return;
  const ca = makeCard(pair[0].id), cb = makeCard(pair[1].id);
  const state = addToSquad(addToSquad(fresh([ca, cb]), ca.uid), cb.uid);
  assert.equal(membersOf(getLineups(state).sets[0]).length, 2);
});

test('Bản lưu cũ có 2 mùa của cùng cầu thủ trong 1 bộ: chuẩn hoá giữ 1 thẻ (ưu tiên người đá chính / thay thế), thẻ kia rời bộ', () => {
  const [a, b] = twoSeasons(), ca = makeCard(a), cb = makeCard(b);
  let state = addToSquad(fresh([ca, cb]), ca.uid);
  state = setReserve(state, 0, ca.uid, false);   // ca lên Thay thế
  const set = getLineups(state).sets[0];
  const dirty = { ...state, squad: [ca.uid, cb.uid], squadRules: 3, lineups: { ...getLineups(state), sets: getLineups(state).sets.map((s, i) => i === 0 ? { ...set, reserve: [cb.uid] } : s) } } as Save;
  const fixed = normalizeSquad(dirty), team = membersOf(getLineups(fixed).sets[0]);
  assert.ok(team.includes(ca.uid) && !team.includes(cb.uid));
  assert.ok(fixed.cards.some(c => c.uid === cb.uid), 'thẻ vẫn còn trong kho');
  assert.equal(fixed.squadRules, SQUAD_RULES_VERSION);
  assert.equal(normalizeSquad(fixed), fixed);
});
