import { accountClient } from './account-client';

// Mã xác thực 2 lớp cho admin (Google Authenticator / TOTP của Supabase Auth, migration 202612020002_fco_admin_mfa.sql).
// Máy chủ chỉ nhận lệnh admin khi phiên đăng nhập đã qua bước nhập mã (aal2), nên lộ mật khẩu hay phiên đăng nhập
// cũng không dùng được quyền admin nếu không có điện thoại cài mã.
export const ADMIN_MFA_EVENT = 'fco-admin-mfa';

export type AdminMfaStep =
  | { kind: 'ok' }
  | { kind: 'verify'; factorId: string }
  | { kind: 'enroll' };

function client() {
  if (!accountClient) throw new Error('Chưa kết nối máy chủ tài khoản.');
  return accountClient;
}

export async function adminHasAal2() {
  if (!accountClient) return false;
  const { data, error } = await accountClient.auth.mfa.getAuthenticatorAssuranceLevel();
  return !error && data?.currentLevel === 'aal2';
}

// Bước tiếp theo: đã đủ (aal2), cần nhập mã (đã cài), hoặc cần cài mã lần đầu.
export async function adminMfaStep(): Promise<AdminMfaStep> {
  if (await adminHasAal2()) return { kind: 'ok' };
  const { data, error } = await client().auth.mfa.listFactors();
  if (error) throw error;
  const factor = data.totp.find(f => f.status === 'verified');
  return factor ? { kind: 'verify', factorId: factor.id } : { kind: 'enroll' };
}

// Cài mã lần đầu: bỏ các lần cài dở (chưa xác nhận) rồi tạo mã mới, trả ảnh QR + khoá bí mật để nhập tay.
export async function enrollAdminTotp() {
  const auth = client().auth;
  const { data: list } = await auth.mfa.listFactors();
  for (const f of list?.all ?? []) if (f.factor_type === 'totp' && f.status !== 'verified') await auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await auth.mfa.enroll({ factorType: 'totp', friendlyName: `TFC VIP Admin ${new Date().toISOString().slice(0, 10)}`, issuer: 'TFC VIP' });
  if (error) throw error;
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

// Mã đã cài của tài khoản (kể cả khi phiên đã aal2): đổi mật khẩu luôn hỏi lại mã. null = chưa cài.
export async function adminTotpFactor(): Promise<string | null> {
  const { data, error } = await client().auth.mfa.listFactors();
  if (error) throw error;
  return data.totp.find(f => f.status === 'verified')?.id ?? null;
}

export async function verifyAdminTotp(factorId: string, code: string) {
  const { error } = await client().auth.mfa.challengeAndVerify({ factorId, code: code.replace(/\s+/g, '') });
  if (error) throw error;
  window.dispatchEvent(new Event(ADMIN_MFA_EVENT));
}

export function adminMfaError(error: unknown) {
  const code = (error as { code?: string })?.code;
  if (code === 'mfa_verification_failed' || code === 'invalid_code' || /invalid|expired/i.test((error as Error)?.message ?? '')) return 'Mã chưa đúng hoặc đã hết hạn. Hãy nhập mã mới đang hiện trên điện thoại.';
  if (code === 'mfa_totp_enroll_not_enabled' || code === 'mfa_totp_enroll_disabled') return 'Máy chủ chưa bật xác thực 2 lớp (TOTP). Vào Supabase → Authentication → Multi-Factor để bật.';
  if (code === 'over_request_rate_limit') return 'Nhập sai quá nhiều lần. Hãy đợi một lúc rồi thử lại.';
  return `Không xác thực được (${(error as Error)?.message?.slice(0, 160) ?? 'lỗi không rõ'}).`;
}