import { asset } from '../asset';

// Hoạt cảnh mở thẻ dựng bằng Blender (2026-12-23, nguồn ở D:\FCOvv-tmp\packfx): đường hầm (tunnel.py + post.py, 276 khung 30 fps,
// camera đi đúng đường cong cameraProgress / cameraPose bản thường; bản v2: 1,3 s cuối camera tăng tốc tới sát miệng hầm,
// miệng hầm sáng trắng tự phủ kín khung hình — đi xuyên qua lớp sáng, không làm trắng đều cả khung) và phông sân khấu ra thẻ
// (reveal.py + rpost.py, vòng lặp 180 khung, đường chân trời ở 79% chiều cao khung). Đổi video thì đổi tên file (-vN).
// Tải trước cả file về blob để phát không khựng; chưa tải xong / trình duyệt không phát được WebM VP9 thì dùng cảnh three.js và phông CSS cũ.
// Cửa hầm ở màn chờ (gate.py + gpost.py): gate = vòng lặp 90 khung lúc chờ, gateRun = 126 khung từ lúc thẻ bắt đầu xoay tới khi camera lao
// hết vào cửa (mốc thời gian bản thường; bản nhanh phát nhanh theo từng đoạn, xem ReadyTunnel). GATE_STILL = khung đầu, dùng cho mọi máy.
// tunnelBl = đường hầm riêng mùa BLUE LOCK (người dùng 2026-12-23: "Tạo cho tôi video mở thẻ đặc biệt cho mùa BLUE LOCK"; bltunnel.py + blpost.py):
// cùng đường camera / mốc thời gian với tunnel nên bảng thông tin, lửa, màn trắng cuối hầm ghim như cũ; thép xanh, 3 hàng rào xích bị sét đánh đứt,
// 3 khung ngũ giác thay vòng sáng, cuối hầm là cổng 5 cánh vỡ tung. Màu đã là màu mùa → không qua bộ lọc đổi tông vàng. Chỉ tải khi mở thẻ BLUE LOCK.
// tunnelPxr = đường hầm riêng mùa PXR (người dùng 2026-12-24: "Tạo cho tôi màn mở thẻ riêng của mùa PXR"; pxrtunnel.py + blpost.py), cùng quy ước như tunnelBl.
const SOURCES = { tunnel: asset('/assets/open/ham-mo-the-v2.webm'), tunnelBl: asset('/assets/open/ham-mo-the-bl-v1.webm'), tunnelPxr: asset('/assets/open/ham-mo-the-pxr-v1.webm'), stage: asset('/assets/open/san-khau-mo-the-v2.webm'), gate: asset('/assets/open/cua-ham-cho-v2.webm'), gateRun: asset('/assets/open/cua-ham-lao-v2.webm') };
export const GATE_STILL = asset('/assets/open/cua-ham-v2.webp');
// Phông sân khấu kết quả v2 (wall.py + rpost.py): tường LED cong để mặt đen, ảnh nền mùa ghép lên trong stageWall.ts. STAGE_STILL = khung đầu, cho máy không phát video.
export const STAGE_STILL = asset('/assets/open/san-khau-v2.webp');
// Ảnh sân khấu rộng gấp 1,6 khung (wall.py BLEED=1.6 + bpost.py, cùng tâm với phông): lót quanh video lúc camera từ miệng hầm trượt ra
// (cả khung thu nhỏ rồi lớn dần về đúng cỡ), để mép khung không hở. Chỉ máy phát video mới tải.
export const STAGE_WIDE = asset('/assets/open/san-khau-rong-v1.webp');
let wide: Promise<unknown> | undefined;
export function preloadStageWide() { wide ??= (() => { const image = new Image(); image.decoding = 'async'; image.src = STAGE_WIDE; return image.decode().catch(() => { wide = undefined; }); })(); }
export type OpenVideo = keyof typeof SOURCES;
const urls: Partial<Record<OpenVideo, string>> = {}, pending: Partial<Record<OpenVideo, Promise<boolean>>> = {};
let vp9: boolean | undefined;
export function canPlayOpenVideos() {
  if (vp9 === undefined) { try { vp9 = document.createElement('video').canPlayType('video/webm; codecs="vp9"') !== ''; } catch { vp9 = false; } }
  return vp9;
}
export function preloadOpenVideo(name: OpenVideo): Promise<boolean> {
  if (!canPlayOpenVideos()) return Promise.resolve(false);
  return pending[name] ??= fetch(SOURCES[name]).then(r => r.blob().then(blob => r.ok && blob.type.startsWith('video') ? blob : Promise.reject(new Error(String(r.status)))))
    .then(blob => { urls[name] = URL.createObjectURL(blob); return true; })
    .catch(() => { delete pending[name]; return false; });
}
export const openVideoUrl = (name: OpenVideo) => urls[name];
