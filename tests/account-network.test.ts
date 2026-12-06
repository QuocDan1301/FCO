import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountError, NETWORK_MESSAGE, retryableRequest, withNetworkRetry } from '../src/account-client.ts';

// "Không thực hiện được yêu cầu (Failed to fetch)" lúc đăng nhập (người dùng 2026-12-05): mạng máy người chơi chập chờn.
const flaky = (fails: number) => { let calls = 0; const send = (async () => { calls++; if (calls <= fails) throw new TypeError('Failed to fetch'); return new Response('ok'); }) as typeof fetch; return { send, calls: () => calls }; };
const noWait = async () => {};
const base = 'https://x.supabase.co';

test('Đăng nhập / làm mới phiên / đọc: lỗi mạng tự thử lại 2 lần', async () => {
  for (const [path, method] of [['/auth/v1/token?grant_type=password', 'POST'], ['/auth/v1/token?grant_type=refresh_token', 'POST'], ['/auth/v1/user', 'GET'], ['/rest/v1/rpc/fco_status', 'GET']] as const) {
    const f = flaky(2);
    const res = await withNetworkRetry(f.send, [1, 1], noWait)(base + path, { method });
    assert.equal(await res.text(), 'ok', path); assert.equal(f.calls(), 3, path);
  }
  const f = flaky(5);
  await assert.rejects(withNetworkRetry(f.send, [1, 1], noWait)(base + '/auth/v1/token', { method: 'POST' }), /Failed to fetch/);
  assert.equal(f.calls(), 3, 'tối đa 3 lần rồi báo lỗi');
});

test('Lệnh ghi (RPC POST) và yêu cầu đã huỷ không gửi lại — tránh làm hai lần', async () => {
  assert.equal(retryableRequest(base + '/rest/v1/rpc/fco_inv_open', { method: 'POST' }), false);
  const f = flaky(1);
  await assert.rejects(withNetworkRetry(f.send, [1], noWait)(base + '/rest/v1/rpc/fco_inv_open', { method: 'POST' }));
  assert.equal(f.calls(), 1);
  const c = new AbortController(); c.abort(); const g = flaky(1);
  await assert.rejects(withNetworkRetry(g.send, [1], noWait)(base + '/auth/v1/user', { method: 'GET', signal: c.signal }));
  assert.equal(g.calls(), 1);
  const h = (async () => { throw new Error('khác'); }) as typeof fetch;
  await assert.rejects(withNetworkRetry(h, [1], noWait)(base + '/auth/v1/user'), /khác/);
});

test('Lỗi mạng báo câu dễ hiểu thay vì "(Failed to fetch)"', () => {
  for (const e of [Object.assign(new Error('Failed to fetch'), { name: 'AuthRetryableFetchError', code: undefined }), new TypeError('Load failed'), new TypeError('NetworkError when attempting to fetch resource.')])
    assert.equal(accountError(e), NETWORK_MESSAGE);
  assert.match(accountError({ code: 'invalid_credentials' }), /mật khẩu chưa đúng/);
});
