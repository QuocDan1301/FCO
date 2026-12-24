import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { players } from '../src/game.ts';
import { GOLD_GK_TRAITS, cardGoldTraits, dropClosedGold, goldChoicesFor, goldExtras, goldSlotOpen, goldSlotsFor, goldTraitId } from '../src/gold-traits.ts';

const pick = (pred: (p: typeof players[number]) => boolean) => players.find(pred)!;

test('CSA vàng thêm: ô +11 cho mọi thẻ, ô +7 chỉ ICON TM / INFINITE PRIME / PRIME / EL', () => {
  for (const tier of ['eternal', 'prime', 'prm', 'naruto']) assert.deepEqual(goldSlotsFor(tier), ['7', '11', '14'], tier);
  assert.deepEqual(goldSlotsFor('el'), ['5', '7', '11', '14'], 'EL thêm ô +5');
  for (const tier of ['stellar', 'wb', 'ep24', 'up26']) assert.deepEqual(goldSlotsFor(tier), ['11', '14'], tier);
  assert.equal(goldSlotOpen('eternal', 6, '7'), false); assert.equal(goldSlotOpen('eternal', 7, '7'), true);
  assert.equal(goldSlotOpen('stellar', 13, '7'), false); assert.equal(goldSlotOpen('stellar', 10, '11'), false); assert.equal(goldSlotOpen('stellar', 11, '11'), true);
});

test('CSA vàng thêm: GK chỉ CSA GK, cầu thủ khác không có CSA GK; không trùng CSA gốc / ô khác; tụt cấp thì mất', () => {
  const gk = goldChoicesFor('GK'), st = goldChoicesFor('ST');
  assert.deepEqual([...gk].sort(), [...GOLD_GK_TRAITS].sort());
  assert.ok(st.length >= 10 && st.every(id => !(GOLD_GK_TRAITS as readonly string[]).includes(id)));
  const outfield = pick(p => p.tier === 'eternal' && p.pos !== 'GK');
  const native = goldTraitId(outfield.id), free = st.filter(id => id !== native);
  const card = { uid: 'x', playerId: outfield.id, level: 11, received: 0, gold: { '7': free[0], '11': free[1] } };
  assert.deepEqual(goldExtras(card, outfield.tier, outfield.pos), [free[0], free[1]]);
  assert.deepEqual(goldExtras({ ...card, gold: { '7': free[0], '11': free[0] } }, outfield.tier, outfield.pos), [free[0]], 'trùng ô khác');
  assert.deepEqual(goldExtras({ ...card, gold: { '11': gk[0] } }, outfield.tier, outfield.pos), [], 'cầu thủ thường không dùng CSA GK');
  if (native) assert.deepEqual(goldExtras({ ...card, gold: { '11': native } }, outfield.tier, outfield.pos), [], 'trùng CSA gốc');
  assert.deepEqual(cardGoldTraits(card, outfield.tier, outfield.pos), [...(native ? [native] : []), free[0], free[1]]);
  // Tụt từ +11 xuống +10: mất ô 11, giữ ô 7; xuống +6: mất hết.
  assert.deepEqual(dropClosedGold({ ...card, level: 10 }, outfield.tier).gold, { '7': free[0] });
  assert.equal('gold' in dropClosedGold({ ...card, level: 6 }, outfield.tier), false);
  const keeper = pick(p => p.pos === 'GK');
  assert.deepEqual(goldExtras({ uid: 'g', playerId: keeper.id, level: 13, received: 0, gold: { '11': free[0] } }, keeper.tier, keeper.pos), [], 'GK không dùng CSA cầu thủ thường');
});

test('Migration CSA vàng thêm: hàm đặt CSA, trigger xoá khi tụt cấp, đối thủ GLXH có gx, giữ miniface', () => {
  const sql = readFileSync('supabase/migrations/202611160006_fco_gold_extra.sql', 'utf8');
  assert.match(sql, /create trigger fco_game_saves_gold_clean before insert or update of data on public\.fco_game_saves/);
  assert.match(sql, /k = '7' and \(lv < 7 or coalesce\(season, ''\) not in \('ICON TM', 'INFINITE PRIME', 'PRIME', 'EL'\)\)/);
  assert.match(sql, /k = '11' and lv < 11/);
  assert.match(sql, /gk_traits constant text\[\] := array\['57', '60', '68'\]/);
  assert.match(sql, /'gx', coalesce/);
  assert.match(sql, /'faces', case when bot then null else public\.fco_public_faces/);
  assert.match(sql, /grant execute on function public\.fco_inv_gold\(text, text, text\) to authenticated/);
});

test('Ô CSA vàng +5 / +7 / +10 (NARUTO, MY, DB, 26TY, PXR…): máy chủ (bản mới nhất 202612150005) khớp tên mùa của game cho mọi mùa trong GOLD_EXTRA_TIERS / GOLD_EL5_TIERS / GOLD_10_TIERS', async () => {
  const { seasons } = await import('../src/game.ts');
  const { GOLD_EXTRA_TIERS, GOLD_EL5_TIERS, GOLD_10_TIERS } = await import('../src/gold-traits.ts');
  const sql = readFileSync('supabase/migrations/202612150005_fco_gold_pxr.sql', 'utf8');
  const list10 = /k = '10' and \(lv < 10 or coalesce\(season, ''\) not in \(([^)]*)\)\)/.exec(sql)![1].split(',').map(s => s.trim().replace(/'/g, ''));
  assert.deepEqual([...list10].sort(), GOLD_10_TIERS.map(t => seasons[t]).sort());
  assert.match(sql, /foreach k in array array\['11', '10', '7', '5'\]/);
  const list = /k = '7' and \(lv < 7 or coalesce\(season, ''\) not in \(([^)]*)\)\)/.exec(sql)![1].split(',').map(s => s.trim().replace(/'/g, ''));
  // BLUE LOCK (2026-12-23): 202612230011_fco_season_bluelock.sql vá fco_gold_card thêm mùa 'BL' vào ô +7 và +5.
  const bl = readFileSync('supabase/migrations/202612230011_fco_season_bluelock.sql', 'utf8');
  assert.ok(bl.includes("def := replace(def, s7, '''MY'', ''DB'', ''26TY'', ''PXR'', ''BL'')');") && bl.includes("def := replace(def, s5, '(''EL'', ''MY'', ''DB'', ''PXR'', ''BL'')');"));
  assert.deepEqual([...list, 'BL'].sort(), GOLD_EXTRA_TIERS.map(t => seasons[t]).sort());
  const list5 = /k = '5' and \(lv < 5 or coalesce\(season, ''\) not in \(([^)]*)\)\)/.exec(sql)![1].split(',').map(s => s.trim().replace(/'/g, ''));
  assert.deepEqual([...list5, 'BL'].sort(), GOLD_EL5_TIERS.map(t => seasons[t]).sort());
  assert.match(sql, /k = '11' and lv < 11/);
});

test('Mùa EL: ô CSA vàng +5 (ngoài +7, +11), tụt dưới +5 thì mất; máy chủ (202611250007) có ô 5 chỉ cho EL', () => {
  const el = pick(p => p.tier === 'el' && p.pos !== 'GK'), other = pick(p => p.tier === 'eternal' && p.pos !== 'GK');
  const native = goldTraitId(el.id), free = goldChoicesFor(el.pos).filter(id => id !== native);
  assert.equal(goldSlotOpen('el', 4, '5'), false); assert.equal(goldSlotOpen('el', 5, '5'), true); assert.equal(goldSlotOpen('eternal', 13, '5'), false);
  const card = { uid: 'e', playerId: el.id, level: 11, received: 0, gold: { '5': free[0], '7': free[1], '11': free[2] } };
  assert.deepEqual(goldExtras(card, el.tier, el.pos), [free[0], free[1], free[2]]);
  assert.deepEqual(goldExtras({ ...card, level: 6 }, el.tier, el.pos), [free[0]]);
  assert.deepEqual(goldExtras({ ...card, playerId: other.id }, other.tier, other.pos).includes(free[0]), false, 'mùa khác không có ô +5');
  assert.deepEqual(dropClosedGold({ ...card, level: 6 }, el.tier).gold, { '5': free[0] });
  assert.equal('gold' in dropClosedGold({ ...card, level: 4 }, el.tier), false);
  const sql = readFileSync('supabase/migrations/202611250007_fco_gold_el_5.sql', 'utf8');
  assert.match(sql, /foreach k in array array\['11', '7', '5'\]/);
  assert.match(sql, /k = '5' and \(lv < 5 or coalesce\(season, ''\) not in \('EL'\)\)/);
  assert.match(sql, /p_slot not in \(''5'', ''7'', ''11''\)/);
});

test('Mùa MY: 3 ô CSA vàng +5 / +7 / +11 như EL (người dùng 2026-12-06)', () => {
  const my = pick(p => p.tier === 'my' && p.pos !== 'GK');
  const native = goldTraitId(my.id), free = goldChoicesFor(my.pos).filter(id => id !== native);
  assert.equal(goldSlotOpen('my', 4, '5'), false); assert.equal(goldSlotOpen('my', 5, '5'), true); assert.equal(goldSlotOpen('my', 7, '7'), true);
  const card = { uid: 'm', playerId: my.id, level: 11, received: 0, gold: { '5': free[0], '7': free[1], '11': free[2] } };
  assert.deepEqual(goldExtras(card, my.tier, my.pos), [free[0], free[1], free[2]]);
  assert.deepEqual(goldExtras({ ...card, level: 6 }, my.tier, my.pos), [free[0]]);
  assert.deepEqual(dropClosedGold({ ...card, level: 6 }, my.tier).gold, { '5': free[0] });
});

test('Mùa 26TY: ô CSA vàng tự chọn +7 (người dùng 2026-12-14), không có ô +5; tụt dưới +7 thì mất', () => {
  assert.deepEqual(goldSlotsFor('ty26'), ['7', '11', '14']);
  assert.equal(goldSlotOpen('ty26', 6, '7'), false); assert.equal(goldSlotOpen('ty26', 7, '7'), true); assert.equal(goldSlotOpen('ty26', 13, '5'), false);
  const p = pick(x => x.tier === 'ty26' && x.pos !== 'GK'), gk = pick(x => x.tier === 'ty26' && x.pos === 'GK');
  const native = goldTraitId(p.id), free = goldChoicesFor(p.pos).filter(id => id !== native);
  const card = { uid: 'x', playerId: p.id, level: 7, received: 0, gold: { '7': free[0] } };
  assert.deepEqual(goldExtras(card, p.tier, p.pos), [free[0]]);
  assert.equal(dropClosedGold({ ...card, level: 6 }, p.tier).gold, undefined);
  assert.deepEqual(goldExtras({ uid: 'y', playerId: gk.id, level: 7, received: 0, gold: { '7': free[0] } }, gk.tier, gk.pos), [], 'GK 26TY chỉ CSA thủ môn');
  const sql = readFileSync('supabase/migrations/202612140003_fco_gold_ty26.sql', 'utf8');
  assert.match(sql, /k = '7' and \(lv < 7 or coalesce\(season, ''\) not in \([^)]*'26TY'\)\)/);
  assert.match(sql, /k = '5' and \(lv < 5 or coalesce\(season, ''\) not in \('EL', 'MY', 'DB'\)\)/);
});

test('Mùa PXR: 4 ô CSA vàng tự chọn +5 / +7 / +10 / +11 (người dùng 2026-12-15), ô +10 chỉ PXR; tụt dưới mốc thì mất', () => {
  assert.deepEqual(goldSlotsFor('pxr'), ['5', '7', '10', '11', '14']);
  for (const tier of ['el', 'my', 'db']) assert.deepEqual(goldSlotsFor(tier), ['5', '7', '11', '14'], tier + ' không có ô +10');
  assert.deepEqual(goldSlotsFor('ty26'), ['7', '11', '14']);
  assert.deepEqual([4, 5, 7, 9, 10, 11].map(lv => goldSlotsFor('pxr').filter(s => goldSlotOpen('pxr', lv, s))), [[], ['5'], ['5', '7'], ['5', '7'], ['5', '7', '10'], ['5', '7', '10', '11']]);
  assert.equal(goldSlotOpen('my', 13, '10'), false, 'mùa khác không mở ô +10');
  const p = pick(x => x.tier === 'pxr' && x.pos !== 'GK'), gk = pick(x => x.tier === 'pxr' && x.pos === 'GK');
  const native = goldTraitId(p.id), free = goldChoicesFor(p.pos).filter(id => id !== native);
  const card = { uid: 'p', playerId: p.id, level: 11, received: 0, gold: { '5': free[0], '7': free[1], '10': free[2], '11': free[3] } };
  assert.deepEqual(goldExtras(card, p.tier, p.pos), free.slice(0, 4));
  assert.equal(cardGoldTraits(card, p.tier, p.pos).length, (native ? 1 : 0) + 4);
  assert.deepEqual(goldExtras({ ...card, level: 9 }, p.tier, p.pos), [free[0], free[1]]);
  assert.deepEqual(dropClosedGold({ ...card, level: 10 }, p.tier).gold, { '5': free[0], '7': free[1], '10': free[2] });
  assert.deepEqual(dropClosedGold({ ...card, level: 9 }, p.tier).gold, { '5': free[0], '7': free[1] });
  const my = pick(x => x.tier === 'my' && x.pos !== 'GK');
  assert.deepEqual(goldExtras({ ...card, playerId: my.id }, my.tier, my.pos).includes(free[2]), false, 'thẻ MY không dùng được ô +10');
  const gkFree = goldChoicesFor('GK').filter(id => id !== goldTraitId(gk.id));
  assert.deepEqual(goldExtras({ uid: 'g', playerId: gk.id, level: 10, received: 0, gold: { '10': free[0] } }, gk.tier, gk.pos), [], 'GK PXR chỉ CSA thủ môn');
  assert.deepEqual(goldExtras({ uid: 'g', playerId: gk.id, level: 10, received: 0, gold: { '10': gkFree[0] } }, gk.tier, gk.pos), [gkFree[0]]);
  const sql = readFileSync('supabase/migrations/202612150005_fco_gold_pxr.sql', 'utf8');
  assert.match(sql, /k = '10' and \(lv < 10 or coalesce\(season, ''\) not in \('PXR'\)\)/);
  assert.match(sql, /k = '7' and \(lv < 7 or coalesce\(season, ''\) not in \([^)]*'PXR'\)\)/);
  assert.match(sql, /k = '5' and \(lv < 5 or coalesce\(season, ''\) not in \('EL', 'MY', 'DB', 'PXR'\)\)/);
  assert.match(sql, /p_slot not in \(''5'', ''7'', ''10'', ''11''\)/);
});

test('Mọi mùa: thẻ +14 trở lên thêm 1 ô CSA vàng tự chọn (người dùng 2026-12-22); tụt dưới +14 thì mất; máy chủ khớp', () => {
  assert.deepEqual([13, 14, 15, 16].map(lv => goldSlotOpen('uc', lv, '14')), [false, true, true, true]);
  const p = pick(x => x.tier === 'uc' && x.pos !== 'GK'), native = goldTraitId(p.id), free = goldChoicesFor(p.pos).filter(id => id !== native);
  const card = { uid: 'x', playerId: p.id, level: 14, received: 0, gold: { '11': free[0], '14': free[1] } };
  assert.deepEqual(goldExtras(card, p.tier, p.pos), [free[0], free[1]]);
  assert.deepEqual(goldExtras({ ...card, gold: { '11': free[0], '14': free[0] } }, p.tier, p.pos), [free[0]], 'trùng ô khác');
  assert.deepEqual(dropClosedGold({ ...card, level: 13 }, p.tier).gold, { '11': free[0] });
  const sql = readFileSync('supabase/migrations/202612220008_fco_gold_14.sql', 'utf8'), old = readFileSync('supabase/migrations/202612150005_fco_gold_pxr.sql', 'utf8');
  assert.match(sql, /foreach k in array array\['14', '11', '10', '7', '5'\]/);
  assert.match(sql, /k = '14' and lv < 14/);
  for (const k of ['10', '7', '5']) { const re = new RegExp(`if k = '${k}' and .*`); assert.equal(sql.match(re)![0].trim(), old.match(re)![0].trim(), `ô ${k} giữ nguyên`); }
  assert.match(sql, /p_slot not in \(''5'', ''7'', ''10'', ''11'', ''14''\)/);
});
