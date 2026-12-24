import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { catalogPlayers } from '../src/inventory-catalog.ts';
import { cardGoldTraits, goldTraitId } from '../src/gold-traits.ts';
import { RANKED_TRAIT_BOT_WIN, RANKED_TRAIT_CAP, RANKED_TRAIT_HINT, RANKED_TRAIT_STEP, rankedTraitShift } from '../src/ranked.ts';
import { players } from '../src/game.ts';

const sql = readFileSync(new URL('../supabase/migrations/202612230007_fco_ranked_gold_traits.sql', import.meta.url), 'utf8');

test('Bộ dữ liệu kho thẻ gửi CSA vàng gốc của từng thẻ (phần tử thứ 14)', () => {
  const rows = catalogPlayers();
  // Từ 202612230010 mỗi dòng có thêm phần tử thứ 15 (5 nhóm chỉ số thật); CSA vàng gốc vẫn ở phần tử thứ 14.
  assert.ok(rows.every(r => r.length === 15 && typeof r[13] === 'string' && r[13].length <= 4));
  for (const r of rows) assert.equal(r[13], goldTraitId(r[0]) ?? '', `thẻ ${r[0]}`);
  assert.ok(rows.filter(r => r[13]).length > 1500, 'phần lớn thẻ có dữ liệu fifaaddict đều có CSA gốc');
  assert.ok(rows.every(r => [1, 2, 3].includes(r[12])), 'phần tử nhóm giá (thứ 13) không bị xê dịch');
});

test('Công thức dời OVR theo CSA vàng ở game khớp máy chủ', () => {
  assert.equal(rankedTraitShift(11, 11), 0);
  assert.ok(Math.abs(rankedTraitShift(12, 11) - .15) < 1e-9);
  assert.ok(Math.abs(rankedTraitShift(3, 9) + .9) < 1e-9);
  assert.equal(rankedTraitShift(60, 0), 2); assert.equal(rankedTraitShift(0, 60), -2);
  assert.equal(RANKED_TRAIT_STEP, .15); assert.equal(RANKED_TRAIT_CAP, 2); assert.equal(RANKED_TRAIT_BOT_WIN, 2.5);
  assert.match(sql, /select least\(2, greatest\(-2, \.15 \* \(coalesce\(p_mine, 0\) - coalesce\(p_opp, 0\)\)\)\)/);
  assert.match(sql, /win := win \+ \.025 \* greatest\(0, tr\);/);
  assert.match(sql, /tr constant double precision := least\(2, greatest\(-2, coalesce\(p_trait, 0\)\)\);/);
  assert.match(RANKED_TRAIT_HINT, /\+0,15 OVR/); assert.match(RANKED_TRAIT_HINT, /±2 OVR/); assert.match(RANKED_TRAIT_HINT, /\+0,375%/); assert.match(RANKED_TRAIT_HINT, /\+5%/);
});

test('Đếm CSA ở game (cardGoldTraits) cùng luật với máy chủ: gốc + ô tự chọn, không trùng', () => {
  const p = players.find(x => x.pos !== 'GK' && goldTraitId(x.id) && x.tier === 'el')!;
  const native = goldTraitId(p.id)!, other = ['52', '53', '54', '55'].filter(id => id !== native);
  assert.deepEqual(cardGoldTraits({ playerId: p.id, level: 1 }, p.tier, p.pos), [native]);
  assert.deepEqual(cardGoldTraits({ playerId: p.id, level: 11, gold: { '5': other[0], '7': native, '11': other[1], '14': other[2] } }, p.tier, p.pos), [native, other[0], other[1]]);
  // Máy chủ: union CSA gốc + ô đã lọc qua fco_gold_card, đếm distinct.
  assert.match(sql, /select count\(distinct t\.v\)::integer/);
  assert.match(sql, /public\.fco_ranked_card_traits\(\(card->>''playerId''\)::integer, public\.fco_gold_card\(card\)->''gold''\)/);
});

test('Migration: vá fco_ranked_play có chốt chặn, không trùng chữ ký hàm', () => {
  assert.match(sql, /^begin;/); assert.match(sql, /commit;\s*$/);
  assert.match(sql, /raise exception 'fco_ranked_play: không tìm thấy đúng 1 chỗ để vá/);
  assert.match(sql, /if position\('fco_ranked_trait_shift' in def\) > 0 then return; end if;/);
  assert.doesNotMatch(sql, /p_trait double precision default/, 'bản mới không có tham số mặc định (tránh "is not unique")');
  assert.doesNotMatch(sql, /drop function/);
  assert.match(sql, /alter table public\.fco_cat_players add column if not exists gold text not null default '';/);
  assert.match(sql, /alter table public\.fco_cat_players_next add column if not exists gold text not null default '';/);
  for (const fn of ['fco_ranked_card_traits(integer, jsonb)', 'fco_ranked_trait_shift(integer, integer)', 'fco_ranked_odds(double precision, double precision, boolean, text, double precision)', 'fco_ranked_score(double precision, double precision, boolean, text, double precision)'])
    assert.ok(sql.includes(`revoke all on function public.${fn} from public, anon, authenticated;`), fn);
});

test('Màn GLXH hiện số CSA vàng ở sảnh và giới thiệu trận; Thống kê trận không hiện CSA vàng, giá cầu thủ (người dùng 2026-12-25)', () => {
  const page = readFileSync(new URL('../src/RankedPage.tsx', import.meta.url), 'utf8'), intro = readFileSync(new URL('../src/RankedIntro.tsx', import.meta.url), 'utf8');
  assert.match(page, /className="rkd-traits" title=\{RANKED_TRAIT_HINT\}>CSA vàng <b>\{myTraits\}<\/b>/);
  const stats = page.slice(page.indexOf('<h3>Thống kê trận</h3>'), page.indexOf('label="Việt vị"'));
  assert.ok(stats.includes('label="OVR đội"')); assert.doesNotMatch(stats, /<StatRow[^>]*(CSA vàng|Giá cầu thủ)/);
  assert.match(intro, /match\.me\.traits !== undefined && match\.opp\.traits !== undefined && <div className="rki-score is-sub is-gold"/);
});
