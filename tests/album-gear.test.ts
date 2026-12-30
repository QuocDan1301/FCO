import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { players } from '../src/game';
import type { Save } from '../src/game';
import { fitNames, fits, gearBonus, isPersonal, ovrText } from '../src/album-gear';
import type { AlbumGear } from '../src/album-gear';
import { getLineups, lineupSummary, playerClubs, teamColorBonuses, teamColorDetails, XI } from '../src/squad';
import { rankedTeam } from '../src/ranked';
import { needsUpload } from '../src/cloud-save';
import catalog from '../src/album-catalog.generated.json';
import fitData from '../src/album-fit.generated.json';

// Gắn lá bài Sổ sưu tầm để tăng OVR (người dùng 2026-12-30), máy chủ: 202612300006_fco_album_gear.sql.
const FIT = fitData as Record<string, string[]>, CR = 'p:Cristiano Ronaldo|Bồ Đào Nha';
const of = (name: string) => players.find(p => p.name === name)!;
const cr = of('Cristiano Ronaldo'), brazil = players.find(p => p.name === 'Ronaldo' && p.nation === 'Brazil')!;
const gear = (...on: AlbumGear['on']): AlbumGear => ({ max: 5, ovr: [.5, 1, 1.5, 2, 2.5, 3], on });
const card = (n: number, ovr: number, fit: string[], to: { uid?: string; set?: number }) => ({ card: n, name: 'Lá ' + n, ovr, fit, ...to });

test('mỗi lá chỉ gồm thẻ riêng hoặc thẻ chung; không ghi gì về lá Secret', () => {
  const secret = new Set(catalog.filter(t => t.secret).flatMap(t => t.cards.map(c => String(c.id)))), all = new Set(catalog.flatMap(t => t.cards.map(c => String(c.id))));
  const who = new Set(players.map(p => `p:${p.name}|${p.nation ?? ''}`)), clubs = new Set(players.flatMap(p => playerClubs(p))), nations = new Set(players.map(p => p.nation));
  for (const [id, fit] of Object.entries(FIT)) {
    assert.ok(all.has(id) && !secret.has(id), id);
    assert.ok(fit.length && fit.every(t => isPersonal([t]) === isPersonal(fit)), id);
    for (const t of fit) assert.ok(t.startsWith('p:') ? who.has(t) : t.startsWith('c:') ? clubs.has(t.slice(2)) : nations.has(t.slice(2)), `${id} ${t}`);
  }
  assert.ok(Object.keys(FIT).length >= 400);
});

test('bảng trong migration khớp bảng của game', () => {
  const sql = readFileSync('supabase/migrations/202612300006_fco_album_gear.sql', 'utf8');
  assert.deepEqual(JSON.parse(sql.split('$fit$')[1]), FIT);
});

test('gắn đúng người, đúng đội', () => {
  assert.ok(fits([CR], cr, []) && !fits([CR], brazil, []));
  assert.ok(fits(['c:Madrid'], cr, playerClubs(cr)) && !fits(['c:Arsenal'], cr, playerClubs(cr)) && fits(['n:Bồ Đào Nha'], cr, []));
  assert.ok(!fits(null, cr, []) && !fits(['n:'], { name: 'X' }, []));
  assert.deepEqual(fitNames(['c:Madrid', 'c:Juventus', 'c:Torino', 'n:Ý']), ['Real Madrid', 'Juventus', 'tuyển Ý']);
  assert.equal(ovrText(1.5), '+1,5');
});

test('một riêng + một chung, cộng dồn tối đa 5', () => {
  const own = card(1, 3, [CR], { uid: 'a' }), team = card(2, 2.5, ['c:Madrid'], { set: 0 }), clubs = playerClubs(cr);
  assert.equal(gearBonus(gear(own), 0, 'a', cr, clubs), 3);
  assert.equal(gearBonus(gear(own, team), 0, 'a', cr, clubs), 5);
  assert.equal(gearBonus(gear(own, team), 1, 'a', cr, clubs), 3, 'lá chung chỉ cho đội hình đã gắn');
  assert.equal(gearBonus(gear(own, team), 0, 'b', brazil, playerClubs(brazil)), 2.5, 'lá riêng không sang người khác');
  assert.equal(gearBonus(undefined, 0, 'a', cr, clubs), 0);
});

test('OVR đội hình: từng người làm tròn, OVR đội tính phần lẻ, dự bị không được cộng', () => {
  const pool = [cr, ...players.filter(p => p.pos !== 'GK' && p.name !== cr.name && !playerClubs(p).includes('Arsenal')).slice(0, 9), players.find(p => p.pos === 'GK')!, players.find(p => p.name !== cr.name && playerClubs(p).includes('Madrid'))!];
  const cards = pool.map((p, i) => ({ uid: 'u' + i, playerId: p.id, level: 1 }));
  const base = { cards, squad: cards.map(c => c.uid) } as unknown as Save, lineups = getLineups(base);
  lineups.active = 0; lineups.sets[0] = { ...lineups.sets[0], slots: cards.slice(0, XI).map(c => c.uid), subs: ['u11'] };
  const save = { ...base, lineups } as Save, on = (g: AlbumGear) => ({ ...save, gear: g }) as Save;
  const before = teamColorDetails(save), half = on(gear(card(1, .5, [CR], { uid: 'u0' }))), row = teamColorDetails(half).get('u0')!;
  assert.equal(row.finalOvr, before.get('u0')!.finalOvr + 1);
  assert.equal(row.exactOvr, before.get('u0')!.finalOvr + .5);
  assert.deepEqual(row.applied.at(-1), { kind: 'album', key: 'album', tier: 1, ovr: .5, stats: {} });
  assert.equal(teamColorBonuses(half).get('u1'), teamColorBonuses(save).get('u1'));
  const everyone = on(gear(card(2, 2.5, [...new Set(pool.map(p => `n:${p.nation}`))], { set: 0 }))), sum = [...before].filter(([u]) => u !== 'u11').reduce((n, [, r]) => n + r.finalOvr, 0);
  assert.equal(lineupSummary(everyone, lineups.sets[0]).ovr, Math.round((sum + 27.5) / 11), 'không cộng thành +3 mỗi người');
  assert.equal(rankedTeam(everyone).ovr, lineupSummary(everyone, lineups.sets[0]).ovr);
  assert.equal(rankedTeam(everyone).set, 0);
  assert.equal(teamColorDetails(everyone).get('u11')!.ovrBonus, before.get('u11')!.ovrBonus, 'dự bị không được cộng');
});

test('lá đang gắn không ghi vào bản lưu', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.ok(!/commit\(lineupSave|latest\.current = lineupSave|commit\([^)]*gear/.test(app));
  const save = { inv: 1, cards: [], history: [] } as unknown as Save;
  assert.equal(needsUpload(save, save), false);
});
