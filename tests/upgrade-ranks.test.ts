import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// BXH ĐẬP THẺ (2026-12-13): bảng đập thẻ OVR tách khỏi trang BXH thành trang riêng + bảng thẻ đặc biệt
// (202612130011_fco_special_upgrade_board.sql; chạy thật ở supabase/tests/fco-special-upgrade-board.pglite.mjs).
test('BXH ĐẬP THẺ: trang riêng 2 bảng, trang BXH không còn bảng đập thẻ, menu trang chủ có mục mới', () => {
  const ranks = readFileSync('src/RanksPage.tsx', 'utf8');
  assert.doesNotMatch(ranks, /aria-label="Top (10|30) đập thẻ OVR cao nhất"/);
  assert.match(ranks, /Top 30 giá trị đội hình/);
  const page = readFileSync('src/UpgradeRanksPage.tsx', 'utf8');
  assert.match(page, /aria-label="Top 30 đập thẻ OVR cao nhất"/);
  assert.match(page, /aria-label="Top 30 thẻ đặc biệt OVR cao nhất"/);
  assert.match(page, /rows\(special\?\.top \?\? \[\], 'special'\)/);
  const home = readFileSync('src/HomeModes.tsx', 'utf8');
  assert.match(home, /id: 'upgrade-ranks', label: 'BXH Đập thẻ'/);
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /onUpgradeRanks=\{\(\) => switchView\('upgrade-ranks'\)\}/);
  assert.match(app, /view === 'upgrade-ranks' && <UpgradeRanksPage load=\{fetchLeaderboard\} loadSpecial=\{fetchCustomLeaderboard\}/);
  assert.match(readFileSync('src/wallet.ts', 'utf8'), /fetchCustomLeaderboard = \(\) => call<CustomLeaderboard>\('fco_custom_leaderboard'\)/);
});

test('BXH thẻ đặc biệt (máy chủ): chỉ thẻ riêng, ghi trong fco_inv_upgrade, bỏ qua acc phụ, xem đội hình', () => {
  const sql = readFileSync('supabase/migrations/202612130011_fco_special_upgrade_board.sql', 'utf8');
  assert.match(sql, /create table if not exists public\.fco_custom_ranks/);
  assert.match(sql, /a_fco_sub_skip/);
  assert.match(sql, /perform public\.fco_custom_rank_record\(uid, t_player, new_level\);/);
  assert.match(sql, /elsif p_board = ''special'' then/);
  assert.match(sql, /revoke all on function public\.fco_custom_rank_record\(uuid, integer, integer\) from public, anon, authenticated/);
  assert.match(sql, /grant execute on function public\.fco_custom_leaderboard\(\) to authenticated/);
});

// 0011 lỗi trên máy chủ thật (fco_inv_upgrade khác repo) → 0012 thay: ghi qua trigger fco_ranks_skip_custom, không vá fco_inv_upgrade.
test('BXH thẻ đặc biệt bản thay 202612130012: móc trigger, chỉ tài khoản có kho máy chủ, vá xem đội hình không huỷ migration', () => {
  const sql = readFileSync('supabase/migrations/202612130012_fco_special_upgrade_board_v2.sql', 'utf8');
  assert.match(sql, /create or replace function public\.fco_ranks_skip_custom\(\)/);
  assert.match(sql, /public\.fco_inv_server_owned\(new\.user_id\)/);
  assert.match(sql, /perform public\.fco_custom_rank_record\(new\.user_id, new\.best_player, new\.best_level\);/);
  assert.doesNotMatch(sql, /execute replace\(def, anchor/);
  assert.match(sql, /raise warning 'fco_view_lineup khác bản mong đợi/);
  assert.match(sql, /as "đã móc trigger"/);
});