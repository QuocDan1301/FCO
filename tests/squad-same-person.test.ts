import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPlayer, makeCard, players } from '../src/game.ts';
import type { Save } from '../src/game.ts';
import { initialSave } from './stocked-save.ts';
import { CUSTOM_CARD_IDS } from '../src/custom-cards.ts';
import { addToSquad, getLineups, membersOf, normalizeSquad, placeCard, samePerson, samePersonKey, setReserve, SQUAD_RULES_VERSION, swapPositions } from '../src/squad.ts';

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

// Người dùng 2026-12-25: "Các thẻ giống nhau có thể vào chung dự bị được nhưng không thể lên thay thế hay đội chính".
const CLASH = /chỉ để ở Dự bị được/;
test('Thẻ trùng cầu thủ: vào chung Dự bị được, không lên chung Thay thế / đội chính', () => {
  const [a, b] = twoSeasons(), ca = makeCard(a), cb = makeCard(b), copy = makeCard(a);
  let state = fresh([ca, cb, copy]);
  for (const c of [ca, cb, copy]) state = addToSquad(state, c.uid);
  assert.deepEqual(getLineups(state).sets[0].reserve, [ca.uid, cb.uid, copy.uid]);
  const slot = getPlayer(ca).pos === 'GK' ? 0 : 5, other = slot + 1;
  state = setReserve(state, 0, ca.uid, false);                                           // ca lên Thay thế
  for (const dup of [cb, copy]) {
    assert.throws(() => setReserve(state, 0, dup.uid, false), CLASH);
    assert.throws(() => placeCard(state, 0, slot, dup.uid), CLASH, 'ca ở Thay thế thì thẻ trùng không ra sân');
  }
  state = placeCard(state, 0, slot, ca.uid);                                             // ca đá chính
  for (const dup of [cb, copy]) { assert.throws(() => setReserve(state, 0, dup.uid, false), CLASH); assert.throws(() => placeCard(state, 0, other, dup.uid), CLASH); }
  // Đổi đúng thẻ trùng đang đứng ô: hai thẻ hoán chỗ, thẻ cũ xuống Dự bị.
  for (const swapped of [placeCard(state, 0, slot, cb.uid), swapPositions(state, 0, ca.uid, cb.uid)]) {
    const set = getLineups(swapped).sets[0];
    assert.equal(set.slots[slot], cb.uid); assert.ok(set.reserve!.includes(ca.uid)); assert.ok(!set.subs?.includes(ca.uid));
  }
});
test('Hoán đổi với cầu thủ khác không lách được luật trùng', () => {
  const [a, b] = twoSeasons(), ca = makeCard(a), cb = makeCard(b), x = makeCard(players.find(p => p.pos === 'CM' && samePersonKey(p) !== samePersonKey(getPlayer(ca)))!.id);
  let state = fresh([ca, cb, x]);
  for (const c of [ca, cb, x]) state = addToSquad(state, c.uid);
  state = setReserve(setReserve(state, 0, ca.uid, false), 0, x.uid, false);
  assert.throws(() => swapPositions(state, 0, x.uid, cb.uid), CLASH);
});

test('Người khác nhau trùng tên (khác quốc tịch) vẫn vào chung được', () => {
  const byName = new Map<string, typeof players[number]>();
  const pair = players.flatMap(p => { const q = byName.get(p.name); if (q && q.nation !== p.nation && q.pos !== 'GK' && p.pos !== 'GK') return [[q, p] as const]; byName.set(p.name, p); return []; })[0];
  if (!pair) return;
  const ca = makeCard(pair[0].id), cb = makeCard(pair[1].id);
  const state = addToSquad(addToSquad(fresh([ca, cb]), ca.uid), cb.uid);
  assert.equal(membersOf(getLineups(state).sets[0]).length, 2);
});

test('Bản lưu cũ có 2 mùa của cùng cầu thủ trong 1 bộ: chuẩn hoá giữ 1 thẻ ở đội 18 người, thẻ kia ở Dự bị', () => {
  const [a, b] = twoSeasons(), ca = makeCard(a), cb = makeCard(b);
  let state = addToSquad(fresh([ca, cb]), ca.uid);
  state = setReserve(state, 0, ca.uid, false);   // ca lên Thay thế
  const set = getLineups(state).sets[0], sub = set.subs ?? [];
  const dirty = { ...state, squad: [ca.uid, cb.uid], squadRules: 3, lineups: { ...getLineups(state), sets: getLineups(state).sets.map((s, i) => i === 0 ? { ...set, subs: [...sub, cb.uid] } : s) } } as Save;
  const fixed = normalizeSquad(dirty), team = getLineups(fixed).sets[0];
  assert.deepEqual([team.subs, team.reserve], [[ca.uid], [cb.uid]]);
  assert.ok(fixed.cards.some(c => c.uid === cb.uid), 'thẻ vẫn còn trong kho');
  assert.equal(fixed.squadRules, SQUAD_RULES_VERSION);
  assert.equal(normalizeSquad(fixed), fixed);
});

// Người dùng 2026-12-25: "Các thẻ đặc biệt có thể vào chung 1 đội".
test('Thẻ đặc biệt trùng tên vào chung một đội được; cùng một thẻ hoặc thẻ thường cùng cầu thủ vẫn bị chặn', () => {
  const bao = players.filter(p => CUSTOM_CARD_IDS.has(p.id) && p.name === 'Bao Bao' && p.pos !== 'GK');
  assert.ok(bao.length >= 5);
  const cards = bao.map(p => makeCard(p.id)), copy = makeCard(bao[0].id);
  let state = fresh([...cards, copy]);
  for (const c of [...cards, copy]) state = addToSquad(state, c.uid);
  cards.slice(0, 5).forEach((c, i) => { state = placeCard(state, 0, i + 1, c.uid); });
  assert.equal(getLineups(state).sets[0].slots.filter(Boolean).length, 5, 'năm thẻ Bao Bao đá chính cùng lúc');
  assert.throws(() => placeCard(state, 0, 8, copy.uid), CLASH);
  // Tải lại bản lưu (chuẩn hoá) không làm rơi thẻ đặc biệt trùng tên.
  assert.equal(membersOf(getLineups(normalizeSquad({ ...state, squadRules: 3 } as Save)).sets[0]).length, cards.length + 1);
  const pair = players.flatMap(p => CUSTOM_CARD_IDS.has(p.id) ? players.filter(q => !CUSTOM_CARD_IDS.has(q.id) && samePersonKey(p) === samePersonKey(q)).slice(0, 1).map(q => [p, q] as const) : [])[0];
  assert.ok(pair, 'có thẻ riêng của cầu thủ thật'); assert.ok(samePerson(pair[0], pair[1]));
});
