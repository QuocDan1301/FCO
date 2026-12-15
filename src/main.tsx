import React from 'react';
import ReactDOM from 'react-dom/client';
import AccountApp from './AccountApp';
import { background, critical } from 'virtual:preload-assets';
import { asset } from './asset';
import { canLoadInBackground, isConstrainedDevice, preloadResources, tooManyFailed } from './preload';
import { assetParts, assetProgress } from './asset-progress';
import { ASSET_PARTS, assetPart } from './asset-groups';
import './styles.css';
import './prime-cards.css';
import './vietnam-cards.css';
import './prm-cards.css';
import './mdl-cards.css';
import './amb-cards.css';
import './uc-cards.css';
import './wg-cards.css';
import './ut-cards.css';
import './cu-cards.css';
import './gru-cards.css';
import './rtn-cards.css';
import './dc-cards.css';
import './cc-cards.css';
import './bld-cards.css';
import './wb-cards.css';
import './spt-cards.css';
import './bdo-cards.css';
import './hw23-cards.css';
import './ep24-cards.css';
import './ptg-cards.css';
import './le-cards.css';
import './hg-cards.css';
import './spl-cards.css';
import './ln-cards.css';
import './fa-cards.css';
import './lol-cards.css';
import './cap-cards.css';
import './boe21-cards.css';
import './btb-cards.css';
import './ebs-cards.css';
import './juventus-cards.css';
import './jnm-cards.css';
import './hr25-cards.css';
import './up26-cards.css';
import './live-cards.css';
import './hr24-cards.css';
import './chelsea-cards.css';
import './hr26-cards.css';
import './ld-cards.css';
import './ws-cards.css';
import './el-cards.css';
import './tsubasa-cards.css';
import './tsubasa-fx.css';
import './ch-cards.css';
import './naruto-cards.css';
import './naruto-fx.css';
import './db-fx.css';
import './dcb-cards.css';
import './dr-cards.css';
import './ts25-cards.css';
import './ty26-cards.css';
import './ml-cards.css';
import './my-cards.css';
import './db-cards.css';
import './pxr-cards.css';
import './tkl-cards.css';
import './card-names.css';
import './market.css';
import './inventory.css';
import './itm-sheen.css';
import './itm-badges.css';
import './itm-anim.css';
import './mobile.css';
import './fixed-screen.css';
import './phone.css';
import './home.css';
import './badges.css';
import './market-fco.css';
// Ô tick kiểu FC Online cho mọi checkbox: nạp sau cùng.
import './tickbox.css';
// Điện thoại / máy bảng: nạp sau cùng.
import './responsive.css';
// Điện thoại cầm ngang: nạp sau cùng.
import './landscape.css';
import './screen-lock.css';

// Khoá phóng to bằng 2 ngón trên iOS (Safari bỏ qua user-scalable=no); xem screen-lock.css.
for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, event => event.preventDefault(), { passive: false });
const startup = document.getElementById('startup')!;
const status = document.getElementById('boot-status')!;
const progress = document.getElementById('boot-progress')!;
const fill = document.getElementById('boot-fill')!;
const detail = document.getElementById('boot-detail')!;
// Logo màn tải: lớp vàng dâng theo % tải (index.html, .boot-mark --p); đủ 100% thì logo sáng nhấp nháy chờ vào game.
const mark = document.getElementById('boot-mark');
const loading = document.getElementById('boot-loading')!;
const retry = document.getElementById('boot-retry') as HTMLButtonElement;
const completed = new Set<string>();
let starting = false;

function ReadyGame() {
  React.useEffect(() => { startup.remove(); }, []);
  return <AccountApp />;
}

async function start() {
  if (starting) return;
  starting = true;
  retry.hidden = true;
  loading.hidden = false;
  startup.setAttribute('aria-busy', 'true');
  status.textContent = 'Đang tải game…';
  try {
    // Bản độc lập đã tải toàn bộ ảnh, nhạc và dữ liệu trong chính tệp HTML.
    const urls = window.__FCO_STANDALONE__ ? [] : critical.map(file => asset('/assets/' + file));
    const failed = await preloadResources(urls, ({ loaded, total }) => {
      const pct = total ? Math.floor(loaded / total * 100) : 100;
      progress.setAttribute('aria-valuenow', String(pct));
      fill.style.width = pct + '%';
      mark?.style.setProperty('--p', pct + '%');
      mark?.classList.toggle('is-done', pct >= 100);
      detail.textContent = total ? `${pct}% · ${loaded}/${total} tài nguyên` : 'Dữ liệu đã tải đầy đủ';
    }, completed);
    if (tooManyFailed(failed.length, urls.length)) throw new Error(`Còn ${failed.length} tài nguyên chưa tải được. Kiểm tra kết nối rồi thử lại.`);
    status.textContent = 'Đang chuẩn bị giao diện…';
    await document.fonts.ready;
    // Chế độ khung toàn màn hình (index.html, nút "Toàn màn hình & xoay ngang"): game chạy trong iframe, trang ngoài không dựng game của mình.
    if (window.__FCO_FRAME_HOST) return;
    const root = ReactDOM.createRoot(document.getElementById('root')!);
    window.__FCO_UNMOUNT = () => root.unmount();
    root.render(<React.StrictMode><ReadyGame /></React.StrictMode>);
    // Vào game rồi mới tải dần ảnh gói, hầm, hiệu ứng; lỗi ở đây không ảnh hưởng gì (trình duyệt tự tải lại khi cần).
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (!window.__FCO_STANDALONE__ && canLoadInBackground(connection) && !isConstrainedDevice()) {
      // Phần tải lúc vào game đã xong: vòng tròn trên thanh trên cùng tính cả phần đó vào tổng.
      const base = critical.length;
      assetProgress.update(base, base + background.length);
      // Bảng tiến độ theo phần: "Giao diện cơ bản" đã xong lúc vào game, các phần sau tải dần theo thứ tự.
      const partOf = new Map(background.map(file => [asset('/assets/' + file), assetPart(file)]));
      assetParts.init(ASSET_PARTS.map(p => ({ id: p.id, label: p.label, loaded: p.id === 'ui' ? base : 0, total: p.id === 'ui' ? base : background.filter(file => assetPart(file) === p.id).length })));
      window.setTimeout(() => { void preloadResources(background.map(file => asset('/assets/' + file)), ({ loaded, total }) => assetProgress.update(base + loaded, base + total), completed, fetch, 3, 1,
        url => { const id = partOf.get(url); if (id) assetParts.loaded(id); }).then(failed => { assetProgress.finish(failed.length); assetParts.finish(); }); }, 1500);
    }
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'Không tải được game. Hãy thử lại.';
    loading.hidden = true;
    retry.hidden = false;
    startup.setAttribute('aria-busy', 'false');
  } finally {
    starting = false;
  }
}

retry.onclick = () => { void start(); };
void start();

// Bản dev: dải cảnh báo đang nối Supabase thật (đỏ) hay dự án test .env.development.local (xanh); bản build không có mã này.
if (import.meta.env.DEV) void import('./dev-env-banner').then(m => m.showDevEnvBanner());

// Cho phép cài web thành ứng dụng trên máy; bản mothe.html và bản dev không dùng service worker.
if (import.meta.env.PROD && !window.__FCO_STANDALONE__ && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {});
}
