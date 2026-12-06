import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { accountError } from '../src/account-client.ts';

// Mail mã xác nhận / đặt lại mật khẩu (người dùng 2026-12-05: "giải quyết dứt điểm"): game hỏi trạng thái Gmail trước khi báo "đã gửi".
test('Màn tài khoản hỏi fco_gmail_status trước khi gửi / gửi lại mã và dùng fco_signup_prepare (202612050004)', () => {
  const app = readFileSync('src/AccountApp.tsx', 'utf8');
  const sql = readFileSync('supabase/migrations/202612050004_fco_signup_mail.sql', 'utf8');
  assert.match(app, /rpc\('fco_gmail_status'/);
  assert.match(app, /rpc\('fco_signup_prepare', \{ p_name: coach, p_email: email, p_password: password \}\)/);
  assert.match(app, /FCO_NAME_PENDING/);
  for (const fn of ['forgot', 'resend']) {
    const body = app.slice(app.indexOf(`const ${fn} = () => run(`), app.indexOf('});', app.indexOf(`const ${fn} = () => run(`)));
    assert.match(body, /gmailStatus\(email\)/, `${fn} hỏi trạng thái Gmail`);
    assert.match(body, /noAccount\(email\)/, `${fn} báo Gmail chưa có tài khoản thay vì "đã gửi"`);
  }
  assert.doesNotMatch(app, /Nếu \$\{email\} có tài khoản/, 'không còn câu mập mờ "nếu có tài khoản"');
  assert.match(sql, /grant execute on function public\.fco_gmail_status\(text\) to anon, authenticated/);
  assert.match(sql, /grant execute on function public\.fco_signup_prepare\(text, text, text\) to anon, authenticated/);
  assert.match(sql, /email_confirmed_at is not null or holder\.last_sign_in_at is not null/, 'không bao giờ xoá tài khoản đã xác nhận / đã đăng nhập');
});

test('Bấm gửi mã quá nhanh: báo đúng số giây phải đợi', () => {
  const e = Object.assign(new Error('For security purposes, you can only request this after 42 seconds.'), { code: 'over_email_send_rate_limit' });
  assert.match(accountError(e), /Đợi 42 giây/);
  assert.equal(accountError({ code: 'otp_expired' }), 'Mã xác nhận sai hoặc đã hết hạn. Hãy kiểm tra lại hoặc bấm Gửi lại mã.');
});
