// Dải cảnh báo ở bản dev (npm run dev): đang nối Supabase THẬT của người chơi hay dự án TEST riêng (người dùng 2026-11-26:
// "test mở thẻ phải đồng bộ dữ liệu thì ảnh hưởng bản người chơi"). Chỉ nạp từ main.tsx khi import.meta.env.DEV nên bản build không chứa mã này.
// Tách bản test: copy .env.development.local.example thành .env.development.local (đã gitignore), điền địa chỉ + khoá dự án Supabase test,
// giữ VITE_ENV_LABEL=TEST. Có nhãn → dải xanh; không có nhãn mà vẫn nối Supabase → dải đỏ cảnh báo.
export type DevEnvInfo = { kind: 'real' | 'test'; host: string; label: string };
// Dự án Supabase THẬT của người chơi (địa chỉ đã công khai trong .env). Nối vào đây thì luôn đỏ, kể cả khi có nhãn TEST
// (2026-11-26: dev server khởi động trước khi .env.development.local lưu xong → nhãn TEST + địa chỉ thật, dải lại xanh).
export const PROD_SUPABASE_REF = 'qjxwgvcedzbdzsktyyof';

export function devEnvInfo(env: Partial<Record<string, string>>): DevEnvInfo | null {
  const url = env.VITE_SUPABASE_URL?.trim();
  if (!url) return null;
  let host = url;
  try { host = new URL(url).hostname; } catch { /* địa chỉ lạ: hiện nguyên chuỗi */ }
  const label = env.VITE_ENV_LABEL?.trim() ?? '';
  const prod = host.split('.')[0] === PROD_SUPABASE_REF || url.includes(PROD_SUPABASE_REF);
  return label && !prod ? { kind: 'test', host, label } : { kind: 'real', host, label };
}

export function devEnvText(info: DevEnvInfo) {
  return info.kind === 'test'
    ? `BẢN TEST · ${info.label} · ${info.host} · tách khỏi dữ liệu người chơi`
    : `⚠ ĐANG NỐI DỮ LIỆU THẬT · ${info.host}${info.label ? ` (có nhãn ${info.label} nhưng địa chỉ là dự án thật: tắt hết npm run dev rồi chạy lại)` : ''} · Đồng bộ dữ liệu, mở thẻ, tặng quà… đều ảnh hưởng người chơi`;
}

export function showDevEnvBanner(env: Partial<Record<string, string>> = (import.meta as { env?: Record<string, string> }).env ?? {}) {
  const info = devEnvInfo(env);
  if (!info || typeof document === 'undefined') return;
  const bar = document.createElement('div');
  bar.id = 'dev-env-banner';
  bar.setAttribute('role', 'note');
  bar.textContent = devEnvText(info);
  bar.style.cssText = [
    'position:fixed', 'top:0', 'left:50%', 'transform:translateX(-50%)', 'z-index:2147483000', 'pointer-events:none',
    'max-width:96vw', 'padding:2px 14px', 'border-radius:0 0 8px 8px', 'font:600 12px/1.5 system-ui,sans-serif', 'white-space:nowrap',
    'overflow:hidden', 'text-overflow:ellipsis', 'color:#fff', `background:${info.kind === 'test' ? '#1b7f3b' : '#c62828'}`, 'box-shadow:0 2px 8px #0008',
  ].join(';');
  document.body.appendChild(bar);
}