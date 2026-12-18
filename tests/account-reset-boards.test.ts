import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Người dùng 2026-12-18: "reset tài khoản thì reset luôn cả trong bxh". Máy chủ chạy thật: supabase/tests/fco-account-reset-boards.pglite.mjs.
const sql = readFileSync('supabase/migrations/202612180003_fco_account_reset_boards.sql', 'utf8');

test('Reset tài khoản xoá luôn trên mọi BXH (202612180003)', () => {
  for (const table of ['fco_ranks', 'fco_ranked_pending', 'fco_ranked', 'fco_ranked_matches', 'fco_custom_ranks', 'fco_pvp_ranks', 'fco_plus8', 'fco_bilac_race_points', 'fco_bilac_race_round_points'])
    assert.match(sql, new RegExp(`\\['${table}', '`), table);
  assert.match(sql, /r\.settled_at is not null/, 'đua Bi Lắc: đợt đã chốt giữ nguyên');
  assert.doesNotMatch(sql, /fco_topup|fco_rank_winners'/, 'không đụng Top Đặc Huấn / người thắng vòng cũ');
  assert.match(sql, /'\\1 perform public\.fco_reset_boards\(p_user\);/, 'chèn ngay sau dòng xoá fco_ranks của hàm reset');
  assert.match(sql, /if position\('fco_reset_boards' in def\) = 0 then/, 'chạy lại không chèn 2 lần');
  assert.match(sql, /revoke all on function public\.fco_reset_boards\(uuid, timestamptz\) from public, anon, authenticated;/);
  assert.match(sql, /where l\.reason = 'reset' group by l\.user_id/, 'dọn tài khoản đã reset trước đây');
  assert.match(sql, /Chạy SAU 202612180002_fco_ranks_top30\.sql/);
  assert.match(readFileSync('src/Accounts.tsx', 'utf8'), /tên trên mọi BXH/);
});
