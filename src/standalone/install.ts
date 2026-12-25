// Cài trang Quản trị về điện thoại / máy tính như một ứng dụng (người dùng 2026-12-25). Manifest riêng: public/quan-tri.webmanifest.
// Android / Chrome: trình duyệt gửi sự kiện beforeinstallprompt rất sớm nên file này phải được nạp trước khi vẽ trang.
// iPhone: Apple không cho trang tự mở hộp thoại cài, chỉ hướng dẫn được: Chia sẻ → Thêm vào MH chính.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
let saved: InstallEvent | null = null, installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); saved = e as InstallEvent; emit(); });
  window.addEventListener('appinstalled', () => { saved = null; installed = true; emit(); });
}

export type InstallWay = 'done' | 'prompt' | 'ios' | 'ios-other' | 'in-app' | 'manual';
/** Cách cài trên trình duyệt đang dùng. ua / touch truyền vào để kiểm tra được. */
export function installWay(ua: string, touch: number, standalone: boolean, canPrompt: boolean): InstallWay {
  if (standalone) return 'done';
  if (canPrompt) return 'prompt';
  if (/Zalo|FBAN|FBAV|Instagram|Line\//i.test(ua)) return 'in-app';
  // iPad đời mới tự nhận là máy Mac nhưng có màn cảm ứng.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return /CriOS|FxiOS|EdgiOS/.test(ua) ? 'ios-other' : 'ios';
  return 'manual';
}
export const isStandalone = () => installed || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
export const currentInstallWay = () => installWay(navigator.userAgent, navigator.maxTouchPoints, isStandalone(), !!saved);
export const onInstallChange = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export async function promptInstall() {
  const event = saved;
  if (!event) return;
  saved = null;
  try { await event.prompt(); await event.userChoice; } finally { emit(); }
}
