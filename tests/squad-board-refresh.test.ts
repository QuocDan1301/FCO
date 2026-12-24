import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Người dùng 2026-12-24: "Tại sao bxh không cập nhật giá trị đh". Máy chủ chạy thật: supabase/tests/fco-squad-board-refresh.pglite.mjs.
const sql = readFileSync('supabase/migrations/202612240013_fco_squad_board_refresh.sql', 'utf8');

test('BXH giá trị đội hình: máy chủ tự tính lại khi có người mở bảng, không chờ HLV vào game', () => {
  assert.match(sql, /perform public\.fco_squad_board_refresh\(\);/);
  assert.match(sql, /alter function public\.fco_leaderboard\(\) volatile;/, 'hàm stable không được ghi');
  assert.match(sql, /for update skip locked/);
  assert.match(sql, /interval '10 minutes'/);
  assert.match(sql, /r\.squad_value is distinct from v\.value/, 'chỉ ghi dòng đổi số (Disk IO)');
  assert.match(sql, /revoke all on function public\.fco_squad_board_refresh\(\) from public, anon, authenticated;/);
  assert.match(sql, /Chạy SAU 202612240012_fco_tcdc\.sql/);
});
