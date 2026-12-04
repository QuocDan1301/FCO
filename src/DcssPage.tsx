import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Eye, EyeOff, History, LogOut, RefreshCw, X } from 'lucide-react';
import { getPlayer, money } from './game';
import { asset } from './asset';
import { findPack } from './event';
import { shortBp } from './bilac';
import PackImage from './PackImage';
import { DCSS_PRIZES, DCSS_PRIZE_POINTS, type DcssPrize } from './dcss-prizes';
import { DCSS_END_RANDOM, DCSS_MID_PICK, DCSS_MID_RANDOM, DCSS_MS_PICK_REWARDS, DCSS_MS_QUICK_REWARDS, DCSS_SHOP_REWARDS, type DcssReward } from './dcss-milestones';
import { DCSS_ALL_TOP_PRIZES, DCSS_DAY_TOP_PRIZES } from './dcss-rank-prizes';
import { DCSS_TACTIC_TIERS, dcssTacticImage } from './dcss-tactics';
import { DCSS_RULES, dcssMove, type DcssManId, type DcssMove } from './dcss-play';
import type { DcssConfig, DcssResult, DcssShot } from './wallet-state';
import VoucherCard from './VoucherCard';
import { voucherName } from './stp';
import './dcss.css';

// Sự kiện Đường chuyền siêu sao (2026-12-03, ĐANG DỰNG — mới có 5 tầng nền, chưa có chữ / chi tiết; luật chơi, ảnh chi tiết và bảng quà người dùng gửi sau).
// Dựng cùng cách Cờ tỷ phú: mỗi tầng là .dcss-canvas giữ đúng hệ toạ độ ảnh nền (1920 × u) căn giữa, phần dư hai bên phủ bằng
// chính nền đó làm mờ. --u = min(rộng / 1920, cao / 960): màn đầu hiện hàng 0–960 của nền 1920 × 1080 (120 hàng đáy là phần nền
// tối dần về đen, nằm dưới mép màn để nối sang các tầng sau).
// Chỉ hiện ở bản chạy thử (EVENT_DCSS_PREVIEW) cho tới khi bật EVENT_DCSS_ENABLED.
export const DCSS_LAYERS = [
  { id: 'pitch', file: 'bg-1.webp', h: 1080, skip: 0, more: 0, lead: 0, leadFile: '' },
  // Tầng 2 (2026-12-03): nền đen + mảng tím, vạch neon xanh chạy chéo (1920 × 1600); mép trên đen nối liền đáy đen của tầng 1.
  { id: 'lane', file: 'bg-2.webp', h: 1600, skip: 0, more: 0, lead: 0, leadFile: '' },
  // Tầng 4 (2026-12-03): nền đen, khung pha lê tím lớn mép phải (nối tiếp bậc pha lê tím ở đáy tầng 3), 1920 × 2400.
  // more = số hàng nền đen nối thêm dưới ảnh nền (2026-12-03): mục QUÀ TÍCH LŨY + khung mốc quà + Shop quà tích lũy đặc biệt theo mẫu dài 5.009 hàng, ảnh bg-4 chỉ 2.400 (từ hàng 1.728 đã đen hẳn) nên tầng này kéo dài thêm 2.609 hàng đen.
  // lead / leadFile = ảnh nền đặt TRƯỚC ảnh chính trong cùng tầng (2026-12-04): nền tầng 3 cũ (bg-3, 1920 × 1031: khung pha lê xanh góc trên trái nối chồng pha lê ở đáy tầng 2, bậc pha lê tím góc dưới phải nối sang bg-4)
  // gộp vào đầu tầng này vì người dùng thấy BXH và QUÀ TÍCH LŨY cách nhau quá xa (tầng 3 riêng không có nội dung, tạo khoảng trống 1.031 hàng). Nội dung tầng tính toạ độ từ đầu bg-3: tiêu đề QUÀ TÍCH LŨY ở hàng 38, khung mốc từ hàng 300;
  // nền = bg-3 (0–1.031) + bg-4 (1.031–3.431) + 1.578 hàng đen. Khung mốc che phần giữa, pha lê chỉ lộ ở hai mép ngoài khung.
  { id: 'violet', file: 'bg-4.webp', h: 2400, skip: 0, more: 1578, lead: 1031, leadFile: 'bg-3.webp' },
  // Tầng 5 (2026-12-03): đoạn cuối đường chuyền — vạch neon xanh gập chữ V, ngôi sao pha lê 6 cánh ở đỉnh chữ V (~960, 655), 1920 × 1421.
  // Ảnh gốc là nửa dưới của tầng 2 (lệch 534 hàng) nên mép trên bị cắt ngang giữa mảng tím; bản trong game đã làm mờ 220 hàng đầu về đen để nối với đáy đen tầng 4.
  { id: 'star', file: 'bg-5.webp', h: 1421, skip: 0, more: 0, lead: 0, leadFile: '' },
] as const;

const A = (file: string) => `${import.meta.env.BASE_URL}assets/dcss/${file}`;
// Toạ độ px trên nền 1920 × 1080 → % của .dcss-canvas (dùng cho các chi tiết đặt lên nền sau này).
export const dcssPx = (x: number, y: number, extra: CSSProperties = {}) => ({ left: `${x / 19.2}%`, top: `${y / 10.8}%`, ...extra }) as CSSProperties;

// Tên + ngày chạy sự kiện (người dùng chốt 2026-12-03). Logo trên trang là ảnh logo.webp người dùng gửi; hai hằng này dùng làm chữ thay thế (alt) của ảnh.
export const DCSS_NAME = ['Đường chuyền', 'Siêu sao'] as const;
export const DCSS_DATES = '03.12 – 10.12';

// SỐ MẪU để dựng giao diện cụm giải thưởng (2026-12-03; riêng số FC đang có đã lấy từ ví thật — prop fc, và điểm tích lũy lấy từ máy chủ — 202612040002_fco_dcss.sql, 2026-12-04) — chưa có máy chủ cho sự kiện này; khi có luật chơi thì quỹ giải + dòng chúc mừng lấy từ máy chủ như jackpot các sự kiện trước.
export const DCSS_SAMPLE = { special: 9890, mini: 989, freeTurns: 0, specialTurns: 0, tacticCards: 0, tacticGoal: 30, rounds: 0, roundGoal: 1500, picks: 0, midSpins: { have: 0, used: 0 }, endSpins: { have: 0, used: 0 }, badges: 0, tcPlays: 0, tcPicked: 0, tcAllow: 7000, items: { star: 0, heart: 0 }, wins: { special: { name: 'HLV Mẫu 01', fc: 17629 }, mini: { name: 'HLV Mẫu 02', fc: 1333 } } };
const dcssFc = (n: number) => `${n.toLocaleString('vi-VN')} FC`;

// Bàn sân neon của tầng 1 (2026-12-03): ảnh người dùng gửi (bàn sân + bệ, nền trong suốt), trùng đúng bàn sân tối có sẵn trong bg-1 khi phóng 1,1 lần.
// table.webp đã phóng sẵn và cắt theo khung nền: 1920 × 631 px, đặt ở hàng 389 (khớp nền ở 449, người dùng nâng lên tổng 60 px).

// Bảng 8 đĩa trong lòng bảng lớn (2026-12-03; id trùng tên ảnh disc-<id>.webp / pill-<id>.webp người dùng gửi; các màu c / l / d hiện không dùng): 8 đĩa màu, mỗi đĩa một hàng 6 ô quà theo mốc điểm 20 / 10 / 5 / 3 / 2 / 1 — tự vẽ CSS theo bố cục người dùng gửi. Xếp 2 cột × 4 hàng, điền theo cột (4 đĩa đầu ở cột trái).
// 8 xu của bảng lớn, tên gọi như Tài liệu/quaracdcss.xlsx (xu xanh … xu xanh tím). Quà từng ô ở src/dcss-prizes.ts. c = màu chính, l = màu sáng, d = màu tối (độ dày đĩa).
export const DCSS_DISCS = [
  { id: 'cyan', name: 'xanh', c: '#19c8f0', l: '#a6f1ff', d: '#0b6f96' },
  { id: 'red', name: 'đỏ', c: '#f0323c', l: '#ffa3a8', d: '#8a1420' },
  { id: 'yellow', name: 'vàng', c: '#f5cf2e', l: '#fff4ae', d: '#9a7a0c' },
  { id: 'violet', name: 'tím', c: '#9a4df5', l: '#dcbcff', d: '#4a1c96' },
  { id: 'orange', name: 'cam', c: '#f57a1e', l: '#ffc999', d: '#96400a' },
  { id: 'pink', name: 'hồng', c: '#f04dc0', l: '#ffb6e8', d: '#8f1c6c' },
  { id: 'green', name: 'xanh lá', c: '#2fd84a', l: '#b0ffba', d: '#127a24' },
  { id: 'blue', name: 'xanh tím', c: '#3d5cf5', l: '#b2bfff', d: '#1a2a96' },
] as const;
export const DCSS_POINTS = [20, 10, 5, 3, 2, 1] as const;

// Thẻ quà trong ô của bảng lớn (src/dcss-prizes.ts): BP / FC dùng thẻ chung của các sự kiện trước, gói = ảnh gói kèm huy hiệu cấp.
// Ô chỉ 41 × 46 px nền nên thẻ nhỏ: rê chuột / chạm thì thẻ phóng to và tên quà hiện ở viền dưới bảng (onTip).
const dcssPrizeName = (p: DcssPrize) => 'bp' in p ? `${p.bp.toLocaleString('vi-VN')} BP` : 'fc' in p ? `${money(p.fc)} FC` : findPack(p.pack)?.name ?? p.pack;
function DcssPrizeCard({ prize, label, onTip }: { prize: DcssPrize; label: string; onTip: (tip: string | null) => void }) {
  const tip = `${label}: ${dcssPrizeName(prize)}`;
  const pack = 'pack' in prize ? findPack(prize.pack) : undefined;
  return <span className={`dcss-prz is-${'bp' in prize ? 'bp' : 'fc' in prize ? 'fc' : 'pack'}`} tabIndex={0} aria-label={tip} onMouseEnter={() => onTip(tip)} onMouseLeave={() => onTip(null)} onFocus={() => onTip(tip)} onBlur={() => onTip(null)}>
    {'bp' in prize ? <><img src={asset('/assets/event/bp-card.webp')} alt="" draggable={false} decoding="async"/><b>{shortBp(prize.bp)}</b></>
      : 'fc' in prize ? <><img src={asset('/assets/bilac/fc-card.webp')} alt="" draggable={false} decoding="async"/><b>{money(prize.fc)}</b></>
      : pack ? <PackImage pack={pack}/> : null}
  </span>;
}

// BXH MẪU để dựng giao diện ngăn kéo Bảng xếp hạng (2026-12-03): 10 dòng cho mỗi tab, điểm giảm dần — chưa có máy chủ, tên / điểm không phải người chơi thật.
const sampleRank = (top: number) => Array.from({ length: 10 }, (_, n) => ({ name: `HLV Mẫu ${String(n + 1).padStart(2, '0')}`, pts: Math.round(top * 0.82 ** n) }));
export const DCSS_RANK_SAMPLE = { day: sampleRank(5200), all: sampleRank(31400) };
// Top 3 của mục Bảng xếp hạng (tầng 2) — toạ độ px nền của tầng 2, đo từ ảnh mẫu người dùng gửi 2026-12-03 (1 px mẫu = 1 px nền; mẫu + (14, 196)).
// Mỗi ô: [x, y, rộng, cao]. panel = khung tím (ảnh rank-panel.webp kéo giãn), medal = huy hiệu hạng, plate = bảng tên (rank-plate.webp), arrow = mũi tên xanh sau bảng tên (rank-arrow.webp);
// tag = nhãn QUÀ 1 ([x tâm, y, rộng, cao, cỡ chữ]), card = thẻ quà 1, pitch = bước ngang giữa 6 quà, font = cỡ chữ tên + điểm. Hạng 2 và 3 lệch nhau vài px đúng như mẫu.
// Quà từng hạng: BXH NGÀY và BXH TỔNG đều đã có (2026-12-04, src/dcss-rank-prizes.ts — mỗi hạng 4 quà, vẽ ở giữa dải 6 ô, ô null = quà chưa có nội dung); hạng không có quà thì vẽ 6 thẻ trống.
const DCSS_TOP = [
  { rank: 1, panel: [266, 263, 1357, 347], medal: [252, 231, 289, 310], plate: [230, 485, 323, 86], arrow: [198, 486, 421, 103], font: 25, tag: [648, 328, 106, 36, 15.5], card: [593, 378, 110, 175], pitch: 174.4 },
  { rank: 2, panel: [50, 647, 916, 265], medal: [44, 657, 179, 195], plate: [0, 818, 256, 68], arrow: [-25, 819, 334, 82], font: 19.5, tag: [343.5, 705, 80, 28, 12], card: [303, 745, 81, 129], pitch: 105.3 },
  { rank: 3, panel: [991, 653, 915, 265], medal: [1010, 677, 180, 183], plate: [994, 812, 215, 57], arrow: [973, 813, 281, 69], font: 19.5, tag: [1268.5, 702, 80, 28, 12], card: [1228, 741, 81, 129], pitch: 100.3 },
] as const;
const DCSS_TOP_SLOTS = 6;
const DCSS_TOP_EMPTY: readonly (DcssReward | null)[] = Array(DCSS_TOP_SLOTS).fill(null);
// Các ô quà của một hạng theo tab (null = ô trống). Chưa có quà → 6 ô trống QUÀ 1 … QUÀ 6 như ảnh mẫu.
const dcssRankGifts = (tab: 'all' | 'day', rank: number): readonly (DcssReward | null)[] => (tab === 'day' ? DCSS_DAY_TOP_PRIZES : DCSS_ALL_TOP_PRIZES)[rank - 1] ?? DCSS_TOP_EMPTY;
const uBox = ([x, y, w, h]: readonly [number, number, number, number], extra: CSSProperties = {}) => ({ left: `calc(var(--u) * ${x})`, top: `calc(var(--u) * ${y})`, width: `calc(var(--u) * ${w})`, height: `calc(var(--u) * ${h})`, ...extra }) as CSSProperties;
const dcssToday = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`; };

// Thanh trên đầu trang (2026-12-03): Hướng dẫn · Lịch sử bên trái, tên HLV + nút thoát bên phải. Tự vẽ bằng CSS (dcss.css), dính trên cùng khi cuộn và nằm đè lên nền (nền tầng 1 bắt đầu từ mép trên, chi tiết tầng 1 lùi xuống một chiều cao thanh);
// thay cho nút thoát nổi .event-exit của các sự kiện khác (App.tsx không vẽ nút đó ở view 'dcss').
// Hai vật phẩm ở cụm giữa: ảnh người dùng gửi (2026-12-03) — viên đá trên nền hình thoi bo góc xanh lá, 107 × 107 px nền; thay cho đá quý tự vẽ SVG trước đó.
const DCSS_ITEMS = [
  { id: 'star', name: 'Ngôi sao', file: 'item-star.webp' },
  { id: 'heart', name: 'Trái tim', file: 'item-heart.webp' },
] as const;

// Cầu thủ ăn mừng trong ô GOAL của bảng lớn (ảnh người dùng gửi 2026-12-03, mỗi ảnh 405 × 330 có sẵn chữ GOALLLL): cầu thủ nào sút vào thì ô hiện ảnh cầu thủ đó — setScorer(id) trong DcssPage.
// CHƯA có luật chơi / máy chủ: ô tự xoay vòng 8 ảnh (DCSS_SCORER_MS); ở bản xem thử bấm vào ô để sang ảnh kế ngay. Tên: mới có 'Công Vinh' (chữ trong ảnh mẫu) cho ảnh 1, 7 ảnh còn lại chờ người dùng cho tên — tên rỗng thì không hiện nhãn.
export const DCSS_SCORERS = [
  { id: 1, file: 'goal-1.webp', name: 'Công Vinh' },
  { id: 2, file: 'goal-2.webp', name: '' },
  { id: 3, file: 'goal-3.webp', name: '' },
  { id: 4, file: 'goal-4.webp', name: '' },
  { id: 5, file: 'goal-5.webp', name: '' },
  { id: 6, file: 'goal-6.webp', name: '' },
  { id: 7, file: 'goal-7.webp', name: '' },
  { id: 8, file: 'goal-8.webp', name: '' },
] as const;
export type DcssScorerId = (typeof DCSS_SCORERS)[number]['id'];
// Ô ăn mừng tự đổi ảnh liên tục (người dùng yêu cầu 2026-12-04): lần lượt qua 8 cầu thủ, mỗi ảnh hiện DCSS_SCORER_MS mili giây rồi sang ảnh kế.
export const DCSS_SCORER_MS = 2500;
// Cầu thủ đứng trên sân (ảnh người dùng gửi 2026-12-03, theo ảnh mẫu 1203 × 308, 1 px mẫu = 1 px màn): 4 áo tím nửa trái + 4 áo trắng nửa phải, mỗi người lơ lửng trên một đĩa màu (ảnh disc-<màu>.webp, cùng 8 màu với 8 hàng của bảng lớn)
// có luồng sáng beam.webp rọi từ người xuống đĩa; thêm 2 cầu thủ lớn (p0, w0) đứng trên bệ khung thành hai đầu sân, không có đĩa. Toạ độ / cỡ tính theo px của ảnh table.webp (1920 × 631) TRƯỚC khi thu nhỏ:
// lớp .dcss-squad dùng chung phép thu 88,8% + vị trí với .dcss-table nên chỉnh sân thì cầu thủ đi theo (đổi từ mẫu: x = (mẫu + 388 − 960) / 0,888 + 960, y = (mẫu + 6 − 252,4) / 0,888 + 252,4; cỡ = cỡ ảnh / 0,888).
// Xếp theo chân từ xa tới gần để người đứng gần che người đứng xa. Chưa có luật chơi nên mới chỉ hiển thị.
export const DCSS_SQUAD = [
  { id: 'p1', file: 'man-p1.webp', x: 645.8, y: 0.8, w: 111.5, h: 122.7, disc: 'blue', dx: 704.4, dy: 141.6 },
  { id: 'p2', file: 'man-p2.webp', x: 849.6, y: 5.3, w: 92.3, h: 118.2, disc: 'violet', dx: 890.2, dy: 151.7 },
  { id: 'w2', file: 'man-w2.webp', x: 1104.1, y: -5.9, w: 105.9, h: 130.6, disc: 'yellow', dx: 1148.1, dy: 149.5 },
  { id: 'w1', file: 'man-w1.webp', x: 984.8, y: 66.1, w: 121.6, h: 99.1, disc: 'orange', dx: 1044.5, dy: 209.2 },
  { id: 'w0', file: 'man-w0.webp', x: 1494.9, y: -11.6, w: 158.8, h: 194.8, disc: null, dx: 0, dy: 0 },
  { id: 'w4', file: 'man-w4.webp', x: 1264.1, y: 40.2, w: 108.1, h: 149.8, disc: 'pink', dx: 1310.2, dy: 217.0 },
  { id: 'p0', file: 'man-p0.webp', x: 344.0, y: -11.6, w: 174.5, h: 207.2, disc: null, dx: 0, dy: 0 },
  { id: 'p4', file: 'man-p4.webp', x: 735.9, y: 129.2, w: 135.1, h: 119.4, disc: 'red', dx: 796.7, dy: 281.2 },
  { id: 'p3', file: 'man-p3.webp', x: 597.4, y: 102.2, w: 110.4, h: 161.0, disc: 'cyan', dx: 650.3, dy: 279.0 },
  { id: 'w3', file: 'man-w3.webp', x: 1179.6, y: 125.8, w: 85.6, h: 143.0, disc: 'green', dx: 1217.9, dy: 289.1 },
] as const;
// Vị trí trong lớp .dcss-squad (1920 × 631 px ảnh sân) theo %.
const sqBox = (x: number, y: number, w: number, h: number) => ({ left: `${x / 19.2}%`, top: `${y / 6.31}%`, width: `${w / 19.2}%`, height: `${h / 6.31}%` }) as CSSProperties;
const SQ_DISC = { w: 76.6, h: 44.3 }, SQ_BEAM = { w: 175.7, h: 141.9, ox: 87.8, oy: 135.1 };
// Lượt chơi (2026-12-04): chỗ bóng nằm dưới chân từng người (px ảnh sân, cùng hệ toạ độ DCSS_SQUAD) — cầu thủ trên đĩa: ngay trên tâm đĩa; thủ môn: sát đáy ảnh người.
// Khung thành: đội áo tím (thủ môn p0, đầu trái) sút sang khung phải, đội áo trắng (w0, đầu phải) sút sang khung trái — đặt ở bệ khung thành hai đầu sân (đo trên table.webp).
const SQ_FOOT = Object.fromEntries(DCSS_SQUAD.map(m => [m.id, m.disc ? [m.dx, m.dy - 26] : [m.x + m.w / 2, m.y + m.h - 14]])) as Record<DcssManId | 'p0' | 'w0', [number, number]>;
const DCSS_GOAL_AT = { left: [318, 150], right: [1668, 146] } as const;
// Chữ GOAL hiện phía trong sân, lệch về khung vừa có bàn (đặt ngay ở khung trái thì đè lên Góc chiến thuật).
const DCSS_FLASH_AT = { left: [600, 112], right: [1380, 108] } as const;
// Thời gian (ms) bóng đi một chặng: thủ môn chuyền lên, chuyền giữa các xu, cú sút; dừng ở lưới rồi mới hiện bảng kết quả.
const DCSS_LEG_MS = { keeper: 720, pass: 560, shot: 460, goal: 950 } as const;
type Panel = 'guide' | 'mid' | 'end' | 'tactics' | 'result' | 'history' | 'soon';
const PANELS: Record<Panel, { title: string; text: string }> = {
  guide: { title: 'Hướng dẫn', text: 'Luật chơi sẽ được cập nhật khi sự kiện mở.' },
  mid: { title: 'Quà giữa chặng – Mốc 750 điểm', text: '' },
  end: { title: 'Quà đặc biệt – Mốc cuối', text: '' },
  tactics: { title: 'Danh sách chiến thuật', text: '' },
  result: { title: 'Kết quả', text: '' },
  history: { title: 'Lịch sử', text: 'Chưa có lượt chơi nào.' },
  soon: { title: 'Chưa mở', text: 'Sự kiện đang được dựng — lượt chơi sẽ mở khi có luật chơi.' },
};

// Bảng HƯỚNG DẪN (2026-12-04): khung tím viền vát theo ảnh mẫu người dùng gửi — tiêu đề giữa, nội dung cuộn, thanh cuộn trắng mảnh bên phải. Khung tự vẽ bằng CSS (.dcss-guide), dùng chung cho các bảng hướng dẫn (DcssGuideBox).
// Nội dung CHÉP TỪ ẢNH MẪU (chỉ phần nhìn thấy trong ảnh; phần cuộn bên dưới ảnh không chụp tới nên chưa có): chỗ tên nhà phát hành bị che trong ảnh ghi TFC VIP, "FC/MC" ghi FC (game không có MC),
// "Các nhận" sửa chính tả thành "Cách nhận". Danh sách chế độ (1v1, 2v2, GLXH, Volta Live) và giá lượt chơi giữ nguyên như ảnh — CHƯA phải luật chơi đã chốt của game (chưa có máy chủ).
function DcssGuideBox({ title, variant, onClose, children }: { title: string; variant?: string; onClose: () => void; children: ReactNode }) {
  return <div className={variant ? `dcss-guide is-${variant}` : 'dcss-guide'} onClick={e => e.stopPropagation()}>
    <div className="dcss-guide-in">
      <button type="button" className="dcss-guide-x" onClick={onClose} aria-label="Đóng"><X aria-hidden="true"/></button>
      <h2>{title}</h2>
      <div className="dcss-guide-body" tabIndex={0}>{children}</div>
    </div>
  </div>;
}
// Bảng DANH SÁCH CHIẾN THUẬT (2026-12-04, nút "Xem danh mục chiến thuật"): 3 khay Huyền Thoại / Thế Giới / Chuyên Nghiệp, mỗi khay 6 thẻ theo ảnh mẫu người dùng gửi.
// Thẻ là 18 ảnh người dùng gửi (chữ in sẵn); khay + nhãn mức tự vẽ bằng CSS (.dcss-tl). Dữ liệu ở src/dcss-tactics.ts.
const DCSS_TACTICS_BODY = <>{DCSS_TACTIC_TIERS.map(tier => <section key={tier.id} className={`dcss-tl dcss-tl-${tier.id}`} aria-label={tier.name}>
  <h3>{tier.name}</h3>
  <ul>{tier.cards.map(card => <li key={card.kind}><img src={asset(dcssTacticImage(tier.id, card.kind))} alt={`${card.name}: ${card.text}`} width={210} height={336} loading="lazy" decoding="async" draggable={false}/></li>)}</ul>
</section>)}</>;
const DCSS_GUIDE_BODY = <>
        <p>Tháng 12 này, những cái tên huyền thoại như Gerrard và Hazard sẽ cùng hội ngộ tại Việt Nam trong trận cầu Legends Match đỉnh cao. Hướng đến màn so tài đặc biệt này, TFC VIP mang đến sự kiện Đường Chuyền Siêu Sao, nơi các HLV có thể chinh phục những phần thưởng giá trị và săn tìm chính hai huyền thoại trên sân cỏ!</p>
        <h3>1. Thời gian diễn ra sự kiện</h3>
        <p>Từ 03/12/2026 đến 10/12/2026</p>
        <h3>2. Hướng dẫn chơi</h3>
        <p>Mỗi lượt chơi sẽ mang đến phần thưởng ngẫu nhiên cùng Điểm Tích Lũy tương ứng. Phí tham gia như sau:</p>
        <ul>
          <li>10 FC - Lượt chơi đầu tiên</li>
          <li>20 FC - 1 Lượt</li>
          <li>190 FC - 10 Lượt</li>
          <li>900 FC - 50 Lượt</li>
          <li>1800 FC - 100 Lượt</li>
        </ul>
        <p>Cách nhận lượt chơi miễn phí: Các HLV cần hoàn thành 1 trận thắng xếp hạng bất kỳ (1v1, 2v2, GLXH, Volta Live) để nhận 1 lượt chơi miễn phí (Mỗi ngày 1 lượt)</p>
        <p>*Lưu ý:</p>
        <ul>
          <li>Phải ấn Nhận nhiệm vụ trước khi làm nhiệm vụ để hệ thống xác nhận cho bạn.</li>
        </ul>
</>;
// Bảng hướng dẫn của ô MỐC 750 (ảnh mẫu người dùng gửi 2026-12-04, cùng khung): chữ chép từ ảnh, riêng tên cầu thủ lấy theo quà của game (DCSS_MID_RANDOM — ảnh gốc ghi 3 cầu thủ PRIME)
// và "thẻ cầu thủ PRIME" ghi thành "thẻ cầu thủ EL". Dòng Lưu ý (tỷ lệ +1% mỗi lần, tối đa 10%) là luật trong ảnh — CHƯA có máy chủ thực hiện.
const DCSS_MID_GUIDE_BODY = <>
  <p>Khi đạt mốc 750 Điểm Tích Lũy, các HLV sẽ được 01 lượt mở thưởng nhận ngẫu nhiên 01 trong 02 phần quà sau:</p>
  <p>- Quà 1: Nhận ngẫu nhiên cầu thủ: Nhận ngẫu nhiên 01 trong {String(DCSS_MID_RANDOM.length).padStart(2, '0')} cầu thủ {DCSS_MID_RANDOM.map(r => 'player' in r ? `${r.name} EL` : '').join(', ')}</p>
  <p>- Quà 2: Lượt Chọn Quà: Nhận 01 lượt tham gia chọn quà tại Mốc 750 điểm</p>
  <p>Lưu ý: Nếu chưa nhận được thẻ cầu thủ EL từ lần mở thưởng, tỷ lệ nhận thẻ cầu thủ EL sẽ tăng thêm 1% sau mỗi lần mở thưởng tiếp theo, tối đa 10%.</p>
</>;
// Bảng hướng dẫn của ô MỐC 1.500 (ảnh mẫu người dùng gửi 2026-12-04, cùng khung): chữ chép từ ảnh, riêng tên cầu thủ lấy theo quà của game (DCSS_END_RANDOM — ảnh gốc ghi
// "C. Ronaldo PRIME, L. Messi PRIME, Gói Gerrard LN (+13) hoặc Gói Hazard HG (+13)"). Dòng Lưu ý là luật trong ảnh — CHƯA có máy chủ thực hiện.
const DCSS_END_GUIDE_BODY = <>
  <p>Khi đạt mốc 1.500 Điểm Tích Lũy, các HLV sẽ được mở thưởng và nhận ngẫu nhiên 01 trong 02 phần quà sau:</p>
  <p>- Quà 1: Nhận ngẫu nhiên cầu thủ: Nhận ngẫu nhiên 01 trong {String(DCSS_END_RANDOM.length).padStart(2, '0')} cầu thủ {DCSS_END_RANDOM.map(r => 'player' in r ? `${r.name} EL` : '').join(', ')}</p>
  <p>- Quà 2: Lượt Chọn Quà: Nhận 01 lượt tham gia tính năng chọn quà tại mốc 1.500 điểm.</p>
  <p>Lưu ý: Nếu chưa nhận được thẻ cầu thủ từ lần mở thưởng, tỷ lệ nhận thẻ cầu thủ sẽ tăng thêm 1% sau mỗi lần mở thưởng tiếp theo, tối đa 10%.</p>
</>;

// ───── Mốc quà tích lũy (tầng 4, theo 5 ảnh mẫu người dùng gửi 2026-12-03; 1 px mẫu = 1 px nền) ─────
// Vị trí đo bằng cách khớp phần nền lộ ra trong mẫu với bg-4: ảnh mẫu 1 lệch (+19, +291), mẫu 2 lệch (+39, +1053); các mẫu sau nối theo mép nhãn / thanh khung.
// QUÀ MỐC (2026-12-04): lấy từ Tài liệu/quamocdcss.xlsx qua scripts/build-dcss-milestones.py → src/dcss-milestones.ts, vẽ bằng DcssRw. MỚI CHỈ HIỂN THỊ — chưa có máy chủ phát quà.
const u = (n: number) => `calc(var(--u) * ${n})`;
const dcssPts = (n: number) => n.toLocaleString('vi-VN');
// Một món quà mốc (src/dcss-milestones.ts). Ô .dcss-rw là khung chứa (container-type:size), hình bên trong (.dcss-rw-art) tự co cho vừa ô theo tỷ lệ --ar
// của từng loại: gói .663, thẻ BP .628, phiếu thuế .589, Thẻ Cơ Hội / Khí Vận 1, thẻ cầu thủ EL .932, huy hiệu .625. Rê chuột / chạm (focus) hiện tên quà phía trên ô.
// Thẻ Cơ Hội = ngôi sao, Thẻ Khí Vận = trái tim (hai vật phẩm ở cụm giữa tầng 1). Huy Hiệu Đường Chuyền Siêu Sao = ảnh badge-card.webp người dùng gửi (2026-12-04, 210 × 336). Gói HLV kỹ năng và TC: người dùng bảo bỏ.
const dcssRewardName = (r: DcssReward): string => 'pack' in r ? findPack(r.pack)?.name ?? r.pack : 'bp' in r ? `${r.bp.toLocaleString('vi-VN')} BP` : 'voucher' in r ? voucherName(r.voucher)
  : 'card' in r ? (r.card === 'chance' ? 'Thẻ Cơ Hội' : 'Thẻ Khí Vận') : 'player' in r ? `Gói ${r.name} EL${r.level > 1 ? ` (+${r.level})` : ''}`
  : 'Huy Hiệu Đường Chuyền Siêu Sao';
// Bề ngang ước lượng của số BP theo em (Roboto Condensed đậm: chữ số ≈ .5, dấu chấm / phẩy ≈ .25, chữ M / B ≈ .7) — CSS dùng để thu chữ cho vừa góc đen của thẻ BP.
const dcssTextEm = (s: string) => +[...s].reduce((w, ch) => w + (/\d/.test(ch) ? .5 : /[.,]/.test(ch) ? .25 : .7), 0).toFixed(2);
function DcssRw({ reward, style, z }: { reward: DcssReward; style?: CSSProperties; z?: number }) {
  const name = dcssRewardName(reward);
  let kind = 'item', ar = .663, art: ReactNode;
  if ('pack' in reward) { const pack = findPack(reward.pack); kind = 'pack'; art = pack ? <PackImage pack={pack}/> : null; }
  else if ('bp' in reward) { kind = 'bp'; ar = .628; const label = shortBp(reward.bp); art = <><img src={asset('/assets/event/bp-card.webp')} alt="" draggable={false} decoding="async"/><b style={{ '--w': dcssTextEm(label) } as CSSProperties}>{label}</b></>; }
  else if ('voucher' in reward) { kind = 'voucher'; ar = .589; art = <VoucherCard pct={reward.voucher}/>; }
  else if ('card' in reward) { kind = 'card'; ar = 1; art = <img src={A(reward.card === 'chance' ? 'item-star.webp' : 'item-heart.webp')} alt="" draggable={false} decoding="async"/>; }
  else if ('player' in reward) { kind = 'player'; ar = .932; art = <><img src={getPlayer({ playerId: reward.player })?.cardFace} alt="" draggable={false} decoding="async"/>
      {reward.level > 1 && <img className="dcss-rw-lv" src={asset(`/assets/levels/lv-${reward.level}.webp`)} alt="" draggable={false} decoding="async"/>}</>; }
  else { kind = 'badge'; ar = .625; art = <img src={A('badge-card.webp')} alt="" draggable={false} decoding="async"/>; }
  return <span className={`dcss-rw is-${kind}`} style={{ ...style, '--ar': ar, ...(z === undefined ? {} : { '--z': z }) } as CSSProperties} tabIndex={0} aria-label={name}>
    <span className="dcss-rw-art">{art}</span><em className="dcss-rw-tip" aria-hidden="true">{name}</em>
  </span>;
}
// Các món của một mốc / một lựa chọn đặt cạnh nhau, món đầu (gói) nằm trên cùng.
const dcssRws = (list: readonly DcssReward[]) => list.map((r, i) => <DcssRw key={i} reward={r} z={list.length - i}/>);
// 5 mốc nhanh trong khung tím bo tròn: [điểm, tâm cột x].
const DCSS_MS_QUICK = [[1, 477], [10, 720], [25, 971], [50, 1212], [75, 1459]] as const;
// 18 mốc "chọn 1 trong 3": 3 cột (tâm x), mỗi hàng ghi y của mép trên thẻ quà. Hàng 1–4 nằm trên khung MỐC 750, hàng 5–7 nằm dưới.
const DCSS_MS_COLS = [515, 956, 1392] as const;
const DCSS_MS_ROWS: readonly { y: number; pts: readonly number[] }[] = [
  { y: 844, pts: [100, 150, 200] }, { y: 1081, pts: [250, 300, 350] }, { y: 1315, pts: [400, 450, 500] }, { y: 1548, pts: [600, 700] },
  { y: 2403, pts: [800, 850, 900] }, { y: 2639, pts: [950, 1000, 1100] }, { y: 2875, pts: [1350] },
];
// Khung pha lê vát 4 góc, vẽ bằng SVG (kéo theo --u): thanh trên sáng chạy tím → xanh băng, thanh trái tím, thanh phải xanh ngọc, thanh đáy tím → xanh lam → xanh lá, lòng khung tô kín (mẫu che hẳn nền).
// Góc trên: ol / il = x đầu trái thanh trên ở mép ngoài / mép trong, or / ir = tương tự bên phải (tính từ mép phải); t = dày thanh trên; sl / sr = dày thanh trái / phải;
// yl / yr = y hết đoạn vát ở mép ngoài trái / phải; yi = y hết đoạn vát ở mép trong. Góc dưới (đo từ ảnh mẫu đáy khung): b = dày thanh đáy; by / biy = khoảng từ đáy lên chỗ thanh bên bắt đầu vát ở mép ngoài / trong;
// bx / bix = x đầu thanh đáy ở mép ngoài (đáy) / mép trong (hai bên đối xứng).
type DcssFrameGeo = { x: number; y: number; w: number; h: number; ol: number; il: number; or: number; ir: number; t: number; sl: number; sr: number; yl: number; yr: number; yi: number; b: number; by: number; biy: number; bx: number; bix: number };
type DcssTone = readonly (readonly [number, string])[];
// l / r / t / b = dải màu thanh trái / phải (trên → dưới), thanh trên / đáy (trái → phải); lc / rc / blc / brc = màu 4 miếng vát; fill = nền lòng khung (trên → dưới); glow = lớp tím phủ thêm, đậm dần về bên phải.
type DcssFrameTones = { l: DcssTone; r: DcssTone; t: DcssTone; b: DcssTone; lc: string; rc: string; blc: string; brc: string; fill: DcssTone; glow?: string };
const DCSS_FRAME_OUT: DcssFrameGeo = { x: 69, y: 300, w: 1804, h: 4679, ol: 77, il: 100, or: 74, ir: 93, t: 42, sl: 27, sr: 26, yl: 111, yr: 101, yi: 141, b: 47, by: 116, biy: 143, bx: 75, bix: 98 };
const DCSS_FRAME_END: DcssFrameGeo = { x: 142, y: 3193, w: 1642, h: 1676, ol: 64, il: 91, or: 64, ir: 88, t: 35, sl: 22, sr: 21, yl: 82, yr: 85, yi: 112, b: 33, by: 91, biy: 111, bx: 68, bix: 84 };
const DCSS_TONES_OUT: DcssFrameTones = {
  l: [[0, '#c055ff'], [15, '#c562ff'], [29, '#dfa2ff'], [37, '#eac3ff'], [43, '#db98ff'], [53, '#c560ff'], [61, '#bc4bff'], [100, '#b05eff']],
  r: [[0, '#01b0a3'], [15, '#01cda3'], [22, '#01d49a'], [29, '#0befa8'], [37, '#3dffc0'], [43, '#1dfaa6'], [53, '#01d87a'], [61, '#01cb6c'], [100, '#01b85b']],
  t: [[0, '#e6b3ff'], [14, '#e2a9ff'], [30, '#d890ff'], [47, '#c67fff'], [64, '#ba94ff'], [80, '#c3d3ff'], [92, '#acebff'], [100, '#9ef0ff']],
  b: [[2, '#d3aeff'], [11, '#c5aeff'], [21, '#a5a9ff'], [31, '#66a9ff'], [40, '#1ab9e8'], [50, '#01d1c2'], [60, '#08d69e'], [69, '#2ae49b'], [79, '#4df2a7'], [89, '#6ffcb9'], [98, '#3bffa0']],
  lc: '#b854f8', rc: '#25b6c0', blc: '#9b4afa', brc: '#1ebd6b', fill: [[0, '#000'], [100, '#000']],
};
const DCSS_TONES_END: DcssFrameTones = {
  l: [[0, '#c259ff'], [45, '#b943ff'], [100, '#b131ff']], r: [[0, '#01d198'], [45, '#01ba72'], [100, '#01b666']],
  t: [[0, '#e6b0ff'], [18, '#dfa3ff'], [48, '#be80ff'], [78, '#b3d8ff'], [94, '#5dfffd'], [100, '#5dfffd']],
  b: [[1, '#e0a7ff'], [11, '#daa3ff'], [21, '#ca93ff'], [31, '#b184ff'], [41, '#8d7dff'], [51, '#6a92ff'], [61, '#38b3f4'], [71, '#27dde2'], [81, '#54f2d2'], [91, '#6dfed1']],
  lc: '#b65cff', rc: '#1fb8ab', blc: '#ae41f6', brc: '#13ba6f', fill: [[0, '#110027'], [46, '#110027'], [82, '#1e003a'], [100, '#2e0056']], glow: '#7800dc',
};
function DcssFrame({ id, g, tones }: { id: string; g: DcssFrameGeo; tones: DcssFrameTones }) {
  const { w, h } = g, R = w - g.sr, B = h - g.b, SO = h - g.by, SI = h - g.biy;
  const stops = (list: DcssTone) => list.map(([o, c]) => <stop key={o} offset={`${o}%`} stopColor={c}/>);
  const inside = `${g.il},${g.t} ${w - g.ir},${g.t} ${R},${g.yi} ${R},${SI} ${w - g.bix},${B} ${g.bix},${B} ${g.sl},${SI} ${g.sl},${g.yi}`;
  return <svg className="dcss-mz-frame" style={uBox([g.x, g.y, w, h])} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={`${id}-l`} x1="0" y1="0" x2="0" y2="1">{stops(tones.l)}</linearGradient>
      <linearGradient id={`${id}-r`} x1="0" y1="0" x2="0" y2="1">{stops(tones.r)}</linearGradient>
      <linearGradient id={`${id}-t`} x1="0" y1="0" x2="1" y2="0">{stops(tones.t)}</linearGradient>
      <linearGradient id={`${id}-b`} x1="0" y1="0" x2="1" y2="0">{stops(tones.b)}</linearGradient>
      <linearGradient id={`${id}-f`} x1="0" y1="0" x2="0" y2="1">{stops(tones.fill)}</linearGradient>
      {tones.glow && <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={tones.glow} stopOpacity="0"/><stop offset="100%" stopColor={tones.glow} stopOpacity=".26"/></linearGradient>}
    </defs>
    <polygon fill={`url(#${id}-f)`} points={inside}/>
    {tones.glow && <polygon fill={`url(#${id}-g)`} points={inside}/>}
    <polygon fill={`url(#${id}-t)`} points={`${g.ol},0 ${w - g.or},0 ${w - g.ir},${g.t} ${g.il},${g.t}`}/>
    <polygon fill={tones.lc} points={`${g.ol},0 ${g.il},${g.t} ${g.sl},${g.yi} 0,${g.yl}`}/>
    <polygon fill={`url(#${id}-l)`} points={`0,${g.yl} ${g.sl},${g.yi} ${g.sl},${SI} 0,${SO}`}/>
    <polygon fill={tones.blc} points={`0,${SO} ${g.sl},${SI} ${g.bix},${B} ${g.bx},${h}`}/>
    <polygon fill={tones.rc} points={`${w - g.or},0 ${w},${g.yr} ${R},${g.yi} ${w - g.ir},${g.t}`}/>
    <polygon fill={`url(#${id}-r)`} points={`${w},${g.yr} ${w},${SO} ${R},${SI} ${R},${g.yi}`}/>
    <polygon fill={tones.brc} points={`${w},${SO} ${w - g.bx},${h} ${w - g.bix},${B} ${R},${SI}`}/>
    <polygon fill={`url(#${id}-b)`} points={`${g.bx},${h} ${g.bix},${B} ${w - g.bix},${B} ${w - g.bx},${h}`}/>
  </svg>;
}
// Shop quà tích lũy đặc biệt (trong khung 1.500, theo ảnh mẫu 2026-12-03): 16 ô lấy từ DCSS_SHOP_REWARDS (Excel) — goal = số điểm tích lũy cho mỗi lượt đổi; 4 ô đầu là quà thường, 12 ô sau là "quà đặc biệt" (có khoá).
const DcssLock = () => <svg className="dcss-shop-lock" viewBox="0 0 44 50" aria-hidden="true" focusable="false">
  <path d="M22 2 40 8v16c0 12-8 20-18 24C12 44 4 36 4 24V8z" fill="#fff" stroke="#17171c" strokeWidth="2.5" strokeLinejoin="round"/>
  <rect x="13.5" y="22" width="17" height="13.5" rx="2" fill="#000"/><path d="M17 22v-3.5a5 5 0 0 1 10 0V22" fill="none" stroke="#000" strokeWidth="3"/><circle cx="22" cy="27.5" r="1.9" fill="#fff"/><rect x="21.2" y="27.5" width="1.6" height="4.2" fill="#fff"/>
</svg>;
// Mục TUYỂN CHỌN (tầng 5, theo ảnh mẫu 2026-12-03; mẫu lệch nền bg-5 khoảng +14 / −20 ở nửa trên, +69 / +840 ở nửa dưới): tâm x của 11 ô — 5 ô "+" hai bên, ô giữa lớn hơn (tỷ lệ 10% trong mẫu).
const DCSS_TC_SLOTS = [206, 351.5, 497, 642.5, 788, 959.5, 1131.5, 1277, 1422.5, 1568, 1713.5] as const;
// Vé "1 lượt" trong ô tỷ lệ của hai khung quà đặc biệt, vẽ bằng CSS (thẻ trắng, đồng xu số 1, góc đen "NHẬN 1 LƯỢT"): random = lượt nhận ngẫu nhiên (xu bạc ánh cầu vồng), pick = lượt chọn quà (xu xanh).
// 2026-12-04 người dùng gửi 2 ảnh vé mốc 750 (210 × 336, nền trong): ticket-750-random.webp (xu bạc "nhận ngẫu nhiên cầu thủ") và ticket-750-pick.webp (xu xanh "chọn quà") → dùng nguyên ảnh.
// Mốc 1.500 chưa có ảnh riêng: dùng ticket-pick-blank.webp (ảnh vé chọn quà đã xoá dòng "MỐC 750 ĐIỂM") + dòng mốc ghi bằng chữ. Trường hợp khác mới vẽ CSS như cũ.
function DcssTicket({ goal, kind, size }: { goal: number; kind: 'random' | 'pick'; size: number }) {
  const label = `Mốc ${dcssPts(goal)} điểm · 1 lượt ${kind === 'pick' ? 'chọn quà' : 'nhận ngẫu nhiên cầu thủ'}`;
  const file = goal === 750 ? `ticket-750-${kind}.webp` : kind === 'pick' ? 'ticket-pick-blank.webp' : '';
  if (file) return <span className="dcss-tki" style={{ '--tk': size } as CSSProperties} role="img" aria-label={label}>
    <img src={A(file)} alt="" draggable={false} decoding="async"/>{goal !== 750 && <small>Mốc<br/>{goal} điểm</small>}
  </span>;
  return <span className={`dcss-tk is-${kind}`} style={{ '--tk': size } as CSSProperties} role="img" aria-label={label}>
    <small>Mốc<br/>{goal} điểm</small><i><b>1</b></i><em>Nhận<b>1 lượt</b>{kind === 'pick' ? 'Chọn quà' : 'Ngẫu nhiên'}</em>
  </span>;
}
// Ô tỷ lệ hình thoi bo góc xanh lá (lớp .dcss-rgem — KHÔNG dùng .dcss-gem, đó là ảnh vật phẩm ngôi sao / trái tim ở cụm giữa tầng 1): tâm (x, y) theo toạ độ trong khung, cạnh hình vuông xoay s, bo r; nhãn "Tỷ lệ" đặt lệch lên labelY so với tâm.
function DcssGem({ x, y, s, r, rate, labelY, font, children }: { x: number; y: number; s: number; r: number; rate: number; labelY: number; font: number; children?: ReactNode }) {
  return <div className="dcss-rgem" style={{ left: u(x), top: u(y), '--gs': s, '--gr': r, '--gl': labelY, '--gf': font } as CSSProperties}><i aria-hidden="true"/>{children}<b>Tỷ lệ: {rate}%</b></div>;
}

// Bảng kết quả lượt chơi: mỗi cú sút một ô (quà + xu + điểm); 10 lượt thì ô của cú sút được diễn trên sân có viền vàng.
function DcssResultBody({ result, shown }: { result: DcssResult; shown: DcssShot | null }) {
  const pts = result.plays.reduce((s, p) => s + p.points, 0);
  return <>
    <p className="dcss-res-sum">+{dcssPts(pts)} điểm{result.paid ? ` · −${money(result.paid)} FC` : ''}</p>
    <ul className="dcss-res">{result.plays.map((p, i) => {
      const disc = DCSS_DISCS.find(d => d.id === p.disc);
      const r = p.reward, pack = 'pack' in r ? findPack(r.pack) : undefined;
      return <li key={i} className={result.plays.length > 1 && p === shown ? 'is-shown' : undefined}>
        <span className="dcss-res-art">{'bp' in r ? <><img src={asset('/assets/event/bp-card.webp')} alt="" draggable={false}/><i>{shortBp(r.bp)}</i></>
          : 'fc' in r ? <><img src={asset('/assets/bilac/fc-card.webp')} alt="" draggable={false}/><i>{money(r.fc)}</i></> : pack ? <PackImage pack={pack}/> : null}</span>
        <b>{dcssPrizeName(r)}</b>
        <small><img src={A(`disc-${p.disc}.webp`)} alt="" draggable={false}/>Xu {disc?.name ?? p.disc} · {p.points} điểm</small>
      </li>;
    })}</ul>
  </>;
}

export default function DcssPage({ preview, name, fc = 0, onRefresh, loadConfig, onPlay, onExit }: { preview: boolean; name: string; fc?: number; onRefresh?: () => Promise<void>;
  loadConfig?: () => Promise<DcssConfig>; onPlay?: (count: number) => Promise<DcssResult | null>; onExit: () => void }) {
  // Số FC đang có = ví trên máy chủ (App truyền save.fc); nút xoay cạnh "Chơi bằng" hỏi lại ví, giống trang Cờ tỷ phú / VQTG.
  const [refreshing, setRefreshing] = useState(false);
  const refreshFc = async () => { if (!onRefresh || refreshing) return; setRefreshing(true); try { await onRefresh(); } finally { setRefreshing(false); } };
  // Lượt chơi (202612040002_fco_dcss.sql): điểm tích lũy / đã dùng giá lượt đầu lấy từ máy chủ; chưa có máy chủ (chưa chạy migration, bản dựng thử) thì 0.
  const [dcss, setDcss] = useState<DcssConfig['state'] | null>(null);
  const points = dcss?.points ?? 0;
  useEffect(() => {
    if (!loadConfig) return;
    let alive = true;
    loadConfig().then(c => { if (alive) setDcss(c.state); }).catch(() => { /* giữ số 0, bấm chơi sẽ báo lỗi của máy chủ */ });
    return () => { alive = false; };
  }, [loadConfig]);
  // busy: đang chờ máy chủ / đang diễn pha bóng (khoá nút chơi). run: pha bóng đang diễn — bóng ở điểm step của đường thủ môn → chain → khung thành, ms = thời gian chặng vừa bắt đầu.
  // hit: cú sút vừa trúng (sáng ô quà trên bảng lớn tới lượt sau). result: kết quả hiện trong bảng Kết quả.
  const [busy, setBusy] = useState(false);
  const [run, setRun] = useState<{ move: DcssMove; step: number; ms: number; goal: boolean } | null>(null);
  const [hit, setHit] = useState<DcssShot | null>(null);
  const [result, setResult] = useState<DcssResult | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(id => window.clearTimeout(id)), []);
  const play = async (count: 1 | 10) => {
    if (!onPlay) { setPanel('soon'); return; }
    if (busy) return;
    setBusy(true);
    const out = await onPlay(count);
    if (!out) { setBusy(false); return; }
    setDcss(out.state); setHit(null);
    // 10 lượt: diễn trên sân cú sút nhiều điểm nhất (trùng điểm thì cú đầu), bảng Kết quả liệt kê đủ 10 cú.
    const shot = out.plays.reduce((best, s) => s.points > best.points ? s : best, out.plays[0]);
    const finish = () => { setRun(null); setHit(shot); setResult(out); setPanel('result'); setBusy(false); };
    // Tắt hiệu ứng / máy đặt giảm chuyển động: bỏ pha bóng, hiện kết quả luôn.
    if (!fx || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
    const move = dcssMove(shot.disc);
    const legs = move.chain.length + 1; // thủ môn → chain[0] → … → người sút → khung thành
    setRun({ move, step: 0, ms: 0, goal: false });
    let at = 80;
    for (let k = 1; k <= legs; k++) {
      const ms = k === 1 ? DCSS_LEG_MS.keeper : k === legs ? DCSS_LEG_MS.shot : DCSS_LEG_MS.pass;
      timers.current.push(window.setTimeout(() => setRun(r => r && { ...r, step: k, ms }), at));
      at += ms;
    }
    timers.current.push(window.setTimeout(() => { setRun(r => r && { ...r, goal: true }); setHit(shot); }, at));
    timers.current.push(window.setTimeout(finish, at + DCSS_LEG_MS.goal));
  };
  // Điểm bóng đang tới + người đang giữ bóng (step 0 = thủ môn, 1..chain = cầu thủ, cuối = khung thành).
  const runPath = run ? [SQ_FOOT[run.move.keeper], ...run.move.chain.map(m => SQ_FOOT[m]), DCSS_GOAL_AT[run.move.goal]] : [];
  const holder = run ? (run.step === 0 ? run.move.keeper : run.move.chain[run.step - 1]) : null;
  const firstDone = dcss?.firstDone ?? false;
  const [panel, setPanel] = useState<Panel | null>(null);
  const [rankOpen, setRankOpen] = useState(false); // bảng xếp hạng đang trượt ra hay không
  const [prizeTip, setPrizeTip] = useState<string | null>(null); // tên quà đang rê chuột / chạm trên bảng lớn, hiện ở viền dưới bảng
  const [scorer, setScorer] = useState<DcssScorerId>(1); // cầu thủ vừa sút vào — ô ăn mừng của bảng lớn hiện ảnh cầu thủ này; khi có luật chơi thì gọi setScorer(id) lúc có bàn thắng
  const scored = DCSS_SCORERS.find(s => s.id === scorer) ?? DCSS_SCORERS[0];
  // Tự xoay vòng ảnh ăn mừng trên bảng lớn; tải sẵn cả 8 ảnh để lúc đổi không bị nháy trống. Khi có luật chơi, bàn thắng thật vẫn gọi setScorer(id) như cũ (vòng xoay chạy tiếp từ cầu thủ đó).
  useEffect(() => {
    DCSS_SCORERS.forEach(s => { const im = new Image(); im.src = A(s.file); });
    const timer = window.setInterval(() => setScorer(s => ((s % DCSS_SCORERS.length) + 1) as DcssScorerId), DCSS_SCORER_MS);
    return () => window.clearInterval(timer);
  }, []);
  const [rankTab, setRankTab] = useState<'day' | 'all'>('day');
  const [boardTab, setBoardTab] = useState<'all' | 'day'>('all'); // tab của mục Bảng xếp hạng ở tầng 2 (khác ngăn kéo BXH của tầng 1)
  const [useItem, setUseItem] = useState({ star: false, heart: false }); // có dùng vật phẩm cho lượt chơi hay không — mới chỉ đổi trên giao diện
  // Tắt hiệu ứng: lớp is-still bỏ mọi chuyển động của trang; lựa chọn được nhớ theo máy.
  const [fx, setFx] = useState(() => { try { return localStorage.getItem('dcss-fx') !== '0'; } catch { return true; } });
  const toggleFx = () => { const next = !fx; setFx(next); try { localStorage.setItem('dcss-fx', next ? '1' : '0'); } catch { /* trình duyệt chặn bộ nhớ */ } };
  // Danh sách hạng 4 trở xuống (tầng 2): cuộn trong khung, thanh cuộn tím bên phải vẽ riêng (thanh cuộn của trình duyệt bị ẩn). bar = vị trí + độ dài con trượt theo % thanh.
  const listRef = useRef<HTMLOListElement>(null);
  const [listBar, setListBar] = useState({ at: 0, len: 100 });
  const syncListBar = () => { const el = listRef.current; if (!el) return; const len = Math.max(7, Math.min(100, el.clientHeight / el.scrollHeight * 100)); const room = el.scrollHeight - el.clientHeight; setListBar({ at: room > 0 ? el.scrollTop / room * (100 - len) : 0, len }); };
  const dragListBar = (e: ReactPointerEvent<HTMLElement>) => {
    const el = listRef.current; if (!el || (e.type === 'pointermove' && !(e.buttons & 1))) return;
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect(); el.scrollTop = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) * (el.scrollHeight - el.clientHeight);
  };
  useEffect(() => { if (listRef.current) listRef.current.scrollTop = 0; syncListBar(); }, [boardTab]);
  const tacHave = points % DCSS_SAMPLE.tacticGoal;
  const roundLeft = DCSS_SAMPLE.roundGoal - points % DCSS_SAMPLE.roundGoal; // điểm còn thiếu để xong vòng Quà tích lũy đang chạy (SỐ MẪU)
  useEffect(() => {
    if (!rankOpen) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setRankOpen(false); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [rankOpen]);
  useEffect(() => {
    if (!panel) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanel(null); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [panel]);
  return <section className={`workspace dcss-page${fx ? '' : ' is-still'}`} aria-label="Sự kiện mới">
    <header className="dcss-bar">
      <nav aria-label="Mục của sự kiện">
        <button type="button" onClick={() => setPanel('guide')}><BookOpen aria-hidden="true"/>Hướng dẫn</button>
        <button type="button" onClick={() => setPanel('history')}><History aria-hidden="true"/>Lịch sử</button>
      </nav>
      <span className="dcss-bar-user">Hi <b>{name}</b></span>
      <button type="button" className="dcss-bar-exit" onClick={onExit} aria-label="Thoát sự kiện, về trang chủ" title="Thoát · về trang chủ"><LogOut aria-hidden="true"/></button>
    </header>
    {preview && <p className="dcss-preview">Sự kiện mới · đang dựng (chỉ bản chạy thử, người chơi chưa thấy)</p>}
    {DCSS_LAYERS.map((layer, i) => <div key={layer.id} className={`dcss-row dcss-${layer.id}`} style={{ '--rows': layer.lead + layer.h - layer.skip + layer.more, '--skip': layer.skip, '--h': layer.lead + layer.h + layer.more } as CSSProperties}>
      <i className="dcss-fill" aria-hidden="true" style={{ backgroundImage: `url(${A(layer.file)})` }}/>
      <div className="dcss-canvas">
        {layer.lead > 0 && <img className="dcss-bg" src={A(layer.leadFile)} alt="" draggable={false} loading="lazy" decoding="async" style={{ height: u(layer.lead) }}/>}
        <img className="dcss-bg" src={A(layer.file)} alt="" draggable={false} loading={i ? 'lazy' : 'eager'} decoding="async" style={layer.lead || layer.more ? { top: u(layer.lead), height: u(layer.h) } : undefined}/>
        {layer.more > 0 && <i className="dcss-bg-more" aria-hidden="true" style={{ top: u(layer.lead + layer.h - 1), height: u(layer.more + 1) }}/>}
        {/* Bàn sân neon (ảnh table.webp, 2026-12-03): 1920 × 631 px nền từ hàng 389 (người dùng nâng nhiều lần, tổng 60 px), phủ lên bàn sân tối của nền tầng 1; đứng trước bảng trong DOM để bảng nằm trên. */}
        {/* Mục BẢNG XẾP HẠNG ngay dưới tầng 1 (đầu tầng 2, theo ảnh mẫu người dùng gửi 2026-12-03, 1 px mẫu = 1 px nền): tiêu đề = ảnh rank-title.webp cắt từ mẫu (chữ trắng bóng lệch xanh lá / tím — phông của mẫu game không có),
            dưới là 2 tab hình bình hành BXH TỔNG (đang chọn trong mẫu) / BXH NGÀY ▼. MỚI CÓ TIÊU ĐỀ + TAB: danh sách xếp hạng và bảng chọn ngày của ▼ chờ mẫu / máy chủ. */}
        {layer.id === 'lane' && <section className="dcss-lb" aria-label="Bảng xếp hạng">
          <h2><img src={A('rank-title.webp')} alt="Bảng xếp hạng" draggable={false} decoding="async"/></h2>
          <div className="dcss-lb-tabs" role="tablist" aria-label="Loại bảng xếp hạng">
            <button type="button" role="tab" aria-selected={boardTab === 'all'} className={boardTab === 'all' ? 'is-on' : ''} onClick={() => setBoardTab('all')}><span>BXH tổng</span></button>
            <button type="button" role="tab" aria-selected={boardTab === 'day'} className={boardTab === 'day' ? 'is-on' : ''} onClick={() => setBoardTab('day')}><span>BXH ngày<i aria-hidden="true"/></span></button>
          </div>
        </section>}
        {/* Top 3 dưới 2 tab (theo ảnh mẫu 2026-12-03): hạng 1 khung lớn ở trên, hạng 2 / 3 hai khung nhỏ bên dưới. Thứ tự vẽ: khung → nhãn + thẻ quà → huy hiệu → mũi tên → bảng tên (bảng tên đè lên đáy huy hiệu, che gần hết mũi tên).
            Tên + điểm là BXH MẪU theo tab đang chọn; ô quà theo dcssRankGifts (cả hai tab: 4 quà mỗi hạng). */}
        {layer.id === 'lane' && <div className="dcss-top" role="list" aria-label="Top 3" style={{ '--top-panel': `url(${A('rank-panel.webp')})`, '--top-plate': `url(${A('rank-plate.webp')})` } as CSSProperties}>
          {DCSS_TOP.map((t, i) => { const r = DCSS_RANK_SAMPLE[boardTab][i]; const pts = r.pts.toLocaleString('vi-VN'); const gifts = dcssRankGifts(boardTab, t.rank); const at = (n: number) => (DCSS_TOP_SLOTS - gifts.length) / 2 + n; return <div key={t.rank} className="dcss-top-row" role="listitem" aria-label={`Hạng ${t.rank}: ${r.name}, ${pts} điểm`}>
            <i className="dcss-top-panel" aria-hidden="true" style={uBox(t.panel)}/>
            {gifts.map((_, n) => <b key={n} className="dcss-top-tag" style={uBox([t.tag[0] - t.tag[2] / 2 + at(n) * t.pitch, t.tag[1], t.tag[2], t.tag[3]], { '--tf': t.tag[4] } as CSSProperties)}><span>Quà {n + 1}</span></b>)}
            {gifts.map((g, n) => { const box = uBox([t.card[0] + at(n) * t.pitch, t.card[1], t.card[2], t.card[3]]); return g ? <DcssRw key={n} reward={g} style={box}/> : <i key={n} className="dcss-top-card" title={`Quà ${n + 1} · chưa có`} style={box}/>; })}
            <img className="dcss-top-medal" src={A(`rank-medal-${t.rank}.webp`)} alt={`Hạng ${t.rank}`} style={uBox(t.medal)} draggable={false} loading="lazy" decoding="async"/>
            <img className="dcss-top-arrow" src={A('rank-arrow.webp')} alt="" style={uBox(t.arrow)} draggable={false} loading="lazy" decoding="async"/>
            <p className="dcss-top-plate" style={uBox(t.plate, { '--tf': t.font } as CSSProperties)}><b>{r.name}</b><span>{pts}</span></p>
          </div>; })}
        </div>}
        {/* Danh sách hạng 4 trở xuống (theo ảnh mẫu 2026-12-03, khớp 1:1 với mẫu Top 3): khung tím rank-panel.webp ở cỡ gốc 1126 × 483 tại (398, 966) của tầng 2, bên trong là các hàng xanh đen cao 130 px (thấy 3 hàng, còn lại cuộn):
            số hạng #n chữ kem, bảng tên như hạng 1, 6 quà (thẻ + nhãn QUÀ n bên dưới, chia đều). Thanh cuộn tím nằm ngoài mép phải khung. Tên + điểm là BXH MẪU; thẻ quà để trống chờ người dùng thêm. */}
        {layer.id === 'lane' && <div className="dcss-rl" style={uBox([398, 966, 1126, 483], { '--top-panel': `url(${A('rank-panel.webp')})`, '--top-plate': `url(${A('rank-plate.webp')})` } as CSSProperties)}>
          <ol className="dcss-rl-list" ref={listRef} onScroll={syncListBar} tabIndex={0} aria-label="Bảng xếp hạng từ hạng 4">
            {DCSS_RANK_SAMPLE[boardTab].slice(DCSS_TOP.length).map((r, n) => { const gifts = dcssRankGifts(boardTab, n + DCSS_TOP.length + 1); return <li key={n}>
              <b className="dcss-rl-no">#{n + DCSS_TOP.length + 1}</b>
              <p className="dcss-top-plate"><b>{r.name}</b><span>{r.pts.toLocaleString('vi-VN')}</span></p>
              <div className="dcss-rl-gifts">{gifts.map((g, k) => <span key={k}>{g ? <DcssRw reward={g}/> : <i className="dcss-top-card" title={`Quà ${k + 1} · chưa có`}/>}<b className="dcss-top-tag"><span>Quà {k + 1}</span></b></span>)}</div>
            </li>; })}
          </ol>
          <i className="dcss-rl-bar" aria-hidden="true" onPointerDown={dragListBar} onPointerMove={dragListBar}><i style={{ top: `${listBar.at}%`, height: `${listBar.len}%` }}/></i>
        </div>}
        {/* Mục QUÀ TÍCH LŨY ở đầu tầng 'violet' (2026-12-04: tầng này mở đầu bằng nền bg-3 nên mục nằm ngay sau BXH; trong mẫu khung mốc bám nền bg-4 từ hàng 300 — đã bỏ cách đặt đó vì người dùng thấy quá xa; theo ảnh mẫu người dùng gửi 2026-12-03, 1 px mẫu = 1 px nền, canh giữa): tiêu đề = ảnh ms-title.webp cắt từ mẫu, dòng mô tả, rồi thanh 1163 × 68:
            trái là ô xanh lá "Tổng điểm hiện tại", phải là ô tím hồng số vòng đã xong + điểm còn thiếu của vòng đang chạy. SỐ MẪU (DCSS_SAMPLE: 1 vòng = roundGoal điểm, mẫu ghi 1.499 khi đang có 1 điểm) — chưa có máy chủ.
            Các mốc quà nằm trong khung pha lê ngay bên dưới (.dcss-mz). */}
        {layer.id === 'violet' && <section className="dcss-ms" aria-label="Quà tích lũy">
          <h2><img src={A('ms-title.webp')} alt="Quà tích lũy" draggable={false} loading="lazy" decoding="async"/></h2>
          <p className="dcss-ms-sub">Chỉ cần tích lũy số lần chơi đến mốc nhất định bạn sẽ nhận được các phần quà vô cùng hấp dẫn</p>
          <div className="dcss-ms-bar">
            <b>Tổng điểm hiện tại: {points.toLocaleString('vi-VN')}</b>
            <p>Số vòng đã hoàn thành: {DCSS_SAMPLE.rounds.toLocaleString('vi-VN')}<br/>Số điểm cần để hoàn thành vòng tiếp theo: {roundLeft.toLocaleString('vi-VN')}</p>
          </div>
        </section>}
        {/* Các mốc quà tích lũy trong khung pha lê (tầng 4, theo 5 ảnh mẫu 2026-12-03): 5 mốc nhanh 1 / 10 / 25 / 50 / 75 điểm trong khung tím bo tròn, 18 mốc "chọn 1 trong 3" xếp 3 cột,
            khung MỐC 750 (quay 1% / 99%, nhận ngẫu nhiên 1 trong 3 + chọn 1 trong 3) chen giữa mốc 700 và 800, cuối cùng là khung QUÀ ĐẶC BIỆT MỐC 1.500 ĐIỂM (khung pha lê nhỏ lồng bên trong).
            CHỈ LÀ GIAO DIỆN: quà lấy từ Excel quà mốc (src/dcss-milestones.ts, 2026-12-04) nhưng chưa có máy chủ phát quà, các số đếm là SỐ MẪU (DCSS_SAMPLE), nút QUAY / HƯỚNG DẪN mở bảng "Chưa mở" / "Hướng dẫn". Khoảng cách 750 → 800 và 1.350 → 1.500: mẫu không chụp tới, tự đặt; đáy hai khung (vát góc) đo từ ảnh mẫu Shop gửi sau. */}
        {layer.id === 'violet' && <div className="dcss-mz">
          <DcssFrame id="dcss-fo" g={DCSS_FRAME_OUT} tones={DCSS_TONES_OUT}/>
          <ul className="dcss-mz-quick" style={uBox([294, 473, 1353, 250])} aria-label="Mốc 1 đến 75 điểm">
            {DCSS_MS_QUICK.map(([p, x]) => <li key={p} style={{ left: u(x - 294) }}>
              <span className="dcss-mz-pair" style={uBox([-81, 26, 162, 130])}>{dcssRws(DCSS_MS_QUICK_REWARDS[p])}</span>
              <p className="dcss-sk is-green dcss-mz-tag" style={uBox([-84, 173, 168, p === 1 ? 62 : 50])}><span><b>{p} điểm</b>{p === 1 && <small>Nhận 1 lần duy nhất<br/>với lượt quay trả phí</small>}</span></p>
            </li>)}
          </ul>
          {DCSS_MS_ROWS.map(row => row.pts.map((p, c) => <article key={p} className="dcss-mz-pick" style={{ left: u(DCSS_MS_COLS[c]), top: u(row.y) }} aria-label={`Mốc ${dcssPts(p)} điểm, chọn 1 trong 3`}>
            <div className="dcss-mz-opts" style={uBox([-196.5, 0, 393, 100])}>{DCSS_MS_PICK_REWARDS[p].map((opt, o) => <span key={o} className={`dcss-mz-pair ${opt.length > 2 ? 'is-many' : ''}`} style={opt.length > 2 ? { '--lap': opt.length > 3 ? -20 : -14 } as CSSProperties : undefined}>{dcssRws(opt)}</span>)}</div>
            <p className="dcss-sk is-violet dcss-mz-plate" style={uBox([-171.5, 133, 343, 57], { '--sk': '16deg' } as CSSProperties)}><span><b>{dcssPts(p)} điểm (chọn 1 trong 3)</b><small>Số lần có thể chọn quà: {DCSS_SAMPLE.picks}</small></span></p>
          </article>))}
          <section className="dcss-sp is-mid" style={uBox([349, 1778, 1207, 565])} aria-label="Mốc 750 · quà đặc biệt giữa chặng">
            <i className="dcss-sp-bg" aria-hidden="true"/>
            <h3 className="dcss-sk is-green dcss-sp-title" style={uBox([423.5, -29, 401, 94], { '--sk': '17deg' } as CSSProperties)}><span>Mốc 750<br/>Quà đặc biệt giữa chặng</span></h3>
            <button type="button" className="dcss-sk is-green dcss-sp-guide" style={uBox([834.5, 3, 135, 42])} onClick={() => setPanel('mid')}><span>Hướng dẫn</span></button>
            <p className="dcss-sp-count" style={uBox([409, 75, 194, 45])}><span>Số lượt quay hiện có: {DCSS_SAMPLE.midSpins.have}</span></p>
            <p className="dcss-sp-count" style={uBox([626, 75, 195, 45])}><span>Số lượt đã quay: {DCSS_SAMPLE.midSpins.used}</span></p>
            <DcssGem x={520} y={212} s={134} r={22} rate={1} labelY={-66} font={17}><DcssTicket goal={750} kind="random" size={64}/></DcssGem>
            <DcssGem x={707} y={212} s={134} r={22} rate={99} labelY={-66} font={17}><DcssTicket goal={750} kind="pick" size={64}/></DcssGem>
            <button type="button" className="dcss-sk is-pink dcss-sp-spin" style={uBox([525.5, 306, 168, 51], { '--fs': 28 } as CSSProperties)} onClick={() => setPanel('soon')}><span>Quay</span></button>
            <i className="dcss-sp-line" aria-hidden="true" style={uBox([157, 370, 914, 4])}/>
            <i className="dcss-sp-line" aria-hidden="true" style={uBox([612, 394, 3, 103])}/>
            <h4 style={{ left: u(380), top: u(380) }}>Nhận ngẫu nhiên 1 trong 3</h4>
            {DCSS_MID_RANDOM.map((r, i) => <DcssRw key={i} reward={r} style={uBox([209 + i * 123, 400, 96, 99])}/>)}
            {DCSS_MID_RANDOM.map((r, i) => <span key={i} className="dcss-sk is-green dcss-mz-gift" style={uBox([207 + i * 123, 501, 100, 33], { '--fs': 11, '--bw': 2 } as CSSProperties)}><span>{dcssRewardName(r)}</span></span>)}
            <h4 style={{ left: u(844), top: u(374) }}>Chọn 1 trong 3</h4>
            <div className="dcss-mz-opts" style={uBox([658, 394, 373, 95], { '--gap': 2 } as CSSProperties)}>{DCSS_MID_PICK.map((opt, o) => <span key={o} className="dcss-mz-pair" style={{ '--lap': 0 } as CSSProperties}>{dcssRws(opt)}</span>)}</div>
            <p className="dcss-sk is-violet dcss-mz-plate" style={uBox([678, 497, 334, 38], { '--fs': 14 } as CSSProperties)}><span><small>Số lần có thể chọn quà: {DCSS_SAMPLE.picks}</small></span></p>
          </section>
          <section className="dcss-sp is-end" style={uBox([DCSS_FRAME_END.x, DCSS_FRAME_END.y, DCSS_FRAME_END.w, DCSS_FRAME_END.h])} aria-label="Quà đặc biệt mốc 1.500 điểm">
            <DcssFrame id="dcss-fe" g={{ ...DCSS_FRAME_END, x: 0, y: 0 }} tones={DCSS_TONES_END}/>
            <h3 className="dcss-sk is-violet dcss-sp-title" style={uBox([533.5, 53, 578, 95], { '--sk': '15deg', '--fs': 33 } as CSSProperties)}><span>Quà đặc biệt mốc 1.500 điểm</span></h3>
            <button type="button" className="dcss-sk is-green dcss-sp-guide" style={uBox([1147.5, 86, 137, 42])} onClick={() => setPanel('end')}><span>Hướng dẫn</span></button>
            <p className="dcss-sp-count" style={uBox([533, 176, 269, 62], { '--fs': 17 } as CSSProperties)}><span>Số lượt quay hiện có: {DCSS_SAMPLE.endSpins.have}</span></p>
            <p className="dcss-sp-count" style={uBox([840, 176, 269, 62], { '--fs': 17 } as CSSProperties)}><span>Số lượt đã quay: {DCSS_SAMPLE.endSpins.used}</span></p>
            <DcssGem x={657} y={406} s={235} r={40} rate={1} labelY={-117} font={20}/>
            <DcssGem x={983} y={406} s={235} r={40} rate={99} labelY={-117} font={20}><DcssTicket goal={1500} kind="pick" size={112}/></DcssGem>
            {/* 2026-12-04 người dùng bảo phóng to thẻ cầu thủ: thẻ 72 → 96 px nền (cách nhau 86, chồng mép nhau 10), nhãn tên 64 → 76 cho cùng nhịp. */}
            {DCSS_END_RANDOM.map((r, i) => <DcssRw key={i} reward={r} style={uBox([480 + i * 86, 328, 96, 110])}/>)}
            {DCSS_END_RANDOM.map((r, i) => <span key={i} className="dcss-sk is-green dcss-mz-gift" style={uBox([490 + i * 86, 451, 76, 55], { '--sk': '7deg', '--fs': 11, '--sx': 1, '--bw': 2 } as CSSProperties)}><span>{dcssRewardName(r)}</span></span>)}
            <p className="dcss-sp-count" style={uBox([581, 516, 153, 35], { '--fs': 15 } as CSSProperties)}><span>Nhận 1 trong 4</span></p>
            <button type="button" className="dcss-sk is-pink dcss-sp-spin" style={uBox([713, 559, 218, 66], { '--fs': 44 } as CSSProperties)} onClick={() => setPanel('soon')}><span>Quay</span></button>
            {/* Shop quà tích lũy đặc biệt (cùng khung, dưới nút QUAY; khoảng cách QUAY → tiêu đề shop mẫu không chụp tới, tự đặt 75): tiêu đề, 2 ô đếm, lưới 4 × 4 ô 331 × 130 (cách 47 / 44).
                Mỗi ô: các món quà của ô (src/dcss-milestones.ts) xếp chồng (ô đặc biệt có khiên khoá), 3 dòng điều kiện, thanh "ĐÃ ĐỔI n" + nút "ĐỔI VỚI 1 LƯỢT CHỌN QUÀ" (mở bảng Chưa mở). "Cần thêm" = mốc − (điểm hiện tại chia dư cho mốc). */}
            <h3 className="dcss-sk is-violet dcss-sp-title" style={uBox([540.5, 700, 581, 95], { '--sk': '15deg', '--fs': 33 } as CSSProperties)}><span>Shop quà tích lũy đặc biệt</span></h3>
            <p className="dcss-sp-count" style={uBox([470, 816, 345, 66], { '--fs': 21 } as CSSProperties)}><span>Số lượt chọn quà: {DCSS_SAMPLE.picks}</span></p>
            <p className="dcss-sp-count" style={uBox([847, 816, 345, 66], { '--fs': 21 } as CSSProperties)}><span>Tổng điểm hiện tại: {dcssPts(points)} điểm</span></p>
            <ul className="dcss-shop" style={uBox([99, 920, 1465, 652])}>
              {DCSS_SHOP_REWARDS.map(({ goal, rewards }, i) => <li key={i}>
                <span className="dcss-shop-gifts" style={{ '--lap': rewards.length > 3 ? -13 : -9.5 } as CSSProperties}>{dcssRws(rewards)}{i > 3 && <DcssLock/>}</span>
                <p>{i > 3 ? <>Quà đặc biệt có thể chọn<br/>sau mỗi {dcssPts(goal)} điểm</> : <>Quà có thể chọn sau mỗi<br/>{dcssPts(goal)} điểm</>}<br/>Cần thêm {dcssPts(goal - points % goal)} điểm</p>
                <div className="dcss-sk is-green dcss-shop-bar"><span><em>Đã đổi<b>0</b></em><button type="button" onClick={() => setPanel('soon')}>Đổi với 1 lượt<br/>chọn quà</button></span></div>
              </li>)}
            </ul>
          </section>
        </div>}
        {/* Mục TUYỂN CHỌN (tầng 5, theo 2 ảnh mẫu 2026-12-03): tiêu đề = ảnh tc-title.webp tách khỏi nền mẫu, dòng mô tả + nút CHI TIẾT, 2 ô đếm giữa, 2 ô tổng giá trị hai bên ngôi sao,
            hàng 11 ô (nhãn tỷ lệ hình lục giác + khung ô "+" = ảnh tc-slot.webp cắt từ mẫu; ô giữa lớn để trống — mẫu đặt thẻ cầu thủ ở đó), nút TUYỂN CHỌN nghiêng 2°.
            CHỈ LÀ GIAO DIỆN: số liệu là SỐ MẪU (DCSS_SAMPLE.badges / tcPlays / tcPicked / tcAllow, tỷ lệ 0% – 10% chép theo mẫu), bấm ô / nút mở bảng "Chưa mở"; chờ luật chơi. */}
        {layer.id === 'star' && <section className="dcss-tc" aria-label="Tuyển chọn">
          <h2 style={uBox([667, 2, 588, 125])}><img src={A('tc-title.webp')} alt="Tuyển chọn" draggable={false} loading="lazy" decoding="async"/></h2>
          <p className="dcss-tc-sub" style={uBox([110, 174, 1700, 70])}>Đạt huy hiệu Nâng Cấp để chọn cầu thủ yêu thích theo giá trị, chơi càng nhiều lượt thì càng ít cầu thủ cần chọn nhưng tỷ lệ trúng cầu thủ ngon lại<br/>càng cao! <button type="button" onClick={() => setPanel('guide')}>Chi tiết</button></p>
          <p className="dcss-tc-box" style={uBox([784, 267, 350, 64])}>Huy hiệu đang có: {dcssPts(DCSS_SAMPLE.badges)}</p>
          <p className="dcss-tc-box" style={uBox([784, 337, 350, 64])}>Số lần đã chơi: {dcssPts(DCSS_SAMPLE.tcPlays)}</p>
          <p className="dcss-tc-box is-sum" style={uBox([145, 407, 489, 65])}><span>Tổng giá trị cầu thủ đã chọn: <b>{dcssPts(DCSS_SAMPLE.tcPicked)}M BP</b></span></p>
          <p className="dcss-tc-box is-sum" style={uBox([1285, 407, 489, 65])}><span>Tổng giá trị cầu thủ cho phép: <b>{dcssPts(DCSS_SAMPLE.tcAllow)}M BP</b></span></p>
          <ol className="dcss-tc-slots">
            {DCSS_TC_SLOTS.map((x, i) => <li key={x} style={{ left: u(x) }}>
              <b className="dcss-tc-rate"><span>{i === 5 ? 10 : 0}%</span></b>
              {i === 5 ? <i className="dcss-mz-card dcss-tc-main"/>
                : <button type="button" className="dcss-tc-slot" aria-label={`Thêm cầu thủ vào ô ${i < 5 ? i + 1 : i}`} onClick={() => setPanel('soon')}><img src={A('tc-slot.webp')} alt="" draggable={false} loading="lazy" decoding="async"/></button>}
            </li>)}
          </ol>
          <button type="button" className="dcss-sk is-green dcss-tc-go" style={uBox([814, 1273, 295, 85], { '--sk': '22deg', '--fs': 31 } as CSSProperties)} onClick={() => setPanel('soon')}><span>Tuyển chọn</span></button>
        </section>}
        {layer.id === 'pitch' && <img className="dcss-table" src={A('table.webp')} alt="" style={dcssPx(0, 389)} draggable={false} decoding="async"/>}
        {/* Bảng lớn ngay dưới thanh trên đầu, 1130 × 371 px nền, 465 → 1595 (canh giữa là 395; người dùng bảo dịch trái 30 rồi phải 100 px). Theo ảnh mẫu người dùng gửi (2026-12-03): khung = ảnh board.webp, lòng bảng (40 → 1090 × 30 → 341)
            phủ lên phần màn hình MATCH LIVE của ảnh: trái là sân xanh với 8 hàng đĩa (ảnh disc-*.webp) + khung neon (pill-*.webp) chứa 6 ô quà theo mốc điểm — ô quà còn TRỐNG chờ gói cầu thủ; phải là ô ăn mừng (ảnh cầu thủ vừa sút vào — DCSS_SCORERS — + tên). */}
        {layer.id === 'pitch' && <div className="dcss-board" style={dcssPx(465, 0)}>
          <img className="dcss-board-frame" src={A('board.webp')} alt="" draggable={false} decoding="async"/>
          <div className="dcss-board-screen">
            <div className="dcss-rows">
              {DCSS_DISCS.map(d => <div key={d.id} className={`dcss-rowline${hit?.disc === d.id ? ' is-hit' : ''}`}>
                <img className="dcss-disc" src={A(`disc-${d.id}.webp`)} alt={`Đĩa ${d.name}`} draggable={false} decoding="async"/>
                <ol className="dcss-slots" style={{ '--pill': `url(${A(`pill-${d.id}.webp`)})` } as CSSProperties}>{DCSS_POINTS.map(p => <li key={p} className={hit?.disc === d.id && hit.points === p ? 'is-hit' : undefined}><span className="dcss-pt"><b>{p}</b>điểm</span><DcssPrizeCard prize={DCSS_PRIZES[d.id][DCSS_PRIZE_POINTS.indexOf(p)]} label={`Xu ${d.name} · ${p} điểm`} onTip={setPrizeTip}/></li>)}</ol>
              </div>)}
            </div>
            {/* key theo cầu thủ để ảnh + tên bật vào lại mỗi lần đổi người. Bản xem thử: bấm vào ô để xem lần lượt 8 cầu thủ (bản thật không bấm được). */}
            <div className={`dcss-goal${preview ? ' is-preview' : ''}`} onClick={preview ? () => setScorer(s => ((s % DCSS_SCORERS.length) + 1) as DcssScorerId) : undefined}><img key={scored.file} src={A(scored.file)} alt={scored.name} draggable={false} decoding="async"/>{scored.name && <b key={scored.id}>{scored.name}</b>}</div>
          </div>
          {prizeTip && <p className="dcss-board-tip" role="status">{prizeTip}</p>}
        </div>}
        {/* Cầu thủ trên sân (2026-12-03, theo ảnh mẫu): lớp .dcss-squad trùng vị trí + phép thu nhỏ của ảnh sân .dcss-table, đứng SAU bảng lớn trong DOM để đầu các cầu thủ hàng trên chồm lên mép dưới bảng như mẫu. Thứ tự vẽ: đĩa → luồng sáng → người. */}
        {layer.id === 'pitch' && <div className="dcss-squad" style={dcssPx(0, 389)} aria-hidden="true">
          {DCSS_SQUAD.map(m => m.disc && <img key={m.id} className="dcss-sq-disc" src={A(`disc-${m.disc}.webp`)} alt="" draggable={false} style={sqBox(m.dx - SQ_DISC.w / 2, m.dy - SQ_DISC.h / 2, SQ_DISC.w, SQ_DISC.h)}/>)}
          {DCSS_SQUAD.map(m => m.disc && <img key={m.id} className="dcss-sq-beam" src={A('beam.webp')} alt="" draggable={false} style={sqBox(m.dx - SQ_BEAM.ox, m.dy - SQ_BEAM.oy, SQ_BEAM.w, SQ_BEAM.h)}/>)}
          {DCSS_SQUAD.map((m, n) => <img key={m.id} className={`dcss-sq-man${holder === m.id ? ' is-ball' : ''}`} src={A(m.file)} alt="" draggable={false} decoding="async" style={sqBox(m.x, m.y, m.w, m.h)} data-n={n % 3}/>)}
          {/* Pha bóng (2026-12-04): bóng chạy thẳng giữa các điểm (transition left / top), lớp b bên trong nảy vòng cung + xoay mỗi chặng (key theo chặng để chạy lại); tới lưới thì hiện GOAL. */}
          {run && <i className="dcss-ball" style={{ left: `${runPath[run.step][0] / 19.2}%`, top: `${runPath[run.step][1] / 6.31}%`, '--bd': `${run.ms}ms` } as CSSProperties}><b key={run.step}/></i>}
          {run?.goal && <p className="dcss-goalflash" style={{ left: `${DCSS_FLASH_AT[run.move.goal][0] / 19.2}%`, top: `${DCSS_FLASH_AT[run.move.goal][1] / 6.31}%` }}>Goal!</p>}
        </div>}
        {/* Logo sự kiện (ảnh logo.webp người dùng gửi, 2026-12-03) bên trái bảng lớn: 455 px nền (6 → 461, to lên 30% theo người dùng), nằm sát mép trái bảng (cách ~4 px); người dùng bảo đưa lên sát thanh trên đầu: cách thanh 6 px = đúng biên độ bồng bềnh nên lúc nhô cao nhất vừa chạm thanh. */}
        {layer.id === 'pitch' && <img className="dcss-logo" src={A('logo.webp')} alt={`${DCSS_NAME.join(' ')} · ${DCSS_DATES}`} style={dcssPx(6, 6)} draggable={false} decoding="async"/>}
        {/* Cụm giải thưởng bên phải bảng lớn (2026-12-03): 2 ô giải (khung = ảnh prize-frame.webp người dùng gửi, qua biến --prize-bg) + 2 dòng chúc mừng tự vẽ CSS, hệ số 0,72 (--u-side: thu 30%, to 10%, thu 15%, to 10%); 1627 → 1879 px nền (người dùng bảo dịch phải 10 px ba lần), tỉ lệ các ô theo ảnh mẫu người dùng gửi. Chưa bấm được — chờ luật chơi. */}
        {layer.id === 'pitch' && <aside className="dcss-side" style={dcssPx(1627, 46, { '--prize-bg': `url(${A('prize-frame.webp')})`, '--win-jp-bg': `url(${A('win-jp.webp')})`, '--win-mini-bg': `url(${A('win-mini.webp')})` } as CSSProperties)} aria-label="Giải thưởng">
          <div className="dcss-prize is-special"><small>Giải đặc biệt</small><b>{dcssFc(DCSS_SAMPLE.special)}</b></div>
          <div className="dcss-prize is-mini"><small>Giải mini đặc biệt</small><b>{dcssFc(DCSS_SAMPLE.mini)}</b></div>
          {/* Hai dòng chúc mừng (người dùng chốt 2026-12-03): thanh XANH (win-jp.webp) = người vừa trúng Giải đặc biệt, thanh TÍM (win-mini.webp) = người vừa trúng Giải mini đặc biệt. */}
          <p className="dcss-win is-jp">Chúc mừng <b>{DCSS_SAMPLE.wins.special.name}</b><br/>đã nhận <b>{dcssFc(DCSS_SAMPLE.wins.special.fc)}</b></p>
          <p className="dcss-win is-mini">Chúc mừng <b>{DCSS_SAMPLE.wins.mini.name}</b><br/>đã nhận <b>{dcssFc(DCSS_SAMPLE.wins.mini.fc)}</b></p>
        </aside>}
        {/* Khung Góc chiến thuật (2026-12-03), góc dưới trái màn đầu, đè lên bàn sân: theo ảnh mẫu người dùng gửi (320 × ~675 px nền; 2 ảnh thẻ + nút xám là ảnh người dùng gửi, khung vẽ CSS); neo theo đáy (hàng 944).
            Điểm / số thẻ là SỐ MẪU (DCSS_SAMPLE); mọi nút mới mở hộp "Chưa mở" — chờ luật chơi + máy chủ. */}
        {layer.id === 'pitch' && <div className="dcss-tac" style={{ left: `${20 / 19.2}%`, bottom: `${136 / 10.8}%`, '--tac-btn-bg': `url(${A('btn-grey.webp')})`, '--tac-card-a': `url(${A('tac-card-front.webp')})`, '--tac-card-b': `url(${A('tac-card.webp')})` } as CSSProperties}>
          <div className="dcss-tac-score"><span>Điểm hiện tại của bạn</span><b>{points.toLocaleString('vi-VN')}</b></div>
          <h3>Góc chiến thuật</h3>
          <div className="dcss-tac-box is-cards">
            <h4>Bảng chiến thuật</h4>
            <div className="dcss-tac-cards" role="img" aria-label={`Thẻ chiến thuật đang có: ${DCSS_SAMPLE.tacticCards}`}><i/><i/><em>{DCSS_SAMPLE.tacticCards}</em></div>
            <button type="button" className="dcss-tbtn is-main" onClick={() => setPanel('soon')}>Chọn thẻ<br/>chiến thuật</button>
          </div>
          <div className="dcss-tac-box">
            <h4>Chọn nhanh bảng chiến thuật</h4>
            <button type="button" className="dcss-tbtn" onClick={() => setPanel('soon')}>Chọn nhanh 10 lần</button>
            <button type="button" className="dcss-tbtn" onClick={() => setPanel('soon')}>Chọn nhanh 100 lần</button>
            <button type="button" className="dcss-tbtn is-line" onClick={() => setPanel('soon')}>Cài đặt chọn nhanh</button>
          </div>
          <div className="dcss-tac-box dcss-tac-missions"><h4>Nhiệm vụ chiến thuật</h4><p>Chưa có nhiệm vụ</p></div>
        </div>}
        {/* Cụm giữa đáy màn đầu (2026-12-03), giữa Góc chiến thuật và khung điều khiển (336 → 1372 px nền), neo theo đáy, đè lên mặt trước của bàn — KHÔNG che mặt sân. Tự vẽ CSS / SVG theo bố cục người dùng gửi:
            nút Vòng quay đặc biệt (ảnh spin-btn.webp) · hộp 2 vật phẩm (ảnh item-star / item-heart, số lượng + chọn Có / Không; theo ảnh mẫu người dùng gửi) · khung Tích lũy bảng chiến thuật (chỉnh theo ảnh mẫu + ảnh người dùng gửi: khung play-frame, nút thanh xanh, rãnh thanh tím, ảnh thẻ chiến thuật tac-card.webp ở cuối) · nút Tắt hiệu ứng (chạy thật).
            Số lượng / tiến độ là SỐ MẪU (DCSS_SAMPLE); các nút khác mới mở hộp "Chưa mở" — chờ luật chơi + máy chủ. Đứng trước .dcss-play trong DOM để ngăn kéo BXH trượt đè lên trên. */}
        {layer.id === 'pitch' && <div className="dcss-mid" style={{ left: `${336 / 19.2}%`, bottom: `${166 / 10.8}%`, '--acc-bg': `url(${A('play-frame.webp')})`, '--acc-btn-bg': `url(${A('win-jp.webp')})`, '--acc-track-bg': `url(${A('win-mini.webp')})`, '--acc-card-bg': `url(${A('tac-card.webp')})`, '--spin-bg': `url(${A('spin-btn.webp')})` } as CSSProperties}>
          <button type="button" className="dcss-spin" onClick={() => setPanel('soon')}>Vòng quay đặc biệt</button>
          <div className="dcss-items">
            {DCSS_ITEMS.map(it => <div key={it.id} className="dcss-item">
              <img className="dcss-gem" src={A(it.file)} alt={it.name} draggable={false} decoding="async"/>
              <small>Số lượng: <b>{DCSS_SAMPLE.items[it.id]}</b></small>
              <div className="dcss-item-use" role="radiogroup" aria-label={`Dùng ${it.name}`}>
                {[true, false].map(v => <label key={String(v)}><input type="radio" name={`dcss-item-${it.id}`} checked={useItem[it.id] === v} onChange={() => setUseItem(s => ({ ...s, [it.id]: v }))}/>{v ? 'Có' : 'Không'}</label>)}
              </div>
            </div>)}
          </div>
          <div className="dcss-mid-right">
            <section className="dcss-acc" aria-label="Tích lũy bảng chiến thuật">
              <header><h3>Tích lũy bảng chiến thuật</h3><span>Cần {DCSS_SAMPLE.tacticGoal - tacHave} điểm</span><button type="button" className="dcss-acc-btn" onClick={() => setPanel('tactics')}><span>Xem </span>danh mục<span> chiến thuật</span></button></header>
              <div className="dcss-acc-bar" role="progressbar" aria-valuemin={0} aria-valuemax={DCSS_SAMPLE.tacticGoal} aria-valuenow={tacHave}><b>{tacHave}/{DCSS_SAMPLE.tacticGoal}</b><i style={{ '--p': tacHave / DCSS_SAMPLE.tacticGoal } as CSSProperties}/><em aria-hidden="true"/></div>
            </section>
            <button type="button" className="dcss-fxbtn" aria-pressed={!fx} onClick={toggleFx}>{fx ? <EyeOff aria-hidden="true"/> : <Eye aria-hidden="true"/>}{fx ? 'Tắt hiệu ứng' : 'Bật hiệu ứng'}</button>
          </div>
        </div>}
        {/* Khung điều khiển lượt chơi (2026-12-03), góc dưới phải màn đầu, đè lên bàn sân: khung = ảnh play-frame.webp người dùng gửi (qua biến --play-bg), bên trong tự vẽ CSS theo bố cục người dùng gửi. Neo theo ĐÁY (hàng 914 của nền; người dùng bảo nâng 30 px từ 944, cùng cụm giữa) để chữ có to ra thì khung nở lên trên.
            Số lượt là SỐ MẪU (DCSS_SAMPLE); bố cục theo ảnh mẫu người dùng gửi (2026-12-03, mẫu 1:1 với nền): cụm rộng 512 px nền (1388 → 1900), hàng trên Chơi bằng + Voucher, khung chính chia đôi; nút chơi mới mở hộp "Chưa mở" — chờ luật chơi + máy chủ. */}
        {layer.id === 'pitch' && <div className="dcss-play" style={{ left: `${1388 / 19.2}%`, bottom: `${166 / 10.8}%`, '--rank-bg': `url(${A('rank-btn.webp')})`, '--play-bg': `url(${A('play-frame.webp')})`, '--voucher-bg': `url(${A('prize-frame.webp')})`, '--first-bg': `url(${A('first-btn.webp')})` } as CSSProperties}>
          {/* Bảng xếp hạng kiểu ngăn kéo (2026-12-03): nút thẻ đứng (ảnh rank-btn.webp người dùng gửi) ở mép phải, bám ngay trên khung này; bấm thì bảng trượt ra từ mép phải, nút dính mép trái của bảng và chạy theo, bấm lại / Esc thì thu vào.
              .dcss-rankwrap chỉ để cắt phần bảng còn nằm ngoài mép phải. Dữ liệu là BXH MẪU (DCSS_RANK_SAMPLE) — chưa có máy chủ. */}
          <div className={`dcss-rankwrap${rankOpen ? ' is-open' : ''}`}><div className="dcss-rankslide">
            <button type="button" className="dcss-rank" aria-expanded={rankOpen} aria-controls="dcss-rank-panel" onClick={() => setRankOpen(o => !o)}>Bảng xếp hạng</button>
            <section id="dcss-rank-panel" className="dcss-rankpanel" aria-label="Bảng xếp hạng" aria-hidden={!rankOpen}>
              <h3>Bảng<br/>xếp hạng</h3>
              <div className="dcss-ranktabs" role="tablist">
                <button type="button" role="tab" aria-selected={rankTab === 'day'} onClick={() => setRankTab('day')}>BXH ngày<br/>{dcssToday()}</button>
                <button type="button" role="tab" aria-selected={rankTab === 'all'} onClick={() => setRankTab('all')}>BXH<br/>tổng</button>
              </div>
              <div className="dcss-ranklist">
                <div className="dcss-rankhead"><span>STT</span><span>Tên</span><span>Điểm</span></div>
                <ol>{DCSS_RANK_SAMPLE[rankTab].map((r, n) => <li key={n}><span>{n + 1}</span><span>{r.name}</span><span>{r.pts.toLocaleString('vi-VN')}</span></li>)}</ol>
              </div>
            </section>
          </div></div>
          {/* Hàng trên của cụm (theo ảnh mẫu người dùng gửi 2026-12-03): hộp Chơi bằng (chỉ còn FC — người dùng bảo xoá MC 2026-12-03 — + số dư FC, SỐ MẪU) và nút Voucher hiện có (cả hai dùng khung chéo prize-frame.webp; mới mở hộp "Chưa mở"). */}
          <div className="dcss-play-top">
            <div className="dcss-play-pay">
              <div className="dcss-pay-pick">
                <span>Chơi bằng <button type="button" className={`dcss-fc-refresh${refreshing ? ' is-spin' : ''}`} aria-label="Tải lại số FC" title="Tải lại số FC" onClick={refreshFc} disabled={!onRefresh || refreshing}><RefreshCw aria-hidden="true"/></button></span>
                <label><input type="radio" name="dcss-pay" checked readOnly/>FC</label>
              </div>
              <dl className="dcss-play-bal"><div><dt>FC có:</dt><dd>{fc.toLocaleString('vi-VN')}</dd></div></dl>
            </div>
            <button type="button" className="dcss-voucher" onClick={() => setPanel('soon')}>Voucher hiện có<i aria-hidden="true"/></button>
          </div>
          {/* Khung chính (ảnh play-frame.webp): trái là nhãn số lượt + 4 nút chơi, vạch dọc, phải là nút 10FC lần đầu (nền = ảnh first-btn.webp người dùng gửi; mới mở hộp "Chưa mở"). */}
          <div className="dcss-play-main">
            <div className="dcss-play-grid">
              <p>Lượt miễn phí<br/>đang có: <b>{DCSS_SAMPLE.freeTurns}</b></p>
              <p>Lượt chơi<br/>đặc biệt: <b>{DCSS_SAMPLE.specialTurns}</b> <button type="button" className="dcss-play-info" aria-label="Xem hướng dẫn" onClick={() => setPanel('guide')}>i</button></p>
              <button type="button" className="dcss-btn is-free" onClick={() => setPanel('soon')}>Chơi<br/>miễn phí</button>
              <button type="button" className="dcss-btn is-one" onClick={() => void play(1)} disabled={busy} title={firstDone ? '20 FC' : 'Lượt đầu tiên 10 FC'}>Chơi<br/>1 lần</button>
              <button type="button" className="dcss-btn is-mission" onClick={() => setPanel('soon')}>Nhận<br/>nhiệm vụ</button>
              <button type="button" className="dcss-btn is-ten" onClick={() => void play(10)} disabled={busy} title={`${DCSS_RULES.prices[1].price} FC`}>Chơi<br/>10 lần</button>
            </div>
            <i className="dcss-play-sep" aria-hidden="true"/>
            <button type="button" className={`dcss-first${firstDone ? ' is-used' : ''}`} onClick={() => void play(1)} disabled={busy || firstDone} title={firstDone ? 'Đã dùng lượt đầu giá 10 FC' : 'Chơi lượt đầu tiên với giá 10 FC'}><b>{DCSS_RULES.firstPrice}FC</b><small>{firstDone ? 'Đã dùng' : 'Lần đầu'}</small></button>
          </div>
        </div>}
      </div>
    </div>)}
    {/* Portal ra body: trang dùng container-type nên position:fixed bên trong bị giới hạn trong khung trang. */}
    {panel && createPortal(<div className="dcss-modal" role="dialog" aria-modal="true" aria-label={PANELS[panel].title} onClick={() => setPanel(null)}>
      {panel === 'guide' || panel === 'mid' || panel === 'end' || panel === 'tactics' ? <DcssGuideBox title={PANELS[panel].title} variant={panel === 'tactics' ? 'tactics' : undefined} onClose={() => setPanel(null)}>{panel === 'tactics' ? DCSS_TACTICS_BODY : panel === 'mid' ? DCSS_MID_GUIDE_BODY : panel === 'end' ? DCSS_END_GUIDE_BODY : DCSS_GUIDE_BODY}</DcssGuideBox> : <div className={`dcss-dialog${panel === 'result' ? ' is-result' : ''}`} onClick={e => e.stopPropagation()}>
        <header><h2>{panel === 'result' && result ? `${PANELS.result.title} · ${result.plays.length} lượt` : PANELS[panel].title}</h2><button type="button" onClick={() => setPanel(null)} aria-label="Đóng"><X aria-hidden="true"/></button></header>
        {panel === 'result' && result ? <DcssResultBody result={result} shown={hit}/> : <p>{PANELS[panel].text}</p>}
      </div>}
    </div>, document.body)}
  </section>;
}
