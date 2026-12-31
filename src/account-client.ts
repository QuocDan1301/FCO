import { createClient } from '@supabase/supabase-js';
import { validateSave } from './game';
import { SaveConflict } from './cloud-save';
import { ACCOUNT_LOCKED_MESSAGE } from './account-identity';
import { createSessionGuard, isServicePage, markOtherDevice, OTHER_DEVICE_CODE, OTHER_DEVICE_EVENT, OTHER_DEVICE_MESSAGE, sessionIdOf } from './session-guard';
import type { KickReason } from './session-guard';
import type { CloudRecord, SaveRemote } from './cloud-save';

// import.meta.env không có khi chạy test bằng node (ProfileCard → LinkGmail nạp file này): coi như chưa kết nối.
const env: Partial<Record<string, string>> = (import.meta as { env?: Record<string, string> }).env ?? {};
const url = env.VITE_SUPABASE_URL?.trim();
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
// 1 tài khoản – 1 thiết bị (src/session-guard.ts): máy chủ báo FCO_OTHER_DEVICE → đăng xuất máy này, màn đăng nhập hiện lý do.
function otherDevice(reason: KickReason, sid: string | null) {
  if (typeof window === 'undefined') return;
  markOtherDevice(reason);
  window.dispatchEvent(new Event(OTHER_DEVICE_EVENT));
  // Lùi một nhịp: không gọi lại thư viện đăng nhập ngay trong yêu cầu vừa bị từ chối. Phiên trên máy chủ đã bị xoá nên chỉ cần xoá phiên trên máy.
  setTimeout(() => {
    void (async () => {
      // Tab khác cùng trình duyệt vừa đăng nhập lại: phiên đang lưu là phiên mới, không được xoá.
      const { data } = await accountClient!.auth.getSession();
      if (sid && data.session && sessionIdOf(data.session.access_token) !== sid) return;
      await accountClient!.auth.signOut({ scope: 'local' });
    })().catch(() => {});
  }, 0);
}
const sessionGuard = createSessionGuard(otherDevice, 60000, isServicePage());
// "Failed to fetch" lúc đăng nhập (người dùng 2026-12-05, ảnh màn đăng nhập): máy chủ vẫn chạy, là mạng của máy người chơi chập chờn
// (Wi-Fi / 4G rớt, đổi mạng, VPN / chặn quảng cáo). Yêu cầu ĐĂNG NHẬP / LÀM MỚI PHIÊN / ĐỌC (GET) lỗi mạng thì tự thử lại 2 lần (0,8 s, 2 s).
// Lệnh ghi (RPC mở gói, bán…) và gửi / nhập mã (signup, resend, recover, verify) KHÔNG thử lại: lần đầu có thể đã tới máy chủ, gửi lại là làm hai lần
// (mail thứ hai làm mã đầu mất hiệu lực, mã đã dùng thì báo hết hạn).
export const NETWORK_RETRY_DELAYS = [800, 2000];
export function retryableRequest(input: RequestInfo | URL, init?: RequestInit) {
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
  const path = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, 'http://x').pathname;
  return method === 'GET' || method === 'HEAD' || /\/auth\/v1\/token$/.test(path);
}
export function withNetworkRetry(send: typeof fetch, delays = NETWORK_RETRY_DELAYS, wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))): typeof fetch {
  return async (input, init) => {
    for (let attempt = 0; ; attempt++) {
      try { return await send(input, init); }
      catch (error) {
        // AbortError (hết giờ / huỷ) và lệnh ghi: trả lỗi ngay.
        if (!(error instanceof TypeError) || attempt >= delays.length || init?.signal?.aborted || !retryableRequest(input, init)) throw error;
        await wait(delays[attempt]);
      }
    }
  };
}
export const accountClient = url && key ? createClient(url, key, { global: { fetch: sessionGuard.fetch(withNetworkRetry((input, init) => fetch(input, init))) } }) : null;
if (accountClient && typeof window !== 'undefined') sessionGuard.watch(accountClient);

function record(value: unknown): CloudRecord {
  const row = value as CloudRecord | null;
  if (!row || !Number.isSafeInteger(row.revision) || row.revision < 1 || !validateSave(row.data)) {
    throw new Error('Bản lưu trên máy chủ không hợp lệ. Dữ liệu trên máy vẫn được giữ nguyên.');
  }
  return row;
}

export function saveRemote(userId: string): SaveRemote {
  const client = accountClient;
  if (!client) throw new Error('Chưa kết nối máy chủ tài khoản.');
  return {
    async load() {
      const { data, error } = await client.from('fco_game_saves').select('revision,data').eq('user_id', userId).abortSignal(AbortSignal.timeout(20000)).maybeSingle();
      if (error) throw new Error('Không tải được kho thẻ từ máy chủ. Hãy kiểm tra kết nối rồi thử lại.');
      if (!data) {
        const identity = await client.auth.getUser();
        if (identity.error || identity.data.user?.id !== userId) throw new Error('Tài khoản đã bị xóa hoặc phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.');
      }
      return data ? record(data) : null;
    },
    async revision() {
      const { data, error } = await client.from('fco_game_saves').select('revision').eq('user_id', userId).abortSignal(AbortSignal.timeout(20000)).maybeSingle();
      if (error) throw new Error('Mất kết nối với máy chủ.');
      return data ? Number(data.revision) : null;
    },
    async write(data, revision, merge = false) {
      // p_merge chỉ gửi khi cần để máy chủ chưa chạy migration kho thẻ vẫn nhận lệnh như cũ.
      const result = await client.rpc('fco_commit_save', { p_data: data, p_revision: revision, ...(merge ? { p_merge: true } : {}) }).abortSignal(AbortSignal.timeout(20000));
      if (result.error?.message.includes('FCO_SAVE_CONFLICT')) throw new SaveConflict();
      if (result.error?.message.includes('FCO_ACCOUNT_LOCKED')) throw new Error(ACCOUNT_LOCKED_MESSAGE);
      if (result.error?.message.includes(OTHER_DEVICE_CODE)) throw new Error(OTHER_DEVICE_MESSAGE);
      if (result.error) throw new Error('Chưa gửi được tiến trình lên máy chủ. Bản lưu vẫn còn trên máy này.');
      return record(result.data);
    },
  };
}

export const NETWORK_MESSAGE = 'Không kết nối được tới máy chủ tài khoản. Kiểm tra mạng (Wi-Fi / 4G), tắt VPN hoặc trình chặn quảng cáo, rồi bấm lại. Vẫn lỗi thì thử trình duyệt khác hoặc mạng khác.';
// Thư viện đăng nhập gộp cả lỗi 5xx của MÁY CHỦ vào AuthRetryableFetchError (người dùng 2026-12-31, ảnh màn Đặt mật khẩu mới):
// có mã 5xx nghĩa là đã tới được máy chủ, không được bảo người chơi đi kiểm tra mạng.
export function isServerError(error: unknown) {
  const e = error as { name?: string; status?: number } | null;
  return !!e && e.name === 'AuthRetryableFetchError' && (e.status ?? 0) >= 500;
}
export function isNetworkError(error: unknown) {
  const e = error as { name?: string; message?: string; status?: number } | null;
  return !!e && !isServerError(e) && (e.name === 'AuthRetryableFetchError' || /failed to fetch|load failed|networkerror|network request failed|fetch failed/i.test(e.message ?? ''));
}
export function accountError(error: unknown) {
  const code = (error as { code?: string })?.code;
  const messages: Record<string, string> = {
    invalid_credentials: 'Gmail / tên đăng nhập hoặc mật khẩu chưa đúng.',
    otp_expired: 'Mã xác nhận sai hoặc đã hết hạn. Hãy kiểm tra lại hoặc bấm Gửi lại mã.',
    email_exists: 'Gmail này đã được dùng cho tài khoản khác.',
    same_password: 'Mật khẩu mới phải khác mật khẩu cũ.',
    email_address_invalid: 'Địa chỉ Gmail chưa đúng.',
    user_banned: ACCOUNT_LOCKED_MESSAGE,
    email_not_confirmed: 'Hãy xác nhận email trước khi đăng nhập.',
    email_address_not_authorized: 'Chưa gửi được email xác nhận đến địa chỉ này. Vui lòng liên hệ quản trị game.',
    user_already_exists: 'Gmail này đã có tài khoản. Hãy đăng nhập hoặc dùng Quên mật khẩu.',
    weak_password: 'Mật khẩu chưa đủ mạnh. Hãy dùng ít nhất 8 ký tự.',
    over_email_send_rate_limit: 'Bạn gửi yêu cầu quá nhanh. Hãy đợi một lúc rồi thử lại.',
    over_request_rate_limit: 'Có quá nhiều yêu cầu. Hãy đợi một lúc rồi thử lại.',
    signup_disabled: 'Máy chủ đang tạm dừng đăng ký tài khoản mới.',
  };
  // Không tới được máy chủ (đã tự thử lại): fetch báo "Failed to fetch" (Chrome) / "Load failed" (Safari) / "NetworkError…" (Firefox).
  if (isNetworkError(error)) return NETWORK_MESSAGE;
  if (isServerError(error)) {
    const e = error as { status: number; message?: string };
    return `Máy chủ tài khoản đang bận hoặc gặp lỗi (${e.status}${e.message?.trim() ? `: ${e.message.trim().slice(0, 120)}` : ''}). Đợi khoảng 1 phút rồi bấm lại. Vẫn lỗi thì chụp màn hình này gửi quản trị game.`;
  }
  const wait = /after (\d+) seconds?/i.exec((error as { message?: string })?.message ?? '');
  if (wait && (code === 'over_email_send_rate_limit' || !code)) return `Vừa gửi mã xong. Đợi ${wait[1]} giây rồi bấm lại (mã cũ vẫn dùng được nếu chưa có mail mới).`;
  if (code && messages[code]) return messages[code];
  // Lỗi chưa có câu riêng (thường là gửi email thất bại do cấu hình SMTP): hiện kèm chi tiết để admin tra trong Supabase.
  const detail = (error as { message?: string })?.message?.trim();
  return detail ? `Không thực hiện được yêu cầu (${detail.slice(0, 160)}).` : 'Không thực hiện được yêu cầu. Kiểm tra kết nối rồi thử lại.';
}
