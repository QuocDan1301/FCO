import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formatVerifyCode, normalizeVerifyCode, verifyBlocks, verifyCodeComplete, verifyResultMessage } from '../src/account-verify.ts';

// Người dùng 2026-12-10: "Từ giờ sẽ hiện 1 pop up thông báo ngay khi người chơi vừa vào game, cần mã xác nhận tài khoản từ admin,
// mã xác nhận sẽ do admin tự tạo ở trang quản trị" + "Thêm cả nút zalo để người chơi liên hệ".
test('mã xác nhận: chuẩn hoá giống máy chủ, hiện dạng XXXXX-XXXXX', () => {
  assert.equal(normalizeVerifyCode(' abcde-fgh2k '), 'ABCDEFGH2K');
  assert.equal(normalizeVerifyCode('ABCDE FGHJK LMN'), 'ABCDEFGHJK', 'cắt ở 10 ký tự');
  assert.equal(formatVerifyCode('abcdefgh'), 'ABCDE-FGH');
  assert.equal(formatVerifyCode('abcd'), 'ABCD');
  assert.equal(formatVerifyCode('ABCDE-'), 'ABCDE', 'xoá lùi qua dấu gạch không bị kẹt');
  assert.ok(verifyCodeComplete('abcde-fghjk'));
  assert.ok(!verifyCodeComplete('abcde-fghj'));
  const sql = readFileSync('supabase/migrations/202612100020_fco_account_verify.sql', 'utf8');
  assert.match(sql, /upper\(regexp_replace\(coalesce\(p_code, ''\), '\[\^A-Za-z0-9\]', '', 'g'\)\)/, 'máy chủ băm mã sau khi bỏ ký tự ngoài chữ/số + viết hoa');
});

test('mã xác nhận: chỉ chặn khi máy chủ báo verified = false và không phải admin', () => {
  const base = { enabled: false, message: '', bypass: false };
  assert.equal(verifyBlocks(null), false, 'chưa biết trạng thái thì không chặn');
  assert.equal(verifyBlocks(base), false, 'máy chủ cũ chưa có verified thì không chặn');
  assert.equal(verifyBlocks({ ...base, verified: true }), false);
  assert.equal(verifyBlocks({ ...base, verified: false }), true);
  assert.equal(verifyBlocks({ ...base, verified: false, bypass: true }), false, 'admin không bị chặn');
});

test('mã xác nhận: câu báo cho người chơi khi nhập sai / mã đã dùng / bị khoá', () => {
  const now = 1_000_000;
  assert.equal(verifyResultMessage({ ok: true }), '');
  assert.match(verifyResultMessage({ ok: false, reason: 'wrong', left: 3 }, now), /Mã không đúng.*Còn 3 lần thử/);
  assert.match(verifyResultMessage({ ok: false, reason: 'used', left: 2 }, now), /đã có người dùng.*Còn 2 lần thử/);
  assert.match(verifyResultMessage({ ok: false, reason: 'wrong', left: 0, lockedUntil: now + 15 * 60_000 }, now), /Mã không đúng\. .*thử lại sau 15 phút/);
  assert.match(verifyResultMessage({ ok: false, reason: 'locked', lockedUntil: now + 61_000 }, now), /^Bạn đã nhập sai quá nhiều lần, thử lại sau 2 phút\.$/);
});

test('mã xác nhận: popup chặn trước intro / mật khẩu cấp 2, có nút Zalo + Đăng xuất; tab Quản trị riêng', () => {
  const app = readFileSync('src/AccountApp.tsx', 'utf8'), gate = readFileSync('src/VerifyGate.tsx', 'utf8');
  assert.match(app, /return verifyBlocks\(maintenance\)\s*\? <VerifyGate[^]*?: <EntryGate key=\{user\.id\} user=\{user\}\/>;/, 'chưa xác nhận thì hiện popup thay cho intro / mật khẩu cấp 2');
  assert.match(app, /if \(!maintenanceBlocks\(maintenance\) && verifyBlocks\(maintenance\)\) return <VerifyGate name=\{name\} onSignOut=\{async \(\) => \{ if \(store\) await store\.flush\(\);/, 'đang trong game thì đồng bộ trước khi đăng xuất');
  assert.match(gate, /href=\{ZALO_GROUP\}[^>]*target="_blank"/, 'nút Zalo mở nhóm Zalo');
  assert.match(gate, /Liên hệ admin qua Zalo/);
  assert.match(gate, /role="alertdialog" aria-modal="true"/);
  assert.match(gate, /window\.dispatchEvent\(new Event\(MAINTENANCE_CHANGED\)\)/, 'nhập đúng thì hỏi lại máy chủ để mở game');
  assert.match(readFileSync('src/wallet.ts', 'utf8'), /FCO_MAINTENANCE\|FCO_ACCOUNT_PAUSED\|FCO_NOT_VERIFIED/, 'máy chủ từ chối vì chưa xác nhận → kiểm tra lại ngay');
  const panel = readFileSync('src/AdminPanel.tsx', 'utf8');
  assert.match(panel, /\{ id: 'verify', label: 'Mã xác nhận'/);
  assert.match(panel, /tab === 'verify' \? <VerifyCodeAdmin\/>/);
  assert.match(readFileSync('src/standalone/quan-tri-main.tsx', 'utf8'), /'verify'/, 'mở thẳng tab bằng #verify');
});
