// Đặt lại mật khẩu bằng mã 6 số (người dùng 2026-12-31: bấm Đổi mật khẩu bị báo mất kết nối, bấm lại thì mã đã hết hạn).
// Hai bước: verifyOtp (mã dùng được MỘT lần, tạo phiên tạm) → updateUser. Mỗi bước tự thử lại khi rớt mạng / máy chủ bận,
// và nhớ đã qua bước nào để lần bấm sau không gửi lại mã đã dùng.
// File này không import gì của game để test (node) dùng được.
import type { SupabaseClient } from '@supabase/supabase-js';

type ResetAuth = Pick<SupabaseClient['auth'], 'verifyOtp' | 'updateUser' | 'signOut'>;
type AuthFailure = { name?: string; code?: string; status?: number };

export type ResetState = {
  verified: boolean;        // mã đã được nhận, đang giữ phiên tạm
  lostCode: string;         // mã đã gửi mà không nhận được trả lời (máy chủ có thể đã nhận)
  lostPassword: string;     // mật khẩu đã gửi mà không nhận được trả lời (máy chủ có thể đã đổi)
};
export const newResetState = (): ResetState => ({ verified: false, lostCode: '', lostPassword: '' });

export const RESET_RETRY_DELAYS = [800, 2000];
export const CODE_LOST_MESSAGE = 'Mạng bị rớt đúng lúc gửi mã nên mã này đã bị dùng mất. Bấm "Gửi lại mã" rồi nhập mã trong mail mới nhất.';
export const RESET_EXPIRED_MESSAGE = 'Phiên đổi mật khẩu đã hết hạn. Bấm "Gửi lại mã" rồi nhập mã trong mail mới nhất.';

// Rớt mạng hoặc máy chủ 5xx: chưa biết máy chủ đã làm hay chưa.
const transient = (e: AuthFailure) => e.name === 'AuthRetryableFetchError';
const sessionGone = (e: AuthFailure) => e.name === 'AuthSessionMissingError' || e.status === 401 || e.status === 403;

// Sửa thẳng vào state; xong thì trả về, lỗi thì ném lỗi của Supabase (hoặc Error có câu báo sẵn).
export async function resetPassword(auth: ResetAuth, input: { email: string; code: string; password: string }, state: ResetState,
  delays = RESET_RETRY_DELAYS, wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))) {
  for (let attempt = 0; !state.verified; attempt++) {
    const { error } = await auth.verifyOtp({ email: input.email, token: input.code, type: 'recovery' });
    if (!error) { state.verified = true; state.lostCode = ''; break; }
    if (transient(error)) {
      state.lostCode = input.code;
      if (attempt >= delays.length) throw error;
      await wait(delays[attempt]);
      continue;
    }
    if (error.code === 'otp_expired' && state.lostCode === input.code) throw new Error(CODE_LOST_MESSAGE);
    throw error;
  }
  for (let attempt = 0; ; attempt++) {
    const { error } = await auth.updateUser({ password: input.password });
    // Lần gửi trước mất trả lời nhưng máy chủ đã đổi rồi: báo "trùng mật khẩu cũ" nghĩa là xong.
    if (!error || (error.code === 'same_password' && state.lostPassword === input.password)) return;
    if (transient(error)) {
      state.lostPassword = input.password;
      if (attempt >= delays.length) throw error;
      await wait(delays[attempt]);
      continue;
    }
    if (sessionGone(error)) {
      Object.assign(state, newResetState());
      await auth.signOut({ scope: 'local' }).catch(() => {});
      throw new Error(RESET_EXPIRED_MESSAGE);
    }
    throw error;
  }
}
