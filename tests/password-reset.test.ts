import test from 'node:test';
import assert from 'node:assert/strict';
import { CODE_LOST_MESSAGE, newResetState, RESET_EXPIRED_MESSAGE, resetPassword } from '../src/password-reset.ts';
import { accountError, NETWORK_MESSAGE } from '../src/account-client.ts';

// Người dùng 2026-12-31: màn Đặt mật khẩu mới báo mất kết nối; mã chỉ dùng được một lần nên bấm lại phải làm tiếp, không gửi lại mã đã dùng.
const net = { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 };
const busy = { name: 'AuthRetryableFetchError', message: 'Database error', status: 500 };
const expired = { name: 'AuthApiError', code: 'otp_expired', status: 403 };
const same = { name: 'AuthApiError', code: 'same_password', status: 422 };
const fake = (verify: unknown[], update: unknown[]) => {
  const log: string[] = [];
  const next = (list: unknown[], name: string) => async () => { log.push(name); return { data: {}, error: list.shift() ?? null }; };
  return { log, auth: { verifyOtp: next(verify, 'verify'), updateUser: next(update, 'update'), signOut: next([], 'out') } as never };
};
const input = { email: 'a@gmail.com', code: '123456', password: 'matkhaumoi' };
const run = (f: ReturnType<typeof fake>, state = newResetState(), change = {}) => resetPassword(f.auth, { ...input, ...change }, state, [1, 1], async () => {});

test('Mạng rớt giữa chừng: tự thử lại từng bước', async () => {
  const f = fake([net, net], [busy]);
  await run(f);
  assert.deepEqual(f.log, ['verify', 'verify', 'verify', 'update', 'update']);
});

test('Mã đã nhận mà đổi mật khẩu lỗi: bấm lại chỉ đổi mật khẩu, không gửi lại mã', async () => {
  const f = fake([], [net, net, net]); const state = newResetState();
  await assert.rejects(run(f, state), (e: unknown) => e === net);
  assert.equal(state.verified, true);
  await run(f, state);
  assert.deepEqual(f.log, ['verify', 'update', 'update', 'update', 'update']);
});

test('Trả lời bị mất nhưng máy chủ đã đổi: "trùng mật khẩu cũ" là xong; trùng thật thì vẫn báo và giữ phiên', async () => {
  await run(fake([], [net, same]));
  const state = newResetState(); const f = fake([], [same]);
  await assert.rejects(run(f, state), (e: unknown) => e === same);
  assert.equal(state.verified, true);
  await run(f, state, { password: 'matkhaukhac' });
  assert.deepEqual(f.log, ['verify', 'update', 'update']);
});

test('Mã sai báo như cũ; mã bị dùng mất vì rớt mạng, phiên tạm hết hạn thì bảo gửi lại mã', async () => {
  const wrong = newResetState();
  await assert.rejects(run(fake([expired], []), wrong), (e: unknown) => e === expired);
  assert.equal(wrong.verified, false);
  await assert.rejects(run(fake([net, expired], [])), { message: CODE_LOST_MESSAGE });
  const state = newResetState(); const f = fake([], [{ name: 'AuthSessionMissingError', status: 400 }]);
  await assert.rejects(run(f, state), { message: RESET_EXPIRED_MESSAGE });
  assert.equal(state.verified, false); assert.equal(f.log.at(-1), 'out');
});

test('Máy chủ lỗi 5xx không báo thành lỗi mạng của người chơi', () => {
  assert.equal(accountError(net), NETWORK_MESSAGE);
  assert.match(accountError(busy), /Máy chủ tài khoản đang bận hoặc gặp lỗi \(500: Database error\)/);
});
