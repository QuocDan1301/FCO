// 1 tài khoản – 1 thiết bị cùng lúc (người dùng 2026-12-03; luật phiên hiện hành: migration 202612240030_fco_session_pages.sql).
// Máy chủ: chỉ một phiên GAME của tài khoản được chơi (phiên vào game sau cùng); phiên cũ gọi hàm nào cũng nhận FCO_OTHER_DEVICE.
// Game: khi mở báo máy chủ (fco_session_claim); máy cũ nhận FCO_OTHER_DEVICE ở lệnh kế tiếp hoặc ở lần hỏi định kỳ (fco_session_status,
// chỉ đọc) → tự đăng xuất và hiện lý do ở màn đăng nhập.
// Trang nạp / quản lý nạp / Quản trị (thẻ html có data-fco-page="service") khai phiên bằng fco_session_page: không đẩy game ra, nhưng phiên đó
// không gọi được hàm chơi (FCO_PAGE_SESSION) tới khi game mở bằng chính phiên đó.
// File này không import gì của game để account-client, wallet-state và test (node) cùng dùng được.
import type { SupabaseClient } from '@supabase/supabase-js';

export const OTHER_DEVICE_CODE = 'FCO_OTHER_DEVICE';
export const PAGE_SESSION_CODE = 'FCO_PAGE_SESSION';
export const OTHER_DEVICE_EVENT = 'fco-other-device';
export const OTHER_DEVICE_MESSAGE = 'Tài khoản vừa vào game ở nơi khác (thiết bị, trình duyệt hoặc cửa sổ ẩn danh khác) nên ở đây đã bị đăng xuất. Mỗi tài khoản chỉ chơi được ở 1 nơi cùng lúc.';
export const SESSION_CLOSED_MESSAGE = 'Phiên đăng nhập ở đây đã bị đóng, ví dụ vì mật khẩu vừa được đổi. Hãy đăng nhập lại.';
export type KickReason = 'other' | 'closed';
const NOTICE_KEY = 'fco-other-device';
const noticeText = (reason: string) => (reason === 'closed' ? SESSION_CLOSED_MESSAGE : OTHER_DEVICE_MESSAGE);

// Ghi nhớ "vừa bị out" và lý do qua lần dựng lại màn đăng nhập (sự kiện có thể tới trước khi màn đăng nhập kịp lắng nghe).
export function markOtherDevice(reason: KickReason = 'other') { try { sessionStorage.setItem(NOTICE_KEY, reason); } catch { /* trình duyệt chặn bộ nhớ phiên */ } }
// Câu cần hiện ở màn đăng nhập ('' = không vừa bị out); đọc xong thì xoá.
export function takeOtherDevice(): string {
  try { const reason = sessionStorage.getItem(NOTICE_KEY); if (reason === null) return ''; sessionStorage.removeItem(NOTICE_KEY); return noticeText(reason); } catch { return ''; }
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

// Mã phiên của yêu cầu (lấy từ header Authorization supabase-js gắn vào).
function sessionOfRequest(init?: RequestInit): string | null {
  try { return sessionIdOf(new Headers(init?.headers).get('Authorization')?.replace(/^Bearer /i, '')); } catch { return null; }
}
export const isServicePage = () => typeof document !== 'undefined' && document.documentElement?.dataset?.fcoPage === 'service';

// onOther(lý do, phiên bị out). service: trang nạp / Quản trị, chỉ khai phiên 'page'.
export function createSessionGuard(onOther: (reason: KickReason, sid: string | null) => void, every = 60000, service = false) {
  let current: string | null = null;            // phiên đang dùng trên máy này
  let claimed: string | null = null;            // phiên đã báo máy chủ
  let kicked: string | null | undefined;        // phiên đã báo "bị out" (mỗi phiên chỉ báo một lần)
  let offUntil = 0;
  let oldServer = false;                        // máy chủ chưa có fco_session_status
  let register: (() => Promise<unknown>) | null = null;
  let upgrading: Promise<unknown> | null = null;
  const kick = (reason: KickReason) => { if (kicked === current) return; kicked = current; onOther(reason, current); };
  return {
    // Bọc fetch của supabase-js: lệnh nào bị máy chủ từ chối vì FCO_OTHER_DEVICE cũng dẫn tới đăng xuất, không phải sửa từng chỗ gọi.
    fetch(inner: typeof fetch): typeof fetch {
      return async (input, init) => {
        const response = await inner(input, init);
        if (response.ok) return response;
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (!url.includes('/rest/v1/rpc/')) return response;
        let text = '';
        try { text = await response.clone().text(); } catch { /* không đọc được thân lỗi */ }
        // Phiên này mới khai cho trang nạp / Quản trị (cùng trình duyệt) mà giờ mở game: khai lại là game rồi gửi lại đúng một lần.
        // Máy chủ từ chối trước khi làm gì nên gửi lại không bị làm hai lần.
        if (text.includes(PAGE_SESSION_CODE) && !service && register && !(input instanceof Request)) {
          upgrading ??= register().finally(() => { upgrading = null; });
          await upgrading.catch(() => {});
          return inner(input, init);
        }
        if (text.includes(OTHER_DEVICE_CODE)) {
          // Lệnh gửi từ phiên trước, trả lời tới sau khi đã đăng nhập lại: không được làm out phiên mới.
          const from = sessionOfRequest(init);
          if (!from || !current || from === current) kick(/"hint"\s*:\s*"closed"/.test(text) ? 'closed' : 'other');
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
          const { error } = await client.rpc(service ? 'fco_session_page' : 'fco_session_claim');
          if (missing(error)) { offUntil = Date.now() + 600000; claimed = null; }
          // Lỗi mạng: thử lại ở lần kiểm tra sau. FCO_OTHER_DEVICE thì lớp bọc fetch đã xử lý.
          else if (error && !String(error.message).includes(OTHER_DEVICE_CODE) && claimed === sid) claimed = null;
        } catch { if (claimed === sid) claimed = null; }
      };
      register = async () => { await client.rpc('fco_session_claim'); };
      let last = 0;
      const check = async () => {
        if (!current || document.visibilityState !== 'visible' || Date.now() < offUntil) return;
        if (claimed !== current) { await claim(); return; }
        last = Date.now();
        try {
          // Chỉ đọc (GET, hàm stable): gọi định kỳ không ghi, không khoá gì trên máy chủ.
          if (!oldServer) {
            const { data, error } = await client.rpc('fco_session_status', {}, { get: true });
            if (!missing(error)) { if (data === 'other' || data === 'closed') kick(data); return; }
            oldServer = true;
          }
          // Máy chủ chưa chạy 202612240030: hỏi hàm cũ (không biết lý do).
          const old = await client.rpc('fco_session_superseded', {}, { get: true });
          if (missing(old.error)) offUntil = Date.now() + 600000; else if (old.data === true) kick('other');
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
