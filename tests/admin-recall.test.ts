import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { walletMessage } from '../src/wallet-state.ts';

// Admin thu hồi BP / FC (người dùng 2027-01-01, 202701010001_fco_admin_recall_bp.sql).
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
test('Thu hồi: giao diện dùng chung một ô cho BP và FC, một và nhiều tài khoản', () => {
  const ui = read('src/Accounts.tsx');
  assert.match(ui, /<RecallMoney account=/);
  assert.match(ui, /adminRecall\(kind, id, \{ users: \[account\.id\] \}/);
  assert.match(ui, /adminRecall\(deductKind, batch, target/);
  assert.match(read('src/wallet.ts'), /'fco_admin_recall_bp', \{ p_batch: batch, p_amount: amount/);
});
test('Thu hồi BP: máy chủ chỉ cho admin, không trừ hai lần trong một đợt, có câu lỗi riêng', () => {
  const sql = read('supabase/migrations/202701010001_fco_admin_recall_bp.sql');
  assert.match(sql, /fco_require_admin\(\)/);
  assert.match(sql, /primary key \(batch, user_id\)/);
  assert.equal(walletMessage('FCO_BAD_BP'), 'Số BP không hợp lệ.');
});
