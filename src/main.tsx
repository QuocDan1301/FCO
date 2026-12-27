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
import './ucl25-cards.css';
import './fac-cards.css';
import './ty26n-cards.css';
import './ml-cards.css';
import './my-cards.css';
import './db-cards.css';
import './pxr-cards.css';
import './bluelock-cards.css';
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
import './settings-panel.css';
import './card-geometry.css';
import './card-identity.css';
import './fco-layout.css';
import './missions-layout.css';
// Luôn là file CSS nạp SAU CÙNG (dấu --fco-css báo CSS đã vào đủ, tests/styles-guard.test.ts): thêm CSS mới thì đặt phía trên dòng này.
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

// Toàn bộ giao diện nằm trong 1 file CSS (~1,2 MB, thẻ <link> Vite chèn vào index.html). Mạng chập hoặc mở đúng lúc đang đẩy bản mới thì file này có thể
// lỗi trong khi JS vẫn chạy → trang hiện chữ trần, logo to (người dùng 2026-12-16: điện thoại Android toàn màn hình, rồi máy tính). Biến --fco-css
// (cuối screen-lock.css, file nạp sau cùng) cho biết CSS đã vào; thiếu thì tải lại file CSS bỏ qua bộ nhớ đệm (?r=…), vẫn thiếu thì báo lỗi + nút Thử lại.
const stylesOk = () => getComputedStyle(document.documentElement).getPropertyValue('--fco-css').trim() === '1';
const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));
async function ensureStyles() {
  for (let t = 0; t < 20 && !stylesOk(); t++) await wait(100);   // file gốc có thể còn đang tải
  const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="/assets/"]')];
  for (let attempt = 1; attempt <= 3 && !stylesOk() && links.length; attempt++) {
    status.textContent = `Đang tải lại giao diện (lần ${attempt})…`;
    // Chỉ tải lại file lỗi (thẻ <link> chưa có sheet); không xác định được thì tải lại cả.
    const broken = links.filter(l => !l.sheet);
    await Promise.all((broken.length ? broken : links).map(old => new Promise<void>(resolve => {
      const link = document.createElement('link');
      const url = new URL(old.href);
      url.searchParams.set('r', String(Date.now()));
      link.rel = 'stylesheet';
      if (old.crossOrigin !== null) link.crossOrigin = old.crossOrigin;
      link.href = url.href;
      const timer = window.setTimeout(() => { link.remove(); resolve(); }, 30000);
      link.onload = () => { window.clearTimeout(timer); resolve(); };
      link.onerror = () => { window.clearTimeout(timer); link.remove(); resolve(); };
      old.after(link);
    })));
    if (!stylesOk()) await wait(1000 * attempt);
  }
  if (!stylesOk()) throw new Error('Không tải được giao diện game. Kiểm tra kết nối rồi bấm Thử lại.');
}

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
    await ensureStyles();
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('player-detail-preview')) {
      const { default: PlayerDetailPreview } = await import('./PlayerDetailPreview');
      startup.remove();
      ReactDOM.createRoot(document.getElementById('root')!).render(<PlayerDetailPreview />);
      return;
    }
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('missions-preview')) {
      const { default: MissionsPreview } = await import('./MissionsPreview');
      startup.remove();
      ReactDOM.createRoot(document.getElementById('root')!).render(<MissionsPreview />);
      return;
    }
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('game-layout-preview')) {
      const { default: GameLayoutPreview } = await import('./GameLayoutPreview');
      startup.remove();
      ReactDOM.createRoot(document.getElementById('root')!).render(<GameLayoutPreview />);
      return;
    }
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('market-column-preview')) {
      const { default: MarketColumnPreview } = await import('./MarketColumnPreview');
      startup.remove();
      ReactDOM.createRoot(document.getElementById('root')!).render(<MarketColumnPreview />);
      return;
    }
    if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('card-calibration')) {
      const { default: CardCalibration } = await import('./CardCalibration');
      startup.remove();
      ReactDOM.createRoot(document.getElementById('root')!).render(<CardCalibration />);
      return;
    }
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
