// Mã xác nhận tài khoản (supabase/migrations/202612100020_fco_account_verify.sql, người dùng 2026-12-10): tài khoản chưa xác nhận
// (trừ admin) bị chặn ngay khi vào game tới khi nhập đúng một mã do admin tạo ở trang Quản trị. Mã dùng 1 lần, ai nhập trước được.
import type { MaintenanceState } from './maintenance-state';

export const VERIFY_CODE_LENGTH = 10;
// Chỉ giữ chữ/số, viết hoa (người chơi gõ thường, thừa dấu cách hay gạch vẫn được) — giống fco_verify_hash phía máy chủ.
export const normalizeVerifyCode = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, VERIFY_CODE_LENGTH);
// Hiện trong ô nhập dạng XXXXX-XXXXX như mã admin gửi.
export const formatVerifyCode = (text: string) => { const code = normalizeVerifyCode(text); return code.length > 5 ? `${code.slice(0, 5)}-${code.slice(5)}` : code; };
export const verifyCodeComplete = (text: string) => normalizeVerifyCode(text).length === VERIFY_CODE_LENGTH;

// Máy chủ cũ (chưa chạy migration) không trả 'verified' → không chặn. Admin (bypass) không bao giờ bị chặn.
export const verifyBlocks = (state: MaintenanceState | null) => state?.verified === false && !state.bypass;

export type VerifyResult = { ok: true } | { ok: false; reason: 'wrong' | 'used' | 'locked'; left?: number; lockedUntil?: number };

const minutesLeft = (until: number, now: number) => Math.max(1, Math.ceil((until - now) / 60_000));
export function verifyResultMessage(result: VerifyResult, now = Date.now()): string {
  if (result.ok) return '';
  if (result.reason === 'locked' || (result.lockedUntil && result.left === 0)) {
    const head = result.reason === 'used' ? 'Mã này đã có người dùng. ' : result.reason === 'wrong' ? 'Mã không đúng. ' : '';
    return `${head}Bạn đã nhập sai quá nhiều lần, thử lại sau ${result.lockedUntil ? minutesLeft(result.lockedUntil, now) : 15} phút.`;
  }
  const tail = typeof result.left === 'number' ? ` Còn ${result.left} lần thử.` : '';
  return result.reason === 'used' ? `Mã này đã có người dùng, hãy xin admin mã khác.${tail}` : `Mã không đúng, kiểm tra lại rồi nhập lại.${tail}`;
}
