// 1 tài khoản – 1 thiết bị cùng lúc (người dùng 2026-12-03, migration 202612030002_fco_single_device.sql).
// Máy chủ: phiên đăng nhập mới nhất của tài khoản mới được chơi; phiên cũ gọi hàm nào cũng nhận FCO_OTHER_DEVICE.
// Game: sau khi đăng nhập / mở game báo máy chủ đóng các phiên cũ (fco_session_claim); máy cũ nhận FCO_OTHER_DEVICE ở lệnh kế tiếp
// hoặc ở lần hỏi định kỳ (fco_session_superseded, chỉ đọc) → tự đăng xuất và hiện thông báo ở màn đăng nhập.
// File này không import gì của game để account-client, wallet-state và test (node) cùng dùng được.
import type { SupabaseClient } from '@supabase/supabase-js';

export const OTHER_DEVICE_CODE = 'FCO_OTHER_DEVICE';
export const OTHER_DEVICE_EVENT = 'fco-other-device';
export const OTHER_DEVICE_MESSAGE = 'Tài khoản vừa được đăng nhập trên thiết bị khác nên thiết bị này đã bị đăng xuất. Mỗi tài khoản chỉ chơi được trên 1 thiết bị cùng lúc.';
const NOTICE_KEY = 'fco-other-device';

// Ghi nhớ "vừa bị out" qua lần dựng lại màn đăng nhập (sự kiện có thể tới trước khi màn đăng nhập kịp lắng nghe).
export function markOtherDevice() { try { sessionStorage.setItem(NOTICE_KEY, '1'); } catch { /* trình duyệt chặn bộ nhớ phiên */ } }
export function takeOtherDevice() {
  try { const had = sessionStorage.getItem(NOTICE_KEY) === '1'; if (had) sessionStorage.removeItem(NOTICE_KEY); return had; } catch { return false; }
}

// Mã phiên đăng nhập (session_id) nằm trong access token của Supabase; làm mới token không đổi mã này, đăng nhập lại thì đổi.
export function sessionIdOf(token: string | null | undefined): string | null {
  try {
    const part = token!.split('.')[1];
    const bytes = Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const id = (JSON.parse(new TextDecoder().decode(bytes)) as { session_id?: unknown }).session_id;
    return typeof id === 'string' && id ? id : null;
  } catch { return null; }
}

type RpcError = { code?: string; message?: string } | null;
// Máy chủ chưa chạy migration: không hỏi dồn, 10 phút sau mới thử lại.
const missing = (error: RpcError) => !!error && (error.code === 'PGRST202' || /Could not find the function/i.test(error.message ?? ''));

export function createSessionGuard(onOther: () => void, every = 60000) {
  let current: string | null = null;            // phiên đang dùng trên máy này
  let claimed: string | null = null;            // phiên đã báo máy chủ
  let kicked: string | null | undefined;        // phiên đã báo "bị out" (mỗi phiên chỉ báo một lần)
  let offUntil = 0;
  const kick = () => { if (kicked === current) return; kicked = current; onOther(); };
  return {
    // Bọc fetch của supabase-js: lệnh nào bị máy chủ từ chối vì FCO_OTHER_DEVICE cũng dẫn tới đăng xuất, không phải sửa từng chỗ gọi.
    fetch(inner: typeof fetch): typeof fetch {
      return async (input, init) => {
        const response = await inner(input, init);
        if (!response.ok) {
          const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
          if (url.includes('/rest/v1/rpc/')) {
            try { if ((await response.clone().text()).includes(OTHER_DEVICE_CODE)) kick(); } catch { /* không đọc được thân lỗi */ }
          }
        }
        return response;
      };
    },
    watch(client: SupabaseClient) {
      const claim = async () => {
        const sid = current;
        if (!sid || claimed === sid || Date.now() < offUntil) return;
        claimed = sid;
        try {
          const { error } = await client.rpc('fco_session_claim');
          if (missing(error)) { offUntil = Date.now() + 600000; claimed = null; }
          // Lỗi mạng: thử lại ở lần kiểm tra sau. FCO_OTHER_DEVICE thì lớp bọc fetch đã xử lý.
          else if (error && !String(error.message).includes(OTHER_DEVICE_CODE) && claimed === sid) claimed = null;
        } catch { if (claimed === sid) claimed = null; }
      };
      let last = 0;
      const check = async () => {
        if (!current || document.visibilityState !== 'visible' || Date.now() < offUntil) return;
        if (claimed !== current) { await claim(); return; }
        last = Date.now();
        try {
          // Chỉ đọc (GET, hàm stable): gọi định kỳ không ghi, không khoá gì trên máy chủ.
          const { data, error } = await client.rpc('fco_session_superseded', {}, { get: true });
          if (missing(error)) offUntil = Date.now() + 600000; else if (data === true) kick();
        } catch { /* mất mạng: lần sau hỏi lại */ }
      };
      client.auth.onAuthStateChange((_event, session) => {
        current = sessionIdOf(session?.access_token);
        // Không gọi máy chủ ngay trong callback (supabase-js đang giữ khoá phiên).
        if (current && claimed !== current) setTimeout(() => void claim(), 0);
      });
      setInterval(() => void check(), every);
      // Quay lại tab / mở lại máy cũ: hỏi ngay (cách lần hỏi trước ít nhất 15 giây).
      document.addEventListener('visibilitychange', () => { if (Date.now() - last >= 15000) void check(); });
    },
  };
}
