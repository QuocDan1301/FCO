import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RANK_TOP, RANK_VISIBLE } from '../src/rank-round.ts';

// Người dùng 2026-12-18: quà đua BXH GLXH + Penalty Top 1/2/3 = 7.000 / 5.000 / 3.000 FC; mọi BXH (trừ Top Đặc Huấn và BXH sự kiện)
// mở rộng Top 30, mỗi khung chỉ hiện 10 người, cuộn xem tiếp, không hiện thanh cuộn. Máy chủ chạy thật: supabase/tests/fco-ranks-top30.pglite.mjs.
const sql = readFileSync('supabase/migrations/202612180002_fco_ranks_top30.sql', 'utf8');

test('BXH top 30 (máy chủ): quà 7k/5k/3k FC, vá limit của fco_leaderboard / fco_ranked_state / fco_custom_leaderboard / fco_view_lineup', () => {
  assert.match(sql, /alter table public\.fco_rank_round alter column prizes set default '\{7000,5000,3000\}';/);
  assert.match(sql, /update public\.fco_rank_round set prizes = '\{7000,5000,3000\}' where id = 1;/);
  assert.match(sql, /array\['public\.fco_leaderboard\(\)', 'public\.fco_ranked_state\(\)', 'public\.fco_custom_leaderboard\(\)'\]/);
  assert.match(sql, /want constant integer\[\] := array\[3, 1, 1\]/);
  assert.match(sql, /p_rank > 30 then raise exception ''FCO_BAD_RANK''/);
  assert.match(sql, /Chạy SAU 202612180001_fco_glxh_wheel_ip_1pct\.sql/);
  // Không đụng BXH sự kiện / Top Đặc Huấn.
  assert.doesNotMatch(sql, /fco_plus8_board|fco_bilac|fco_dcss|fco_topup_race/);
});

test('BXH top 30 (game): tối đa 30 dòng, khung cao 10 dòng, cuộn ẩn thanh cuộn', () => {
  assert.equal(RANK_TOP, 30); assert.equal(RANK_VISIBLE, 10);
  const ranks = readFileSync('src/RanksPage.tsx', 'utf8'), up = readFileSync('src/UpgradeRanksPage.tsx', 'utf8'), css = readFileSync('src/ranks.css', 'utf8');
  for (const list of ['data?.squad', 'data?.penalty', 'ranked?.top']) assert.ok(ranks.includes(`(${list} ?? []).slice(0, RANK_TOP)`), list);
  assert.match(up, /list\.slice\(0, RANK_TOP\)\.map/);
  for (const page of [ranks, up]) assert.match(page, /Math\.max\(0, RANK_VISIBLE - filled\.length\)/, 'ít nhất 10 dòng cho đầy khung');
  const list = /\.rk-list\{[^}]*\}/.exec(css)![0];
  assert.match(list, /overflow-y:auto/); assert.match(list, /scrollbar-width:none/); assert.match(list, /container-type:size/);
  assert.match(css, /\.rk-list::-webkit-scrollbar\{display:none/);
  assert.match(css, /\.rk-list>\.rk-row\{flex:none;box-sizing:border-box;height:calc\(\(100cqh - 9 \* var\(--rk-gap\)\) \/ 10\)\}/, 'mỗi dòng = 1/10 khung');
  assert.doesNotMatch(css, /grid-template-rows:repeat\(10/);
});
