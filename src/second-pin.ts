// Mật khẩu cấp 2 (người dùng 2026-12-05): sau khi đăng nhập xem intro rồi nhập 4 số mới vào game; tải lại trang thì xem lại intro.
// Máy chủ giữ mã băm + đếm lần sai (202612050005_fco_second_pin.sql). Đã nhập đúng thì nhớ trên máy (localStorage) kèm giờ còn
// online gần nhất: off quá 5 giờ (người dùng 2026-12-05) thì vào game phải nhập lại; đăng xuất thì xoá ngay.
import { accountClient } from './account-client';

export const PIN_LENGTH = 4;
export const INTRO_KEY = 'fco-intro-pending';
const OK_PREFIX = 'fco-pin-ok:';
const session = (): Storage | null => { try { return typeof sessionStorage === 'undefined' ? null : sessionStorage; } catch { return null; } };

const local = (): Storage | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
// Off quá 5 giờ thì phải nhập lại. "Online" = đang mở game và tab đang hiện (AccountApp ghi giờ mỗi phút + lúc ẩn tab / rời trang).
export const PIN_IDLE_MS = 5 * 60 * 60 * 1000;
export function isPinOk(uid: string, now = Date.now()) {
  const seen = Number(local()?.getItem(OK_PREFIX + uid));
  // Giờ ghi lớn hơn bây giờ (chỉnh lùi đồng hồ máy) cũng coi như hết hạn.
  return Number.isFinite(seen) && seen > 0 && seen <= now + 60_000 && now - seen <= PIN_IDLE_MS;
}
export const markPinOk = (uid: string, now = Date.now()) => { try { local()?.setItem(OK_PREFIX + uid, String(now)); } catch { /* Không lưu được thì lần sau hỏi lại. */ } };
// Còn hạn thì ghi lại giờ online; đã hết hạn (off quá 5 giờ) thì không gia hạn, trả false để hiện lại bảng mật khẩu cấp 2.
export function touchPinOk(uid: string, now = Date.now()) {
  if (!isPinOk(uid, now)) return false;
  markPinOk(uid, now); return true;
}
export function clearPinOk() {
  for (const s of [local(), session()]) {   // session(): cờ kiểu cũ (nhớ theo tab) trước 2026-12-05
    if (!s) continue;
    try { for (let i = s.length - 1; i >= 0; i--) { const k = s.key(i); if (k?.startsWith(OK_PREFIX)) s.removeItem(k); } } catch { /* bỏ qua */ }
  }
}
// Cờ "vừa bấm Đăng nhập" (đặt trước khi gửi, bỏ nếu đăng nhập lỗi): đăng xuất rồi đăng nhập lại trong cùng lần tải trang vẫn xem intro.
export const setIntroPending = (on: boolean) => { try { if (on) session()?.setItem(INTRO_KEY, '1'); else session()?.removeItem(INTRO_KEY); } catch { /* bỏ qua */ } };
export const introPending = () => session()?.getItem(INTRO_KEY) === '1';
// Tải lại trang khi đang đăng nhập (người dùng 2026-12-05): chạy lại intro mỗi lần tải trang, còn mật khẩu cấp 2 đã nhập đúng (chưa off quá
// 5 giờ) thì không hỏi lại. Cờ nằm trong bộ nhớ trang nên mỗi lần tải lại là false. Game chạy lại trong iframe toàn màn hình (#fs-frame,
// html[data-fs-frame=inner]) thì coi như đã xem — người chơi vừa xem ở trang ngoài.
let introSeen = typeof document !== 'undefined' && document.documentElement.getAttribute('data-fs-frame') === 'inner';
export const introSeenThisLoad = () => introSeen;
export const markIntroSeen = () => { introSeen = true; };

export type PinStatus = { set: boolean; lockedUntil: number | null };
export type PinResult = { ok: true } | { ok: false; left?: number; lockedUntil?: number };
// Máy chủ chưa chạy migration mật khẩu cấp 2: không chặn ai (trả null) để người chơi vẫn vào được game.
const missing = (e: { code?: string; message?: string }) => e.code === 'PGRST202' || /could not find the function/i.test(e.message ?? '');
export async function pinStatus(): Promise<PinStatus | null> {
  const { data, error } = await accountClient!.rpc('fco_pin_status');
  if (error) { if (missing(error)) return null; throw error; }
  const d = data as { set?: boolean; lockedUntil?: number | null };
  return { set: !!d?.set, lockedUntil: d?.lockedUntil ?? null };
}
export async function pinSet(pin: string) {
  const { error } = await accountClient!.rpc('fco_pin_set', { p_pin: pin });
  if (error) throw new Error(/FCO_PIN_EXISTS/.test(error.message) ? 'FCO_PIN_EXISTS' : /FCO_PIN_FORMAT/.test(error.message) ? 'Mật khẩu cấp 2 phải gồm đúng 4 chữ số.' : error.message);
}
export async function pinVerify(pin: string): Promise<PinResult> {
  const { data, error } = await accountClient!.rpc('fco_pin_verify', { p_pin: pin });
  if (error) throw error;
  return data as PinResult;
}
export const lockText = (until: number) => `Nhập sai 5 lần nên tạm khoá tới ${new Date(until).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}. Hãy thử lại sau.`;
