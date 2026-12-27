import FlameJet from "./FlameJet";
import LeapFx, { type LeapGeo } from "./LeapFx";
import { OVR_WHITE } from './ovr-color';
import { UPGRADE_STAND } from "./UpgradeStand";
import { useEffect, useRef, useState } from "react";
import UpgradeMusic from "./UpgradeMusic";
import { fitScale } from "./device";
import type { CSSProperties, ReactNode } from "react";
import {
  CirclePlus,
  RefreshCcw,
  ShieldPlus,
  SkipForward,
} from "lucide-react";
import { getPlayer, money, ovr } from "./game";
import { marketQuote } from "./market";
import type { Card, Tier } from "./game";
import { asset } from "./asset";
import { BODY_REF } from "./card-body";
import { CARD_CANVAS, CARD_PANEL } from "./card-geometry";
import { CARD_ASPECT, CARD_TRACK, CARD_TRACK_FPS } from "./upgrade-track";
import { CARD_TRACK_BAC, CARD_TRACK_BAC_FPS } from "./upgrade-track-bac";
import { CARD_TRACK_VANG, CARD_TRACK_VANG_FPS } from "./upgrade-track-vang";
import { CARD_TRACK_BK, CARD_TRACK_BK_FPS } from "./upgrade-track-bk";
import { STAGE14 } from "./upgrade-track-14";
import { RESULT_LOOP_FROM, RESULT_TRACK, RESULT_TRACK_FPS } from "./upgrade-result-track";
import { RESTORE_FLASH, RESTORE_LOOP_FROM, RESTORE_TRACK, RESTORE_TRACK_FPS } from "./upgrade-restore-track";
import { RESTORE_FLASH as RESTORE_BAC_FLASH, RESTORE_LOOP_FROM as RESTORE_BAC_LOOP_FROM, RESTORE_TRACK as RESTORE_BAC_TRACK, RESTORE_TRACK_FPS as RESTORE_BAC_FPS } from "./upgrade-restore-track-bac";
import { RESTORE_FLASH as RESTORE_VANG_FLASH, RESTORE_LOOP_FROM as RESTORE_VANG_LOOP_FROM, RESTORE_TRACK as RESTORE_VANG_TRACK, RESTORE_TRACK_FPS as RESTORE_VANG_FPS } from "./upgrade-restore-track-vang";
import { RESTORE_FLASH as RESTORE_BK_FLASH, RESTORE_LOOP_FROM as RESTORE_BK_LOOP_FROM, RESTORE_TRACK as RESTORE_BK_TRACK, RESTORE_TRACK_FPS as RESTORE_BK_FPS } from "./upgrade-restore-track-bk";
import { RESULT_LOOP_FROM as RESULT_BAC_LOOP_FROM, RESULT_TRACK as RESULT_BAC_TRACK, RESULT_TRACK_FPS as RESULT_BAC_FPS } from "./upgrade-result-track-bac";
import { RESULT_LOOP_FROM as RESULT_VANG_LOOP_FROM, RESULT_TRACK as RESULT_VANG_TRACK, RESULT_TRACK_FPS as RESULT_VANG_FPS } from "./upgrade-result-track-vang";
import { RESULT_LOOP_FROM as RESULT_BK_LOOP_FROM, RESULT_TRACK as RESULT_BK_TRACK, RESULT_TRACK_FPS as RESULT_BK_FPS } from "./upgrade-result-track-bk";
import { FAIL_LOOP_FROM, FAIL_TRACK, FAIL_TRACK_FPS } from "./upgrade-fail-track";
import { FAIL_LOOP_FROM as FAIL_BAC_LOOP_FROM, FAIL_TRACK as FAIL_BAC_TRACK, FAIL_TRACK_FPS as FAIL_BAC_FPS } from "./upgrade-fail-track-bac";
import { FAIL_LOOP_FROM as FAIL_VANG_LOOP_FROM, FAIL_TRACK as FAIL_VANG_TRACK, FAIL_TRACK_FPS as FAIL_VANG_FPS } from "./upgrade-fail-track-vang";
import { FAIL_LOOP_FROM as FAIL_BK_LOOP_FROM, FAIL_TRACK as FAIL_BK_TRACK, FAIL_TRACK_FPS as FAIL_BK_FPS } from "./upgrade-fail-track-bk";
import "./upgrade-confirm.css";

// Bản đã xoá thẻ / khung / chữ in sẵn của chodapthe.mp4 (scripts/clean-upgrade-video.py), rồi xoá màn hình trên khán đài phía trên bên phải
// (scripts/clean_corner_screens.py, người dùng 2026-11-29) → chodapthe-v8.webm. Trình duyệt không phát được WebM VP9 thì onError → sân khấu CSS.
const UPGRADE_BG_VIDEO = asset("/assets/update/chodapthe-v8.webm");
// Mức bạc (đập lên +5 … +7, người dùng 2026-11-27): chodapthe-bac-v2.webm (scripts/clean-upgrade-video-bac.py rồi fix-chodapthe-bac-panel.py: nền tối khung thông tin in sẵn bên phải thay bằng tường sân khấu, sáng theo đèn) — cùng góc máy, thẻ cùng chỗ với bản đồng.
// Các màn sau (đập, kết quả) chưa có bản bạc nên vẫn dùng bộ video đồng.
// Mức vàng (đập lên +8 … +10, người dùng 2026-11-27): chodapthe-vang-v2.webm (scripts/clean-upgrade-video-vang.py), thẻ in cùng chỗ bản bạc.
// Mức bạch kim (đập lên +11 … +13, người dùng 2026-11-28): chodapthe-bk-v2.webm (scripts/clean-upgrade-video-bk.py), thẻ in cùng chỗ bản bạc.
// Cả ba bản đã xoá thêm màn hình trên khán đài phía trên bên phải (scripts/clean_corner_screens.py, người dùng 2026-11-29) → -v3.
const UPGRADE_BG_VIDEO_BY_TIER: Partial<Record<string, string>> = { silver: asset("/assets/update/chodapthe-bac-v3.webm"), gold: asset("/assets/update/chodapthe-vang-v3.webm"), platinum: asset("/assets/update/chodapthe-bk-v3.webm"),
  // Mức +14 … +16 (người dùng 2026-12-22): sân khấu tự dựng bằng Blender, màu theo huy hiệu lv-14; cả 7 video cùng tư thế thẻ (src/upgrade-track-14.ts).
  prism: asset("/assets/update/chodapthe-14-v1.webm") };
// Màn đập thẻ (người dùng 2026-11-26): video dapthe-v1.webm (bản đã xoá thẻ in / 00+ / nút Bỏ qua, scripts/clean-dapthe-video.py) phát đúng lúc dồn năng lượng,
// khối sân khấu (.uc-zoom, kéo theo thẻ thật + hiệu ứng) bám tư thế thẻ in từng khung (src/upgrade-track.ts).
// 2026-11-29: cả 4 video đập đã xoá hai màn hình trên khán đài (scripts/clean_corner_screens.py, dò phối cảnh ORB theo máy quay) → tên mới.
const UPGRADE_CHARGE_VIDEO = asset("/assets/update/dapthe-v3.webm");
// Mức bạc (người dùng 2026-11-27): dapthe-bac-v1.webm (scripts/clean-dapthe-video-bac.py) + tư thế thẻ src/upgrade-track-bac.ts. Khung cuối trùng tư thế
// khung đầu của video kết quả đồng nên nối tiếp kqlen / kqrot không nhảy.
type Track = readonly (readonly [number, number, number])[];
const CHARGE_BY_TIER: Partial<Record<string, { src: string; track: Track; fps: number }>> = {
  silver: { src: asset("/assets/update/dapthe-bac-v2.webm"), track: CARD_TRACK_BAC, fps: CARD_TRACK_BAC_FPS },
  // Mức vàng (người dùng 2026-11-28): dapthe-vang-v1.webm (scripts/clean-dapthe-video-vang.py) + src/upgrade-track-vang.ts.
  gold: { src: asset("/assets/update/dapthe-vang-v2.webm"), track: CARD_TRACK_VANG, fps: CARD_TRACK_VANG_FPS },
  // Mức bạch kim (người dùng 2026-11-28): dapthe-bk-v1.webm (scripts/clean-dapthe-video-bk.py) + src/upgrade-track-bk.ts.
  platinum: { src: asset("/assets/update/dapthe-bk-v2.webm"), track: CARD_TRACK_BK, fps: CARD_TRACK_BK_FPS },
  prism: { src: asset("/assets/update/dapthe-14-v5.webm"), track: STAGE14.charge, fps: 30 },
};
const CHARGE_DEFAULT = { src: UPGRADE_CHARGE_VIDEO, track: CARD_TRACK as Track, fps: CARD_TRACK_FPS };
// Kết quả thành công (người dùng 2026-11-26): kqlen-v12.webm (giữ trọn 5 s; xoá cầu thủ 3D bằng lật gương theo bên có cầu thủ + lấp dải giữa, xoá thẻ in, tiêu đề / thanh kết quả in; scripts/clean-kqlen-video.py)
// phát tiếp ngay sau cảnh loé trắng: máy quay lùi ra, thẻ đứng trên bục, pháo hoa + đèn quét; hết thì lặp từ RESULT_LOOP_FROM.
// 2026-11-29: kqlen-v13 / -bac-v3 / -vang-v2 / -bk-v2 = bản trước đã xoá màn hình khán đài hai góc (scripts/clean_corner_screens.py, CONFIG KQLEN).
// 2026-11-30: kqlen-v14 = bản quay mới Videos\1129(1).mp4 (scripts/clean-kqlen-video-v14.py: xoá cầu thủ 3D, tiêu đề in, ô cảnh báo; rồi xoá màn hình góc).
// Khôi phục cấp thẻ mức đồng (người dùng 2026-11-28; video mới 2026-11-30): khoiphuc-v15.webm (scripts/clean-khoiphuc-video-v14.py --chamber, hiệu ứng buồng bảo vệ) —
// phát tiếp sau video thẻ rớt 0,5 s sau khi thẻ rớt. Trước lúc loé trắng (RESTORE_FLASH) thẻ hiện cấp đã rớt, sau đó hiện cấp được giữ.
const UPGRADE_RESTORE_VIDEO = asset("/assets/update/khoiphuc-v15.webm");
// Ăn mừng sau khôi phục mức đồng (người dùng 2026-11-30): ketkhoiphuc-v2.webm (scripts/clean-ketkhoiphuc-video.py --chamber), nối khung cuối khoiphuc-v15, thẻ đứng
// yên đúng tư thế cuối RESTORE_TRACK. Phát hết thì tua về RESTORE_KET_LOOP_FROM (giây; cuối video đã hoà về đó).
const UPGRADE_RESTORE_KET_VIDEO = asset("/assets/update/ketkhoiphuc-v2.webm");
const RESTORE_KET_LOOP_FROM = 10 / 30;
// Video khôi phục theo mức của cấp đang đập lên (như FAIL_BY_TIER). ket: đoạn ăn mừng nối sau (null: video đã có đoạn ăn mừng ở cuối, lặp đoạn cuối).
type RestoreVideo = { src: string; track: Track; fps: number; flash: number; loopFrom: number; ket: string | null; ketLoopFrom: number };
const RESTORE_DEFAULT: RestoreVideo = { src: UPGRADE_RESTORE_VIDEO, track: RESTORE_TRACK, fps: RESTORE_TRACK_FPS, flash: RESTORE_FLASH, loopFrom: RESTORE_LOOP_FROM, ket: UPGRADE_RESTORE_KET_VIDEO, ketLoopFrom: RESTORE_KET_LOOP_FROM };
const RESTORE_BY_TIER: Partial<Record<string, RestoreVideo>> = {
  // Mức bạc +5…+7 (người dùng 2026-11-30): khoiphuc-bac-v1-fixed.webm (scripts/clean-khoiphuc-video-bac.py --chamber: buồng bảo vệ thay lồng thép).
  silver: { src: asset("/assets/update/khoiphuc-bac-v1-fixed.webm"), track: RESTORE_BAC_TRACK, fps: RESTORE_BAC_FPS, flash: RESTORE_BAC_FLASH, loopFrom: RESTORE_BAC_LOOP_FROM,
    // Ăn mừng nối sau (người dùng 2026-11-30): ketkhoiphuc-bac-v1.webm (clean-khoiphuc-video-bac.py --ket), lặp từ khung 12.
    ket: asset("/assets/update/ketkhoiphuc-bac-v1.webm"), ketLoopFrom: 12 / 30 },
  // Mức vàng +8…+10 (người dùng 2026-11-30): khoiphuc-vang-v1.webm (scripts/clean-khoiphuc-video-bac.py --vang, kiểu buồng bảo vệ).
  gold: { src: asset("/assets/update/khoiphuc-vang-v1.webm"), track: RESTORE_VANG_TRACK, fps: RESTORE_VANG_FPS, flash: RESTORE_VANG_FLASH, loopFrom: RESTORE_VANG_LOOP_FROM,
    // Ăn mừng nối sau (người dùng 2026-11-30): ketkhoiphuc-vang-v1.webm (clean-khoiphuc-video-bac.py --vang --ket), lặp từ khung 12.
    ket: asset("/assets/update/ketkhoiphuc-vang-v1.webm"), ketLoopFrom: 12 / 30 },
  // Mức bạch kim +11 trở lên (người dùng 2026-11-30): khoiphuc-bk-v1.webm (scripts/clean-khoiphuc-video-bac.py --bk; giữ khung tam giác, hiệu ứng buồng bảo vệ).
  platinum: { src: asset("/assets/update/khoiphuc-bk-v1.webm"), track: RESTORE_BK_TRACK, fps: RESTORE_BK_FPS, flash: RESTORE_BK_FLASH, loopFrom: RESTORE_BK_LOOP_FROM,
    // Ăn mừng nối sau (người dùng 2026-11-30): ketkhoiphuc-bk-v1.webm (clean-khoiphuc-video-bac.py --bk --ket), lặp từ khung 12.
    ket: asset("/assets/update/ketkhoiphuc-bk-v1.webm"), ketLoopFrom: 12 / 30 },
  // +14 … +16 (dựng theo Videos/khoiphucc.mp4, người dùng 2026-12-22: chữ số đếm chạy trên tường, không buồng bảo vệ): loé ở khung 147; đoạn ăn mừng 90 khung tự khép vòng nên lặp từ đầu.
  prism: { src: asset("/assets/update/khoiphuc-14-v2.webm"), track: STAGE14.restore, fps: 30, flash: 147 / 30, loopFrom: 162 / 30, ket: asset("/assets/update/ketkhoiphuc-14-v2.webm"), ketLoopFrom: 0 },
};
const UPGRADE_RESULT_VIDEO = asset("/assets/update/kqlen-v14.webm");
// Đoạn ăn mừng (người dùng 2026-11-26): ket-v2.webm (đã xoá cầu thủ 3D bằng lật gương, thẻ in, thanh kết quả in; scripts/clean-ket-video.py)
// nối tiếp khi video kết quả phát hết, cùng góc máy / tư thế thẻ với khung cuối kqlen, tự lặp (cuối đã hoà về đầu).
// 2026-11-29: ket-v3 = ket-v2 đã xoá màn hình khán đài hai góc (scripts/clean_corner_screens.py, CONFIG KET).
const UPGRADE_KET_VIDEO = asset("/assets/update/ket-v3.webm");
// Mức bạc (người dùng 2026-11-27): kqlen-bac-v2.webm (scripts/clean-kqlen-video-bac.py) rồi ăn mừng ket-bac-v1.webm (scripts/clean-ket-video-bac.py,
// cùng tư thế thẻ cuối kqlen-bac). ket: video ăn mừng nối sau khi video kết quả phát hết.
// ket null: chưa có đoạn ăn mừng riêng → hết video kết quả thì lặp đoạn cuối (không nối sang sân khấu khác màu).
const RESULT_BY_TIER: Partial<Record<string, { src: string; track: Track; fps: number; loopFrom: number; ket: string | null }>> = {
  silver: { src: asset("/assets/update/kqlen-bac-v3.webm"), track: RESULT_BAC_TRACK, fps: RESULT_BAC_FPS, loopFrom: RESULT_BAC_LOOP_FROM, ket: asset("/assets/update/ket-bac-v2.webm") },
  // Mức vàng (người dùng 2026-11-28): kqlen-vang-v1.webm (scripts/clean-kqlen-video-vang.py), nối khung cuối dapthe-vang; ăn mừng ket-vang-v1.webm (scripts/clean-ket-video-vang.py).
  gold: { src: asset("/assets/update/kqlen-vang-v2.webm"), track: RESULT_VANG_TRACK, fps: RESULT_VANG_FPS, loopFrom: RESULT_VANG_LOOP_FROM, ket: asset("/assets/update/ket-vang-v2.webm") },
  // Mức bạch kim (người dùng 2026-11-28): kqlen-bk-v1.webm (scripts/clean-kqlen-video-bk.py), nối khung cuối dapthe-bk; ăn mừng ket-bk-v1.webm (scripts/clean-ket-video-bk.py).
  platinum: { src: asset("/assets/update/kqlen-bk-v2.webm"), track: RESULT_BK_TRACK, fps: RESULT_BK_FPS, loopFrom: RESULT_BK_LOOP_FROM, ket: asset("/assets/update/ket-bk-v2.webm") },
  // Chỗ nối làm theo FC Online (người dùng 2026-12-22, đã so từng khung với bộ -bk): dapthe không sáng dần, 2 khung cuối đèn tắt; kqlen = đúng 1 khung trắng rồi cắt thẳng vào cảnh máy quay đứng yên;
  // kqrot không có khung trắng, mở đầu tối như 2 khung đèn tắt rồi hiện dần trong 14 khung (người dùng: khung đèn tắt → cảnh sáng làm kết quả rớt không mượt). +14 … +16: khung 25 trở đi trùng ket-14 (lặp 129 khung) nên nối sang ăn mừng không nhảy hình.
  prism: { src: asset("/assets/update/kqlen-14-v8.webm"), track: STAGE14.result, fps: 30, loopFrom: 25 / 30, ket: asset("/assets/update/ket-14-v4.webm") },
};
const RESULT_DEFAULT = { src: UPGRADE_RESULT_VIDEO, track: RESULT_TRACK as Track, fps: RESULT_TRACK_FPS, loopFrom: RESULT_LOOP_FROM, ket: UPGRADE_KET_VIDEO };
// Kết quả thất bại (người dùng 2026-11-27): kqrot-v1.webm (cắt giữa về 1872×1080, xoá thẻ in / 00+ / thanh kết quả in; scripts/clean-kqrot-video.py)
// nối sau cảnh loé trắng: thẻ cháy, lửa + khói, máy quay lùi nhẹ về đúng tư thế cuối của kqlen; hết thì lặp từ FAIL_LOOP_FROM.
// 2026-11-30: kqrot-v2 / -bac-v2 / -vang-v2 / -bk-v2 = bản trước đã xoá màn hình khán đài hai góc (scripts/clean_corner_screens.py, CONFIG KQLEN).
const UPGRADE_FAIL_VIDEO = asset("/assets/update/kqrot-v2.webm");
// Mức bạc (người dùng 2026-11-27): kqrot-bac-v1.webm (scripts/clean-kqrot-video-bac.py) — khung đầu nối cuối dapthe-bac, đứng yên đúng tư thế cuối kqlen-bac.
const FAIL_BY_TIER: Partial<Record<string, { src: string; track: Track; fps: number; loopFrom: number }>> = {
  silver: { src: asset("/assets/update/kqrot-bac-v2.webm"), track: FAIL_BAC_TRACK, fps: FAIL_BAC_FPS, loopFrom: FAIL_BAC_LOOP_FROM },
  // Mức vàng (người dùng 2026-11-28): kqrot-vang-v1.webm (scripts/clean-kqrot-video-vang.py).
  gold: { src: asset("/assets/update/kqrot-vang-v2.webm"), track: FAIL_VANG_TRACK, fps: FAIL_VANG_FPS, loopFrom: FAIL_VANG_LOOP_FROM },
  // Mức bạch kim (người dùng 2026-11-28): kqrot-bk-v1.webm (scripts/clean-kqrot-video-bk.py).
  platinum: { src: asset("/assets/update/kqrot-bk-v2.webm"), track: FAIL_BK_TRACK, fps: FAIL_BK_FPS, loopFrom: FAIL_BK_LOOP_FROM },
  // +14 … +16: khung 70–159 là một vòng khép kín.
  prism: { src: asset("/assets/update/kqrot-14-v6.webm"), track: STAGE14.fail, fps: 30, loopFrom: 70 / 30 },
};
const FAIL_DEFAULT = { src: UPGRADE_FAIL_VIDEO, track: FAIL_TRACK as Track, fps: FAIL_TRACK_FPS, loopFrom: FAIL_LOOP_FROM };
const easeOutCubic = (x: number) => 1 - (1 - x) ** 3;
// Vượt bậc (người dùng 2026-12-23, mẫu Videos/vuotbac.mp4): đập một lần mà lên từ 2 cấp. Trước hết hiện "lên 1 cấp" như thường; 2,45 s sau
// sét hồng quét ngang, sân khấu ngả tím, máy quay dí dần vào thẻ, thẻ trắng dần; 2,9 s sau nữa thì nhảy: video sân khấu tím hồng (mở đầu là
// 14 khung nhoè dọc dựng sẵn trong video) + thẻ hiện cấp thật. Các mốc đo từ video mẫu (lộ kết quả ở khung 116, sét 189, nhảy 276; 30 hình/giây).
// Video dùng chung cho mọi mức thẻ: sân khấu Blender D:\FCOvv-tmp\stage14 bảng màu STAGE_TIER=leap, máy quay đứng yên ở tư thế cuối kqlen.
// Sau cú vượt vẫn là sân khấu của chính bậc đang đập, chỉ đổi sang ánh tím hồng (Videos/vuotbac.mp4; người dùng 2026-12-23: video +14 không ghép được
// vào bậc dưới). Mỗi bậc một video: vòng ăn mừng ket-* của bậc đó phối lại màu (D:/FCOvv-tmp/vuotbac/tierbuild.py); +14…+16 dựng bằng Blender
// (STAGE_TIER=leap). Thẻ đứng ở tư thế cuối của video kết quả cùng bậc. Phát từ LEAP_LOOP_FROM và lặp về đó (14 khung đầu là vệt nhoè dọc của
// bản cắt cảnh cũ, không còn dùng: người dùng 2026-12-23 đổi lúc cắt cảnh sang màn trắng như lúc đập thẻ → lớp .uc-leap-white).
const LEAP_VIDEO_DEFAULT = asset("/assets/update/vuotbac-dong-v1.webm");
const LEAP_VIDEO_BY_TIER: Partial<Record<string, string>> = {
  silver: asset("/assets/update/vuotbac-bac-v1.webm"), gold: asset("/assets/update/vuotbac-vang-v1.webm"),
  platinum: asset("/assets/update/vuotbac-bk-v1.webm"), prism: asset("/assets/update/vuotbac-14-v1.webm") };
const LEAP_LOOP_FROM = 14 / 30;
const LEAP_BOLT_MS = 2450, LEAP_RISE_MS = 2900, LEAP_SETTLE_MS = 850, LEAP_PUSH = 0.28;
const easeInOutSine = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
function posePoint(track: readonly (readonly [number, number, number])[], fps: number, tv: number): readonly [number, number, number] {
  const f = Math.max(0, Math.min(track.length - 1, tv * fps)), i = Math.floor(f), a = track[i], b = track[Math.min(track.length - 1, i + 1)], u = f - i;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}
// Màn loá trắng khi ra kết quả (người dùng 2026-12-03, ảnh máy tính bảng): khung đầu video kết quả / thẻ rớt / khôi phục là thẻ loé trắng.
// Máy không phát được (iPhone Chế độ nguồn điện thấp, Android yếu hoặc hết bộ giải mã vì nhiều video cùng mở, trình duyệt chặn phát)
// thì video đứng mãi ở khung trắng đó. Phát rồi canh: play() bị từ chối, video lỗi, hoặc sau ms mà thời gian video không chạy → onStuck
// (ẩn lớp video đó, quay về sân khấu / hiệu ứng thường). Không xét paused: video có thể bị dừng chủ ý (sang video khôi phục) trước mốc canh.
const STUCK_MS = 1200;
function playOrFallback(v: HTMLVideoElement, onStuck: () => void, ms = STUCK_MS) {
  const start = v.currentTime;
  let done = false;
  const finish = (stuck: boolean) => {
    if (done) return;
    done = true;
    window.clearTimeout(timer);
    v.removeEventListener("error", onError);
    if (stuck) onStuck();
  };
  const onError = () => finish(true);
  const timer = window.setTimeout(() => finish(v.currentTime - start < 0.1), ms);
  v.addEventListener("error", onError);
  // AbortError = tự dừng / tua giữa chừng, không phải máy không phát được.
  void v.play().catch((e: unknown) => { if ((e as { name?: string } | null)?.name !== "AbortError") finish(true); });
}



type UpgradeOutcome = {
  success: boolean;
  card: Card;
  before: number;
  restored?: boolean;
  // Cấp thẻ rớt xuống trước khi được khôi phục (để hiện trước lúc thẻ loé trong video khôi phục).
  dropped?: number;
};
type Props = {
  target: Card;
  materials: Card[];
  energy: number;
  // blocked: đã chọn mức bảo vệ nhưng thẻ đặc biệt chưa đủ 2 vạch nên lượt này không được bảo vệ.
  protection: { pct: number; cost: number | null; blocked?: boolean } | null;
  // Khôi phục khi thất bại: chance% cơ hội, giữ tối thiểu +floor; null nếu thẻ dưới +2.
  restore: { chance: number; floor: number } | null;
  reduced: boolean;
  // Bản giảm lag (Cài đặt → Đập thẻ): không dùng video nền, xem chỗ khai báo bgVideo.
  light?: boolean;
  renderCard: (card: Card, compact?: boolean) => ReactNode;
  seasonShort: (tier: Tier) => string;
  levelBadge: (level: number) => string;
  onBack: () => void;
  // Đập thật; trả về kết quả để màn này tự hiện thẻ lên / rớt, hoặc null nếu lỗi.
  // Có thể trả Promise khi máy chủ đập thẻ (src/inventory-server.ts): chờ kết quả rồi mới dồn năng lượng.
  onConfirm: () => UpgradeOutcome | null | Promise<UpgradeOutcome | null>;
  onReveal?: (success: boolean) => void;
  onMusicActiveChange: (active: boolean) => void;
};

// Bục LED: lưới tam giác 3 dải. Mỗi chu kỳ: tối → dải giữa sáng từ hai đầu vào tâm (hai dải bên ửng hồng theo)
// → từ tâm lan ra phủ kín cả 3 dải → sáng toàn bục → tắt. Cập nhật thẳng thuộc tính DOM mỗi khung hình, không render lại React.
const LED_COLS = 32,
  LED_W = 20,
  LED_H = 17.32,
  LED_CYCLE = 5430;
// Đổi thời gian thực của chu kỳ sang pha LED: dải giữa chạy đều; pha lan ra hai đầu chậm dần (ease-out);
// sau đó giữ sáng toàn bục rồi tắt mờ dần (pha ≥ .9 tắt, CSS kéo dài chuyển màu lúc tắt).
const easeOut = (x: number) => 1 - (1 - x) ** 3;
// Mốc theo mili giây trong chu kỳ: dải giữa 2320 · lan ra 2204 · giữ sáng 500 · tắt mờ 406.
const LED_MARKS = [2320, 4524, 5024].map((ms) => ms / LED_CYCLE);
// Ánh kim loại trên tấm LED lớn: sáng từ lúc LED đầy (4524 ms) tới 1500 ms của chu kỳ sau ≈ 2,4 s.
const SHEEN_HOLD = 1500 / LED_CYCLE;
const ledPhase = (raw: number) => {
  const [line, spread, hold] = LED_MARKS;
  return raw < line
    ? (raw / line) * 0.5
    : raw < spread
      ? 0.5 + 0.3 * easeOut((raw - line) / (spread - line))
      : raw < hold
        ? 0.85
        : 0.95;
};
const LED_VB_W = LED_COLS * LED_W + LED_W / 2,
  LED_VB_H = LED_H * 3;
const LED_TRIS = Array.from({ length: 3 }, (_, row) =>
  Array.from({ length: LED_COLS * 2 }, (_, k) => {
    const x = (k * LED_W) / 2,
      top = row * LED_H,
      bottom = top + LED_H,
      up = (k + row) % 2 === 0;
    const pts = up
      ? [x, bottom, x + LED_W, bottom, x + LED_W / 2, top]
      : [x, top, x + LED_W, top, x + LED_W / 2, bottom];
    const u = (x + LED_W / 2) / LED_VB_W,
      fromEnd = Math.min(u, 1 - u) * 2;
    return { row, pts, fromEnd, fromCenter: 1 - fromEnd };
  }),
).flat();
const ledLevel = (tri: (typeof LED_TRIS)[number], t: number) => {
  if (t >= 0.9) return 0;
  const line = 0.1 + 0.38 * tri.fromEnd;
  if (tri.row === 1) return t >= line ? 2 : 0;
  if (t >= 0.5 + 0.3 * tri.fromCenter) return 2;
  return t >= line + 0.04 ? 1 : 0;
};

// Lúc dồn năng lượng (người dùng 2026-11-17): cả 3 bục sáng toàn bộ ngay khi nhấn, các dải tối hình mũi tên (dải giữa nhô trước)
// chạy liền một mạch từ đầu ngoài 2 bục nhỏ, qua bục lớn, vào tâm — hai hướng gặp nhau ở giữa. data-l: 2 sáng, 3 dải tối.
// Vị trí tính chung một trục d = khoảng cách tới tâm bục lớn theo nửa bề rộng bục lớn: bục lớn 0–1, bục nhỏ 1 → 1 + SIDE_SPAN
// (bục nhỏ rộng ≈ 0,45 bục lớn, src/upgrade-confirm.css .uc-side-led) nên khoảng cách mũi tên trên màn hình đều nhau.
// Nhấn đập: cả 3 bục sáng đứng yên CHARGE_HOLD ms rồi mũi tên mới bắt đầu, đầu đoàn mũi tên đi vào từ mép ngoài bục nhỏ.
const CHARGE_BANDS = 3,
  CHARGE_SPEED = 1,
  SIDE_SPAN = 0.9,
  CHARGE_HOLD = 500,
  CHARGE_DMAX = 1 + SIDE_SPAN;
type LedSide = "left" | "right";
const ledDist = (tri: (typeof LED_TRIS)[number], side?: LedSide) => {
  if (!side) return tri.fromCenter;
  const u = (tri.pts[0] + LED_W / 2) / LED_VB_W;
  return 1 + (side === "left" ? 1 - u : u) * SIDE_SPAN;
};
const chargeLevel = (d: number, row: number, ms: number) => {
  const run = ((ms - CHARGE_HOLD) / 1000) * CHARGE_SPEED,
    lead = row === 1 ? 0.045 : 0;
  if (run <= 0 || d + lead < CHARGE_DMAX - run) return 2; // chưa tới giờ / đầu đoàn mũi tên chưa tới ô này
  const band =
    ((CHARGE_DMAX - d - lead) * CHARGE_BANDS - run * CHARGE_BANDS) % 1;
  return (band + 1) % 1 < 0.26 ? 3 : 2;
};

// Bục vẽ bằng canvas: mỗi khung hình chỉ vẽ lại 192 tam giác trên canvas (không vẽ lại DOM/SVG → không raster lại cả sân khấu).
// Màu lấy từ biến CSS theo mức thẻ; data-full/fading/charging và --glow vẫn đặt trên host cho thanh ray và quầng sáng.
// side: dải LED phụ bên trái / phải (chỉ chạy đèn, không điều khiển lưới / bảng LED lớn; mũi tên nối tiếp bục lớn).
function LedPodium({
  reduced,
  charging,
  off = false,
  full = false,
  side,
}: {
  reduced: boolean;
  charging: boolean;
  off?: boolean;
  full?: boolean;
  side?: LedSide;
}) {
  const mini = !!side;
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const host = wrap.current,
      cv = canvas.current,
      ctx = cv?.getContext("2d");
    if (!host || !cv || !ctx) return;
    const css = getComputedStyle(host),
      v = (name: string) => css.getPropertyValue(name).trim();
    const palette = [
      ["#8b8592", "#16131a"],
      [v("--mid"), v("--mid-stroke")],
      [v("--lit"), v("--lit-stroke")],
      ["#3d3942", "#1a1720"],
    ];
    const chargeLit = [v("--charge"), v("--charge-stroke")];
    const prev = new Int8Array(LED_TRIS.length).fill(-1);
    let prevMeta = "";
    // Kích thước canvas lấy từ ResizeObserver (đọc clientWidth mỗi khung hình sẽ ép tính lại layout).
    const size = { w: cv.clientWidth, h: cv.clientHeight };
    // levels: mức từng ô; litAlpha < 1 khi đang tắt mờ: vẽ nền tắt rồi phủ màu sáng với độ trong suốt giảm dần.
    // Chỉ vẽ lại khi có ô đổi mức hoặc đổi màu/độ mờ/kích thước.
    const draw = (
      levels: ArrayLike<number>,
      chargeColors: boolean,
      litAlpha = 1,
      force = false,
    ) => {
      const scale = (window.devicePixelRatio || 1) * 1.5 * fitScale(),
        w = Math.round(size.w * scale),
        h = Math.round(size.h * scale);
      const meta = `${chargeColors}|${litAlpha.toFixed(2)}|${w}x${h}`;
      let changed = force || meta !== prevMeta;
      for (let i = 0; i < levels.length; i++)
        if (prev[i] !== levels[i]) {
          prev[i] = levels[i];
          changed = true;
        }
      if (!changed) return;
      prevMeta = meta;
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      ctx.setTransform(w / LED_VB_W, 0, 0, h / LED_VB_H, 0, 0);
      ctx.clearRect(0, 0, LED_VB_W, LED_VB_H);
      ctx.lineWidth = 1.1;
      ctx.lineJoin = "round";
      const pass = (
        colors: string[],
        alpha: number,
        pick: (l: number) => boolean,
      ) => {
        ctx.beginPath();
        let any = false;
        for (let i = 0; i < levels.length; i++) {
          if (!pick(levels[i])) continue;
          any = true;
          const p = LED_TRIS[i].pts;
          ctx.moveTo(p[0], p[1]);
          ctx.lineTo(p[2], p[3]);
          ctx.lineTo(p[4], p[5]);
          ctx.closePath();
        }
        if (!any) return;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = colors[0];
        ctx.fill();
        ctx.strokeStyle = colors[1];
        ctx.stroke();
        ctx.globalAlpha = 1;
      };
      if (litAlpha < 1) {
        pass(palette[0], 1, () => true);
        pass(chargeColors ? chargeLit : palette[2], litAlpha, (l) => l === 2);
        return;
      }
      for (const level of [0, 1, 2, 3])
        pass(
          level === 2 && chargeColors ? chargeLit : palette[level],
          1,
          (l) => l === level,
        );
    };
    let redraw = () => {};
    const observer = new ResizeObserver(([entry]) => {
      size.w = entry.contentRect.width;
      size.h = entry.contentRect.height;
      redraw();
    });
    observer.observe(cv);
    const n = LED_TRIS.length;
    // Tấm lưới sau thẻ (.uc-cage): các thanh dọc sáng theo LED lan từ tâm ra ngoài. --cage-spread 0–1 = bán kính đã sáng
    // (theo khoảng cách thanh tới giữa), --cage-alpha = độ sáng chung (tắt mờ cùng LED). Đặt trên .uc-zoom, CSS tự tính từng thanh.
    const zoom = mini ? null : host.closest<HTMLElement>(".uc-zoom");
    // Đặt biến thẳng lên lưới + mũi tên (không đặt trên .uc-zoom: đổi biến ở phần tử cha bắt trình duyệt tính lại style cả cây con mỗi khung hình)
    // và chỉ ghi khi giá trị đổi (người dùng 2026-11-17: màn đập thẻ chưa mượt).
    const cageTargets = zoom ? Array.from(zoom.querySelectorAll<HTMLElement>(".uc-cage, .uc-chevrons")) : [];
    let lastCage = "";
    const setCage = (spread: number, alpha: number) => {
      const s = spread.toFixed(2), a = alpha.toFixed(2), key = s + "|" + a;
      if (key === lastCage) return;
      lastCage = key;
      for (const el of cageTargets) {
        el.style.setProperty("--cage-spread", s);
        el.style.setProperty("--cage-alpha", a);
      }
    };
    // Tấm LED lớn phía sau ánh kim loại (CSS .uc-zoom[data-led-full] .uc-wall-sheen): bật khi LED nhỏ sáng đầy, lúc chờ giữ sáng
    // qua pha tắt sang đầu chu kỳ sau (SHEEN_HOLD) để kịp sáng hẳn và quét vệt sáng (người dùng 2026-11-17: kéo dài ánh kim loại).
    const setSheen = (on: boolean) => {
      if (zoom && zoom.dataset.ledFull !== String(on))
        zoom.dataset.ledFull = String(on);
    };
    const setHost = (
      glow: number,
      isFull: boolean,
      isCharging: boolean,
      fading: boolean,
    ) => {
      const g = glow.toFixed(2);
      if (host.style.getPropertyValue("--glow") !== g) host.style.setProperty("--glow", g);
      if (host.dataset.full !== String(isFull)) host.dataset.full = String(isFull);
      if (host.dataset.charging !== String(isCharging)) host.dataset.charging = String(isCharging);
      if (host.dataset.fading !== String(fading)) host.dataset.fading = String(fading);
    };
    let frame = 0;
    // Thẻ rớt: bục tắt hẳn.
    if (off) {
      const levels = new Array(n).fill(0);
      redraw = () => draw(levels, false, 1, true);
      redraw();
      setHost(0, false, false, false);
      setCage(0, 0);
      setSheen(false);
    }
    // Thẻ lên: bục sáng kín màu đào, đứng yên.
    else if (full) {
      const levels = new Array(n).fill(2);
      redraw = () => draw(levels, true, 1, true);
      redraw();
      setHost(1, true, true, false);
      setCage(1, 1);
      setSheen(true);
    } else if (charging) {
      setHost(1, true, true, false);
      setCage(1, 1);
      setSheen(true);
      const levels = new Int8Array(n),
        dist = LED_TRIS.map((tri) => ledDist(tri, side));
      const fill = (ms: number) => {
        for (let i = 0; i < n; i++)
          levels[i] = reduced ? 2 : chargeLevel(dist[i], LED_TRIS[i].row, ms);
      };
      redraw = () => draw(levels, true, 1, true);
      if (reduced) {
        fill(0);
        redraw();
      } else {
        const start = performance.now();
        const tick = (now: number) => {
          fill(now - start);
          draw(levels, true);
          frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      }
    } else {
      const levels = new Int8Array(n);
      let alpha = 1;
      // Đặt mức các ô theo pha t, trả về tổng mức (để tính độ sáng quầng).
      const fill = (t: number) => {
        let lit = 0;
        for (let i = 0; i < n; i++) {
          const l = ledLevel(LED_TRIS[i], t);
          levels[i] = l;
          lit += l;
        }
        return lit;
      };
      const paint = (raw: number) => {
        const t = ledPhase(raw);
        setSheen(raw >= LED_MARKS[1] || raw < SHEEN_HOLD);
        if (t >= 0.9) {
          // Pha tắt: mờ dần từ toàn bục sáng về tắt trong phần còn lại của chu kỳ.
          const k = Math.min(1, (raw - LED_MARKS[2]) / (1 - LED_MARKS[2]));
          alpha = 1 - easeOut(k);
          levels.fill(2);
          draw(levels, false, alpha);
          setHost(alpha, false, false, true);
          setCage(1, alpha);
          return;
        }
        alpha = 1;
        const lit = fill(t);
        draw(levels, false);
        setHost(lit / (n * 2), t >= 0.8, false, false);
        // Cùng nhịp lan ra của hai dải ngoài: tâm sáng ở pha .5, mép ở pha .8.
        setCage(t < 0.5 ? 0 : Math.min(1, (t - 0.5) / 0.3), 1);
      };
      redraw = () => draw(levels, false, alpha, true);
      if (reduced) {
        const lit = fill(0.6);
        draw(levels, false);
        setHost(lit / (n * 2), false, false, false);
        setCage(1, 0.6);
      } else {
        const start = performance.now();
        const tick = (now: number) => {
          paint(((now - start) % LED_CYCLE) / LED_CYCLE);
          frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      }
    }
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [reduced, charging, off, full, side]);
  return (
    <div className="uc-led" ref={wrap}>
      <i className="uc-rail" />
      <canvas ref={canvas} aria-hidden="true" />
      <i className="uc-rail" />
    </div>
  );
}
// Tấm lưới thẻ được gắn lên (người dùng 2026-11-17): rộng bằng bục LED, dựng sau dải LED, trong suốt (nhìn xuyên qua);
// khung kim loại vát góc trên, lưới chéo mờ và 11 thanh dọc; --k = khoảng cách
// thanh tới giữa (0 giữa → 1 mép) để sáng dần từ trong ra ngoài theo LED (--cage-spread do LedPodium đặt).
// Bục tam giác bậc thang trước dải LED (người dùng 2026-11-17: 3D, tách khỏi LED): 3 khối lăng trụ tam giác chồng nhau, mép sau
// thẳng hàng, mũi hướng ra người xem. Chiếu phối cảnh (camera cao, nhìn chếch xuống): mỗi khối vẽ 2 mặt bên dày + mặt trên.
type P3 = [number, number, number];
// Bậc mỏng, thụt vào ít (người dùng: 'mỏng như này thôi'): 3 tấm dày 0,09, mỗi tấm nhỏ hơn tấm dưới một chút.
const PLINTH_TIERS = [
  { w: 10, d: 4.4, y0: 0, y1: 0.09 },
  { w: 9.45, d: 4.12, y0: 0.09, y1: 0.18 },
  { w: 8.9, d: 3.84, y0: 0.18, y1: 0.27 },
];
const plinthShapes = (() => {
  const camH = 4,
    camZ = 13; // camera cao 4, cách mép sau 13: thấy rõ mặt trên rộng, cạnh bậc mỏng (mũi bục ở z = d, gần camera hơn)
  const proj = ([x, y, z]: P3): [number, number] => {
    const dist = camZ - z;
    return [x / dist, (camH - y) / dist];
  };
  const faces: {
    pts: [number, number][];
    kind: "left" | "right" | "top" | "edge";
  }[] = [];
  for (const t of PLINTH_TIERS) {
    const bl = (y: number): P3 => [-t.w / 2, y, 0],
      br = (y: number): P3 => [t.w / 2, y, 0],
      ap = (y: number): P3 => [0, y, t.d];
    faces.push({
      kind: "left",
      pts: [bl(t.y0), ap(t.y0), ap(t.y1), bl(t.y1)].map(proj),
    });
    faces.push({
      kind: "right",
      pts: [ap(t.y0), br(t.y0), br(t.y1), ap(t.y1)].map(proj),
    });
    faces.push({ kind: "top", pts: [bl(t.y1), br(t.y1), ap(t.y1)].map(proj) });
    faces.push({ kind: "edge", pts: [bl(t.y1), br(t.y1)].map(proj) });
  }
  const all = faces.flatMap((f) => f.pts),
    minX = Math.min(...all.map((q) => q[0])),
    maxX = Math.max(...all.map((q) => q[0]));
  const minY = Math.min(...all.map((q) => q[1])),
    maxY = Math.max(...all.map((q) => q[1])),
    k = 1000 / (maxX - minX);
  return {
    h: Math.round((maxY - minY) * k),
    faces: faces.map((f) => ({
      kind: f.kind,
      d: f.pts
        .map(
          ([x, y]) =>
            `${((x - minX) * k).toFixed(1)},${((y - minY) * k).toFixed(1)}`,
        )
        .join(" "),
    })),
  };
})();
const PLINTH_TOP_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 ${plinthShapes.h}' preserveAspectRatio='none'>${plinthShapes.faces
    .filter((f) => f.kind === "top")
    .map((f) => `<polygon points='${f.d}' fill='#fff'/>`)
    .join("")}</svg>`,
)}")`;
const PLINTH_SHINE = (
  <div
    className="uc-plinth-shines"
    aria-hidden="true"
    style={{ aspectRatio: `1000 / ${plinthShapes.h}`, WebkitMaskImage: PLINTH_TOP_MASK, maskImage: PLINTH_TOP_MASK } as CSSProperties}
  >
    <i />
  </div>
);
const PLINTH = (
  <svg
    className="uc-plinth"
    viewBox={`0 0 1000 ${plinthShapes.h}`}
    style={{ aspectRatio: `1000 / ${plinthShapes.h}` }}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="ucp-top" x1="0" y1="0" x2=".3" y2="1">
        <stop offset="0" stopColor="#2a3440" />
        <stop offset=".5" stopColor="#161c23" />
        <stop offset="1" stopColor="#0c1014" />
      </linearGradient>
      <linearGradient id="ucp-left" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#3a4654" />
        <stop offset="1" stopColor="#1a2129" />
      </linearGradient>
      <linearGradient id="ucp-right" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#252d36" />
        <stop offset="1" stopColor="#0b0e12" />
      </linearGradient>
      <linearGradient id="ucp-edge" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#8fb07a" stopOpacity="0" />
        <stop offset=".3" stopColor="#9cc086" />
        <stop offset=".7" stopColor="#9cc086" />
        <stop offset="1" stopColor="#8fb07a" stopOpacity="0" />
      </linearGradient>
    </defs>
    {plinthShapes.faces.map((f, i) =>
      f.kind === "edge" ? (
        <polyline
          key={i}
          className="uc-plinth-edge"
          points={f.d}
          fill="none"
          stroke="url(#ucp-edge)"
          strokeWidth="2.5"
        />
      ) : (
        <g key={i}>
          <polygon
            points={f.d}
            fill={`url(#ucp-${f.kind})`}
            stroke={f.kind === "top" ? "#5f7286" : "#202830"}
            strokeWidth={f.kind === "top" ? 1.5 : 1}
            strokeLinejoin="round"
          />
          {/* Ánh màu sơ sơ theo bảng LED (màu mức thẻ, --sheen-*): phủ mỏng lên mặt trên và mặt bên. */}
          <polygon className={`uc-plinth-tint is-${f.kind}`} points={f.d} />
        </g>
      ),
    )}
  </svg>
);
const CAGE_BARS = 11;
const CAGE = (
  <div className="uc-cage" aria-hidden="true">
    <i className="uc-cage-mesh" />
    <svg
      className="uc-cage-frame"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <polygon points="0,16 44,0 56,0 100,16 100,100 0,100" />
    </svg>
    {Array.from({ length: CAGE_BARS }, (_, i) => {
      const u = (i + 0.5) / CAGE_BARS;
      return (
        <b
          key={i}
          style={
            {
              left: `${(u * 100).toFixed(2)}%`,
              "--k": (Math.abs(u - 0.5) * 2).toFixed(3),
            } as CSSProperties
          }
        />
      );
    })}
  </div>
);
// Màn xác nhận trước khi đập: thẻ chính đứng trên bục LED chạy nhịp, các phôi lắc qua lại; bấm "Nâng cấp" mới bắt đầu.
const winPrice = (card: Card) => {
  const price = marketQuote(card).price;
  return price === null
    ? "Chưa có giá"
    : `${new Intl.NumberFormat("en-US").format(price)} BP`;
};
// Biểu tượng "Độ hài lòng tăng" như FC Online: mặt cười xanh đặc + mũi tên lên ở góc dưới phải.
const MOOD_UP = (
  <svg viewBox="0 0 34 28" aria-hidden="true">
    <circle cx="13" cy="13" r="12" fill="#1fe36b" />
    <circle cx="8.6" cy="10" r="1.9" fill="#0b0e15" />
    <circle cx="17.4" cy="10" r="1.9" fill="#0b0e15" />
    <path d="M6.6 14.6a6.6 6.6 0 0 0 12.8 0z" fill="#0b0e15" />
    <path d="M26 11.5 33 19.5h-4.2V27h-5.6v-7.5H19z" fill="#1fe36b" stroke="#0b0e15" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);
// Thanh thông báo kết quả ở đáy màn hình (theo FC Online): cấp thẻ, chỉ số và mức thay đổi, giá, nút Tiếp.
// Đặc điểm / Huấn luyện / Kỹ thuật chưa có trong game nên hiện giá trị cố định, không đổi khi nâng cấp.
function ResultBar({
  before,
  after,
  success,
  restored,
  pending,
  levelBadge,
  onNext,
}: {
  before: Card;
  after: Card;
  success: boolean;
  restored?: boolean;
  pending: boolean;
  levelBadge: (level: number) => string;
  onNext: () => void;
}) {
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!pending) next.current?.focus();
  }, [pending]);
  const delta = (n: number) => (
    <em className={n > 0 ? "up" : n < 0 ? "down" : ""}>
      {n > 0 ? `+${n}` : n}
    </em>
  );
  const price = marketQuote(after).price;
  return (
    <div
      className={`uc-result ${success ? "is-up" : "is-down"}${pending ? " is-pre" : ""}`}
      role={pending ? undefined : "status"}
      aria-hidden={pending || undefined}
    >
      <h3>
        {success
          ? "Nâng cấp thành công"
          : restored
            ? "Hoàn thành phục hồi cầu thủ nâng cấp"
            : "Nâng cấp thất bại"}
      </h3>
      <div className="uc-result-row">
        <dl>
          <div>
            <dt>Cấp thẻ</dt>
            <dd>
              <img src={levelBadge(after.level)} alt={`+${after.level}`} />
              {delta(after.level - before.level)}
            </dd>
          </div>
          <div>
            <dt>C.Số</dt>
            <dd>
              <b style={OVR_WHITE}>{ovr(after)}</b>
              {delta(ovr(after) - ovr(before))}
            </dd>
          </div>
          <div>
            <dt>Đặc điểm</dt>
            <dd>
              <b>0</b>
              <em>+0</em>
            </dd>
          </div>
          <div>
            <dt>Huấn luyện</dt>
            <dd>
              <b>5</b>
              <em>+0</em>
            </dd>
          </div>
          <div>
            <dt>Kỹ thuật</dt>
            <dd className="uc-stars" aria-label="4 trên 6 sao">
              {Array.from({ length: 6 }, (_, i) => (
                <i key={i} className={i >= 2 ? "on" : ""}>
                  ★
                </i>
              ))}
            </dd>
          </div>
          {success ? (
            <div>
              <dt>Độ hài lòng</dt>
              <dd className="uc-mood" aria-label="Hài lòng tăng">
                {MOOD_UP}
              </dd>
            </div>
          ) : (
            <div>
              <dt>
                <RefreshCcw size={13} />
                Thẻ nâng cấp lại
              </dt>
              <dd>
                <button className="uc-retry" disabled>
                  Dùng
                </button>
              </dd>
            </div>
          )}
        </dl>
        <div className="uc-result-price">
          <span>Giá</span>
          <b>{price === null ? "Chưa có giá" : money(price)}</b>
        </div>
        <button
          ref={next}
          className="uc-next"
          onClick={onNext}
          tabIndex={pending ? -1 : undefined}
        >
          Tiếp
        </button>
      </div>
    </div>
  );
}

// Nhóm màu khung cấp thẻ (khớp màu huy hiệu lv-N): LED lấy theo cấp mục tiêu.
// Thẻ rớt (người dùng 2026-11-17: thêm hiệu ứng cho đẹp): vết nứt toả từ điểm va (vẽ nét dần), tia lửa điện văng từ bục LED rơi theo
// trọng lực, tàn tro trôi xuống. Toạ độ vết nứt theo viewBox 0 0 100 140 của thẻ.
const FAIL_CRACKS = [
  "M58 52 L50 40 L46 26 L40 14 L37 4", "M58 52 L70 44 L80 46 L92 38 L99 36", "M58 52 L62 66 L56 80 L60 96 L54 112 L57 128",
  "M58 52 L44 58 L32 56 L20 64 L6 62", "M50 40 L42 42 L34 36", "M62 66 L72 74 L78 90 L88 98", "M56 80 L46 86 L40 100", "M70 44 L74 32 L84 24",
];
const FAIL_SPARKS = Array.from({ length: 64 }, (_, i) => {
  const src = [30, 40, 50, 60, 70][i % 5], dir = src < 50 ? -1 : src > 50 ? 1 : i % 2 ? 1 : -1;
  return {
    "--x": `${src + ((i * 7) % 5) - 2}%`, "--dx": `${dir * (30 + ((i * 37) % 120))}px`, "--up": `${-(30 + ((i * 53) % 110))}px`,
    "--fall": `${90 + ((i * 29) % 140)}px`, "--d": `${((i * 0.071) % 1.2).toFixed(2)}s`, "--t": `${(0.7 + ((i * 13) % 6) / 10).toFixed(1)}s`,
    "--c": i % 3 ? "#ffb347" : "#ff5a36",
  } as CSSProperties;
});
const FAIL_ASH = Array.from({ length: 22 }, (_, i) => ({
  "--x": `${(i * 41) % 100}%`, "--s": `${3 + ((i * 7) % 5)}px`, "--sway": `${((i % 2 ? 1 : -1) * (12 + ((i * 17) % 30)))}px`,
  "--d": `${(0.4 + ((i * 0.37) % 3)).toFixed(2)}s`, "--t": `${(4.5 + ((i * 11) % 30) / 10).toFixed(1)}s`,
}) as CSSProperties);
const levelTier = (level: number) =>
  level >= 14
    ? "prism"
    : level >= 11
    ? "platinum"
    : level >= 8
      ? "gold"
      : level >= 5
        ? "silver"
        : "bronze";
// Thời gian pha dồn năng lượng sau khi bấm "Nâng cấp", trước khi thực sự đập (khớp với CSS uc-charge-*).
const CHARGE_MS = 5600;
// Tia năng lượng: số tia mỗi giây mỗi bên và thời gian bay một tia (ms), từ lúc bắt đầu dồn → lúc sắp đập.
// Người dùng 2026-11-17: tia dồn nhanh và nhiều hơn, dồn dày hẳn ở cuối (t ** 1.8); từ 50 % thời gian dồn có thêm tia nhiều màu (RAY_COLORS, tỉ lệ tăng dần tới cuối).
const RAY_RATE = [16, 420],
  RAY_MS = [640, 190];
const RAY_COLORS = ["#ff3df2", "#3df5ff", "#ffe03d", "#5dff7a", "#ff6b3d", "#8f6bff", "#ff3d6e"];
// Tính kết quả + dựng sẵn hiệu ứng kết quả (ẩn, hoạt cảnh tạm dừng) trước lúc lộ một khoảng, khi thẻ đã gần trắng hẳn:
// khung hình lộ kết quả chỉ còn bật hiện, không phải chạy logic/lưu dữ liệu/dựng DOM/vẽ lớp mới cùng lúc (gây khựng).
// 2026-11-17 (còn khựng): dựng sớm, 1,2 s sau khi bấm (cảnh còn tĩnh) thay vì 0,6 s trước khi lộ (đúng cao trào) — phần GPU vẽ lớp mới không rơi vào lúc thẻ rung sáng nhất.
const PREPARE_LEAD = 5600 - 1200;
// Lộ kết quả gây giật mình (người dùng 2026-11-17): cú chớp sáng + giật khung hình (.uc-flash, uc-punch-*); tia năng lượng dồn tới tận lúc lộ.
// Hoạt cảnh CSS có keyframe dùng biến (var(--a), var(--h)…) không chạy được trên GPU: Chrome tính lại style từng phần tử mỗi khung hình
// (đo 2026-11-17: 144 tia pháo sáng chiếm phần lớn thời gian tính style lúc hiện kết quả). Đổi sang Web Animations với giá trị cụ thể.
// Tia pháo sáng dựng thẳng từ biến inline — KHÔNG dùng getAnimations({ subtree }) / getKeyframes cho cả màn (đo: 94 ms một lần, gây khựng
// ngay trước khi hiện kết quả). Phần tử còn trong .is-pre (kết quả dựng sẵn) để dừng, trả về để lúc lộ ra thì play().
function compositeVarAnimations(root: HTMLElement): Animation[] {
  const held: Animation[] = [];
  const vh = window.innerHeight / 100, ms = (v: string) => (parseFloat(v) || 0) * 1000;
  // Khói máy / tro lặp vô hạn lúc rớt (ít phần tử): lấy keyframe Chrome đã thay giá trị biến.
  for (const el of root.querySelectorAll<HTMLElement>(".uc-machine-smoke:not([data-wa]), .uc-fail-ash:not([data-wa])")) {
    const anims = el.getAnimations().filter((x): x is CSSAnimation => x instanceof CSSAnimation);
    if (!anims.length) continue;
    const copies = anims.map((x) => {
      const effect = x.effect as KeyframeEffect, timing = effect.getTiming();
      return {
        frames: effect.getKeyframes().map(({ computedOffset: _c, ...k }) => k as Keyframe),
        timing: { ...timing, iterations: timing.iterations ?? Infinity } as KeyframeEffectOptions,
        at: x.currentTime,
      };
    });
    const pre = !!el.closest(".is-pre");
    el.dataset.wa = "";
    el.style.animation = "none";
    for (const c of copies) {
      const wa = el.animate(c.frames, c.timing);
      if (typeof c.at === "number") wa.currentTime = c.at;
      if (pre) {
        wa.pause();
        held.push(wa);
      }
    }
  }
  return held;
}

// Tia pháo sáng hai bên (thành công: 72 tia/bên, rớt: 14 tia/bên tắt dần sau 3 lượt) vẽ trên canvas — trước đây mỗi tia là một <i>
// có hoạt cảnh dùng biến CSS, Chrome tính lại style từng tia mỗi khung hình (người dùng 2026-11-17: màn đập thẻ còn khựng).
// Thông số (góc a°, độ cao h vh, trễ d s, chu kỳ t s, dài s px) như bản CSS cũ.
type Spark = { a: number; h: number; d: number; t: number; s: number };
const SPARKS_WIN: Spark[] = Array.from({ length: 72 }, (_, i) => ({
  a: -5 + ((i * 29) % 11), h: 34 + ((i * 41) % 40), d: +((i * 0.037) % 1.3).toFixed(2), t: +(0.8 + ((i * 17) % 7) / 10).toFixed(1), s: 14 + ((i * 23) % 22),
}));
const SPARKS_BROKEN: Spark[] = Array.from({ length: 14 }, (_, i) => ({
  a: -14 + ((i * 23) % 28), h: 5 + ((i * 7) % 11), d: +((i * 0.29) % 1.6).toFixed(2), t: +(0.4 + ((i * 13) % 4) / 10).toFixed(1), s: 6 + ((i * 5) % 8),
}));
// cubic-bezier(.2,.6,.5,1) của hoạt cảnh cũ.
const sparkEase = (x: number) => {
  const ax = 1 - 3 * 0.5 + 3 * 0.2, bx = 3 * 0.5 - 6 * 0.2, cx = 3 * 0.2, ay = 1 - 3 * 1 + 3 * 0.6, by = 3 * 1 - 6 * 0.6, cy = 3 * 0.6;
  let u = x;
  for (let k = 0; k < 6; k++) {
    const fx = ((ax * u + bx) * u + cx) * u - x, dx = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(fx) < 1e-4 || !dx) break;
    u = Math.min(1, Math.max(0, u - fx / dx));
  }
  return ((ay * u + by) * u + cy) * u;
};
function SparkCanvas({ broken, running }: { broken: boolean; running: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current, ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    if (!running) {
      // Chưa lộ: chỉ cấp sẵn kích thước canvas (GPU tạo sẵn vùng vẽ), không chạy vòng vẽ.
      const sc = Math.min(1.5, window.devicePixelRatio || 1);
      cv.width = Math.max(1, Math.round(cv.clientWidth * sc));
      cv.height = Math.max(1, Math.round(cv.clientHeight * sc));
      ctx.clearRect(0, 0, cv.width, cv.height);
      return;
    }
    const css = getComputedStyle(cv);
    const hi = css.getPropertyValue("--sheen-hi").trim() || "#ffd2a8", mid = css.getPropertyValue("--sheen-mid").trim() || "#d9824a";
    // Ảnh một tia (dải dọc sáng → trong suốt, có quầng), vẽ sẵn một lần rồi drawImage co giãn.
    const sprite = document.createElement("canvas"), SW = 16, SH = 128, lw = broken ? 2 : 3;
    sprite.width = SW; sprite.height = SH;
    const g = sprite.getContext("2d")!, grad = g.createLinearGradient(0, 0, 0, SH);
    if (broken) { grad.addColorStop(0, "#e2ddd4"); grad.addColorStop(0.45, "#a9a49b"); grad.addColorStop(1, "rgba(0,0,0,0)"); }
    else { grad.addColorStop(0, "#fff"); grad.addColorStop(0.25, hi); grad.addColorStop(0.6, mid); grad.addColorStop(1, "rgba(0,0,0,0)"); g.shadowColor = mid; g.shadowBlur = 7; }
    g.fillStyle = grad;
    g.fillRect((SW - lw) / 2, 0, lw, SH);
    const sparks = broken ? SPARKS_BROKEN : SPARKS_WIN;
    let w = 0, h = 0, scale = 1;
    const size = () => {
      w = cv.clientWidth; h = cv.clientHeight; scale = Math.min(1.5, window.devicePixelRatio || 1);
      cv.width = Math.max(1, Math.round(w * scale)); cv.height = Math.max(1, Math.round(h * scale));
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const vh = window.innerHeight / 100, sec = (now - start) / 1000;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (const sp of sparks) {
        let local = sec - sp.d;
        if (local < 0) { if (!broken) continue; local = 0; }
        if (broken && local >= sp.t * 3) continue;
        const k = (local % sp.t) / sp.t, te = sparkEase(k);
        const alpha = k < 0.7 ? 1 - 0.1 * sparkEase(k / 0.7) : 0.9 * (1 - sparkEase((k - 0.7) / 0.3));
        if (alpha <= 0.01) continue;
        const len = sp.s * (0.6 + 0.4 * te);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.translate(w / 2, h);
        ctx.rotate((sp.a * Math.PI) / 180);
        ctx.translate(0, -sp.h * vh * te);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, -SW / 2, -len, SW, len);
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); ro.disconnect(); };
  }, [broken, running]);
  return <canvas ref={ref} className={`uc-spark-cv${broken ? " is-broken" : ""}`} aria-hidden="true" />;
}

export default function UpgradeConfirm({
  target,
  materials,
  energy,
  protection,
  restore,
  reduced,
  light = false,
  renderCard,
  seasonShort,
  levelBadge,
  onBack,
  onConfirm,
  onReveal,
  onMusicActiveChange,
}: Props) {
  const p = getPlayer(target);
  const goButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    goButton.current?.focus({ preventScroll: true });
  }, []);
  const [charging, setCharging] = useState(false);
  // Nền video màn chờ đập (người dùng 2026-11-26) thay toàn bộ sân khấu vẽ CSS (khán đài, tường, sàn, bục LED).
  // Tắt khi giảm chuyển động; video lỗi thì quay về sân khấu CSS.
  // light = "Đập thẻ · bản giảm lag" trong Cài đặt (người dùng 2026-12-23): không dựng thẻ <video> nào (khỏi tải 20–30 MB và giải mã video 1080p),
  // dùng sân khấu vẽ CSS; nhịp dồn năng lượng và kết quả giữ nguyên.
  const [bgVideo, setBgVideo] = useState(!reduced && !light);
  // PlayerCard now owns synchronous geometry for every season. No alpha
  // sampling, post-load resizing or duplicate normalization on this stage.
  const cardFit = { fit: 1, dx: 0, dy: (CARD_PANEL.y + CARD_PANEL.height / 2 - CARD_CANVAS.height / 2) / CARD_CANVAS.width };
  const cardReady = true;
  const charge = CHARGE_BY_TIER[levelTier(target.level + 1)] ?? CHARGE_DEFAULT;
  const result = RESULT_BY_TIER[levelTier(target.level + 1)] ?? RESULT_DEFAULT;
  const leapSrc = LEAP_VIDEO_BY_TIER[levelTier(target.level + 1)] ?? LEAP_VIDEO_DEFAULT;
  const fail = FAIL_BY_TIER[levelTier(target.level + 1)] ?? FAIL_DEFAULT;
  const restoreV = RESTORE_BY_TIER[levelTier(target.level + 1)] ?? RESTORE_DEFAULT;
  const [prepared, setPrepared] = useState<UpgradeOutcome | null>(null);
  const chargeVideo = useRef<HTMLVideoElement>(null);
  const zoomRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const revealedRef = useRef(false);
  // Video đập thẻ (~20 MB) tải ngầm từ lúc mở màn; bấm đập khi chưa tải đủ thì bỏ qua video (cảnh chờ vẫn chạy, thẻ rung tại chỗ) thay vì đứng hình.
  const chargeReady = useRef(false);
  const resultVideo = useRef<HTMLVideoElement>(null);
  const resultReady = useRef(false);
  const resultOn = useRef(false);
  const [resultPlaying, setResultPlaying] = useState(false);
  const ketVideo = useRef<HTMLVideoElement>(null);
  const ketReady = useRef(false);
  const [ketPlaying, setKetPlaying] = useState(false);
  const failVideo = useRef<HTMLVideoElement>(null);
  const failReady = useRef(false);
  const failOn = useRef(false);
  const [failPlaying, setFailPlaying] = useState(false);
  const restoreVideo = useRef<HTMLVideoElement>(null);
  const restoreReady = useRef(false);
  const restoreOn = useRef(false);
  const [restorePlaying, setRestorePlaying] = useState(false);
  const restoreKetVideo = useRef<HTMLVideoElement>(null);
  const restoreKetReady = useRef(false);
  const [restoreKetPlaying, setRestoreKetPlaying] = useState(false);
  // Đã qua đoạn khôi phục (bấm Bỏ qua / Space, sang đoạn ăn mừng hoặc tới đoạn lặp cuối): ẩn nút Bỏ qua của video khôi phục.
  const [restoreSkipped, setRestoreSkipped] = useState(false);
  // Đang chờ / đang phát video khôi phục, chưa tới lúc loé: thẻ hiện cấp đã rớt, thanh kết quả chưa hiện.
  const [restoreHold, setRestoreHold] = useState(false);
  // Khôi phục: thẻ vừa rớt 0,5 s (người dùng 2026-11-28) → dừng video thẻ rớt, sang video khôi phục.
  useEffect(() => {
    if (!restoreHold || restoreOn.current) return;
    const t = window.setTimeout(() => {
      const r = restoreVideo.current;
      if (!r || restoreOn.current) return;
      failVideo.current?.pause(); r.currentTime = 0;
      playOrFallback(r, () => { r.pause(); restoreOn.current = false; restoreReady.current = false; setRestorePlaying(false); setRestoreHold(false); if (failOn.current) void failVideo.current?.play().catch(() => {}); });
      restoreOn.current = true; setRestorePlaying(true);
    }, 500);
    return () => window.clearTimeout(t);
  }, [restoreHold]);
  // Lưới an toàn: video khôi phục không chạy được thì sau 20 s vẫn hiện cấp được giữ + thanh kết quả.
  useEffect(() => {
    if (!restoreHold) return;
    const t = window.setTimeout(() => setRestoreHold(false), 20000);
    return () => window.clearTimeout(t);
  }, [restoreHold]);
  // Kết quả tính + lưu ngay lúc bấm (JSON.stringify + localStorage nặng, làm giữa pha rung sẽ khựng); mốc PREPARE_LEAD chỉ còn dựng hiệu ứng.
  const computed = useRef<UpgradeOutcome | null>(null);
  // waiting: đang chờ máy chủ trả kết quả, khoá nút để không gửi hai lần.
  const [waiting, setWaiting] = useState(false);
  const go = async () => {
    if (charging || waiting) return;
    setWaiting(true);
    try {
      const result = await onConfirm();
      if (!result) return;
      computed.current = result;
      if (!reduced && result.success && result.card.level - result.before >= 2) setLeapWanted(true);
      setCharging(true);
    } finally {
      setWaiting(false);
    }
  };
  const [revealed, setRevealed] = useState(false);
  revealedRef.current = revealed;
  const outcome = revealed ? prepared : null;
  // Vượt bậc. leapStage: 0 chưa tới · 2 đang dồn (sét + dí máy quay) · 3 đã nhảy. leapHold: chưa nhảy → thẻ, tiêu đề còn hiện cấp trung gian
  // (cấp cũ + 1), thanh kết quả chưa hiện — cùng kiểu restoreHold.
  const leap = !reduced && !!prepared && prepared.success && prepared.card.level - prepared.before >= 2;
  const [leapWanted, setLeapWanted] = useState(false);
  const [leapStage, setLeapStage] = useState<0 | 2 | 3>(0);
  const leapStageRef = useRef(0);
  leapStageRef.current = leapStage;
  const leapHold = leap && leapStage < 3;
  const leapVideo = useRef<HTMLVideoElement>(null);
  const leapReady = useRef(false);
  const leapOn = useRef(false);
  const [leapPlaying, setLeapPlaying] = useState(false);
  // Máy quay lúc vượt bậc (vòng lặp bám tư thế thẻ đọc mỗi khung hình): mode 1 dí vào, mode 2 lùi ra + hết nghiêng sau cú nhảy.
  const leapCam = useRef<{ t0: number; mode: 1 | 2 } | null>(null);
  const leapGeo = useRef<LeapGeo | null>(null);
  const leapTimers = useRef<number[]>([]);
  const leapCut = () => {
    leapTimers.current.forEach(clearTimeout);
    leapTimers.current = [];
    if (leapStageRef.current >= 3) return;
    leapStageRef.current = 3;
    const lv = leapVideo.current;
    if (lv && leapReady.current) {
      if (Math.abs(lv.currentTime - LEAP_LOOP_FROM) > 0.02) lv.currentTime = LEAP_LOOP_FROM;
      // Màn trắng (.uc-leap-white) che lúc đổi video; máy không phát được thì bỏ lớp video, quay về sân khấu đang có (vẫn ngả tím bằng CSS).
      playOrFallback(lv, () => { lv.pause(); leapOn.current = false; leapReady.current = false; setLeapPlaying(false); void ketVideo.current?.play().catch(() => {}); });
      leapOn.current = true;
      setLeapPlaying(true);
      resultVideo.current?.pause();
      ketVideo.current?.pause();
    }
    leapCam.current = { t0: performance.now(), mode: 2 };
    setLeapStage(3);
  };
  useEffect(() => {
    if (!revealed || !leap) return;
    leapTimers.current = [
      window.setTimeout(() => { leapCam.current = { t0: performance.now(), mode: 1 }; setLeapStage(2); }, LEAP_BOLT_MS),
      window.setTimeout(leapCut, LEAP_BOLT_MS + LEAP_RISE_MS),
    ];
    return () => leapTimers.current.forEach(clearTimeout);
  }, [revealed]);
  // Bỏ qua đoạn chờ / dồn của vượt bậc (nút Bỏ qua hoặc Space): nhảy luôn.
  const leapSkippable = leap && revealed && leapStage < 3;
  useEffect(() => {
    if (!leapSkippable) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      e.preventDefault(); leapCut();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [leapSkippable]);
  const failed = outcome && !outcome.success ? outcome : null,
    won = outcome?.success ? outcome : null;
  // Màu theo mức (data-tier): trước khi đập là mức sắp lên; có kết quả thì theo mức thật (thẻ trong App có thể đã cập nhật lên mức mới,
  // target.level + 1 lúc đó lệch thêm một mức — đập +3 → +4 từng ra màu bạc của +5).
  // Hiệu ứng kết quả dựng sẵn từ lúc có prepared; trước khi lộ thì gắn is-pre (gần như trong suốt, hoạt cảnh dừng).
  const pFailed = prepared && !prepared.success ? prepared : null,
    pWon = prepared?.success ? prepared : null;
  const pre = prepared && !revealed ? " is-pre" : "";
  const screenRef = useRef<HTMLDivElement>(null);
  // Có kết quả (hoặc bỏ qua): dừng video ở khung 4,5 s (trước lúc loé trắng: mũi tên còn sáng, quầng cam quanh thẻ) cho khớp tư thế thẻ cuối;
  // khung cuối của video là mảng trắng lớn nên không để nó ở lại sau lưng thẻ kết quả.
  useEffect(() => {
    const v = chargeVideo.current;
    if (!revealed || !bgVideo || !v) return;
    v.pause();
    v.currentTime = 4.5;
    // Thành công + video kết quả đã tải: phát từ đầu (khung đầu là thẻ loé trắng, nối liền video đập).
    const r = resultVideo.current;
    if (prepared?.success && r && resultReady.current) {
      r.currentTime = 0;
      playOrFallback(r, () => { r.pause(); resultOn.current = false; resultReady.current = false; setResultPlaying(false); });
      resultOn.current = true;
      setResultPlaying(true);
    }
    // Thất bại + video thẻ rớt đã tải: phát từ đầu (khung đầu cũng là thẻ loé trắng).
    const fv = failVideo.current;
    if (prepared && !prepared.success && fv && failReady.current) {
      fv.currentTime = 0;
      playOrFallback(fv, () => { fv.pause(); failOn.current = false; failReady.current = false; setFailPlaying(false); });
      failOn.current = true;
      setFailPlaying(true);
      // Không chờ video khôi phục tải xong: nó tải sẵn khi có cơ hội khôi phục, play() tự đợi; lỗi / quá lâu thì bỏ giữ (effect trên).
      if (prepared.restored && prepared.dropped && restoreVideo.current) { if (restoreVideo.current.preload !== "auto") restoreVideo.current.preload = "auto"; setRestoreHold(true); }
    }
  }, [revealed, bgVideo]);
  // Bấm đập → video đập thẻ phát từ đầu (chậm nhẹ cho khớp CHARGE_MS), dẫn .uc-zoom bám thẻ in: dời / phóng quanh tâm thẻ thật.
  // 0,4 s đầu pha dần từ chỗ thẻ đứng ở màn chờ sang tư thế của thẻ in. Có kết quả (hoặc bỏ qua) thì giữ tư thế cuối.
  useEffect(() => {
    const v = chargeVideo.current, zoom = zoomRef.current, card = cardRef.current;
    if (!charging || !bgVideo || !v || !zoom || !card || !chargeReady.current) return;
    const z0 = zoom.getBoundingClientRect(), c0 = card.getBoundingClientRect();
    const cx0 = c0.left + c0.width / 2, cy0 = c0.top + c0.height / 2;
    zoom.style.transformOrigin = `${cx0 - z0.left}px ${cy0 - z0.top}px`;
    const vw = Math.max(window.innerWidth, (window.innerHeight * 1872) / 1080), k = vw / 1872;
    const offX = (window.innerWidth - 1872 * k) / 2, offY = (window.innerHeight - 1080 * k) / 2;
    // Cao thân thẻ thật ở màn chờ: lấy theo bề rộng khung thật (offsetWidth không tính transform) → khớp mọi cỡ riêng theo mức thẻ trong CSS.
    const h0 = (card.offsetWidth / cardFit.fit) * BODY_REF;
    const last = (charge.track.length - 1) / charge.fps;
    const apply = (tv: number, e: number) => {
      const rv = resultVideo.current, fv = failVideo.current, kv = restoreVideo.current;
      const [w0, x, b0] = leapOn.current ? result.track[result.track.length - 1] : resultOn.current && rv ? posePoint(result.track, result.fps, rv.currentTime) : restoreOn.current && kv ? posePoint(restoreV.track, restoreV.fps, kv.currentTime) : failOn.current && fv ? posePoint(fail.track, fail.fps, fv.currentTime) : posePoint(charge.track, charge.fps, tv);
      // Vượt bậc: phóng (và nghiêng) cả video nền lẫn khối thẻ quanh một điểm hơi trên tâm thẻ → như máy quay dí vào / lùi ra.
      let Z = 1, rot = 0;
      const cam = leapCam.current;
      if (cam) {
        const u = (performance.now() - cam.t0) / (cam.mode === 1 ? LEAP_RISE_MS : LEAP_SETTLE_MS);
        if (cam.mode === 1) Z = 1 + LEAP_PUSH * easeInOutSine(u);
        else if (u < 1) Z = 1 + 0.4 * (1 - easeOutCubic(u));
        else leapCam.current = null;
      }
      const py = b0 - CARD_ASPECT * w0 * 0.6, w = w0 * Z, bottom = py + (b0 - py) * Z, h = CARD_ASPECT * w;
      if (cam || camOn) {
        camOn = !!leapCam.current;
        const tf = camOn ? `rotate(${rot.toFixed(2)}deg) scale(${Z.toFixed(4)})` : "", org = `${(offX + k * x).toFixed(1)}px ${(offY + k * py).toFixed(1)}px`;
        for (const el of [v, rv, ketVideo.current, leapVideo.current]) if (el) { el.style.transformOrigin = camOn ? org : ""; el.style.transform = tf; }
      }
      const dx = offX + k * x - cx0, dy = offY + k * (bottom - h / 2) - cy0, s = (k * h) / h0;
      leapGeo.current = { cx: cx0 + dx * e, cy: cy0 + dy * e, w: k * w, h: k * h };
      zoom.style.transform = `translate(${(dx * e).toFixed(1)}px, ${(dy * e).toFixed(1)}px)${rot ? ` rotate(${rot.toFixed(2)}deg)` : ""} scale(${(1 + (s - 1) * e).toFixed(4)})`;
    };
    let camOn = false;
    v.playbackRate = v.duration ? Math.min(1, v.duration / (CHARGE_MS / 1000)) : 0.93;
    v.currentTime = 0;
    void v.play().catch(() => {});
    const t0 = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      apply(revealedRef.current ? last : Math.min(v.currentTime, last), easeOutCubic(Math.min(1, (now - t0) / 400)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      zoom.style.transform = "";
      zoom.style.transformOrigin = "";
      leapGeo.current = null;
      v.pause();
    };
  }, [charging, bgVideo]);
  const heldAnims = useRef<Animation[]>([]);
  // Hiệu ứng dùng biến trong keyframe → Web Animations (chạy trên GPU) ngay khi chúng xuất hiện. Kết quả dựng sẵn (is-pre) đổi từ lúc
  // còn ẩn, để ở trạng thái dừng; lúc lộ ra chỉ cần play() (không làm nặng đúng khung hình hiện kết quả).
  useEffect(() => {
    if (reduced || !screenRef.current) return;
    const el = screenRef.current;
    const frame = requestAnimationFrame(() => { heldAnims.current.push(...compositeVarAnimations(el)); });
    return () => cancelAnimationFrame(frame);
  }, [charging, prepared, reduced]);
  useEffect(() => {
    if (!revealed) return;
    for (const a of heldAnims.current) a.play();
    heldAnims.current = [];
  }, [revealed]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (!charging || outcome)) onBack();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onBack, charging, outcome]);
  // Tải + giải mã sẵn ảnh cấp thẻ có thể ra (rớt về +1 … lên +1) và ảnh khói để lúc hiện kết quả không khựng vì decode ảnh.
  useEffect(() => {
    const urls = [
      ...Array.from({ length: target.level + 1 }, (_, i) => levelBadge(i + 1)),
      ...[1, 2, 3].map((n) => asset(`/assets/uc-smoke-${n}.webp`)),
      asset("/assets/uc-beam.webp"),
    ];
    for (const url of urls) {
      const img = new Image();
      img.src = url;
      void img.decode?.().catch(() => {});
    }
  }, []);
  // Rung thẻ khi dồn năng lượng: lắc ngẫu nhiên mỗi khung hình, biên độ tăng dần từ giây 1,4 (≈1 px) tới cuối pha (≈9 px); có kết quả thì dừng.
  const shake = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  // Tia năng lượng hai bên lúc dồn: tạo liên tục, càng về cuối càng nhiều (RAY_RATE tia/giây mỗi bên) và càng nhanh (RAY_MS).
  const flows = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    if (!charging || outcome || reduced) return;
    const start = performance.now();
    let last = start,
      due = 0,
      frame = 0;
    // Mỗi bên một canvas: tia là ảnh dải màu vẽ sẵn (sprite), mỗi khung hình chỉ xoá + drawImage — không tạo phần tử DOM,
    // không tính lại style / bố cục (trước đây tới ~900 <span> animate cùng lúc, main thread bận ~77% lúc dồn).
    type Ray = { y: number; w: number; h: number; born: number; dur: number; dist: number; sprite: HTMLCanvasElement };
    const sides = flows.current.map((flow) => {
      const cv = flow?.querySelector("canvas") ?? null;
      return { flow, cv, ctx: cv?.getContext("2d") ?? null, rays: [] as Ray[], w: 0, h: 0, scale: 1 };
    });
    const css = flows.current[0] ? getComputedStyle(flows.current[0]) : null;
    const hot = css?.getPropertyValue("--chev-hot").trim() || "#ff8a4c", tip = css?.getPropertyValue("--chev-tip").trim() || "#ffd2b0";
    const makeSprite = (mid: string, end: string, glow: string | null) => {
      const c = document.createElement("canvas"), pad = glow ? 8 : 0;
      c.width = 256; c.height = 8 + pad * 2;
      const g = c.getContext("2d")!, grad = g.createLinearGradient(0, 0, 256, 0);
      grad.addColorStop(0, "rgba(0,0,0,0)"); grad.addColorStop(0.55, mid); grad.addColorStop(1, end);
      if (glow) { g.shadowColor = glow; g.shadowBlur = 6; }
      g.fillStyle = grad;
      g.fillRect(0, pad, 256, 8);
      return c;
    };
    const baseSprite = makeSprite(hot, tip, null);
    const colorSprites = RAY_COLORS.map((c) => makeSprite(c, "#fff", c));
    // cubic-bezier(.55,0,.9,.6) như hiệu ứng cũ: tìm tham số theo trục x rồi lấy y.
    const ease = (x: number) => {
      const ax = 1 - 3 * 0.9 + 3 * 0.55, bx = 3 * 0.9 - 6 * 0.55, cx = 3 * 0.55;
      const ay = 1 - 3 * 0.6, by = 3 * 0.6;
      let u = x;
      for (let k = 0; k < 6; k++) {
        const fx = ((ax * u + bx) * u + cx) * u - x, dx = (3 * ax * u + 2 * bx) * u + cx;
        if (Math.abs(fx) < 1e-4 || !dx) break;
        u = Math.min(1, Math.max(0, u - fx / dx));
      }
      return ((ay * u + by) * u) * u;
    };
    const measure = () => {
      for (const side of sides) {
        if (!side.flow || !side.cv) continue;
        side.w = side.flow.clientWidth; side.h = side.flow.clientHeight;
        side.scale = Math.min(2, window.devicePixelRatio || 1);
        side.cv.width = Math.max(1, Math.round(side.w * side.scale));
        side.cv.height = Math.max(1, Math.round(side.h * side.scale));
      }
    };
    measure();
    const resize = new ResizeObserver(measure);
    for (const side of sides) if (side.flow) resize.observe(side.flow);
    const spawn = (side: (typeof sides)[number], t: number, now: number) => {
      const width = 70 + Math.random() * (90 + 140 * t);
      const colored = t >= 0.5 && Math.random() < 0.3 + (t - 0.5) * 0.7;
      side.rays.push({
        y: (4 + Math.random() * 92) / 100,
        w: width,
        h: t > 0.65 ? 4 : 3,
        born: now,
        dur: (RAY_MS[0] - (RAY_MS[0] - RAY_MS[1]) * t) * (0.85 + Math.random() * 0.3),
        dist: side.w * 1.05 + width,
        sprite: colored ? colorSprites[Math.floor(Math.random() * colorSprites.length)] : baseSprite,
      });
    };
    const paint = (now: number) => {
      for (const side of sides) {
        const { ctx, rays } = side;
        if (!ctx) continue;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.setTransform(side.scale, 0, 0, side.scale, 0, 0);
        let keep = 0;
        for (let i = 0; i < rays.length; i++) {
          const r = rays[i], k = (now - r.born) / r.dur;
          if (k >= 1) continue;
          rays[keep++] = r;
          if (k < 0) continue;
          const e = ease(k), sx = 0.6 + 0.7 * e, w = r.w * sx;
          // Mờ: 0 → 1 ở 15 % thời gian rồi tắt dần về 0 (như keyframe cũ).
          ctx.globalAlpha = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
          const x = -0.3 * side.w + r.dist * e + (r.w - w) / 2, y = r.y * side.h;
          const pad = r.sprite.height > 8 ? r.h : 0;
          ctx.drawImage(r.sprite, x, y - pad, w, r.h + pad * 2);
        }
        rays.length = keep;
      }
      ctx0Reset();
    };
    const ctx0Reset = () => { for (const side of sides) if (side.ctx) side.ctx.globalAlpha = 1; };
    const tick = (now: number) => {
      // Mốc khung hình có thể sớm hơn start vài ms: chặn âm (số âm ** 1.8 = NaN).
      const t = Math.min(1, Math.max(0, (now - start) / (CHARGE_MS - 300)));
      // Khung hình bị trễ thì không bù dồn quá 10 tia/bên (tránh khung sau càng nặng).
      due = Math.min(
        10,
        due +
          (Math.max(0, now - last) / 1000) *
            (RAY_RATE[0] + (RAY_RATE[1] - RAY_RATE[0]) * t ** 1.8),
      );
      last = Math.max(last, now);
      for (; due >= 1; due--)
        for (const side of sides) if (side.ctx && side.rays.length < 280) spawn(side, t, now);
      paint(now);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      for (const side of sides) side.ctx?.clearRect(0, 0, side.ctx.canvas.width, side.ctx.canvas.height);
    };
  }, [charging, outcome, reduced]);
  useEffect(() => {
    const el = shake.current;
    if (!charging || outcome || reduced || !el) {
      if (el) el.style.transform = "";
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(
        1,
        Math.max(0, (now - start - 1400) / (CHARGE_MS - 1400)),
      );
      const amp = t ? 1 + 8 * t ** 1.6 : 0;
      el.style.transform = `translate(${((Math.random() - 0.5) * 2 * amp).toFixed(2)}px, ${((Math.random() - 0.5) * 1.4 * amp).toFixed(2)}px) rotate(${((Math.random() - 0.5) * 0.25 * amp).toFixed(2)}deg)`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      el.style.transform = "";
    };
  }, [charging, outcome, reduced]);
  useEffect(() => {
    if (!charging) return;
    const prepare = window.setTimeout(
      () => setPrepared(computed.current),
      reduced ? 0 : CHARGE_MS - PREPARE_LEAD,
    );
    const reveal = window.setTimeout(
      () => setRevealed(true),
      reduced ? 0 : CHARGE_MS,
    );
    timers.current = [prepare, reveal];
    return () => {
      clearTimeout(prepare);
      clearTimeout(reveal);
    };
  }, [charging]);
  // Bỏ qua video khôi phục (người dùng 2026-11-30 "nhấn bỏ qua hoặc space thì chuyển liền tới ketphuchoi, giống đập thẻ"): hiện ngay cấp được
  // giữ + thanh kết quả, dừng video khôi phục ở khung cuối (thẻ game giữ tư thế cuối RESTORE_TRACK) rồi phát đoạn ăn mừng; mức chưa có
  // đoạn ăn mừng thì nhảy tới đoạn lặp cuối của video khôi phục.
  const restoreSkippable = bgVideo && !reduced && !!prepared?.restored && (restoreHold || restorePlaying) && !restoreKetPlaying && !restoreSkipped;
  const skipRestore = () => {
    const r = restoreVideo.current;
    if (!r || !restoreSkippable) return;
    failVideo.current?.pause();
    restoreOn.current = true; setRestorePlaying(true);
    setRestoreHold(false); setRestoreSkipped(true);
    const k = restoreKetVideo.current;
    if (k && restoreV.ket) {
      r.pause();
      if (Number.isFinite(r.duration)) r.currentTime = r.duration;
      k.currentTime = 0; void k.play().catch(() => {}); setRestoreKetPlaying(true);
    } else {
      r.currentTime = restoreV.loopFrom; void r.play().catch(() => {});
    }
  };
  useEffect(() => {
    if (!restoreSkippable) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      e.preventDefault(); skipRestore();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [restoreSkippable]);
  // Bỏ qua pha dồn năng lượng: huỷ hẹn giờ, dựng kết quả (đã tính lúc bấm) rồi lộ luôn.
  const skip = () => {
    if (!charging || revealed) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (!prepared) setPrepared(computed.current);
    setRevealed(true);
  };
  useEffect(() => {
    if (outcome) onReveal?.(outcome.success);
  }, [outcome]);
  return (
    <div
      ref={screenRef}
      className={`uc-screen ${reduced ? "uc-reduced" : ""} ${light ? "uc-light" : ""} ${bgVideo ? "has-bg-video" : ""} ${resultPlaying ? "has-result-video" : ""} ${ketPlaying ? "has-ket-video" : ""} ${failPlaying ? "has-fail-video" : ""} ${restorePlaying ? "has-restore-video" : ""} ${restoreKetPlaying ? "has-restore-ket-video" : ""} ${bgVideo && UPGRADE_BG_VIDEO_BY_TIER[levelTier(target.level + 1)] ? `bg-tier-${levelTier(target.level + 1)}` : ""} ${charging ? "is-charging" : ""} ${charging || waiting ? "is-launch" : ""} ${failed ? "is-failed" : ""} ${failed && prepared?.restored && !restoreHold ? "is-restored" : ""} ${won ? "is-success" : ""} ${leap && revealed ? (leapStage === 2 ? "is-leaping" : leapStage === 3 ? "is-leapt" : "") : ""} ${leapPlaying ? "has-leap-video" : ""}`}
      data-tier={levelTier(
        won ? (leapHold ? won.before + 1 : won.card.level) : failed ? failed.before + 1 : target.level + 1,
      )}
      role="dialog"
      aria-modal="true"
      aria-label={`Xác nhận nâng cấp ${p.name}`}
      aria-busy={charging}
    >
      {/* Intro (người dùng 2026-11-24): vào màn chờ đập thì cả màn đang tối đen rồi mở dần cho sân khấu sáng lên. */}
      {bgVideo && (
        <video
          className="uc-bg-video absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
          src={UPGRADE_BG_VIDEO_BY_TIER[levelTier(target.level + 1)] ?? UPGRADE_BG_VIDEO}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
          onError={() => setBgVideo(false)}
        />
      )}
      {bgVideo && (
        <video
          ref={chargeVideo}
          className="uc-bg-video uc-bg-charge"
          onCanPlayThrough={() => { chargeReady.current = true; }}
          src={charge.src}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
          onError={() => setBgVideo(false)}
        />
      )}
      {bgVideo && (
        <video
          ref={resultVideo}
          className="uc-bg-video uc-bg-result"
          src={result.src}
          onCanPlayThrough={() => { resultReady.current = true; }}
          onEnded={(e) => {
            // Hết video kết quả: sang đoạn ăn mừng nếu đã tải, không thì lặp đoạn cuối như cũ. Thẻ giữ tư thế khung cuối (currentTime = duration).
            const k = ketVideo.current;
            if (k && result.ket && ketReady.current) { k.currentTime = 0; void k.play().catch(() => {}); setKetPlaying(true); return; }
            e.currentTarget.currentTime = result.loopFrom; void e.currentTarget.play().catch(() => {});
          }}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
        />
      )}
      {bgVideo && (
        <video
          ref={ketVideo}
          className="uc-bg-video uc-bg-ket"
          src={result.ket ?? undefined}
          onLoadStart={() => { ketReady.current = false; }}
          onCanPlayThrough={() => { ketReady.current = true; }}
          loop
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
        />
      )}
      {bgVideo && (
        <video
          ref={failVideo}
          className="uc-bg-video uc-bg-fail"
          src={fail.src}
          onLoadStart={() => { failReady.current = false; }}
          onCanPlayThrough={() => { failReady.current = true; }}
          onEnded={(e) => { e.currentTarget.currentTime = fail.loopFrom; void e.currentTarget.play().catch(() => {}); }}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
        />
      )}
      {bgVideo && (
        <video
          ref={restoreVideo}
          className="uc-bg-video uc-bg-restore"
          src={restoreV.src}
          onLoadStart={() => { restoreReady.current = false; }}
          onCanPlayThrough={() => { restoreReady.current = true; }}
          onError={() => setRestoreHold(false)}
          onTimeUpdate={(e) => { const t = e.currentTarget.currentTime; if (restoreHold && t >= restoreV.flash) setRestoreHold(false); if (!restoreSkipped && t >= restoreV.loopFrom) setRestoreSkipped(true); }}
          onEnded={(e) => {
            // Hết video khôi phục: sang đoạn ăn mừng nếu đã tải (thẻ giữ tư thế khung cuối), không thì lặp đoạn cuối như cũ.
            if (restoreKetPlaying) return;   // đã bỏ qua sang đoạn ăn mừng (tua về khung cuối cũng bắn ended)
            const k = restoreKetVideo.current;
            if (k && restoreV.ket && restoreKetReady.current) { k.currentTime = 0; void k.play().catch(() => {}); setRestoreKetPlaying(true); return; }
            e.currentTarget.currentTime = restoreV.loopFrom; void e.currentTarget.play().catch(() => {});
          }}
          muted
          playsInline
          preload={restore?.chance || protection?.pct ? "auto" : "none"}
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
        />
      )}
      {bgVideo && restoreV.ket && (
        <video
          ref={restoreKetVideo}
          className="uc-bg-video uc-bg-restore-ket"
          src={restoreV.ket}
          onLoadStart={() => { restoreKetReady.current = false; }}
          onCanPlayThrough={() => { restoreKetReady.current = true; }}
          onEnded={(e) => { e.currentTarget.currentTime = restoreV.ketLoopFrom; void e.currentTarget.play().catch(() => {}); }}
          muted
          playsInline
          preload={restore?.chance || protection?.pct ? "auto" : "none"}
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
        />
      )}
      {bgVideo && leapWanted && (
        <video
          ref={leapVideo}
          className="uc-bg-video uc-bg-leap"
          src={leapSrc}
          onLoadedMetadata={(e) => { e.currentTarget.currentTime = LEAP_LOOP_FROM; }}
          onCanPlayThrough={() => { leapReady.current = true; }}
          onEnded={(e) => { e.currentTarget.currentTime = LEAP_LOOP_FROM; void e.currentTarget.play().catch(() => {}); }}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
        />
      )}
      {leap && revealed && <div className="uc-leap-tint" aria-hidden="true"><i /><i /></div>}
      <div className="uc-intro" aria-hidden="true"/>
      <div className="uc-stage" aria-hidden="true">
        <div className="uc-zoom" ref={zoomRef}>
          <div className="uc-crowd">{UPGRADE_STAND}</div>
          <div className="uc-lights">
            {Array.from({ length: 13 }, (_, i) => (
              <i
                key={i}
                style={
                  {
                    "--d": `${(Math.abs(i - 6) * 0.09).toFixed(2)}s`,
                    // Chùm sáng chiếu chéo hội tụ về thẻ ở giữa (người dùng 2026-11-17: đèn chiếu xuống đẹp hơn).
                    "--a": `${((i - 6) * 4.2).toFixed(1)}deg`,
                    "--sw": `${(i % 2 ? 1 : -1) * (2 + (i % 3))}deg`,
                    "--sd": `${((i * 0.37) % 2.4).toFixed(2)}s`,
                  } as CSSProperties
                }
              />
            ))}
          </div>
          <div className="uc-floor">
            <svg viewBox="0 0 100 40" preserveAspectRatio="none">
              <polyline points="2,8 50,36 98,8" />
              <polyline points="14,4 50,26 86,4" />
            </svg>
          </div>
          <div className="uc-backdrop">
            <div className="uc-wall" />
            <div className="uc-wall-sheen" />
            {/* Mũi tên là rãnh khắc chìm vào tấm LED: nằm trong khung trùng tấm tường, cắt theo cùng mép cong (.uc-chev-clip). */}
            <div className="uc-chev-clip">
              <div className="uc-chevrons left">
                <i />
                <i />
                <i />
              </div>
              <div className="uc-chevrons right">
                <i />
                <i />
                <i />
              </div>
            </div>
            {charging && !outcome && (
              <div className="uc-flow-clip">
                {(["left", "right"] as const).map((side, i) => (
                  <div
                    key={side}
                    className={`uc-flow ${side}`}
                    ref={(el) => {
                      flows.current[i] = el;
                    }}
                  >
                    <canvas className="uc-flow-cv" />
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="uc-fog left" />
          <div className="uc-fog right" />
          {pFailed && (
            <div className={`uc-fail-fx${pre}`}>
              <b className="uc-fail-vignette" />
              {FAIL_SPARKS.map((style, i) => <i key={i} className="uc-fail-spark" style={style} />)}
              {FAIL_ASH.map((style, i) => <i key={`a${i}`} className="uc-fail-ash" style={style} />)}
            </div>
          )}
          {pFailed &&
            (["left", "right"] as const).map((side) => (
              <div key={side} className={`uc-sparkler broken ${side}${pre}`}>
                <b className="uc-sparkler-core" />
                <SparkCanvas broken running={!!revealed && !reduced} />
                {Array.from({ length: 6 }, (_, i) => (
                  <s
                    key={i}
                    className="uc-machine-smoke"
                    style={
                      {
                        "--x": `${-18 + ((i * 13) % 36)}px`,
                        "--d": `${(0.5 + i * 0.42).toFixed(2)}s`,
                      } as CSSProperties
                    }
                  />
                ))}
              </div>
            ))}
          {pWon && (
            <>
              <div className={`uc-warm${pre}`} />
              {(["left", "right"] as const).map((side) => (
                <div key={side} className={`uc-sparkler ${side}${pre}`}>
                  <b className="uc-sparkler-core" />
                  <SparkCanvas broken={false} running={!!revealed && !reduced} />
                </div>
              ))}
              {(["left", "right"] as const).map((side) => (
                <FlameJet
                  key={`flame-${side}`}
                  className={`uc-flame ${side}${pre}`}
                  preset={levelTier(leapHold ? pWon.before + 1 : pWon.card.level)}
                  reduced={reduced}
                  paused={!revealed}
                />
              ))}
              {Array.from({ length: 14 }, (_, i) => (
                <b
                  key={i}
                  className={`uc-confetti${pre}`}
                  style={
                    {
                      "--x": `${6 + ((i * 37) % 88)}%`,
                      "--y": `${20 + ((i * 23) % 60)}%`,
                      "--d": `${(i * 0.4) % 4}s`,
                    } as CSSProperties
                  }
                />
              ))}
            </>
          )}
          <div className="uc-rig">
            <div className={`uc-card${cardReady ? "" : " is-measuring"}`} ref={cardRef} style={{ "--uc-fit": cardFit.fit.toFixed(4), "--uc-dx": cardFit.dx.toFixed(4), "--uc-dy": cardFit.dy.toFixed(4) } as CSSProperties}>
              {pWon && (
                <div className={`uc-rays${pre}`} aria-hidden="true">
                  {Array.from({ length: 84 }, (_, i) => (
                    <i
                      key={i}
                      style={
                        {
                          "--r": `${((i * 360) / 84 + ((i * 7) % 4)).toFixed(1)}deg`,
                          "--d": `${(((i * 0.037) % 0.3) + (i % 3 === 2 ? 0.45 : 0)).toFixed(2)}s`,
                          "--l": `${170 + ((i * 53) % 260)}px`,
                          "--w": `${2 + (i % 4)}px`,
                        } as CSSProperties
                      }
                    />
                  ))}
                </div>
              )}
              <div className="uc-shake" ref={shake}>
                {renderCard(outcome ? (restoreHold && outcome.dropped ? { ...outcome.card, level: outcome.dropped } : leapHold ? { ...outcome.card, level: outcome.before + 1 } : outcome.card) : target)}
                {leap && revealed && leapStage === 2 && (
                  <div
                    className="uc-leap-glow"
                    style={getPlayer(target).cardFace ? ({ "--mask": `url("${getPlayer(target).cardFace}")` } as CSSProperties) : undefined}
                  />
                )}
                {charging && (!outcome || failed) && (
                  <div
                    className={`uc-whiteout${failed ? " is-ash" : ""}`}
                    style={
                      getPlayer(target).cardFace
                        ? ({
                            "--mask": `url("${getPlayer(target).cardFace}")`,
                          } as CSSProperties)
                        : undefined
                    }
                  />
                )}
                {failed && (
                  <svg
                    className="uc-crack"
                    viewBox="0 0 100 140"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    style={
                      getPlayer(target).cardFace
                        ? ({ "--mask": `url("${getPlayer(target).cardFace}")` } as CSSProperties)
                        : undefined
                    }
                  >
                    {FAIL_CRACKS.map((d, n) => (
                      <path key={n} d={d} pathLength={100} style={{ "--d": `${(n * 0.035).toFixed(3)}s` } as CSSProperties} />
                    ))}
                  </svg>
                )}
              </div>
              {pFailed && (
                <div className={`uc-burn${pre}`}>
                  {/* Khói (người dùng 2026-11-17: đẹp, mượt hơn, ít lại): 8 cụm, bốc một đợt: bùng dày rồi các cụm sau nối tiếp trong ~1,5 s, mỗi cụm thời lượng riêng. */}
                  {Array.from({ length: 8 }, (_, i) => (
                    <i
                      key={i}
                      style={
                        {
                          "--x": `${10 + ((i * 37) % 80)}%`,
                          "--s": `${0.65 + ((i * 13) % 7) / 10}`,
                          "--d": `${(i < 4 ? i * 0.08 : 0.3 + ((i * 0.23) % 0.9)).toFixed(2)}s`,
                          "--t": `${(3.6 + ((i * 7) % 15) / 10).toFixed(1)}s`,
                          "--sw": `${i % 2 ? 9 : -9}%`,
                        } as CSSProperties
                      }
                    />
                  ))}
                </div>
              )}
            </div>
            <div className="uc-podium">
              {CAGE}
              <LedPodium
                reduced={reduced}
                charging={charging && !outcome}
                off={!!failed}
                full={!!won}
              />
              {(["left", "right"] as const).map((side) => (
                <div
                  key={side}
                  className={`uc-side-led ${side}`}
                  aria-hidden="true"
                >
                  <LedPodium
                    reduced={reduced}
                    charging={charging && !outcome}
                    off={!!failed || (!charging && !won)}
                    full={!!won}
                    side={side}
                  />
                </div>
              ))}
              <div className="uc-base" />
              {PLINTH}
              {PLINTH_SHINE}
            </div>
          </div>
        </div>
      </div>
      <header className="uc-title">
        <h1>Nâng cấp cầu thủ</h1>
        <p>Tiếp tục nâng cấp cầu thủ</p>
      </header>
      {pWon && (
        <header
          key={leapHold ? "truoc" : "sau"}
          className={`uc-win${pre}`}
          role={pre ? undefined : "status"}
          aria-hidden={pre ? true : undefined}
        >
          <h2>
            <img
              src={levelBadge(leapHold ? pWon.before + 1 : pWon.card.level)}
              alt={`+${leapHold ? pWon.before + 1 : pWon.card.level}`}
            />
            Nâng cấp thành công
          </h2>
          <p>{winPrice(leapHold ? { ...pWon.card, level: pWon.before + 1 } : pWon.card)}</p>
        </header>
      )}
      {prepared && (
        <ResultBar
          before={target}
          after={prepared.card}
          success={prepared.success}
          restored={prepared.restored}
          pending={!revealed || restoreHold || leapHold}
          levelBadge={levelBadge}
          onNext={onBack}
        />
      )}
      {charging && !revealed && !reduced && (
        <button className="uc-skip" onClick={skip} autoFocus>
          Bỏ qua
          <SkipForward size={18} />
        </button>
      )}
      {leap && revealed && leapStage === 2 && !light && <LeapFx geo={leapGeo} anchor={cardRef} duration={LEAP_RISE_MS / 1000} />}
      {/* Màn trắng lúc vượt bậc: trắng dần ở ~0,3 s cuối đoạn dồn, giữ một nhịp rồi tan nhanh, lộ sân khấu tím + thẻ cấp mới. */}
      {leap && revealed && leapStage >= 2 && <div key={leapStage} className={`uc-leap-white ${leapStage === 3 ? "out" : "in"}`} aria-hidden="true" />}
      {leapSkippable && (
        <button className="uc-skip" onClick={leapCut} autoFocus>
          Bỏ qua
          <SkipForward size={18} />
        </button>
      )}
      {restoreSkippable && (
        <button className="uc-skip" onClick={skipRestore} autoFocus>
          Bỏ qua
          <SkipForward size={18} />
        </button>
      )}
      {outcome && !reduced && (
        <div className={`uc-flash ${outcome.success ? "up" : "down"}`} aria-hidden="true" />
      )}
      <aside className="uc-panel">
        <UpgradeMusic onActiveChange={onMusicActiveChange} />
        <h2>
          <b className={`squad-season season-tag-${p.tier}`}>
            {seasonShort(p.tier)}
          </b>
          {p.name}
        </h2>
        <div
          className="uc-materials"
          aria-label={`${materials.length} cầu thủ sử dụng`}
        >
          {materials.map((m, i) => (
            <div
              key={m.uid}
              className="uc-material"
              style={{ "--i": i, zIndex: i + 1 } as CSSProperties}
            >
              {renderCard(m, true)}
            </div>
          ))}
        </div>
        <div className="uc-row">
          <span>Tăng % nâng cấp</span>
          <div className="uc-energy" aria-label={`Năng lượng ${energy}%`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <i
                key={n}
                style={
                  {
                    "--fill": `${Math.min(100, Math.max(0, energy - (n - 1) * 20) * 5)}%`,
                  } as CSSProperties
                }
              />
            ))}
          </div>
        </div>
        <div className="uc-row">
          <span>
            <ShieldPlus size={20} />
            Bảo vệ cấp độ nâng cấp
          </span>
          <b className={protection?.pct ? "on" : ""}>
            {protection?.pct
              ? `${protection.pct}%${protection.cost ? ` · ${money(protection.cost)} BP` : ""}`
              : protection?.blocked ? "Không có (cần 2 vạch)" : "Không sử dụng"}
          </b>
        </div>
        {restore !== null && (
          <div className="uc-row">
            <span>
              <CirclePlus size={20} />
              Khôi phục cấp thẻ
            </span>
            <b className={restore.chance ? "on" : ""}>
              {restore.chance
                ? `${restore.chance}% · giữ +${restore.floor}`
                : "Không có"}
            </b>
          </div>
        )}
        <div className="uc-row">
          <span>
            <RefreshCcw size={20} />
            Thẻ nâng cấp lại
          </span>
          <b>0 cái trong kho</b>
        </div>
        <div className="uc-actions">
          <button className="uc-back" onClick={onBack} disabled={charging}>
            Trở lại
          </button>
          <button
            className="uc-go"
            onClick={() => void go()}
            disabled={charging || waiting}
            aria-busy={waiting || undefined}
            ref={goButton}
          >
            {waiting ? "Đang gửi…" : "Nâng cấp"}
          </button>
        </div>
      </aside>
    </div>
  );
}
