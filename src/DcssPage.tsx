import { CardFaceImage } from './CardGeometry';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Eye, EyeOff, History, LogOut, RefreshCw, X } from 'lucide-react';
import { getPlayer, money, seasons, type Card, type Tier } from './game';
import { asset } from './asset';
import { findPack } from './event';
import { shortBp } from './bilac';
import PackImage from './PackImage';
import { DCSS_PRIZES, DCSS_PRIZE_POINTS, type DcssPrize } from './dcss-prizes';
import { DCSS_END_RANDOM, DCSS_MID_PICK, DCSS_MID_RANDOM, DCSS_MS_PICK_REWARDS, DCSS_MS_QUICK_REWARDS, DCSS_SHOP_REWARDS, type DcssReward } from './dcss-milestones';
import { DCSS_ALL_TOP_PRIZES, DCSS_DAY_TOP_PRIZES } from './dcss-rank-prizes';
import { DCSS_TACTIC_TIERS, dcssTacticImage } from './dcss-tactics';
import { DCSS_DRAFT, DCSS_JP, DCSS_MS, DCSS_RULES, DCSS_TACTIC_RULES, dcssDiscounted, dcssDraftSize, dcssMove, dcssMsChance, dcssMsHits, dcssTacticProgress, type DcssManId, type DcssMove } from './dcss-play';
import { DraftPicker, DraftWon, Scaled, draftCandidates, draftCard, draftPct, draftPrice, mBp } from './CtpDraft';
import { ctpDraftChances } from './ctp';
import type { DcssConfig, DcssDraftResult, DcssMsAction, DcssMsResult, DcssMsState, DcssQuickResult, DcssResult, DcssShot, DcssState, DcssTacticCardRef, DcssTacticPick, DcssWheelSpin, DcssPending, DcssTop, DcssHistKind, DcssHistRow, DcssHistShot, DcssGift, DcssMission, ServerJackpot } from './wallet-state';
import RollingNumber from './RollingNumber';
import { mini as miniPrize } from './jackpot';
import { JACKPOT_WARM } from './vqtg';
import { DCSS_WHEEL, DCSS_WHEEL_RULES, dcssWheelTickets, type DcssWheelReward } from './dcss-wheel';
import type { DcssTacticKind } from './dcss-tactics';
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
// Hết hạn 23h59 ngày 10/12 giờ VN (người dùng 2026-12-10, 202612100026_fco_dcss_deadline.sql): máy chủ chặn chơi từ 0h 11/12, chỉ còn nhận quà chưa nhận.
// Mốc thật lấy từ BXH tổng (top.all.endsAt = fco_dcss_rank_cfg.ends_at); số này chỉ dùng khi chưa tải được BXH.
export const DCSS_ENDS_AT = Date.parse('2026-12-11T00:00:00+07:00');
export const DCSS_ENDED_TEXT = 'Sự kiện đã kết thúc lúc 23h59 ngày 10/12. Không chơi thêm được nữa — quà chưa nhận (bộ quà Thẻ Cơ Hội đang chờ chọn, quà mốc, Vòng Quay Đặc Biệt, Tự chọn siêu sao, Bảng chiến thuật) vẫn nhận được bình thường; quà BXH tự gửi vào Quà từ Admin.';

// SỐ MẪU để dựng giao diện cụm giải thưởng (2026-12-03; riêng số FC đang có đã lấy từ ví thật — prop fc, và điểm tích lũy lấy từ máy chủ — 202612040002_fco_dcss.sql, 2026-12-04) — chưa có máy chủ cho sự kiện này; khi có luật chơi thì quỹ giải + dòng chúc mừng lấy từ máy chủ như jackpot các sự kiện trước.
export const DCSS_SAMPLE = { special: 9890, mini: 989, freeTurns: 0, specialTurns: 0, tacticCards: 0, rounds: 0, roundGoal: 1500, picks: 0, midSpins: { have: 0, used: 0 }, endSpins: { have: 0, used: 0 }, badges: 0, tcPlays: 0, tcPicked: 0, tcAllow: 7000, items: { star: 0, heart: 0 }, wins: { special: { name: 'HLV Mẫu 01', fc: 17629 }, mini: { name: 'HLV Mẫu 02', fc: 1333 } } };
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

// BXH MẪU (2026-12-03): chỉ dùng ở bản dựng thử không có máy chủ (không có loadTop); game thật lấy fco_dcss_top (202612040019_fco_dcss_rank.sql). 10 dòng mỗi tab, điểm giảm dần.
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
type DcssRankRow = { name: string; pts: number | null; mine: boolean };
const rankPts = (r: DcssRankRow) => r.pts == null ? '' : r.pts.toLocaleString('vi-VN');
const dcssToday = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`; };

// Thanh trên đầu trang (2026-12-03): Hướng dẫn · Lịch sử bên trái, tên HLV + nút thoát bên phải. Tự vẽ bằng CSS (dcss.css), dính trên cùng khi cuộn và nằm đè lên nền (nền tầng 1 bắt đầu từ mép trên, chi tiết tầng 1 lùi xuống một chiều cao thanh);
// thay cho nút thoát nổi .event-exit của các sự kiện khác (App.tsx không vẽ nút đó ở view 'dcss').
// Hai vật phẩm ở cụm giữa: ảnh người dùng gửi (2026-12-03) — viên đá trên nền hình thoi bo góc xanh lá, 107 × 107 px nền; thay cho đá quý tự vẽ SVG trước đó.
// tip = chú thích khi rê chuột / chạm vào viên đá (chữ chép từ 2 ảnh người dùng gửi 2026-12-04; Khí Vận: "ô quà" = hàng xu theo người dùng chốt, ví dụ đổi sang tên xu).
const DCSS_TIP_HINT = 'Mẹo: Dùng cùng lúc Thẻ Cơ Hội & Thẻ Khí Vận trong 1 lượt chơi để tăng khả năng nhận quà mong muốn';
const DCSS_ITEMS = [
  { id: 'star', name: 'Thẻ Cơ Hội', file: 'item-star.webp', tip: ['Nhận ở mốc quà tích lũy 200 điểm hoặc Bảng Chiến Thuật.\nKhi sử dụng, hệ thống sẽ quay và hiển thị 2 bộ quà, bạn được chọn bộ quà mong muốn nhận.',
    'VD: Nếu áp dụng khi quay 50 lượt. Hệ thống sẽ hiển thị 2 bộ quà, mỗi bộ 50 món. Bạn được chọn 1 trong 2 bộ quà.', DCSS_TIP_HINT] },
  { id: 'heart', name: 'Thẻ Khí Vận', file: 'item-heart.webp', tip: ['Nhận ở mốc quà tích lũy 500 điểm hoặc Bảng Chiến Thuật. Khi sử dụng, bạn được bỏ 2 ô quà (2 hàng xu) không muốn nhận trong lượt quay kế tiếp. VD: Nếu bạn chọn bỏ xu đỏ và xu vàng, ở lượt chơi tiếp theo hệ thống chỉ quay ra quà ở những xu còn lại.',
    DCSS_TIP_HINT] },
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
const SQ_FOOT = Object.fromEntries(DCSS_SQUAD.map(m => [m.id, m.disc ? [m.dx, m.dy - 14] : [m.x + m.w / 2, m.y + m.h - 14]])) as Record<DcssManId | 'p0' | 'w0', [number, number]>;
// Chuyền bằng xu (người dùng 2026-12-04: "khi thực hiện đường chuyền thì các cầu thủ biến mất và các đồng xu di chuyển qua lại nhận và chuyền, khi sút bóng thì hiện cầu thủ đó lên"):
// xu nhận bóng trượt ra đón về phía người chuyền (34% quãng, tối đa 120 px ảnh sân), bóng tới đúng chỗ xu đón; chuyền đi rồi thì xu trượt về chỗ cũ.
// pts = các điểm bóng đi (thủ môn → chỗ đón của từng xu → khung thành), offs[i] = độ dời của xu chain[i] khi đón bóng.
const DCSS_MEET = { part: .34, max: 120 } as const;
function dcssRunPath(move: DcssMove) {
  const pts: [number, number][] = [SQ_FOOT[move.keeper]], offs: [number, number][] = [];
  for (const m of move.chain) {
    const [hx, hy] = SQ_FOOT[m], [px, py] = pts[pts.length - 1];
    const dx = px - hx, dy = py - hy, d = Math.hypot(dx, dy) || 1, s = Math.min(d * DCSS_MEET.part, DCSS_MEET.max) / d;
    offs.push([dx * s, dy * s]); pts.push([hx + dx * s, hy + dy * s]);
  }
  pts.push([...DCSS_GOAL_AT[move.goal]]);
  return { pts, offs };
}
const sqShift = (off: readonly [number, number] | null) => off ? `calc(var(--u) * ${off[0].toFixed(1)}) calc(var(--u) * ${off[1].toFixed(1)})` : '0px 0px';
// Miệng gôn (người dùng 2026-12-04: "lỗi bóng đi xuyên qua gôn" — điểm cũ (318, 150) / (1668, 146) nằm SAU khung, ra tới mép bàn): khung thành là khối mái phẳng ở hai đầu sân
// (trái x 325–492, phải x 1480–1640, mái tới y ~225), miệng gôn tối nằm dưới mái, quay vào sân → bóng dừng giữa miệng gôn rồi thu nhỏ + mờ dần (.is-in) như chui vào lưới.
const DCSS_GOAL_AT = { left: [446, 224], right: [1528, 218] } as const;
// Chữ GOAL hiện phía trong sân, lệch về khung vừa có bàn (đặt ngay ở khung trái thì đè lên Góc chiến thuật).
const DCSS_FLASH_AT = { left: [600, 112], right: [1380, 108] } as const;
// Trái bóng của pha chuyền (2026-12-04, người dùng: "trái bóng chưa đẹp lắm"): bóng da vẽ SVG — ngũ giác đen giữa + 5 ngũ giác quanh mép, đường may nối các múi,
// tô khối bằng gradient (sáng trên trái, tối dần ra mép) + vệt bóng loáng. Lớp .dcss-ball-skin (múi + đường may) xoay khi bóng bay, vệt sáng đứng yên nên bóng trông như lăn thật.
const dcssPent = (cx: number, cy: number, r: number, rot: number) => Array.from({ length: 5 }, (_, k) => { const a = (rot + 72 * k - 90) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const; });
const dcssPoly = (pts: readonly (readonly [number, number])[]) => 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z';
const BALL_MID = dcssPent(0, 0, 16, 0);
const BALL_OUT = BALL_MID.map((_, k) => { const a = (72 * k - 90) * Math.PI / 180; return dcssPent(46 * Math.cos(a), 46 * Math.sin(a), 17, 72 * k + 180); });
const BALL_PATCHES = [dcssPoly(BALL_MID), ...BALL_OUT.map(dcssPoly)].join('');
// Đường may: đỉnh ngũ giác giữa → đỉnh trong của ngũ giác mép; hai đỉnh bên của ngũ giác mép cạnh nhau nối với nhau (cạnh chung của múi lục giác).
const BALL_SEAMS = BALL_MID.map(([x, y], k) => `M${x.toFixed(1)} ${y.toFixed(1)}L${BALL_OUT[k][0][0].toFixed(1)} ${BALL_OUT[k][0][1].toFixed(1)}`).join('')
  + BALL_OUT.map((o, k) => { const n = BALL_OUT[(k + 1) % 5]; const m = [(o[1][0] + n[4][0]) / 2, (o[1][1] + n[4][1]) / 2]; return `M${o[1][0].toFixed(1)} ${o[1][1].toFixed(1)}L${m[0].toFixed(1)} ${m[1].toFixed(1)}L${n[4][0].toFixed(1)} ${n[4][1].toFixed(1)}`; }).join('');
export function DcssBallSvg() {
  return <svg viewBox="-50 -50 100 100" aria-hidden="true">
    <defs>
      <radialGradient id="dcss-ball-base" cx="38%" cy="32%" r="72%"><stop offset="0" stopColor="#ffffff"/><stop offset=".55" stopColor="#eef0f6"/><stop offset=".85" stopColor="#c3c7d6"/><stop offset="1" stopColor="#8c90a6"/></radialGradient>
      <radialGradient id="dcss-ball-patch" cx="38%" cy="32%" r="75%"><stop offset="0" stopColor="#3a3d4f"/><stop offset=".7" stopColor="#1a1b26"/><stop offset="1" stopColor="#07070c"/></radialGradient>
      <radialGradient id="dcss-ball-edge" cx="50%" cy="50%" r="50%"><stop offset=".62" stopColor="#000" stopOpacity="0"/><stop offset="1" stopColor="#140a30" stopOpacity=".55"/></radialGradient>
      <radialGradient id="dcss-ball-gloss" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#fff" stopOpacity=".95"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></radialGradient>
      <clipPath id="dcss-ball-clip"><circle r="48"/></clipPath>
    </defs>
    <circle r="48" fill="url(#dcss-ball-base)"/>
    <g clipPath="url(#dcss-ball-clip)"><g className="dcss-ball-skin">
      <path d={BALL_SEAMS} fill="none" stroke="#7d8197" strokeWidth="1.2" strokeLinejoin="round"/>
      <path d={BALL_PATCHES} fill="url(#dcss-ball-patch)" stroke="#05050a" strokeWidth="1.2" strokeLinejoin="round"/>
    </g></g>
    <circle r="48" fill="url(#dcss-ball-edge)"/>
    <ellipse cx="-15" cy="-20" rx="17" ry="11" transform="rotate(-28 -15 -20)" fill="url(#dcss-ball-gloss)"/>
    <circle r="48" fill="none" stroke="#2a1a55" strokeOpacity=".55" strokeWidth="1.5"/>
  </svg>;
}
// Thời gian (ms) bóng đi một chặng: thủ môn chuyền lên, chuyền giữa các xu, cú sút; dừng ở lưới rồi mới hiện bảng kết quả.
const DCSS_LEG_MS = { keeper: 720, pass: 560, shot: 400, goal: 1150 } as const;
// Tia lửa khi bóng chạm lưới (người dùng 2026-12-04: "thêm hiệu ứng cho cú sút và pha chạm lưới"): 14 tia toả đều, [góc độ, quãng bay px ảnh sân] — cố định để không nháy khác nhau mỗi lần vẽ lại.
const DCSS_SPARKS = Array.from({ length: 14 }, (_, k) => [Math.round(k * 360 / 14 + (k % 2) * 9), 58 + (k * 37) % 52] as const);
// Màu 4 nút mua lượt theo thứ tự DCSS_RULES.prices (1 / 10 / 50 / 100 lần) — như ảnh mẫu người dùng gửi.
const DCSS_BUY_TONES = ['green', 'blue', 'gold', 'red'] as const;
type Panel = 'guide' | 'tcguide' | 'mid' | 'end' | 'tactics' | 'result' | 'history' | 'soon' | 'board' | 'coupons' | 'quick' | 'quickres' | 'wheel' | 'wheelres' | 'chance' | 'luck' | 'notice' | 'mspick' | 'ended';
const PANELS: Record<Panel, { title: string; text: string }> = {
  mspick: { title: 'Chọn 1 trong 3', text: '' },
  guide: { title: 'Hướng dẫn', text: 'Luật chơi sẽ được cập nhật khi sự kiện mở.' },
  tcguide: { title: 'Tự chọn siêu sao', text: '' },
  mid: { title: 'Quà giữa chặng – Mốc 750 điểm', text: '' },
  end: { title: 'Quà đặc biệt – Mốc cuối', text: '' },
  tactics: { title: 'Danh sách chiến thuật', text: '' },
  result: { title: 'Kết quả', text: '' },
  history: { title: 'Lịch sử', text: 'Chưa có lượt chơi nào.' },
  soon: { title: 'Chưa mở', text: 'Sự kiện đang được dựng — lượt chơi sẽ mở khi có luật chơi.' },
  ended: { title: 'Sự kiện đã kết thúc', text: DCSS_ENDED_TEXT },
  board: { title: 'Bảng chiến thuật', text: '' },
  coupons: { title: 'Voucher hiện có', text: '' },
  quick: { title: 'Cài đặt chọn nhanh', text: '' },
  quickres: { title: 'Chọn nhanh bảng chiến thuật', text: '' },
  wheel: { title: 'Vòng quay đặc biệt', text: '' },
  wheelres: { title: 'Quà vòng quay đặc biệt', text: '' },
  chance: { title: 'Thẻ Cơ Hội · chọn 1 trong 2 bộ quà', text: '' },
  luck: { title: 'Thẻ Khí Vận · bỏ 2 xu', text: '' },
  notice: { title: 'Thông báo', text: '' },
};

// Bảng HƯỚNG DẪN (2026-12-04): khung tím viền vát theo ảnh mẫu người dùng gửi — tiêu đề giữa, nội dung cuộn, thanh cuộn trắng mảnh bên phải. Khung tự vẽ bằng CSS (.dcss-guide), dùng chung cho các bảng hướng dẫn (DcssGuideBox).
// Nội dung CHÉP TỪ ẢNH MẪU (chỉ phần nhìn thấy trong ảnh; phần cuộn bên dưới ảnh không chụp tới nên chưa có): chỗ tên nhà phát hành bị che trong ảnh ghi TFC VIP, "FC/MC" ghi FC (game không có MC),
// "Các nhận" sửa chính tả thành "Cách nhận". Danh sách chế độ (1v1, 2v2, GLXH, Volta Live) và giá lượt chơi giữ nguyên như ảnh — CHƯA phải luật chơi đã chốt của game (chưa có máy chủ).
function DcssGuideBox({ title, variant, head, onClose, children }: { title: string; variant?: string; head?: ReactNode; onClose: () => void; children: ReactNode }) {
  return <div className={variant ? `dcss-guide is-${variant}` : 'dcss-guide'} onClick={e => e.stopPropagation()}>
    <div className="dcss-guide-in">
      <button type="button" className="dcss-guide-x" onClick={onClose} aria-label="Đóng"><X aria-hidden="true"/></button>
      <h2>{title}</h2>
      {head}
      <div className="dcss-guide-body" tabIndex={0}>{children}</div>
    </div>
  </div>;
}
// Hộp THÔNG BÁO (2026-12-04, theo ảnh mẫu người dùng gửi): khung tím pha lê như bảng Hướng dẫn, tiêu đề + 1 dòng chữ + nút XÁC NHẬN xanh lá, nút ✕ trắng ngoài khung góc trên phải.
// Dùng cho các báo lỗi / nhắc nhở trong trang sự kiện (chưa có lượt chọn thẻ, chưa có thẻ, tính năng chưa mở…).
export function DcssNotice({ text, onClose }: { text: string; onClose: () => void }) {
  return <div className="dcss-notice" onClick={e => e.stopPropagation()}>
    <button type="button" className="dcss-notice-x" onClick={onClose} aria-label="Đóng"><X aria-hidden="true"/></button>
    <div className="dcss-guide is-notice"><div className="dcss-guide-in">
      <h2>Thông báo</h2>
      <p>{text}</p>
      <button type="button" className="dcss-wh-btn" onClick={onClose} autoFocus>Xác nhận</button>
    </div></div>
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
        {/* Mục 2 + 3 theo chữ người dùng gửi (2026-12-04): "FC/MC" ghi FC (sự kiện chỉ chơi bằng FC), "Các nhận" sửa thành "Cách nhận"; còn lại giữ nguyên câu chữ. */}
        <h3>2. Hướng dẫn chơi</h3>
        <p>Mỗi lượt chơi sẽ mang đến phần thưởng ngẫu nhiên cùng Điểm Tích Lũy tương ứng. Phí tham gia như sau:</p>
        <ul>
          <li>10 FC - Lượt chơi đầu tiên</li>
          <li>20 FC - 1 Lượt</li>
          <li>190 FC - 10 Lượt</li>
          <li>900 FC - 50 Lượt</li>
          <li>1800 FC - 100 Lượt</li>
        </ul>
        <p>Cách nhận lượt chơi miễn phí: Các HLV cần hoàn thành 1 trận thắng xếp hạng bất kỳ (GLXH, Penalty) để nhận 1 lượt chơi miễn phí (Mỗi ngày 1 lượt)</p>
        <p>*Lưu ý:</p>
        <ul>
          <li>Phải ấn Nhận nhiệm vụ trước khi làm nhiệm vụ để hệ thống xác nhận cho bạn.</li>
          <li>Nhiệm vụ sẽ làm mới mỗi ngày</li>
        </ul>
        <h3>3. Các tính năng trong sự kiện</h3>
        <p><b>Góc chiến thuật:</b> Trong quá trình tham gia sự kiện, các HLV sẽ tích lũy điểm để mở Bảng Chiến Thuật. Khi đạt 30 điểm, HLV nhận Bảng đầu tiên. Sau đó, mỗi khi tích lũy thêm 100 điểm, HLV sẽ nhận thêm 01 Bảng Chiến Thuật. Mỗi Bảng Chiến Thuật gồm 03 thẻ chức năng ngẫu nhiên. HLV có thể lật xem cả 03 thẻ và chọn 01 để nhận hiệu ứng hỗ trợ tương ứng. Có tổng cộng 6 nhóm thẻ chức năng. Mỗi thẻ có 03 cấp Chuyên Nghiệp, Thế Giới và Huyền Thoại, với hiệu ứng hỗ trợ tăng dần theo từng cấp.</p>
        <p>06 loại thẻ chức năng tại Bảng Chiến Thuật (Chuyên Nghiệp / Thế Giới / Huyền Thoại):</p>
        <ul>
          <li>Thẻ giảm giá: giảm giá lượt chơi 15% / 25% / 35%</li>
          <li>Thẻ tặng lượt chơi đặc biệt: +3 / +8 / +15 lượt</li>
          <li>Thẻ quà tặng trực tiếp: 2 món quà ngẫu nhiên Bảng Xanh lá / Bảng Cam &amp; Hồng / Bảng Vàng &amp; Tím</li>
          <li>Thẻ hỗ trợ: 01 Thẻ Cơ Hội / 01 Thẻ Khí Vận / 01 Thẻ Khí Vận + 01 Thẻ Cơ Hội</li>
          <li>Thẻ nhân đôi: nhân đôi phần thưởng trong 03 / 07 / 15 lượt chơi tiếp theo</li>
          <li>Thẻ nhiệm vụ: chơi 15 lượt → Gói CU, UT All (+10) / chơi 25 lượt → Gói CU, UT 109+ (+10) / chơi 30 lượt → Gói E. Hazard các mùa &amp; Gói S. Gerrard các mùa</li>
        </ul>
        <p><b>Đặc biệt:</b> Khi chọn Thẻ nhiệm vụ và hoàn thành nhiệm vụ tương ứng với cấp thẻ (lần lượt là hoàn thành đủ 15 / 25 / 30 lượt chơi), HLV nhận thêm phần thưởng tương ứng bên cạnh quà từ lượt chơi.</p>
        <p><b>Lưu ý:</b> Tất cả lượt chơi, bao gồm lượt chơi miễn phí, lượt chơi đặc biệt và lượt chơi trả phí, đều được tính vào tiến độ nhiệm vụ. Tiến độ của nhiệm vụ được cập nhật tại Góc Chiến Thuật và phần thưởng sẽ được nhận tự động khi hoàn thành.</p>
        <p><b>Tuyển Chọn Siêu Sao:</b> Khi đạt mốc 10.500 Tổng Điểm Tích Lũy, HLV nhận Huy Hiệu Tuyển Chọn, mỗi Huy Hiệu tương ứng 01 lượt Tuyển Chọn. HLV lựa chọn cầu thủ theo yêu cầu về mùa thẻ và cấp thẻ của từng lượt. Sau khi xác nhận, hệ thống sẽ chọn ngẫu nhiên 01 cầu thủ trong danh sách đã chọn, đồng thời hệ thống sẽ tự động bổ sung G.Bale ML – Cầu Thủ Đặc Biệt vào mỗi lượt Tuyển Chọn. Số lượng cầu thủ cần lựa chọn sẽ giảm dần qua từng lượt.</p>
        <p><b>Vòng quay đặc biệt:</b> Đây là tính năng để các HLV rinh thêm những phần quà ưu đãi cực hấp dẫn sau mỗi lượt sút của cầu thủ siêu sao</p>
        <ul>
          <li>Cách nhận lượt quay: mỗi 5 lượt chơi sử dụng FC tại sự kiện, HLV sẽ nhận thêm 01 lượt tham gia Vòng Quay Đặc Biệt. Ở lần đầu tiên hoàn thành 50 lượt chơi, HLV được tặng thêm 01 lượt.</li>
          <li>Lưu ý: Tổng nhận tối đa 11 lượt quay/toàn sự kiện.</li>
        </ul>
        <p><b>Giải đặc biệt &amp; Giải mini đặc biệt:</b> mỗi lượt chơi góp {DCSS_JP.potPerPlay} FC vào quỹ Jackpot FC chung. Khi quỹ từ {money(DCSS_JP.jackpotMin)} FC, mỗi lượt có cơ hội trúng Giải đặc biệt (nhận cả quỹ) hoặc Giải mini đặc biệt (nhận 1/10 quỹ), cộng thêm vào quà của lượt đó. Mỗi HLV trúng Giải đặc biệt tối đa 1 lần / ngày, Giải mini đặc biệt tối đa 2 lần / 24 giờ.</p>
        <p><b>Tuyển chọn cầu thủ:</b> Đây là nơi để các HLV chọn ra những cầu thủ yêu thích bằng cách sử dụng huy hiệu thăng cấp tại mốc 10.500 điểm (Tổng giá trị tuyển chọn không vượt quá 7B BP)</p>
        <ul>
          <li>Ở lượt mở đầu tiên: Các HLV cần phải chọn đủ 10 cầu thủ theo quy định mùa &amp; cấp thẻ bên cạnh đó hệ thống sẽ tự động thêm vào cầu thủ đặc biệt - G.Bale ML</li>
          <li>Ở lượt mở thứ 2: Các HLV chỉ cần chọn đủ 8 cầu thủ theo quy định mùa &amp; cấp thẻ bên cạnh đó hệ thống sẽ tự động thêm vào cầu thủ đặc biệt - G.Bale ML</li>
          <li>Ở lượt mở thứ 3: Các HLV chỉ cần chọn đủ 7 cầu thủ theo quy định mùa &amp; cấp thẻ bên cạnh đó hệ thống sẽ tự động thêm vào cầu thủ đặc biệt - G.Bale ML</li>
          <li>Ở lượt mở thứ 4 trở đi: Các HLV chỉ cần chọn đủ 5 cầu thủ theo quy định mùa &amp; cấp thẻ bên cạnh đó hệ thống sẽ tự động thêm vào cầu thủ đặc biệt - G.Bale ML</li>
        </ul>
</>;
// Bảng hướng dẫn của ô MỐC 750 (ảnh mẫu người dùng gửi 2026-12-04, cùng khung): chữ chép từ ảnh, riêng tên cầu thủ lấy theo quà của game (DCSS_MID_RANDOM — ảnh gốc ghi 3 cầu thủ PRIME)
// và "thẻ cầu thủ PRIME" ghi thành "thẻ cầu thủ EL". Dòng Lưu ý (tỷ lệ +1% mỗi lần, tối đa 10%) là luật trong ảnh — CHƯA có máy chủ thực hiện.
// Bảng TỰ CHỌN SIÊU SAO (nút "Chi tiết" của mục Tuyển chọn) — chữ CHÉP TỪ 2 ẢNH MẪU người dùng gửi 2026-12-04, kể cả bảng lượt chơi; riêng trần giá ghi theo DCSS_DRAFT.cap (mẫu ghi 7.000M, người dùng tăng lên 10.000M). Bảng "Danh sách Mùa & Cấp thẻ áp dụng"
// trong mẫu chỉ có dòng tiêu đề → điền theo DCSS_DRAFT.levels (danh sách Cờ tỷ phú + NARUTO / TSUBASA), mỗi cấp thẻ một dòng. Máy chủ: 202612040010 / 202612040011.
const DCSS_TC_STEPS = [['Lần 1', 10], ['Lần 2', 8], ['Lần 3', 7], ['Lần 4 trở đi', 5]] as const;
const DCSS_TC_GUIDE_BODY = <>
  <h3>Điều kiện mở tính năng</h3>
  <p>Để sử dụng tính năng này, bạn cần đạt Huy hiệu Nâng Cấp – đổi từ mốc 10.500 điểm trong sự kiện.</p>
  <h3>Tự tay chọn cầu thủ yêu thích!</h3>
  <p>Chọn cầu thủ theo quy định mùa &amp; cấp thẻ</p>
  <p>Tổng giá trị không vượt quá {mBp(DCSS_DRAFT.cap)} BP</p>
  <p>Giá càng thấp → Tỷ lệ mở càng cao</p>
  <h3>Mẹo</h3>
  <p>Hãy chọn các cầu thủ có giá trị tương đương nhau để tăng cơ hội mở ra công bằng hơn.</p>
  <p>Nếu bạn chọn cầu thủ có giá quá chênh lệch, cầu thủ có giá thấp hơn sẽ có tỷ lệ xuất hiện cao hơn rõ rệt.</p>
  <h3>Càng chơi nhiều – Càng lời to!</h3>
  <table className="dcss-tc-table is-steps"><thead><tr><th>Lượt chơi</th><th>Số cầu thủ cần chọn</th><th>Tổng giá trị tối đa</th></tr></thead>
    <tbody>{DCSS_TC_STEPS.map(([n, c]) => <tr key={n}><td>{n}</td><td>{c} cầu thủ</td><td>{mBp(DCSS_DRAFT.cap)}</td></tr>)}</tbody></table>
  <p>Chơi càng nhiều lượt → Chọn ít cầu thủ hơn → Tăng cơ hội nhận cầu thủ chất lượng cao!</p>
  <h3>Danh sách Mùa &amp; Cấp thẻ áp dụng</h3>
  <table className="dcss-tc-table"><thead><tr><th>Mùa thẻ</th><th>Cấp thẻ</th></tr></thead>
    <tbody>{[...new Set(Object.values(DCSS_DRAFT.levels))].sort((a, b) => a - b).map(lv => <tr key={lv}>
      <td>{Object.entries(DCSS_DRAFT.levels).filter(([, l]) => l === lv).map(([t]) => seasons[t as Tier] ?? t.toUpperCase()).join(', ')}</td><td>+{lv}</td></tr>)}</tbody></table>
  <p>*Lưu ý quan trọng:</p>
  <ul>
    <li>Giá đã được cân bằng để đảm bảo công bằng cho tất cả người chơi.</li>
    <li>Chỉ được chọn cầu thủ thuộc mùa &amp; cấp thẻ hợp lệ.</li>
  </ul>
</>;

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
  else if ('player' in reward) { kind = 'player'; ar = .932; art = <><CardFaceImage player={getPlayer({ playerId: reward.player })}/>
      {reward.level > 1 && <img className="dcss-rw-lv" src={asset(`/assets/levels-v2/lv-${reward.level}.webp`)} alt="" draggable={false} decoding="async"/>}</>; }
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
// Hạt sáng quanh thẻ G. Bale ô giữa (ảnh mẫu người dùng 2026-12-04: "các hạt bao xung quanh rồi bay lên"): sinh dọc hai cạnh + đáy thẻ, bay lên rồi tắt.
// Vị trí / cỡ / nhịp lấy giả ngẫu nhiên cố định theo chỉ số (không đổi giữa các lần dựng).
const DCSS_TC_SPARKS: CSSProperties[] = Array.from({ length: 48 }, (_, j) => {
  const r = (n: number) => { const v = Math.sin(j * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
  const side = j % 3; // 0 cạnh trái, 1 cạnh phải, 2 đáy
  const x = side === 0 ? -7 + r(1) * 12 : side === 1 ? 95 + r(1) * 12 : 4 + r(1) * 92;
  const y = side === 2 ? 90 + r(2) * 12 : 12 + r(2) * 88;
  return { '--x': `${x.toFixed(1)}%`, '--y': `${y.toFixed(1)}%`, '--s': (2.4 + r(3) * 3.4).toFixed(2), '--rise': (60 + r(4) * 110).toFixed(0),
    '--dx': ((r(5) - 0.5) * (side === 2 ? 30 : 18) + (side === 0 ? -6 : side === 1 ? 6 : 0)).toFixed(1), '--t': `${(1.1 + r(6) * 1).toFixed(2)}s`, '--d': `${(-r(7) * 2.1).toFixed(2)}s` } as CSSProperties;
});
// N ô dùng cho lượt Tự chọn (theo thứ tự trái → phải): ceil(N / 2) ô sát giữa bên trái (4, 3, …) + floor(N / 2) ô sát giữa bên phải (6, 7, …).
const dcssTcSlots = (n: number) => [...[4, 3, 2, 1, 0].slice(0, Math.ceil(n / 2)).reverse(), ...[6, 7, 8, 9, 10].slice(0, Math.floor(n / 2))];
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
// Tiến độ quà mốc khi chưa có máy chủ / chưa chạy 202612040016_fco_dcss_milestones.sql.
const DCSS_MS_EMPTY: DcssMsState = { picked: {}, midUsed: 0, midTokens: 0, midPity: 0, endUsed: 0, endPity: 0, shopTokens: 0, shop: {} };
// Một lựa chọn "chọn 1 trong 3" ở mốc quà (chỉ hiển thị; sáng viền khi mốc còn lượt chọn). Nhận quà: bấm bảng tên mốc → hộp Chọn 1 trong 3 (người dùng 2026-12-04: "nhấn nút chọn quà ở đây").
function DcssMsOpt({ opt, ready, style }: { opt: readonly DcssReward[]; ready: boolean; style?: CSSProperties }) {
  const st = style ?? (opt.length > 2 ? { '--lap': opt.length > 3 ? -20 : -14 } as CSSProperties : undefined);
  return <span className={`dcss-mz-pair${opt.length > 2 ? ' is-many' : ''}${ready ? ' is-pick' : ''}`} style={st}>{dcssRws(opt)}</span>;
}
// Hộp "Chọn 1 trong 3" của một mốc quà: 3 bộ quà, chọn 1 rồi bấm Nhận quà (máy chủ fco_dcss_ms_pick).
// Chọn nhanh như Cờ tỷ phú (người dùng 2026-12-05): mốc còn từ 2 lượt trở lên thì mỗi phần quà có −/+/Tất cả để đặt số lượt, bấm "Nhận nhanh N lượt"
// nhận hết một lần (máy chủ fco_dcss_ms_pick_many, 202612050006_fco_dcss_ms_quick.sql, tối đa 100 lượt mỗi lần).
export const DCSS_MS_QUICK_MIN = 2, DCSS_MS_QUICK_MAX = 100;
export function DcssMsPickBody({ points, opts, left, sel, setSel, busy, onOk, onCancel, quick, setQuick, onQuick }: { points: number; opts: readonly (readonly DcssReward[])[]; left: number; sel: number | null;
  setSel: (o: number) => void; busy: boolean; onOk: () => void; onCancel: () => void; quick: number[]; setQuick: (q: number[]) => void; onQuick: (choices: number[]) => void }) {
  const quickMode = left >= DCSS_MS_QUICK_MIN, cap = Math.min(left, DCSS_MS_QUICK_MAX);
  const counts = opts.map((_, o) => quick[o] ?? 0), total = counts.reduce((n, c) => n + c, 0);
  const bump = (o: number, delta: number) => {
    const others = total - counts[o];
    setQuick(counts.map((c, k) => k === o ? Math.max(0, Math.min(c + delta, cap - others)) : c));
  };
  return <div className={`dcss-mp${quickMode ? ' is-quick' : ''}`}>
    {quickMode
      ? <p>Mốc {dcssPts(points)} điểm · <b>Chọn nhanh</b> · còn <b>{left}</b> lượt · đã chọn <b>{total}</b>{left > DCSS_MS_QUICK_MAX ? ` (tối đa ${DCSS_MS_QUICK_MAX} lượt mỗi lần)` : ''}. Đặt số lượt cho từng phần quà rồi bấm Nhận nhanh, quà vào kho ngay.</p>
      : <p>Mốc {dcssPts(points)} điểm · Số lần có thể chọn quà: <b>{left}</b>. Chọn 1 trong 3 phần quà rồi bấm Nhận quà, quà vào kho ngay.</p>}
    <ul>{opts.map((opt, o) => <li key={o}>{quickMode
      ? <div className={`dcss-mp-opt${counts[o] > 0 ? ' is-on' : ''}`}>
          <span className="dcss-mp-art">{dcssRws(opt)}</span><b>Quà {o + 1}</b><small>{opt.map(dcssRewardName).join(' + ')}</small>
          <div className="dcss-mp-qty" role="group" aria-label={`Số lượt chọn Quà ${o + 1}`}>
            <button type="button" disabled={busy || !counts[o]} onClick={() => bump(o, -1)} aria-label="Bớt 1">−</button>
            <b>{counts[o]}</b>
            <button type="button" disabled={busy || total >= cap} onClick={() => bump(o, 1)} aria-label="Thêm 1">+</button>
            <button type="button" className="is-all" disabled={busy} onClick={() => setQuick(opts.map((_, k) => k === o ? cap : 0))}>Tất cả</button>
          </div>
        </div>
      : <button type="button" className={sel === o ? 'is-on' : undefined} aria-pressed={sel === o} onClick={() => setSel(o)}>
          <span className="dcss-mp-art">{dcssRws(opt)}</span><b>Quà {o + 1}</b><small>{opt.map(dcssRewardName).join(' + ')}</small></button>}</li>)}</ul>
    <footer><button type="button" className="dcss-qs-btn is-cancel" onClick={onCancel}>Huỷ</button>
      {quickMode
        ? <button type="button" className="dcss-tb-btn" disabled={busy || !total} onClick={() => onQuick(counts.flatMap((n, o) => Array.from({ length: n }, () => o)))}>Nhận nhanh {total || ''} lượt</button>
        : <button type="button" className="dcss-tb-btn" disabled={sel == null || busy || left < 1} onClick={onOk}>Nhận quà</button>}</footer>
  </div>;
}

// lit / dim: hiệu ứng QUAY ở mốc 750 / 1.500 (ô đang sáng / ô còn lại tối đi).
function DcssGem({ x, y, s, r, rate, labelY, font, lit, dim, children }: { x: number; y: number; s: number; r: number; rate: number; labelY: number; font: number; lit?: boolean; dim?: boolean; children?: ReactNode }) {
  return <div className={`dcss-rgem${lit ? ' is-lit' : dim ? ' is-dim' : ''}`} style={{ left: u(x), top: u(y), '--gs': s, '--gr': r, '--gl': labelY, '--gf': font } as CSSProperties}><i aria-hidden="true"/>{children}<b>Tỷ lệ: {rate}%</b></div>;
}

// Bảng kết quả lượt chơi: mỗi cú sút một ô (quà + xu + điểm); 10 lượt thì ô của cú sút được diễn trên sân có viền vàng.
// Một ô quà trong bảng Kết quả / quà Thẻ quà tặng (points = null: không có điểm).
// Hình một món quà ô (thẻ BP / thẻ FC / ảnh gói) — bảng Kết quả và Lịch sử nhận quà dùng chung.
function DcssPrizeArt({ r }: { r: DcssShot['reward'] }) {
  const pack = 'pack' in r ? findPack(r.pack) : undefined;
  return 'bp' in r ? <><img src={asset('/assets/event/bp-card.webp')} alt="" draggable={false}/><i>{shortBp(r.bp)}</i></>
    : 'fc' in r ? <><img src={asset('/assets/bilac/fc-card.webp')} alt="" draggable={false}/><i>{money(r.fc)}</i></> : pack ? <PackImage pack={pack}/> : null;
}
function DcssPrizeItem({ reward: r, disc: discId, points, shown, x2, count }: { reward: DcssShot['reward']; disc: DcssShot['disc']; points: number | null; shown?: boolean; x2?: boolean; count?: number }) {
  const disc = DCSS_DISCS.find(d => d.id === discId);
  return <li className={[shown && 'is-shown', x2 && 'is-x2'].filter(Boolean).join(' ') || undefined}>
    <span className="dcss-res-art"><DcssPrizeArt r={r}/></span>
    <b>{dcssPrizeName(r)}{'pack' in r && (r.count ?? 1) > 1 ? ` × ${r.count}` : ''}</b>
    <small><img src={A(`disc-${discId}.webp`)} alt="" draggable={false}/>Xu {disc?.name ?? discId}{points == null ? '' : ` · ${points} điểm`}</small>
    {x2 && <em>x2</em>}
    {count != null && count > 1 && <em className="is-n">× {count}</em>}
  </li>;
}
// ───── LỊCH SỬ NHẬN QUÀ (2026-12-04, theo 2 ảnh mẫu người dùng gửi; máy chủ 202612040020_fco_dcss_history.sql) ─────
// Khung pha lê như bảng Hướng dẫn, tiêu đề "Lịch sử nhận quà", 4 tab (tab đang chọn nền cam đỏ). Tab 1 Quà nhận được: lưới 2 cột, mỗi ô tím là 1 cú sút
// (xu · hình thoi xanh số điểm · hình quà · tên quà + "giờ:phút - ngày.tháng | Thành công"). 3 tab còn lại là bảng STT / Tên VP / Trạng thái / Thời gian.
// Mỗi lần mở tab tải lại từ máy chủ; chỉ có dữ liệu từ lúc chạy 202612040020 (trước đó máy chủ chưa ghi chi tiết).
const DCSS_HIST_TABS: readonly (readonly [DcssHistKind, string])[] = [['shot', 'Quà nhận được'], ['ms', 'Quà tích luỹ'], ['wheel', 'Quà vòng quay đặc biệt'], ['tactic', 'Góc chiến thuật']];
const two = (n: number) => String(n).padStart(2, '0');
const histShort = (ms: number) => { const d = new Date(ms); return `${two(d.getHours())}:${two(d.getMinutes())} - ${two(d.getDate())}.${two(d.getMonth() + 1)}`; };
const histLong = (ms: number) => { const d = new Date(ms); return `${two(d.getHours())}:${two(d.getMinutes())}, ${two(d.getDate())}-${two(d.getMonth() + 1)}-${d.getFullYear()}`; };
// Quà máy chủ ghi (gói / BP / FC / phiếu thuế / Thẻ Cơ Hội, Khí Vận / cầu thủ / huy hiệu) → "TÊN X n", gộp món trùng, nối bằng " & " như ảnh mẫu.
type DcssHistRw = { pack?: string; count?: number; bp?: number; fc?: number; voucher?: number; card?: 'chance' | 'luck'; player?: number; level?: number; badge?: number };
const dcssHistNames = (list: readonly DcssHistRw[]) => {
  const out = new Map<string, number>();
  let bp = 0, fc = 0;
  for (const r of list) {
    if (r.bp != null) { bp += Number(r.bp); continue; }
    if (r.fc != null) { fc += Number(r.fc); continue; }
    const name = r.pack ? findPack(r.pack)?.name ?? r.pack : r.voucher != null ? voucherName(r.voucher) : r.card ? (r.card === 'chance' ? 'Thẻ Cơ Hội' : 'Thẻ Khí Vận')
      : r.player != null ? `${getPlayer({ playerId: r.player })?.name ?? 'Cầu thủ'} +${r.level ?? 1}` : r.badge != null ? 'Huy Hiệu Đường Chuyền Siêu Sao' : 'Quà';
    out.set(name, (out.get(name) ?? 0) + Number(r.badge ?? r.count ?? 1));
  }
  return [...[...out].map(([n, c]) => `${n} x ${c}`), bp ? `${bp.toLocaleString('vi-VN')} BP x 1` : '', fc ? `${fc.toLocaleString('vi-VN')} FC x 1` : ''].filter(Boolean).join(' & ') || 'Không có quà';
};
type DcssHistItem = { card?: DcssTacticCardRef; prizes?: DcssGift[]; mission?: DcssMission };
// Một dòng bảng của tab 2–4.
const dcssHistLines = (kind: DcssHistKind, rows: readonly DcssHistRow[]): { name: string; at: number }[] => rows.flatMap(row => {
  if (kind === 'ms') return [{ name: dcssHistNames(row.data as DcssHistRw[]), at: row.at }];
  if (kind === 'wheel') return [{ name: dcssHistNames((row.data as { reward: DcssHistRw; count?: number }[]).map(s => ({ count: s.count, ...s.reward }))), at: row.at }];
  return (row.data as DcssHistItem[]).map(it => {
    const gifts = it.prizes?.length ? dcssHistNames(it.prizes.map(p => p.reward as DcssHistRw)) : '';
    if (it.mission) return { name: `Hoàn thành nhiệm vụ chiến thuật (chơi ${it.mission.need} lượt): ${dcssPackNames(it.mission.packs).replace(/ & /g, ' x 1 & ')} x 1`, at: row.at };
    if (it.card) { const { tier, card } = dcssTacInfo(it.card); return { name: `${card.name} (${tier.name})${gifts ? `: ${gifts}` : ''}`, at: row.at }; }
    return { name: `Quà Thẻ quà tặng: ${gifts}`, at: row.at };
  });
});
function DcssHistory({ load, onClose }: { load?: (kind: DcssHistKind) => Promise<DcssHistShot[] | DcssHistRow[]>; onClose: () => void }) {
  const [tab, setTab] = useState<DcssHistKind>('shot');
  const [data, setData] = useState<{ kind: DcssHistKind; rows: DcssHistShot[] | DcssHistRow[] | null } | 'err' | null>(null);
  useEffect(() => {
    let alive = true;
    setData(null);
    if (!load) { setData({ kind: tab, rows: [] }); return; }
    load(tab).then(rows => { if (alive) setData({ kind: tab, rows }); }).catch(() => { if (alive) setData('err'); });
    return () => { alive = false; };
  }, [tab, load]);
  const rows = data && data !== 'err' && data.kind === tab ? data.rows : null;
  const head = <>
    <div className="dcss-hs-tabs" role="tablist" aria-label="Loại quà">{DCSS_HIST_TABS.map(([k, label]) =>
      <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : undefined} onClick={() => setTab(k)}>{label}</button>)}</div>
    {tab !== 'shot' && <div className="dcss-hs-row is-head" aria-hidden="true"><span>STT</span><span>Tên VP</span><span>Trạng thái</span><span>Thời gian</span></div>}
  </>;
  let body: ReactNode;
  if (data === 'err') body = <p className="dcss-hs-empty">Không tải được lịch sử, thử lại sau.</p>;
  else if (!rows) body = <p className="dcss-hs-empty">Đang tải…</p>;
  else if (!rows.length) body = <p className="dcss-hs-empty">Chưa có quà nào.</p>;
  else if (tab === 'shot') body = <ul className="dcss-hs-shots">{(rows as DcssHistShot[]).map(({ at, shot: s }, i) => {
    const disc = DCSS_DISCS.find(d => d.id === s.disc), count = 'pack' in s.reward ? s.reward.count ?? 1 : 1;
    return <li key={i}>
      <img className="dcss-hs-disc" src={A(`disc-${s.disc}.webp`)} alt={`Xu ${disc?.name ?? s.disc}`} draggable={false} loading="lazy" decoding="async"/>
      <b className="dcss-hs-pts" aria-label={`${s.points} điểm`}><span>{s.points}</span><small>Điểm</small></b>
      <span className="dcss-res-art dcss-hs-art"><DcssPrizeArt r={s.reward}/></span>
      <p><b>{dcssPrizeName(s.reward)}{count > 1 ? ` × ${count}` : ''}{s.x2 ? ' (x2)' : ''}</b>
        {s.jackpot && <b className={`dcss-hs-jp is-${s.jackpot.kind}`}>+ {dcssJpName(s.jackpot.kind)} {money(s.jackpot.fc)} FC</b>}
        <small>{histShort(at)} | <em>Thành công</em></small></p>
    </li>;
  })}</ul>;
  else body = <ol className="dcss-hs-table">{dcssHistLines(tab, rows as DcssHistRow[]).map((l, i) => <li key={i} className="dcss-hs-row">
    <span>{i + 1}</span><span>{l.name}</span><span className="dcss-hs-ok">Thành công</span><span>{histLong(l.at)}</span></li>)}</ol>;
  return <DcssGuideBox title="Lịch sử nhận quà" variant="hist" head={head} onClose={onClose}>{body}</DcssGuideBox>;
}
const dcssPackNames = (ids: readonly string[]) => ids.map(id => findPack(id)?.name ?? id).join(' & ');
const dcssJpName = (kind: 'special' | 'mini') => kind === 'special' ? 'Giải đặc biệt' : 'Giải mini đặc biệt';
// Lượt trúng Giải đặc biệt / mini (202612040017_fco_dcss_jackpot.sql): dòng chúc mừng đầu bảng kết quả / đầu bộ quà Thẻ Cơ Hội.
function DcssJpWins({ shots }: { shots: readonly DcssShot[] }) {
  const wins = shots.flatMap(s => s.jackpot ? [s.jackpot] : []);
  return <>{wins.map((w, i) => <p key={i} className={`dcss-res-jp is-${w.kind}`}>Trúng <b>{dcssJpName(w.kind)}</b>: <b>{money(w.fc)} FC</b>!</p>)}</>;
}
function DcssResultBody({ result, shown }: { result: DcssResult; shown: DcssShot | null }) {
  const pts = result.plays.reduce((s, p) => s + p.points, 0), doubled = result.plays.filter(p => p.x2).length;
  const notes = [result.special && 'Lượt chơi đặc biệt', result.coupon && `Thẻ giảm giá ${result.coupon}%`, doubled && `${doubled} lượt nhân đôi quà & điểm`].filter(Boolean);
  return <>
    <DcssJpWins shots={result.plays}/>
    <p className="dcss-res-sum">+{dcssPts(pts)} điểm{result.paid ? ` · −${money(result.paid)} FC` : ''}{notes.length ? ` · ${notes.join(' · ')}` : ''}</p>
    {(result.missions ?? []).map((m, i) => <p key={i} className="dcss-res-note">Xong nhiệm vụ chiến thuật (chơi {m.need} lượt): nhận <b>{dcssPackNames(m.packs)}</b></p>)}
    <ul className="dcss-res">{result.plays.map((p, i) => <DcssPrizeItem key={i} reward={p.reward} disc={p.disc} points={p.points} shown={result.plays.length > 1 && p === shown} x2={p.x2}/>)}</ul>
  </>;
}
// Thẻ của Bảng chiến thuật: cấp + tên / mô tả (chép từ ảnh thẻ, src/dcss-tactics.ts) + hiệu ứng theo DCSS_TACTIC_RULES.
const dcssTacInfo = (c: DcssTacticCardRef) => {
  const tier = DCSS_TACTIC_TIERS.find(t => t.id === c.tier) ?? DCSS_TACTIC_TIERS[DCSS_TACTIC_TIERS.length - 1];
  return { tier, card: tier.cards.find(k => k.kind === c.kind) ?? tier.cards[0] };
};
function dcssTacEffect(c: DcssTacticCardRef) {
  const r = DCSS_TACTIC_RULES.cards[c.tier];
  switch (c.kind) {
    case 'coupon': return `Nhận 1 thẻ giảm giá ${r.coupon}% — chọn ở nút "Voucher hiện có" rồi mua lượt (1, 10, 50 hoặc 100 lần).`;
    case 'turns': return `Nhận ${r.turns} lượt chơi đặc biệt — bấm "Chơi 1 lần" / "Chơi 10 lần" để dùng.`;
    case 'x2': return `${r.x2} lượt chơi tiếp theo được nhân đôi quà và điểm tích lũy.`;
    case 'item': return [r.item.luck && 'Nhận 1 Thẻ Khí Vận', r.item.chance && (r.item.luck ? '1 Thẻ Cơ Hội' : 'Nhận 1 Thẻ Cơ Hội')].filter(Boolean).join(' + ') + '.';
    case 'gift': return 'Nhận 2 quà ngẫu nhiên:';
    case 'mission': return `Nhiệm vụ: chơi thêm ${r.mission.need} lượt để nhận ${dcssPackNames(r.mission.packs)}. Theo dõi ở Góc chiến thuật.`;
  }
}

// CÀI ĐẶT CHỌN NHANH (2026-12-04, theo ảnh mẫu người dùng gửi): 6 ô ưu tiên loại thẻ, loại đã chọn ở ô khác không hiện lại; lưu theo máy (localStorage dcss-quick-order).
// Luật chọn chạy trên máy chủ (fco_dcss_tactic_auto, 202612040005_fco_dcss_quick_pick.sql): bậc cao nhất trước, cùng bậc thì theo ưu tiên, loại chưa cài xếp sau.
const DCSS_QUICK_KINDS: readonly { kind: DcssTacticKind; name: string }[] = [
  { kind: 'item', name: 'Thẻ hỗ trợ' }, { kind: 'turns', name: 'Thẻ tặng lượt chơi' }, { kind: 'coupon', name: 'Thẻ giảm giá' },
  { kind: 'x2', name: 'Thẻ nhân đôi quà & điểm' }, { kind: 'gift', name: 'Thẻ nhận quà' }, { kind: 'mission', name: 'Thẻ nhiệm vụ' },
];
const DCSS_QUICK_KEY = 'dcss-quick-order';
const dcssQuickLoad = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(DCSS_QUICK_KEY) ?? '[]');
    const ok = Array.isArray(v) ? v.map(k => DCSS_QUICK_KINDS.some(q => q.kind === k) ? String(k) : '') : [];
    return Array.from({ length: 6 }, (_, i) => ok[i] && ok.indexOf(ok[i]) === i ? ok[i] : '');
  } catch { return Array(6).fill(''); }
};
// ───── Thẻ Cơ Hội / Thẻ Khí Vận (2026-12-04, máy chủ 202612040007_fco_dcss_cards.sql) ─────
// Bộ quà Thẻ Cơ Hội: gộp các cú sút trùng quà (cùng xu + mức điểm + nhân đôi) thành 1 ô "× n".
function dcssGroupShots(shots: readonly DcssShot[]) {
  const map = new Map<string, { shot: DcssShot; n: number }>();
  for (const s of shots) { const k = `${s.disc}|${s.slot}|${s.x2 ? 1 : 0}`; const g = map.get(k); if (g) g.n++; else map.set(k, { shot: s, n: 1 }); }
  return [...map.values()].sort((a, b) => b.shot.points - a.shot.points || a.shot.slot - b.shot.slot);
}
export function DcssChanceBody({ pending, busy, onChoose }: { pending: DcssPending; busy: boolean; onChoose: (set: number) => void }) {
  const skip = pending.luck?.map(id => DCSS_DISCS.find(d => d.id === id)?.name ?? id);
  return <div className="dcss-ch">
    <p className="dcss-res-note">Hệ thống đã quay 2 bộ quà, mỗi bộ {pending.count} lượt{skip ? ` (Thẻ Khí Vận: bỏ xu ${skip.join(' và xu ')})` : ''}. Chọn 1 bộ để nhận quà và điểm của bộ đó — bộ còn lại bị bỏ.</p>
    <div className="dcss-ch-sets">{pending.sets.map((set, i) => <section key={i} className="dcss-ch-set" aria-label={`Bộ quà ${i + 1}`}>
      <header><h3>Bộ quà {i + 1}</h3><b>+{dcssPts(pending.pts[i] ?? 0)} điểm</b>
        <button type="button" className="dcss-tb-btn" disabled={busy} onClick={() => onChoose(i)}>Chọn bộ này</button></header>
      <DcssJpWins shots={set}/>
      <ul className="dcss-res">{dcssGroupShots(set).map(({ shot, n }, j) => <DcssPrizeItem key={j} reward={shot.reward} disc={shot.disc} points={shot.points} x2={shot.x2} count={n}/>)}</ul>
    </section>)}</div>
  </div>;
}
// Chọn 2 xu bỏ đi cho Thẻ Khí Vận (đủ 2 xu mới xác nhận được).
export function DcssLuckBody({ draft, setDraft, onOk, onCancel }: { draft: string[]; setDraft: (f: (d: string[]) => string[]) => void; onOk: () => void; onCancel: () => void }) {
  return <div className="dcss-lk">
    <p>Chọn 2 xu (2 hàng quà) không muốn nhận. Ở lần chơi kế tiếp, cầu thủ chỉ sút vào quà ở 6 xu còn lại. Thẻ Khí Vận chỉ bị trừ khi bạn bấm chơi.</p>
    <ul>{DCSS_DISCS.map(d => { const on = draft.includes(d.id); return <li key={d.id}>
      <button type="button" className={on ? 'is-on' : undefined} aria-pressed={on} disabled={!on && draft.length >= 2}
        onClick={() => setDraft(x => on ? x.filter(id => id !== d.id) : [...x, d.id])}>
        <img src={A(`disc-${d.id}.webp`)} alt="" draggable={false}/><b>Xu {d.name}</b>{on && <i>Bỏ</i>}
      </button></li>; })}</ul>
    <footer><button type="button" className="dcss-qs-btn is-cancel" onClick={onCancel}>Huỷ</button>
      <button type="button" className="dcss-tb-btn" disabled={draft.length !== 2} onClick={onOk}>Dùng Thẻ Khí Vận</button></footer>
  </div>;
}
// ───── Vòng Quay Đặc Biệt (2026-12-04, theo 2 ảnh mẫu + 2 bảng luật người dùng gửi; máy chủ 202612040006_fco_dcss_wheel.sql) ─────
// Trái: 10 hộp quà mốc 5 … 50 lượt chơi trả FC nối thành đường zíc zắc (ô tròn "x/50 ĐÃ CHƠI" ở đầu đường), bấm hộp đã đạt để nhận lượt quay (mốc 50 = 2 lượt).
// Phải: vòng quay 10 ô (quà + thứ tự ở src/dcss-wheel.ts), kim chỉ cố định ở đỉnh, nút QUAY giữa = quay 1 lần. Hộp quà = ảnh người dùng gửi (gift-green.webp, 99 × 119); vòng quay vẽ SVG / CSS.
// Vị trí mốc trên lưới 3 cột × 4 hàng (cột, hàng) đúng như ảnh mẫu; START = ô tròn đã chơi.
const DCSS_WHEEL_START = [1, 4] as const;
const DCSS_WHEEL_CELLS: Record<number, readonly [number, number]> = { 5: [2, 4], 10: [3, 4], 15: [3, 3], 20: [2, 3], 25: [1, 3], 30: [1, 2], 35: [2, 2], 40: [3, 2], 45: [3, 1], 50: [2, 1] };
const dcssWheelCenter = ([c, r]: readonly [number, number]) => [(c - 1) * 102 + 45, (r - 1) * 102 + 45] as const; // hệ toạ độ 300 × 400 của khung đường mốc
const dcssWheelName = (r: DcssWheelReward) => 'fc' in r ? `${money(r.fc)} FC` : `Gói ${findPack(r.pack)?.name ?? r.pack}`;
export type DcssWheelView = NonNullable<DcssState['wheel']>;
// Lưới mốc + vòng quay. rot = góc quay hiện tại của vòng (độ, tích luỹ để luôn quay xuôi chiều kim đồng hồ); busy khoá nút; canSpin = có hàm quay (máy chủ).
export function DcssWheelBody({ wheel, rot, busy, spinMs, onClaim, onSpin }: { wheel: DcssWheelView; rot: number; busy: boolean; spinMs: number;
  onClaim: (goal: number) => void; onSpin: (count: number) => void }) {
  const goals = DCSS_WHEEL_RULES.goals, last = goals[goals.length - 1];
  const path = [DCSS_WHEEL_START, ...goals.map(g => DCSS_WHEEL_CELLS[g])].map(dcssWheelCenter);
  const reached = (g: number) => wheel.plays >= g;
  const n = DCSS_WHEEL.length, seg = 360 / n;
  const pt = (a: number, r: number) => `${(r * Math.sin(a * Math.PI / 180)).toFixed(2)},${(-r * Math.cos(a * Math.PI / 180)).toFixed(2)}`;
  return <div className="dcss-wh">
    <div className="dcss-wh-top">
      <p>Người chơi sử dụng lượt quay để tham gia Vòng Quay Đặc Biệt. Có thể thu thập lượt quay từ Tích Lũy Lượt Quay.<br/>
        Với mỗi 5 lần chơi trả phí bạn sẽ mở khóa 1 mốc tích lũy. Tối đa có 10 mốc trong suốt sự kiện, mốc 50 tặng thêm 1 lượt (tổng 11 lượt).<br/>
        Lưu ý: Lượt quay chỉ sử dụng được trong thời gian sự kiện. Sau khi sự kiện kết thúc, lượt quay chưa dùng sẽ bị xóa.</p>
      <div className="dcss-wh-bar">
        <span className="dcss-wh-have">Lượt quay hiện có: {wheel.tickets}</span>
        {DCSS_WHEEL_RULES.counts.map(c => <button key={c} type="button" className="dcss-wh-btn" disabled={busy || wheel.tickets < c} onClick={() => onSpin(c)}>Quay {c} lần</button>)}
      </div>
    </div>
    <div className="dcss-wh-main">
      <div className="dcss-wg" role="list" aria-label="Tích lũy lượt quay">
        <svg className="dcss-wg-lines" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true">
          {path.slice(1).map(([x, y], i) => { const [x0, y0] = path[i]; return <line key={i} x1={x0} y1={y0} x2={x} y2={y} className={reached(goals[i]) ? 'is-on' : undefined}/>; })}
        </svg>
        <div className="dcss-wg-start" role="listitem" style={{ left: `${(DCSS_WHEEL_START[0] - 1) * 34}%`, top: `${(DCSS_WHEEL_START[1] - 1) * 25.5}%` }}>
          <b>{Math.min(wheel.plays, last)}/{last}</b><span>Đã chơi</span>
        </div>
        {goals.map((g, i) => {
          const [c, r] = DCSS_WHEEL_CELLS[g], [pc, pr] = i ? DCSS_WHEEL_CELLS[goals[i - 1]] : DCSS_WHEEL_START;
          const side = pc < c ? 'is-l' : pc > c ? 'is-r' : 'is-b';
          const got = wheel.claimed.includes(g), ready = reached(g) && !got;
          return <div key={g} role="listitem" className={`dcss-wg-cell${ready ? ' is-ready' : got ? ' is-got' : reached(g) ? '' : ' is-lock'}`} style={{ left: `${(c - 1) * 34}%`, top: `${(r - 1) * 25.5}%` }}>
            <button type="button" disabled={!ready || busy} onClick={() => onClaim(g)}
              aria-label={`Mốc ${g} lượt chơi: ${got ? 'đã nhận' : ready ? `nhận ${dcssWheelTickets(g)} lượt quay` : `còn ${g - wheel.plays} lượt`}`}>
              <small>{got ? 'Đã nhận' : 'Click để nhận'}</small>
              <img className="dcss-wg-gift" src={A('gift-green.webp')} alt="" width={99} height={119} draggable={false} decoding="async"/>
              <em>+{dcssWheelTickets(g)} lượt</em>
            </button>
            <i className={`dcss-wg-num ${side}`}>{g}</i>
          </div>;
        })}
      </div>
      <div className="dcss-wv">
        <div className="dcss-wv-rot" style={{ transform: `rotate(${rot}deg)`, transitionDuration: `${spinMs}ms` }}>
          <svg viewBox="-100 -100 200 200" aria-hidden="true">
            <defs>
              <radialGradient id="dcss-wv-a" r="1" cx="0" cy="0" gradientUnits="userSpaceOnUse" gradientTransform="scale(96)"><stop offset=".25" stopColor="#2d0a8c"/><stop offset="1" stopColor="#7a1fe8"/></radialGradient>
              <radialGradient id="dcss-wv-b" r="1" cx="0" cy="0" gradientUnits="userSpaceOnUse" gradientTransform="scale(96)"><stop offset=".25" stopColor="#24087a"/><stop offset="1" stopColor="#6815d4"/></radialGradient>
              <linearGradient id="dcss-wv-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff6cf"/><stop offset=".5" stopColor="#f2dc9a"/><stop offset="1" stopColor="#8ee6c4"/></linearGradient>
            </defs>
            <polygon points={Array.from({ length: n }, (_, i) => pt(i * seg + seg / 2, 99)).join(' ')} fill="url(#dcss-wv-rim)"/>
            {DCSS_WHEEL.map((_, i) => <polygon key={i} points={`0,0 ${pt(i * seg - seg / 2, 92)} ${pt(i * seg + seg / 2, 92)}`} fill={`url(#dcss-wv-${i % 2 ? 'b' : 'a'})`} stroke="#fff3cf" strokeWidth="1.6" strokeLinejoin="round"/>)}
          </svg>
          {DCSS_WHEEL.map(({ reward }, i) => {
            const pack = 'pack' in reward ? findPack(reward.pack) : undefined, a = i * seg;
            return <span key={i} className="dcss-wv-item" title={dcssWheelName(reward)}
              style={{ left: `${50 + 33 * Math.sin(a * Math.PI / 180)}%`, top: `${50 - 33 * Math.cos(a * Math.PI / 180)}%`, transform: `translate(-50%, -50%) rotate(${a}deg)` }}>
              {pack ? <PackImage pack={pack}/> : 'fc' in reward ? <><img src={asset('/assets/bilac/fc-card.webp')} alt="" draggable={false}/><i>{money(reward.fc)}</i></> : null}
            </span>;
          })}
        </div>
        <button type="button" className="dcss-wv-hub" disabled={busy || wheel.tickets < 1} onClick={() => onSpin(1)} aria-label="Quay 1 lần"><span>Quay</span></button>
      </div>
    </div>
  </div>;
}
// Kết quả quay: từng ô trúng (gói / FC).
export function DcssWheelResult({ out, left, busy, onBack }: { out: DcssWheelSpin; left: number; busy: boolean; onBack: () => void }) {
  return <>
    <p className="dcss-res-sum">Quay {out.spins.length} lần · còn {left} lượt quay</p>
    <ul className="dcss-res">{out.spins.map((s, i) => { const pack = 'pack' in s.reward ? findPack(s.reward.pack) : undefined; return <li key={i}>
      <span className="dcss-res-art">{'fc' in s.reward ? <><img src={asset('/assets/bilac/fc-card.webp')} alt="" draggable={false}/><i>{money(s.reward.fc)}</i></> : pack ? <PackImage pack={pack}/> : null}</span>
      <b>{dcssWheelName(s.reward)}</b>
    </li>; })}</ul>
    <div className="dcss-wr-foot"><button type="button" className="dcss-tb-btn" disabled={busy} onClick={onBack}>Về vòng quay</button></div>
  </>;
}
// Ô chọn danh mục tự vẽ (không dùng <select> gốc: Chrome trên Windows từng vẽ mất dấu nặng "Chọn danh mục" trong ô chọn).
function DcssQuickSelect({ id, value, options, up, onChange }: { id: string; value: string; options: { kind: string; name: string }[]; up?: boolean; onChange: (kind: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc, true);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc, true); };
  }, [open]);
  const name = options.find(o => o.kind === value)?.name;
  const items = [{ kind: '', name: 'Chọn danh mục' }, ...options];
  const choose = (kind: string) => { onChange(kind); setOpen(false); };
  return <div ref={box} className={`dcss-qsel${open ? ' is-open' : ''}${up ? ' is-up' : ''}`}>
    <button type="button" id={id} className={name ? '' : 'is-empty'} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(o => !o)}>{name ?? 'Chọn danh mục'}</button>
    {open && <ul role="listbox">{items.map(o => <li key={o.kind || 'none'} role="option" aria-selected={o.kind === value}>
      <button type="button" className={`${o.kind ? '' : 'is-empty'}${o.kind === value ? ' is-on' : ''}`} onClick={() => choose(o.kind)}>{o.name}</button>
    </li>)}</ul>}
  </div>;
}
export function DcssQuickSettings({ saved, draft, setDraft, onSave, onCancel, onCatalog }: { saved: string[]; draft: string[]; setDraft: (f: (d: string[]) => string[]) => void;
  onSave: (order: string[]) => void; onCancel: () => void; onCatalog: () => void }) {
  const changed = draft.join() !== saved.join();
  return <div className="dcss-qs">
    <p className="dcss-qs-sub">Thiết lập cách hệ thống tự chọn thẻ trong mỗi bảng chiến thuật.</p>
    <section className="dcss-qs-how">
      <h3>Cách hệ thống chọn thẻ</h3>
      <div className="dcss-qs-rules">
        <div><h4><i>1</i>Bậc thẻ được xét trước</h4><b>Huyền Thoại &gt; Thế Giới &gt; Chuyên Nghiệp</b><p>Nếu chỉ có một thẻ bậc cao nhất, chọn thẻ đó.</p></div>
        <div><h4><i>2</i>Phân xử khi cùng bậc cao nhất</h4><b>Chọn theo thứ tự ưu tiên bạn đã cài đặt.</b><p>Thẻ bậc thấp hơn không được xét khi chọn.</p></div>
      </div>
      <p className="dcss-qs-eg">Ví dụ: Huyền Thoại + Thế Giới + Chuyên Nghiệp → Huyền Thoại · 2 Huyền Thoại + 1 Chuyên Nghiệp → chọn Huyền Thoại theo ưu tiên</p>
    </section>
    <section className="dcss-qs-pri">
      <header><h3>Ưu tiên chiến thuật</h3>
        <button type="button" className="dcss-qs-btn is-line" onClick={onCatalog}>Xem danh mục chiến thuật</button>
        <button type="button" className="dcss-qs-btn is-ghost" onClick={() => setDraft(() => Array(6).fill(''))} disabled={draft.every(k => !k)}>Xoá hết ưu tiên</button></header>
      <p>Danh sách: {DCSS_QUICK_KINDS.map(q => q.name).join(' • ')}</p>
      <ol className="dcss-qs-grid">{draft.map((value, i) => <li key={i}>
        <i>{i + 1}</i><label htmlFor={`dcss-qs-${i}`}>Ưu tiên {i + 1}</label>
        <DcssQuickSelect id={`dcss-qs-${i}`} value={value} up={i % 3 === 2}
          options={DCSS_QUICK_KINDS.filter(q => q.kind === value || !draft.includes(q.kind))}
          onChange={k => setDraft(d => d.map((v, j) => j === i ? k : v))} />
      </li>)}</ol>
      <p className="dcss-qs-note">Lựa chọn đã dùng sẽ không xuất hiện lại trong những ô ưu tiên còn lại.</p>
    </section>
    <footer><p>Lựa chọn tự động được ghi nhận sau khi xử lý từng bảng và không thể thay đổi.</p>
      <button type="button" className="dcss-qs-btn is-cancel" onClick={onCancel}>Huỷ</button>
      <button type="button" className="dcss-qs-btn is-save" onClick={() => onSave(draft)} disabled={!changed}>Lưu cài đặt</button></footer>
  </div>;
}
// Kết quả chọn nhanh: số Bảng đã xử lý, các thẻ được chọn (gộp theo cấp + loại), tổng hiệu ứng nhận được, quà Thẻ quà tặng.
export function DcssQuickBody({ out, left, busy, onMore }: { out: DcssQuickResult; left: number; busy: boolean; onMore: () => void }) {
  const chosen = out.picks.map(p => p.cards[p.index]);
  const rank = { legend: 0, world: 1, pro: 2 } as const;
  const groups = [...new Map(chosen.map(c => [`${c.tier}|${c.kind}`, c])).values()]
    .sort((a, b) => rank[a.tier] - rank[b.tier] || DCSS_QUICK_KINDS.findIndex(q => q.kind === a.kind) - DCSS_QUICK_KINDS.findIndex(q => q.kind === b.kind))
    .map(c => ({ c, n: chosen.filter(x => x.tier === c.tier && x.kind === c.kind).length }));
  const sum = { coupons: [] as number[], turns: 0, x2: 0, chance: 0, luck: 0, missions: [] as string[] };
  for (const c of chosen) {
    const r = DCSS_TACTIC_RULES.cards[c.tier];
    if (c.kind === 'coupon') sum.coupons.push(r.coupon);
    if (c.kind === 'turns') sum.turns += r.turns;
    if (c.kind === 'x2') sum.x2 += r.x2;
    if (c.kind === 'item') { sum.chance += r.item.chance; sum.luck += r.item.luck; }
    if (c.kind === 'mission') sum.missions.push(`chơi ${r.mission.need} lượt → ${dcssPackNames(r.mission.packs)}`);
  }
  const lines = [
    sum.coupons.length && `Thẻ giảm giá: ${sum.coupons.sort((a, b) => b - a).map(p => `${p}%`).join(', ')}`,
    sum.turns && `+${sum.turns} lượt chơi đặc biệt`,
    sum.x2 && `+${sum.x2} lượt nhân đôi quà & điểm`,
    sum.chance && `+${sum.chance} Thẻ Cơ Hội`, sum.luck && `+${sum.luck} Thẻ Khí Vận`,
    ...sum.missions.map(m => `Nhiệm vụ: ${m}`),
  ].filter(Boolean) as string[];
  return <div className="dcss-tb">
    <p>Đã chọn nhanh <b>{out.picks.length}</b> Bảng chiến thuật.</p>
    <ul className="dcss-qr-cards">{groups.map(({ c, n }) => <li key={`${c.tier}|${c.kind}`} title={`${dcssTacInfo(c).card.name} · ${dcssTacInfo(c).tier.name}`}>
      <img src={asset(dcssTacticImage(c.tier, c.kind))} alt={`${dcssTacInfo(c).card.name} · ${dcssTacInfo(c).tier.name}`} draggable={false}/><b>× {n}</b></li>)}</ul>
    {lines.length > 0 && <ul className="dcss-qr-sum">{lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
    {out.prizes.length > 0 && <><p>Quà từ Thẻ nhận quà:</p><ul className="dcss-res">{out.prizes.map((g, i) => <DcssPrizeItem key={i} reward={g.reward} disc={g.disc} points={null}/>)}</ul></>}
    {left > 0 && <button type="button" className="dcss-tb-btn" onClick={onMore} disabled={busy}>Chọn nhanh tiếp (còn {left} Bảng)</button>}
  </div>;
}

// Hộp Bảng chiến thuật: 3 thẻ úp (ảnh tac-card.webp) → "Lật cả 3 thẻ" → bấm 1 thẻ để chọn; chọn xong thẻ đó sáng, 2 thẻ kia mờ, kèm hiệu ứng / quà và nút mở Bảng kế.
export function DcssBoardBody({ cards, picked, flipped, busy, left, need, onFlip, onPick, onNext }: { cards: DcssTacticCardRef[] | null; picked: { out: DcssTacticPick; index: number } | null;
  flipped: boolean; busy: boolean; left: number; need: number; onFlip: () => void; onPick: (index: number) => void; onNext: () => void }) {
  if (!cards) return <div className="dcss-tb"><p>Bạn chưa có Bảng chiến thuật. Cần thêm <b>{dcssPts(need)} điểm</b> để nhận Bảng tiếp theo.</p></div>;
  const got = picked ? cards[picked.index] : null;
  return <div className="dcss-tb">
    <p>{got ? <>Đã chọn <b>{dcssTacInfo(got).card.name}</b> · {dcssTacInfo(got).tier.name}</> : flipped ? 'Chọn 1 thẻ để nhận hiệu ứng hỗ trợ.' : 'Bảng gồm 3 thẻ chức năng ngẫu nhiên. Lật xem cả 3 thẻ rồi chọn 1.'}</p>
    <ul className="dcss-tb-cards">{cards.map((c, i) => {
      const { tier, card } = dcssTacInfo(c);
      return <li key={i}><button type="button" className={`dcss-tb-card${flipped ? ' is-up' : ''}${picked?.index === i ? ' is-picked' : picked ? ' is-dim' : ''}`} data-n={i}
        disabled={!flipped || busy || !!picked} onClick={() => onPick(i)} aria-label={flipped ? `${card.name} · ${tier.name}: ${card.text}` : `Thẻ úp số ${i + 1}`}>
        <span className="dcss-tb-flip"><img className="is-back" src={A('tac-card.webp')} alt="" draggable={false}/><img className="is-front" src={asset(dcssTacticImage(c.tier, c.kind))} alt="" draggable={false}/></span>
        {flipped && <small>{tier.name.replace('Mức ', '')}</small>}
      </button></li>;
    })}</ul>
    {!flipped && <button type="button" className="dcss-tb-btn" onClick={onFlip}>Lật cả 3 thẻ</button>}
    {got && <p className="dcss-tb-eff">{dcssTacEffect(got)}</p>}
    {got && picked && picked.out.prizes.length > 0 && <ul className="dcss-res">{picked.out.prizes.map((g, i) => <DcssPrizeItem key={i} reward={g.reward} disc={g.disc} points={null}/>)}</ul>}
    {got && left > 0 && <button type="button" className="dcss-tb-btn" onClick={onNext} disabled={busy}>Mở Bảng tiếp theo (còn {left})</button>}
  </div>;
}

export default function DcssPage({ preview, name, fc = 0, onRefresh, loadConfig, onPlay, onDraw, onPick, onQuick, onWheelClaim, onWheelSpin, onChoose, onDraft, onMilestone, loadJackpot, loadTop, loadHistory, renderCard, onExit }: { preview: boolean; name: string; fc?: number; onRefresh?: () => Promise<void>;
  loadJackpot?: () => Promise<ServerJackpot>;
  // BXH ngày + BXH tổng từ máy chủ (202612040019_fco_dcss_rank.sql). Không có (bản dựng thử) thì hiện BXH mẫu.
  loadTop?: () => Promise<DcssTop>;
  // Lịch sử nhận quà trong sự kiện (người dùng 2026-12-04 gửi ảnh mẫu 4 tab; 202612040020_fco_dcss_history.sql). Không có (bản dựng thử) thì bảng trống.
  loadHistory?: (kind: DcssHistKind) => Promise<DcssHistShot[] | DcssHistRow[]>;
  loadConfig?: () => Promise<DcssConfig>; onPlay?: (count: number, opts?: { coupon?: number | null; special?: boolean; chance?: boolean; luck?: string[] | null }) => Promise<DcssResult | null>;
  onChoose?: (set: number) => Promise<DcssResult | null>;
  onDraw?: () => Promise<DcssState | null>; onPick?: (index: number) => Promise<DcssTacticPick | null>; onQuick?: (count: number, order: string[]) => Promise<DcssQuickResult | null>;
  onWheelClaim?: (goal: number | null) => Promise<DcssState | null>; onWheelSpin?: (count: number) => Promise<DcssWheelSpin | null>;
  onDraft?: (ids: number[]) => Promise<DcssDraftResult | null>; onMilestone?: (act: DcssMsAction) => Promise<DcssMsResult | null>; renderCard?: (card: Card) => ReactNode; onExit: () => void }) {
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
  // Quỹ Jackpot FC chung + bảng tin trúng (202612040017_fco_dcss_jackpot.sql) như Cờ tỷ phú: 30 giây / lần khi tab đang hiện; lượt chơi tự trả quỹ mới.
  // Bản dựng thử không có máy chủ (không có loadJackpot) thì hiện số mẫu.
  const [jackpot, setJackpot] = useState<ServerJackpot | null>(null);
  useEffect(() => {
    if (!loadJackpot) return;
    let alive = true;
    const update = () => { if (document.visibilityState === 'visible') loadJackpot().then(j => { if (alive) setJackpot(j); }).catch(() => { /* lần sau thử lại */ }); };
    update();
    const id = window.setInterval(update, 30_000);
    // Vào sự kiện lúc tab / app đang ẩn thì lần hỏi đầu bị bỏ: quay lại là hỏi ngay, khỏi hiện 0 FC tới nhịp 30 giây sau.
    document.addEventListener('visibilitychange', update);
    return () => { alive = false; window.clearInterval(id); document.removeEventListener('visibilitychange', update); };
  }, [loadJackpot]);
  // BXH ngày + BXH tổng: 60 giây / lần khi tab đang hiện, khi quay lại tab, và ngay sau mỗi lượt chơi (topLoad).
  // Máy chủ đếm điểm tăng thêm khi sự kiện đang mở, chốt BXH ngày lúc 0h và BXH tổng lúc hết sự kiện, quà Top 10 vào Quà từ Admin.
  const [top, setTop] = useState<DcssTop | null>(null);
  const topLoad = useRef<() => void>(() => { /* chưa có máy chủ */ });
  useEffect(() => {
    if (!loadTop) return;
    let alive = true;
    const update = () => { if (document.visibilityState === 'visible') loadTop().then(t => { if (alive) setTop(t); }).catch(() => { /* lần sau thử lại */ }); };
    topLoad.current = update;
    update();
    const id = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => { alive = false; topLoad.current = () => {}; window.clearInterval(id); document.removeEventListener('visibilitychange', update); };
  }, [loadTop]);
  // Hết hạn sự kiện: tới giờ thì tự khoá nút chơi (không cần tải lại trang).
  const endsAt = top?.all.endsAt ?? DCSS_ENDS_AT;
  const [ended, setEnded] = useState(() => Date.now() >= endsAt);
  useEffect(() => {
    const left = endsAt - Date.now();
    setEnded(left <= 0);
    if (left <= 0 || left > 2 ** 31 - 1) return;
    const id = window.setTimeout(() => setEnded(true), left + 50);
    return () => window.clearTimeout(id);
  }, [endsAt]);
  // 10 dòng mỗi bảng: máy chủ trả tối đa Top 10, thiếu thì dòng trống "—"; bản dựng thử dùng BXH mẫu.
  const rankRows = (tab: 'day' | 'all'): DcssRankRow[] => {
    if (!loadTop) return DCSS_RANK_SAMPLE[tab].map(r => ({ name: r.name, pts: r.pts, mine: false }));
    const rows = top?.[tab].top ?? [];
    return Array.from({ length: 10 }, (_, n) => rows[n] ? { name: rows[n].name, pts: rows[n].points, mine: rows[n].mine } : { name: '—', pts: null, mine: false });
  };
  const rankMe = (tab: 'day' | 'all') => {
    if (!loadTop || !top) return null;
    const me = top[tab].me;
    const end = tab === 'all' && top.all.ended ? ' · BXH tổng đã chốt' : '';
    return `${me.rank ? `Hạng của bạn: #${me.rank.toLocaleString('vi-VN')}` : 'Bạn chưa có hạng'} · ${me.points.toLocaleString('vi-VN')} điểm${end}`;
  };
  const jpPot = loadJackpot ? jackpot?.pot ?? 0 : DCSS_SAMPLE.special;
  const jpLatest = loadJackpot ? jackpot?.feed.find(w => w.kind === 'special') : { name: DCSS_SAMPLE.wins.special.name, amount: DCSS_SAMPLE.wins.special.fc, mine: false };
  const jpMini = loadJackpot ? jackpot?.feed.find(w => w.kind === 'mini') : { name: DCSS_SAMPLE.wins.mini.name, amount: DCSS_SAMPLE.wins.mini.fc, mine: false };
  // busy: đang chờ máy chủ / đang diễn pha bóng (khoá nút chơi). run: pha bóng đang diễn — bóng ở điểm step của đường thủ môn → chain → khung thành, ms = thời gian chặng vừa bắt đầu.
  // hit: cú sút vừa trúng (sáng ô quà trên bảng lớn tới lượt sau). result: kết quả hiện trong bảng Kết quả.
  const [busy, setBusy] = useState(false);
  const [run, setRun] = useState<{ move: DcssMove; step: number; ms: number; goal: boolean } | null>(null);
  const [hit, setHit] = useState<DcssShot | null>(null);
  const [result, setResult] = useState<DcssResult | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(id => window.clearTimeout(id)), []);
  // Bảng chiến thuật (202612040004_fco_dcss_tactics.sql): Bảng chưa mở + Bảng đang mở dở, lượt đặc biệt, lượt nhân đôi còn lại, phiếu giảm giá, Thẻ Cơ Hội / Khí Vận, nhiệm vụ.
  const tactic = dcss?.board ?? null;
  const boardsHave = (dcss?.boards ?? 0) + (tactic ? 1 : 0);
  const special = dcss?.special ?? 0, x2Left = dcss?.x2 ?? 0, coupons = dcss?.coupons ?? [], missions = dcss?.missions ?? [];
  const cardsHave = { star: dcss?.cards?.chance ?? 0, heart: dcss?.cards?.luck ?? 0 };
  // coupon: % thẻ giảm giá người chơi chọn cho lần mua lượt kế tiếp (hết thẻ đó thì bỏ chọn).
  const [coupon, setCoupon] = useState<number | null>(null);
  const couponKey = coupons.join();
  useEffect(() => { if (coupon != null && !coupons.includes(coupon)) setCoupon(null); }, [coupon, couponKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // Hộp Bảng chiến thuật: tacFlip = đã lật 3 thẻ, tacGot = thẻ vừa chọn (giữ lại 3 thẻ để hiện tiếp sau khi máy chủ xoá Bảng).
  const [tacFlip, setTacFlip] = useState(false);
  const [tacGot, setTacGot] = useState<{ out: DcssTacticPick; cards: DcssTacticCardRef[]; index: number } | null>(null);
  const [tacBusy, setTacBusy] = useState(false);
  const openBoard = async () => {
    if (!onDraw || !onPick) { setPanel('soon'); return; }
    if (tacBusy) return;
    setTacGot(null);
    if (!tactic && (dcss?.boards ?? 0) < 1) { say('Bạn chưa có lượt chọn thẻ chiến thuật'); return; }
    if (!tactic && (dcss?.boards ?? 0) > 0) {
      setTacBusy(true);
      const st = await onDraw();
      setTacBusy(false);
      if (!st) return;
      setDcss(st); setTacFlip(false);
    }
    setPanel('board');
  };
  const pickBoard = async (index: number) => {
    if (!onPick || !tactic || tacBusy || !tacFlip) return;
    setTacBusy(true);
    const out = await onPick(index);
    setTacBusy(false);
    if (out) { setTacGot({ out, cards: tactic, index }); setDcss(out.state); }
  };
  // Chọn nhanh: thứ tự ưu tiên lưu theo máy; kết quả lần chọn nhanh gần nhất hiện ở hộp quickres.
  const [quickOrder, setQuickOrder] = useState<string[]>(dcssQuickLoad);
  const saveQuickOrder = (order: string[]) => { setQuickOrder(order); try { localStorage.setItem(DCSS_QUICK_KEY, JSON.stringify(order)); } catch { /* trình duyệt chặn bộ nhớ */ } setPanel(null); };
  const [quickOut, setQuickOut] = useState<{ out: DcssQuickResult; count: number } | null>(null);
  // Bản nháp của hộp cài đặt (giữ lại khi mở "Xem danh mục chiến thuật" rồi quay về); tacBack = hộp cần quay về khi đóng Danh sách chiến thuật.
  const [quickDraft, setQuickDraft] = useState<string[]>(quickOrder);
  const [tacBack, setTacBack] = useState<Panel | null>(null);
  const openQuickSettings = () => { if (!onQuick) { setPanel('soon'); return; } setQuickDraft(quickOrder); setPanel('quick'); };
  const runQuick = async (count: number) => {
    if (!onQuick) { setPanel('soon'); return; }
    if (tacBusy) return;
    if (boardsHave < 1) { setTacGot(null); say('Bạn chưa có lượt chọn thẻ chiến thuật'); return; }
    setTacBusy(true);
    const out = await onQuick(count, quickOrder.filter(Boolean));
    setTacBusy(false);
    if (!out) return;
    setDcss(out.state); setTacFlip(false); setTacGot(null); setQuickOut({ out, count }); setPanel('quickres');
  };
  // Vòng Quay Đặc Biệt (202612040006_fco_dcss_wheel.sql): tiến độ / lượt quay lấy từ máy chủ. Quay: máy chủ chọn ô trước, vòng quay xuôi chiều kim đồng hồ
  // ít nhất 5 vòng rồi dừng ở ô cuối cùng trúng; xong mới hiện bảng quà (nhiều lần quay thì bảng liệt kê đủ).
  const wheel: DcssWheelView = dcss?.wheel ?? { plays: 0, claimed: [], tickets: 0, spins: 0 };
  // TỰ CHỌN SIÊU SAO (202612040010_fco_dcss_draft.sql, cơ chế như Tuyển chọn Cờ tỷ phú): chọn đủ N cầu thủ (10 / 8 / 7 / 5 theo số lần đã chơi), tổng ≤ DCSS_DRAFT.cap (10.000M BP từ 202612040012),
  // 1 Huy Hiệu = 1 cầu thủ ngẫu nhiên tỷ lệ nghịch giá. Hộp Chọn cầu thủ / kết quả dùng chung với Cờ tỷ phú (src/CtpDraft.tsx), giao diện tím (is-dcss).
  const badges = dcss?.badges ?? 0, drafted = dcss?.draftOpened ?? 0, tcSize = dcssDraftSize(drafted);
  const [tcPicked, setTcPicked] = useState<number[]>([]);
  const [tcOpen, setTcOpen] = useState(false);
  const [tcWon, setTcWon] = useState<DcssDraftResult | null>(null);
  const [tcWonOpen, setTcWonOpen] = useState(false);
  const [tcBusy, setTcBusy] = useState(false);
  const tcCands = useMemo(() => tcOpen ? draftCandidates(DCSS_DRAFT) : [], [tcOpen]);
  const tcChosen = tcPicked.slice(0, tcSize).map(id => getPlayer({ playerId: id })).filter((p): p is NonNullable<typeof p> => !!p);
  const tcPrices = tcChosen.map(p => draftPrice(DCSS_DRAFT, p)), tcTotal = tcPrices.reduce((a, b) => a + b, 0), tcChances = ctpDraftChances(tcPrices).map(c => c * (1 - DCSS_DRAFT.featured.chance));
  const tcSlots = dcssTcSlots(tcSize);
  const runDraft = async () => {
    if (!onDraft) { setPanel('soon'); return; }
    if (tcChosen.length < tcSize) { setTcOpen(true); return; }
    if (tcTotal > DCSS_DRAFT.cap) { say(`Tổng giá trị vượt ${mBp(DCSS_DRAFT.cap)} BP — hãy đổi bớt cầu thủ đắt.`); return; }
    if (badges < 1) { say('Bạn chưa có Huy hiệu Nâng Cấp (đổi ở mốc 10.500 điểm).'); return; }
    if (tcBusy) return;
    setTcBusy(true);
    try {
      const out = await onDraft(tcChosen.map(p => p.id));
      if (out) { setDcss(out.state); setTcWon(out); setTcWonOpen(true); setTcPicked(l => l.slice(0, dcssDraftSize(drafted + 1))); }
    } finally { setTcBusy(false); }
  };
  const wheelReady = DCSS_WHEEL_RULES.goals.filter(g => wheel.plays >= g && !wheel.claimed.includes(g)).length;
  const [wheelRot, setWheelRot] = useState(0);
  const [wheelBusy, setWheelBusy] = useState(false);
  const [wheelMs, setWheelMs] = useState(0);
  const [wheelOut, setWheelOut] = useState<DcssWheelSpin | null>(null);
  const claimWheel = async (goal: number) => {
    if (!onWheelClaim) { setPanel('soon'); return; }
    if (wheelBusy) return;
    setWheelBusy(true);
    const st = await onWheelClaim(goal);
    setWheelBusy(false);
    if (st) setDcss(st);
  };
  const spinWheel = async (count: number) => {
    if (!onWheelSpin) { setPanel('soon'); return; }
    if (wheelBusy) return;
    setWheelBusy(true);
    const out = await onWheelSpin(count);
    if (!out) { setWheelBusy(false); return; }
    setDcss(out.state);
    const seg = 360 / DCSS_WHEEL.length, slot = out.spins[out.spins.length - 1].slot;
    const still = !fx || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const ms = still ? 0 : 4200;
    setWheelMs(ms);
    setWheelRot(r => { const base = r + (still ? 0 : 360 * 5); return base + (((-slot * seg - base) % 360) + 360) % 360; });
    timers.current.push(window.setTimeout(() => { setWheelOut(out); setPanel('wheelres'); setWheelBusy(false); }, ms + (still ? 0 : 350)));
  };
  const play = async (count: number, opts: { special?: boolean } = {}) => {
    if (!onPlay) { setPanel('soon'); return; }
    if (ended) { setPanel('ended'); return; }
    if (busy) return;
    setBusy(true);
    if (pending) { setBusy(false); setPanel('chance'); return; } // còn 2 bộ quà Thẻ Cơ Hội chưa chọn
    const chance = useItem.star && cardsHave.star > 0, luck = useItem.heart && cardsHave.heart > 0 && luckPick.length === 2 ? luckPick : null;
    const out = await onPlay(count, { ...(opts.special ? { special: true } : { coupon }), chance, luck });
    if (!out) { setBusy(false); return; }
    setDcss(out.state); setHit(null);
    if (out.jackpot) setJackpot(out.jackpot);
    topLoad.current();
    if (chance || luck) setUseItem({ star: false, heart: false }); // mỗi thẻ dùng cho 1 lần bấm
    if (out.pending) { setBusy(false); setPanel('chance'); return; }
    showPlay(out);
  };
  // Chọn bộ quà Thẻ Cơ Hội → diễn pha bóng + bảng Kết quả như một lần chơi thường.
  const choose = async (set: number) => {
    if (!onChoose || busy) return;
    setBusy(true);
    const out = await onChoose(set);
    if (!out) { setBusy(false); return; }
    setDcss(out.state); setHit(null); setPanel(null);
    if (out.jackpot) setJackpot(out.jackpot);
    topLoad.current();
    showPlay(out);
  };
  const showPlay = (out: DcssResult) => {
    // Nhiều lượt (10 / 50 / 100): diễn trên sân cú sút nhiều điểm nhất (trùng điểm thì cú đầu), bảng Kết quả liệt kê đủ các cú.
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
  const runWay = run ? dcssRunPath(run.move) : null;
  const runPath: (readonly [number, number])[] = runWay?.pts ?? [];
  const holder = run ? (run.step === 0 ? run.move.keeper : run.move.chain[run.step - 1]) : null;
  // Xu đang đón / giữ bóng (chặng k: bóng bay tới xu chain[k − 1]; chặng sút: xu người sút đứng yên ở chỗ đã đón) và độ dời của nó.
  const moverAt = run && run.step >= 1 ? Math.min(run.step, run.move.chain.length) - 1 : -1;
  const moverId = run && moverAt >= 0 ? run.move.chain[moverAt] : null;
  const moverOff = runWay && moverAt >= 0 ? runWay.offs[moverAt] : null;
  // Pha sút = chặng cuối (bóng rời chân người sút, bay vào gôn): người sút nhún + sáng, vòng chấn động dưới chân, bóng kéo vệt sáng theo hướng bay (--ang).
  const shooting = !!run && run.step === runPath.length - 1;
  const shooter = run ? run.move.chain[run.move.chain.length - 1] : null;
  const shotFrom = shooting ? runPath[runPath.length - 2] : null, shotTo = shooting ? runPath[runPath.length - 1] : null;
  const shotAng = shotFrom && shotTo ? Math.atan2(shotTo[1] - shotFrom[1], shotTo[0] - shotFrom[0]) * 180 / Math.PI : 0;
  const atSq = ([x, y]: readonly [number, number]) => ({ left: `${x / 19.2}%`, top: `${y / 6.31}%` });
  const firstDone = dcss?.firstDone ?? false;
  const [panel, setPanel] = useState<Panel | null>(null);
  const [notice, setNotice] = useState('');
  const say = (text: string) => { setNotice(text); setPanel('notice'); };
  // Quà mốc từ 100 điểm (202612040016_fco_dcss_milestones.sql): chọn 1 trong 3, mở thưởng mốc 750 / 1.500, đổi Shop. Chọn / đổi xong thì ô tự đổi trạng thái;
  // mở thưởng thì báo kết quả (trúng thẻ hay nhận lượt chọn quà) vì người chơi cần biết để chọn tiếp.
  const [msBusy, setMsBusy] = useState(false);
  // QUAY mốc 750 / 1.500 (người dùng 2026-12-04: "hai ô sẽ lần lượt sáng lên nhanh rồi chậm dần rồi ngẫu nhiên dừng lại 1 trong 2"): máy chủ chốt kết quả trước,
  // hai ô sáng luân phiên, mỗi nhịp dài hơn nhịp trước ×1,19 (từ 50 ms), dừng đúng ô máy chủ ra (0 = thẻ cầu thủ EL, 1 = lượt chọn quà) rồi mới báo kết quả.
  const [msLit, setMsLit] = useState<{ kind: 'mid' | 'end'; at: 0 | 1 } | null>(null);
  const gemLit = (kind: 'mid' | 'end', at: 0 | 1) => ({ lit: msLit?.kind === kind && msLit.at === at, dim: msLit?.kind === kind && msLit.at !== at });
  const ms = dcss?.ms ?? DCSS_MS_EMPTY;
  const runMs = async (act: DcssMsAction): Promise<DcssMsResult | null> => {
    if (!onMilestone) { setPanel('soon'); return null; }
    if (msBusy) return null;
    setMsBusy(true);
    try {
      const out = await onMilestone(act);
      if (!out) return null;
      if ('spin' in act) {
        const kind = act.spin, target: 0 | 1 = out.hit ? 0 : 1;
        const still = !fx || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (!still) await new Promise<void>(done => {
          let steps = 13 + Math.floor(Math.random() * 3);
          if ((steps - 1) % 2 !== target) steps++;
          let at = 0;
          for (let k = 0; k < steps; k++) { const lit = (k % 2) as 0 | 1; timers.current.push(window.setTimeout(() => setMsLit({ kind, at: lit }), at)); at += Math.round(50 * 1.19 ** k); }
          timers.current.push(window.setTimeout(done, at + 550));
        });
        setMsLit(null);
      }
      setDcss(out.state);
      if ('spin' in act) {
        const goal = act.spin === 'mid' ? DCSS_MS.mid : DCSS_MS.end, list = act.spin === 'mid' ? DCSS_MID_RANDOM : DCSS_END_RANDOM;
        const won = out.hit && out.reward ? list.find(r => 'player' in r && r.player === out.reward!.player) : undefined;
        say(out.hit ? `Chúc mừng! Mở thưởng mốc ${dcssPts(goal)} điểm trúng thẻ ${won && 'name' in won ? won.name : 'cầu thủ'} EL +${out.reward?.level ?? 1}. Thẻ đã vào kho.`
          : act.spin === 'mid' ? `Mở thưởng mốc ${dcssPts(goal)} điểm: nhận 1 lượt chọn quà. Hãy chọn 1 trong 3 phần quà ở ô "Chọn 1 trong 3" của mốc ${dcssPts(goal)}.`
          : `Mở thưởng mốc ${dcssPts(goal)} điểm: nhận 1 lượt chọn quà, dùng để đổi quà ở Shop quà tích lũy đặc biệt.`);
      }
      return out;
    } finally { setMsBusy(false); }
  };
  const midPct = Math.round(dcssMsChance(ms.midPity) * 100), endPct = Math.round(dcssMsChance(ms.endPity) * 100);
  // Hộp Chọn 1 trong 3: mốc đang mở (750 = lượt chọn quà mốc 750) và lựa chọn đang đánh dấu.
  const [msPickAt, setMsPickAt] = useState<number | null>(null);
  const [msSel, setMsSel] = useState<number | null>(null);
  const [msQuick, setMsQuick] = useState<number[]>([]); // Chọn nhanh: số lượt đặt cho từng phần quà
  const msLeft = (p: number) => p === DCSS_MS.mid ? ms.midTokens : Math.max(0, dcssMsHits(p, points) - (ms.picked[String(p)] ?? 0));
  const openMsPick = (p: number) => {
    if (msLeft(p) < 1) { say(p === DCSS_MS.mid ? 'Bạn chưa có lượt chọn quà ở mốc 750. Mở thưởng mốc 750 (nút QUAY) không trúng thẻ cầu thủ sẽ nhận 1 lượt chọn quà.'
      : `Mốc ${dcssPts(p)} điểm chưa có lượt chọn quà: mỗi vòng 1.500 điểm, khi điểm trong vòng đạt ${dcssPts(p)} bạn được chọn 1 lần.`); return; }
    setMsPickAt(p); setMsSel(null); setMsQuick([]); setPanel('mspick');
  };
  const confirmMsPick = async () => {
    if (msPickAt == null || msSel == null) return;
    const out = await runMs({ pick: [msPickAt, msSel] });
    if (out) setPanel(null);
  };
  const confirmMsQuick = async (choices: number[]) => {
    if (msPickAt == null || !choices.length) return;
    const out = await runMs({ picks: [msPickAt, choices] });
    if (out) setPanel(null);
  };
  useEffect(() => { if (panel === null) setTacBack(null); }, [panel]);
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
  const [boardTab, setBoardTab] = useState<'all' | 'day'>('day'); // tab của mục Bảng xếp hạng ở tầng 2 (khác ngăn kéo BXH của tầng 1); người dùng 2026-12-04: luôn hiện BXH ngày trước
  // Có dùng Thẻ Cơ Hội (ngôi sao) / Khí Vận (trái tim) cho lần bấm chơi kế tiếp (202612040007_fco_dcss_cards.sql). Khí Vận: chọn Có thì mở hộp chọn 2 xu (luckPick).
  const [useItem, setUseItem] = useState({ star: false, heart: false });
  const [luckPick, setLuckPick] = useState<string[]>([]);
  const [luckDraft, setLuckDraft] = useState<string[]>([]);
  const pickItem = (id: 'star' | 'heart', v: boolean) => {
    if (v && cardsHave[id] < 1) { say(`Bạn chưa có ${id === 'star' ? 'Thẻ Cơ Hội' : 'Thẻ Khí Vận'}`); return; }
    if (id === 'heart' && v) { setLuckDraft(luckPick); setPanel('luck'); return; }
    setUseItem(s => ({ ...s, [id]: v }));
  };
  useEffect(() => { if (cardsHave.star < 1 || cardsHave.heart < 1) setUseItem(s => ({ star: s.star && cardsHave.star > 0, heart: s.heart && cardsHave.heart > 0 })); }, [cardsHave.star, cardsHave.heart]);
  // 2 bộ quà Thẻ Cơ Hội đang chờ chọn (máy chủ giữ): mở trang mà còn bộ chờ thì tự mở hộp chọn.
  const pending = dcss?.pending ?? null;
  const pendingKey = pending ? JSON.stringify(pending.pts) + pending.count : '';
  useEffect(() => { if (pendingKey) setPanel(p => p ?? 'chance'); }, [pendingKey]);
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
  // Thanh tích lũy Bảng Chiến Thuật theo luật 30 / 70 / 100 rồi mỗi 100 điểm (dcssTacticProgress).
  const tac = dcssTacticProgress(points), tacHave = points - tac.from, tacNeed = tac.goal - tac.from;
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
      <div className={`dcss-canvas${layer.id === 'pitch' && run?.goal ? ' is-shake' : ''}`}>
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
            <button type="button" role="tab" aria-selected={boardTab === 'day'} className={boardTab === 'day' ? 'is-on' : ''} onClick={() => setBoardTab('day')}><span>BXH ngày {dcssToday()}<i aria-hidden="true"/></span></button>
          </div>
          {rankMe(boardTab) && <p className="dcss-lb-me">{rankMe(boardTab)}</p>}
        </section>}
        {/* Top 3 dưới 2 tab (theo ảnh mẫu 2026-12-03): hạng 1 khung lớn ở trên, hạng 2 / 3 hai khung nhỏ bên dưới. Thứ tự vẽ: khung → nhãn + thẻ quà → huy hiệu → mũi tên → bảng tên (bảng tên đè lên đáy huy hiệu, che gần hết mũi tên).
            Tên + điểm theo tab đang chọn (máy chủ, bản dựng thử là BXH mẫu); ô quà theo dcssRankGifts (cả hai tab: 4 quà mỗi hạng). */}
        {layer.id === 'lane' && <div className="dcss-top" role="list" aria-label="Top 3" style={{ '--top-panel': `url(${A('rank-panel.webp')})`, '--top-plate': `url(${A('rank-plate.webp')})` } as CSSProperties}>
          {DCSS_TOP.map((t, i) => { const r = rankRows(boardTab)[i]; const pts = rankPts(r); const gifts = dcssRankGifts(boardTab, t.rank); const at = (n: number) => (DCSS_TOP_SLOTS - gifts.length) / 2 + n; return <div key={t.rank} className="dcss-top-row" role="listitem" aria-label={`Hạng ${t.rank}: ${r.name}, ${pts} điểm`}>
            <i className="dcss-top-panel" aria-hidden="true" style={uBox(t.panel)}/>
            {gifts.map((_, n) => <b key={n} className="dcss-top-tag" style={uBox([t.tag[0] - t.tag[2] / 2 + at(n) * t.pitch, t.tag[1], t.tag[2], t.tag[3]], { '--tf': t.tag[4] } as CSSProperties)}><span>Quà {n + 1}</span></b>)}
            {gifts.map((g, n) => { const box = uBox([t.card[0] + at(n) * t.pitch, t.card[1], t.card[2], t.card[3]]); return g ? <DcssRw key={n} reward={g} style={box}/> : <i key={n} className="dcss-top-card" title={`Quà ${n + 1} · chưa có`} style={box}/>; })}
            <img className="dcss-top-medal" src={A(`rank-medal-${t.rank}.webp`)} alt={`Hạng ${t.rank}`} style={uBox(t.medal)} draggable={false} loading="lazy" decoding="async"/>
            <img className="dcss-top-arrow" src={A('rank-arrow.webp')} alt="" style={uBox(t.arrow)} draggable={false} loading="lazy" decoding="async"/>
            <p className={`dcss-top-plate${r.mine ? ' is-me' : ''}`} style={uBox(t.plate, { '--tf': t.font } as CSSProperties)}><b>{r.name}</b><span>{pts}</span></p>
          </div>; })}
        </div>}
        {/* Danh sách hạng 4 trở xuống (theo ảnh mẫu 2026-12-03, khớp 1:1 với mẫu Top 3): khung tím rank-panel.webp ở cỡ gốc 1126 × 483 tại (398, 966) của tầng 2, bên trong là các hàng xanh đen cao 130 px (thấy 3 hàng, còn lại cuộn):
            số hạng #n chữ kem, bảng tên như hạng 1, 6 quà (thẻ + nhãn QUÀ n bên dưới, chia đều). Thanh cuộn tím nằm ngoài mép phải khung. Tên + điểm từ máy chủ (bản dựng thử là BXH mẫu); quà theo dcssRankGifts. */}
        {layer.id === 'lane' && <div className="dcss-rl" style={uBox([398, 966, 1126, 483], { '--top-panel': `url(${A('rank-panel.webp')})`, '--top-plate': `url(${A('rank-plate.webp')})` } as CSSProperties)}>
          <ol className="dcss-rl-list" ref={listRef} onScroll={syncListBar} tabIndex={0} aria-label="Bảng xếp hạng từ hạng 4">
            {rankRows(boardTab).slice(DCSS_TOP.length).map((r, n) => { const gifts = dcssRankGifts(boardTab, n + DCSS_TOP.length + 1); return <li key={n}>
              <b className="dcss-rl-no">#{n + DCSS_TOP.length + 1}</b>
              <p className={`dcss-top-plate${r.mine ? ' is-me' : ''}`}><b>{r.name}</b><span>{rankPts(r)}</span></p>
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
            <p>Số vòng đã hoàn thành: {Math.floor(points / DCSS_MS.round).toLocaleString('vi-VN')}<br/>Số điểm cần để hoàn thành vòng tiếp theo: {roundLeft.toLocaleString('vi-VN')}</p>
          </div>
        </section>}
        {/* Các mốc quà tích lũy trong khung pha lê (tầng 4, theo 5 ảnh mẫu 2026-12-03): 5 mốc nhanh 1 / 10 / 25 / 50 / 75 điểm trong khung tím bo tròn, 18 mốc "chọn 1 trong 3" xếp 3 cột,
            khung MỐC 750 (quay 1% / 99%, nhận ngẫu nhiên 1 trong 3 + chọn 1 trong 3) chen giữa mốc 700 và 800, cuối cùng là khung QUÀ ĐẶC BIỆT MỐC 1.500 ĐIỂM (khung pha lê nhỏ lồng bên trong).
            CHỈ LÀ GIAO DIỆN: quà lấy từ Excel quà mốc (src/dcss-milestones.ts, 2026-12-04) nhưng chưa có máy chủ phát quà, các số đếm là SỐ MẪU (DCSS_SAMPLE), nút QUAY / HƯỚNG DẪN mở bảng "Chưa mở" / "Hướng dẫn". Khoảng cách 750 → 800 và 1.350 → 1.500: mẫu không chụp tới, tự đặt; đáy hai khung (vát góc) đo từ ảnh mẫu Shop gửi sau. */}
        {layer.id === 'violet' && <div className="dcss-mz">
          <DcssFrame id="dcss-fo" g={DCSS_FRAME_OUT} tones={DCSS_TONES_OUT}/>
          <ul className="dcss-mz-quick" style={uBox([294, 473, 1353, 250])} aria-label="Mốc 1 đến 75 điểm">
            {/* 5 mốc nhanh máy chủ TỰ NHẬN (202612040009_fco_dcss_quick_ms_auto.sql): mốc 10–75 mỗi vòng 1.500 điểm, mốc 1 một lần khi đã có lượt trả FC → đánh dấu "Đã nhận". */}
            {DCSS_MS_QUICK.map(([p, x]) => { const got = p === 1 ? (dcss?.wheel?.plays ?? 0) > 0 && points >= 1 : points % DCSS_MS.round >= p; /* cách 1 (người dùng chốt 2026-12-04): nhãn theo vòng 1.500 điểm đang chạy, sang vòng mới thì mốc chưa tới lại trống */ return <li key={p} className={got ? 'is-got' : undefined} style={{ left: u(x - 294) }}>
              <span className="dcss-mz-pair" style={uBox([-81, 26, 162, 130])}>{dcssRws(DCSS_MS_QUICK_REWARDS[p])}</span>
              {got && <em className="dcss-mz-got" style={uBox([-60, 70, 120, 40])}>Đã nhận</em>}
              <p className="dcss-sk is-green dcss-mz-tag" style={uBox([-84, 173, 168, p === 1 ? 62 : 50])}><span><b>{p} điểm</b>{p === 1 && <small>Nhận 1 lần duy nhất<br/>với lượt quay trả phí</small>}</span></p>
            </li>; })}
          </ul>
          {/* 18 mốc "chọn 1 trong 3" (202612040016): mỗi lần tổng điểm chạm mốc (mỗi vòng 1.500 điểm) được 1 lượt chọn ở mốc đó; còn lượt thì 3 lựa chọn thành nút bấm nhận. */}
          {DCSS_MS_ROWS.map(row => row.pts.map((p, c) => { const left = Math.max(0, dcssMsHits(p, points) - (ms.picked[String(p)] ?? 0)), done = left === 0 && points % DCSS_MS.round >= p;
            return <article key={p} className={`dcss-mz-pick${left > 0 ? ' is-ready' : done ? ' is-got' : ''}`} style={{ left: u(DCSS_MS_COLS[c]), top: u(row.y) }} aria-label={`Mốc ${dcssPts(p)} điểm, chọn 1 trong 3${left > 0 ? ` — còn ${left} lượt chọn` : done ? ' — đã nhận' : ''}`}>
            <div className="dcss-mz-opts" style={uBox([-196.5, 0, 393, 100])}>{DCSS_MS_PICK_REWARDS[p].map((opt, o) => <DcssMsOpt key={o} opt={opt} ready={left > 0}/>)}</div>
            {done && <em className="dcss-mz-got" style={uBox([-60, 30, 120, 40])}>Đã nhận</em>}
            <button type="button" className={`dcss-sk is-violet dcss-mz-plate${left > 0 ? ' is-ready' : ''}`} style={uBox([-171.5, 133, 343, 57], { '--sk': '16deg' } as CSSProperties)} onClick={() => openMsPick(p)}><span><b>{dcssPts(p)} điểm (chọn 1 trong 3)</b><small>Số lần có thể chọn quà: {left}</small></span></button>
          </article>; }))}
          <section className="dcss-sp is-mid" style={uBox([349, 1778, 1207, 565])} aria-label="Mốc 750 · quà đặc biệt giữa chặng">
            <i className="dcss-sp-bg" aria-hidden="true"/>
            <h3 className="dcss-sk is-green dcss-sp-title" style={uBox([423.5, -29, 401, 94], { '--sk': '17deg' } as CSSProperties)}><span>Mốc 750<br/>Quà đặc biệt giữa chặng</span></h3>
            <button type="button" className="dcss-sk is-green dcss-sp-guide" style={uBox([834.5, 3, 135, 42])} onClick={() => setPanel('mid')}><span>Hướng dẫn</span></button>
            <p className="dcss-sp-count" style={uBox([409, 75, 194, 45])}><span>Số lượt quay hiện có: {Math.max(0, dcssMsHits(DCSS_MS.mid, points) - ms.midUsed)}</span></p>
            <p className="dcss-sp-count" style={uBox([626, 75, 195, 45])}><span>Số lượt đã quay: {ms.midUsed}</span></p>
            <DcssGem x={520} y={212} s={134} r={22} rate={midPct} labelY={-66} font={17} {...gemLit('mid', 0)}><DcssTicket goal={750} kind="random" size={64}/></DcssGem>
            <DcssGem x={707} y={212} s={134} r={22} rate={100 - midPct} labelY={-66} font={17} {...gemLit('mid', 1)}><DcssTicket goal={750} kind="pick" size={64}/></DcssGem>
            <button type="button" className="dcss-sk is-pink dcss-sp-spin" style={uBox([525.5, 306, 168, 51], { '--fs': 28 } as CSSProperties)} disabled={msBusy} onClick={() => void runMs({ spin: 'mid' })}><span>Quay</span></button>
            <i className="dcss-sp-line" aria-hidden="true" style={uBox([157, 370, 914, 4])}/>
            <i className="dcss-sp-line" aria-hidden="true" style={uBox([612, 394, 3, 103])}/>
            <h4 style={{ left: u(380), top: u(380) }}>Nhận ngẫu nhiên 1 trong 3</h4>
            {DCSS_MID_RANDOM.map((r, i) => <DcssRw key={i} reward={r} style={uBox([209 + i * 123, 400, 96, 99])}/>)}
            {DCSS_MID_RANDOM.map((r, i) => <span key={i} className="dcss-sk is-green dcss-mz-gift" style={uBox([207 + i * 123, 501, 100, 33], { '--fs': 11, '--bw': 2 } as CSSProperties)}><span>{dcssRewardName(r)}</span></span>)}
            <h4 style={{ left: u(844), top: u(374) }}>Chọn 1 trong 3</h4>
            <div className="dcss-mz-opts" style={uBox([658, 394, 373, 95], { '--gap': 2 } as CSSProperties)}>{DCSS_MID_PICK.map((opt, o) => <DcssMsOpt key={o} opt={opt} ready={ms.midTokens > 0} style={{ '--lap': 0 } as CSSProperties}/>)}</div>
            <button type="button" className={`dcss-sk is-violet dcss-mz-plate${ms.midTokens > 0 ? ' is-ready' : ''}`} style={uBox([678, 497, 334, 38], { '--fs': 14 } as CSSProperties)} onClick={() => openMsPick(DCSS_MS.mid)}><span><small>Số lần có thể chọn quà: {ms.midTokens}</small></span></button>
          </section>
          <section className="dcss-sp is-end" style={uBox([DCSS_FRAME_END.x, DCSS_FRAME_END.y, DCSS_FRAME_END.w, DCSS_FRAME_END.h])} aria-label="Quà đặc biệt mốc 1.500 điểm">
            <DcssFrame id="dcss-fe" g={{ ...DCSS_FRAME_END, x: 0, y: 0 }} tones={DCSS_TONES_END}/>
            <h3 className="dcss-sk is-violet dcss-sp-title" style={uBox([533.5, 53, 578, 95], { '--sk': '15deg', '--fs': 33 } as CSSProperties)}><span>Quà đặc biệt mốc 1.500 điểm</span></h3>
            <button type="button" className="dcss-sk is-green dcss-sp-guide" style={uBox([1147.5, 86, 137, 42])} onClick={() => setPanel('end')}><span>Hướng dẫn</span></button>
            <p className="dcss-sp-count" style={uBox([533, 176, 269, 62], { '--fs': 17 } as CSSProperties)}><span>Số lượt quay hiện có: {Math.max(0, dcssMsHits(DCSS_MS.end, points) - ms.endUsed)}</span></p>
            <p className="dcss-sp-count" style={uBox([840, 176, 269, 62], { '--fs': 17 } as CSSProperties)}><span>Số lượt đã quay: {ms.endUsed}</span></p>
            <DcssGem x={657} y={406} s={235} r={40} rate={endPct} labelY={-117} font={20} {...gemLit('end', 0)}/>
            <DcssGem x={983} y={406} s={235} r={40} rate={100 - endPct} labelY={-117} font={20} {...gemLit('end', 1)}><DcssTicket goal={1500} kind="pick" size={112}/></DcssGem>
            {/* 2026-12-04 người dùng bảo phóng to thẻ cầu thủ: thẻ 72 → 96 px nền (cách nhau 86, chồng mép nhau 10), nhãn tên 64 → 76 cho cùng nhịp. */}
            {DCSS_END_RANDOM.map((r, i) => <DcssRw key={i} reward={r} style={uBox([480 + i * 86, 328, 96, 110])}/>)}
            {DCSS_END_RANDOM.map((r, i) => <span key={i} className="dcss-sk is-green dcss-mz-gift" style={uBox([490 + i * 86, 451, 76, 55], { '--sk': '7deg', '--fs': 11, '--sx': 1, '--bw': 2 } as CSSProperties)}><span>{dcssRewardName(r)}</span></span>)}
            <p className="dcss-sp-count" style={uBox([581, 516, 153, 35], { '--fs': 15 } as CSSProperties)}><span>Nhận 1 trong 4</span></p>
            <button type="button" className="dcss-sk is-pink dcss-sp-spin" style={uBox([713, 559, 218, 66], { '--fs': 44 } as CSSProperties)} disabled={msBusy} onClick={() => void runMs({ spin: 'end' })}><span>Quay</span></button>
            {/* Shop quà tích lũy đặc biệt (cùng khung, dưới nút QUAY; khoảng cách QUAY → tiêu đề shop mẫu không chụp tới, tự đặt 75): tiêu đề, 2 ô đếm, lưới 4 × 4 ô 331 × 130 (cách 47 / 44).
                Mỗi ô: các món quà của ô (src/dcss-milestones.ts) xếp chồng (ô đặc biệt có khiên khoá), 3 dòng điều kiện, thanh "ĐÃ ĐỔI n" + nút "ĐỔI VỚI 1 LƯỢT CHỌN QUÀ" (mở bảng Chưa mở). "Cần thêm" = mốc − (điểm hiện tại chia dư cho mốc). */}
            <h3 className="dcss-sk is-violet dcss-sp-title" style={uBox([540.5, 700, 581, 95], { '--sk': '15deg', '--fs': 33 } as CSSProperties)}><span>Shop quà tích lũy đặc biệt</span></h3>
            <p className="dcss-sp-count" style={uBox([470, 816, 345, 66], { '--fs': 21 } as CSSProperties)}><span>Số lượt chọn quà: {ms.shopTokens}</span></p>
            <p className="dcss-sp-count" style={uBox([847, 816, 345, 66], { '--fs': 21 } as CSSProperties)}><span>Tổng điểm hiện tại: {dcssPts(points)} điểm</span></p>
            <ul className="dcss-shop" style={uBox([99, 920, 1465, 652])}>
              {DCSS_SHOP_REWARDS.map(({ goal, rewards }, i) => { const done = ms.shop[String(i)] ?? 0, can = Math.floor(points / goal) - done > 0;
                return <li key={i} className={can ? 'is-ready' : undefined}>
                <span className="dcss-shop-gifts" style={{ '--lap': rewards.length > 3 ? -13 : -9.5 } as CSSProperties}>{dcssRws(rewards)}{i > 3 && !can && <DcssLock/>}</span>
                <p>{i > 3 ? <>Quà đặc biệt có thể chọn<br/>sau mỗi {dcssPts(goal)} điểm</> : <>Quà có thể chọn sau mỗi<br/>{dcssPts(goal)} điểm</>}<br/>Cần thêm {dcssPts(goal - points % goal)} điểm</p>
                <div className="dcss-sk is-green dcss-shop-bar"><span><em>Đã đổi<b>{done}</b></em><button type="button" disabled={msBusy || !can} title={can ? undefined : `Cần thêm ${dcssPts(goal - points % goal)} điểm`} onClick={() => void runMs({ shop: i })}>Đổi với 1 lượt<br/>chọn quà</button></span></div>
              </li>; })}
            </ul>
          </section>
        </div>}
        {/* Mục TUYỂN CHỌN (tầng 5, theo 2 ảnh mẫu 2026-12-03): tiêu đề = ảnh tc-title.webp tách khỏi nền mẫu, dòng mô tả + nút CHI TIẾT, 2 ô đếm giữa, 2 ô tổng giá trị hai bên ngôi sao,
            hàng 11 ô (nhãn tỷ lệ hình lục giác + khung ô "+" = ảnh tc-slot.webp cắt từ mẫu; ô giữa lớn để trống — mẫu đặt thẻ cầu thủ ở đó), nút TUYỂN CHỌN nghiêng 2°.
            CHỈ LÀ GIAO DIỆN: số liệu là SỐ MẪU (DCSS_SAMPLE.badges / tcPlays / tcPicked / tcAllow, tỷ lệ 0% – 10% chép theo mẫu), bấm ô / nút mở bảng "Chưa mở"; chờ luật chơi. */}
        {layer.id === 'star' && <section className="dcss-tc" aria-label="Tuyển chọn">
          <h2 style={uBox([667, 2, 588, 125])}><img src={A('tc-title.webp')} alt="Tuyển chọn" draggable={false} loading="lazy" decoding="async"/></h2>
          <p className="dcss-tc-sub" style={uBox([110, 174, 1700, 70])}>Đạt huy hiệu Nâng Cấp để chọn cầu thủ yêu thích theo giá trị, chơi càng nhiều lượt thì càng ít cầu thủ cần chọn nhưng tỷ lệ trúng cầu thủ ngon lại<br/>càng cao! <button type="button" onClick={() => setPanel('tcguide')}>Chi tiết</button></p>
          <p className="dcss-tc-box" style={uBox([784, 267, 350, 64])}>Huy hiệu đang có: {dcssPts(badges)}</p>
          <p className="dcss-tc-box" style={uBox([784, 337, 350, 64])}>Số lần đã chơi: {dcssPts(drafted)}</p>
          <p className={`dcss-tc-box is-sum${tcTotal > DCSS_DRAFT.cap ? ' is-over' : ''}`} style={uBox([145, 407, 489, 65])}><span>Tổng giá trị cầu thủ đã chọn: <b>{mBp(tcTotal)} BP</b></span></p>
          <p className="dcss-tc-box is-sum" style={uBox([1285, 407, 489, 65])}><span>Tổng giá trị cầu thủ cho phép: <b>{mBp(DCSS_DRAFT.cap)} BP</b></span></p>
          {/* 11 vị trí của mẫu: ô giữa (5) lớn = thẻ vừa tuyển chọn được; lượt này cần N người thì dùng N ô gần giữa nhất (trái nhiều hơn khi N lẻ), ô thừa ẩn. */}
          <ol className="dcss-tc-slots">
            {DCSS_TC_SLOTS.map((x, i) => { const k = tcSlots.indexOf(i), pl = k >= 0 ? tcChosen[k] : undefined;
              if (i !== 5 && k < 0) return null;
              return <li key={x} style={{ left: u(x) }}>
                {/* Ô giữa: G. Bale ML (thẻ 4684) — ảnh người dùng gửi 2026-12-04 ("cầu thủ ở chính giữa hệ thống tự chọn này là G.Bale ML"), cắt sát viền thẻ. */}
                {i === 5 ? <><b className="dcss-tc-rate"><span>{draftPct(DCSS_DRAFT.featured.chance)}</span></b>
                  <img className="dcss-tc-main is-bale" src={A('tc-bale-ml-v2.webp')} alt={`G. Bale ML +${DCSS_DRAFT.featured.level} — luôn có, tỷ lệ ${draftPct(DCSS_DRAFT.featured.chance)}`} draggable={false} decoding="async"/>
                  <span className="dcss-tc-sparks" aria-hidden="true">{DCSS_TC_SPARKS.map((s, j) => <i key={j} style={s}/>)}</span></>
                : <><b className="dcss-tc-rate"><span>{pl ? draftPct(tcChances[k]) : '0%'}</span></b>
                  <button type="button" className={`dcss-tc-slot${pl ? ' is-full' : ''}`} aria-label={pl ? `${pl.name} — đổi cầu thủ` : `Chọn cầu thủ ô ${k + 1}`} onClick={() => onDraft ? setTcOpen(true) : setPanel('soon')}>
                    {pl && renderCard ? <Scaled fit="height">{renderCard(draftCard(DCSS_DRAFT, pl))}</Scaled> : <img src={A('tc-slot.webp')} alt="" draggable={false} loading="lazy" decoding="async"/>}</button></>}
              </li>; })}
          </ol>
          <button type="button" className="dcss-sk is-green dcss-tc-go" style={uBox([814, 1273, 295, 85], { '--sk': '22deg', '--fs': 31 } as CSSProperties)} disabled={tcBusy} onClick={() => void runDraft()}><span>Tuyển chọn</span></button>
          {tcOpen && <DraftPicker cfg={DCSS_DRAFT} candidates={tcCands} size={tcSize} picked={tcPicked} setPicked={setTcPicked} renderCard={renderCard} theme="is-dcss" onClose={() => setTcOpen(false)}/>}
          {tcWon && tcWon.chances.length > 0 && tcWonOpen && <DraftWon won={tcWon} cfg={DCSS_DRAFT} renderCard={renderCard} theme="is-dcss" onClose={() => setTcWonOpen(false)}/>}
        </section>}
        {layer.id === 'pitch' && <img className="dcss-table" src={A('table.webp')} alt="" style={dcssPx(0, 389)} draggable={false} decoding="async"/>}
        {/* Bảng lớn ngay dưới thanh trên đầu, 1130 × 371 px nền, 465 → 1595 (canh giữa là 395; người dùng bảo dịch trái 30 rồi phải 100 px). Theo ảnh mẫu người dùng gửi (2026-12-03): khung = ảnh board.webp, lòng bảng (40 → 1090 × 30 → 341)
            phủ lên phần màn hình MATCH LIVE của ảnh: trái là sân xanh với 8 hàng đĩa (ảnh disc-*.webp) + khung neon (pill-*.webp) chứa 6 ô quà theo mốc điểm — ô quà còn TRỐNG chờ gói cầu thủ; phải là ô ăn mừng (ảnh cầu thủ vừa sút vào — DCSS_SCORERS — + tên). */}
        {layer.id === 'pitch' && <div className="dcss-board" style={dcssPx(465, 0)}>
          <img className="dcss-board-frame" src={A('board.webp')} alt="" draggable={false} decoding="async"/>
          <div className="dcss-board-screen">
            <div className="dcss-rows">
              {DCSS_DISCS.map(d => <div key={d.id} className={`dcss-rowline${hit?.disc === d.id ? ' is-hit' : ''}${useItem.heart && luckPick.includes(d.id) ? ' is-off' : ''}`}>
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
        {/* Lúc diễn pha bóng (.is-run): 8 cầu thủ trên xu + luồng sáng ẩn đi, các xu đung đưa qua lại; xu đón bóng trượt ra (translate, thời gian = chặng bóng --md) rồi về chỗ; tới cú sút thì người sút hiện lên đúng chỗ xu của mình. Thủ môn vẫn đứng. */}
        {layer.id === 'pitch' && <div className={`dcss-squad${run ? ' is-run' : ''}`} style={dcssPx(0, 389)} aria-hidden="true">
          {DCSS_SQUAD.map((m, n) => m.disc && <img key={m.id} className={`dcss-sq-disc${moverId === m.id ? ' is-ball' : ''}`} src={A(`disc-${m.disc}.webp`)} alt="" draggable={false} data-n={n % 4}
            style={{ ...sqBox(m.dx - SQ_DISC.w / 2, m.dy - SQ_DISC.h / 2, SQ_DISC.w, SQ_DISC.h), translate: sqShift(moverId === m.id ? moverOff : null), '--md': `${moverId === m.id && !shooting && run ? Math.max(run.ms, 300) : 520}ms` } as CSSProperties}/>)}
          {DCSS_SQUAD.map(m => m.disc && <img key={m.id} className={`dcss-sq-beam${run ? ' is-off' : ''}`} src={A('beam.webp')} alt="" draggable={false} style={sqBox(m.dx - SQ_BEAM.ox, m.dy - SQ_BEAM.oy, SQ_BEAM.w, SQ_BEAM.h)}/>)}
          {DCSS_SQUAD.map((m, n) => { const kick = shooting && shooter === m.id; return <img key={m.id} className={`dcss-sq-man${holder === m.id ? ' is-ball' : ''}${run && m.disc && !kick ? ' is-off' : ''}${kick ? ' is-kick' : ''}`} src={A(m.file)} alt="" draggable={false} decoding="async"
            style={{ ...sqBox(m.x, m.y, m.w, m.h), translate: sqShift(kick ? moverOff : null) } as CSSProperties} data-n={n % 3}/>; })}
          {/* Pha bóng (2026-12-04): bóng chạy thẳng giữa các điểm (transition left / top), lớp b bên trong nảy vòng cung + xoay mỗi chặng (key theo chặng để chạy lại); tới lưới thì hiện GOAL. */}
          {shooting && shotFrom && <i className="dcss-kick" style={atSq(shotFrom)}/>}
          {run && <i className={`dcss-ball${shooting && !run.goal ? ' is-shot' : ''}${run.goal ? ' is-in' : ''}`} style={{ ...atSq(runPath[run.step]), '--bd': `${run.ms}ms`, '--hop': shooting ? 16 : 48, '--ang': `${shotAng}deg` } as CSSProperties}><b key={run.step}><DcssBallSvg/></b></i>}
          {/* Chạm lưới: chớp sáng, lưới phồng ra (lưới đan chéo), 2 vòng sóng, 14 tia lửa; cùng lúc cả sân rung (.dcss-canvas.is-shake). */}
          {run?.goal && <span className={`dcss-net is-${run.move.goal}`} style={atSq(DCSS_GOAL_AT[run.move.goal])}><i className="dcss-net-mesh"/><i className="dcss-net-ring"/><i className="dcss-net-ring is-late"/>
            {DCSS_SPARKS.map(([ang, dist], k) => <b key={k} style={{ '--a': `${ang}deg`, '--d': dist } as CSSProperties}/>)}</span>}
          {run?.goal && <p className="dcss-goalflash" style={{ left: `${DCSS_FLASH_AT[run.move.goal][0] / 19.2}%`, top: `${DCSS_FLASH_AT[run.move.goal][1] / 6.31}%` }}>Goal!</p>}
        </div>}
        {/* Logo sự kiện (ảnh logo.webp người dùng gửi, 2026-12-03) bên trái bảng lớn: 455 px nền (6 → 461, to lên 30% theo người dùng), nằm sát mép trái bảng (cách ~4 px); người dùng bảo đưa lên sát thanh trên đầu: cách thanh 6 px = đúng biên độ bồng bềnh nên lúc nhô cao nhất vừa chạm thanh. */}
        {layer.id === 'pitch' && <img className="dcss-logo" src={A('logo.webp')} alt={`${DCSS_NAME.join(' ')} · ${DCSS_DATES}`} style={dcssPx(6, 6)} draggable={false} decoding="async"/>}
        {/* Cụm giải thưởng bên phải bảng lớn (2026-12-03): 2 ô giải (khung = ảnh prize-frame.webp người dùng gửi, qua biến --prize-bg) + 2 dòng chúc mừng tự vẽ CSS, hệ số 0,72 (--u-side: thu 30%, to 10%, thu 15%, to 10%); 1627 → 1879 px nền (người dùng bảo dịch phải 10 px ba lần), tỉ lệ các ô theo ảnh mẫu người dùng gửi. Chưa bấm được — chờ luật chơi. */}
        {layer.id === 'pitch' && <aside className="dcss-side" style={dcssPx(1627, 46, { '--prize-bg': `url(${A('prize-frame.webp')})`, '--win-jp-bg': `url(${A('win-jp.webp')})`, '--win-mini-bg': `url(${A('win-mini.webp')})` } as CSSProperties)} aria-label="Giải thưởng">
          {/* Quỹ Jackpot FC chung (202612040017_fco_dcss_jackpot.sql): Giải đặc biệt = cả quỹ, Giải mini đặc biệt = 1/10 quỹ — số chạy như Cờ tỷ phú. */}
          <div className="dcss-prize is-special" title={`Giải đặc biệt · cả quỹ Jackpot FC chung, nổ từ ${money(DCSS_JP.jackpotMin)} FC`}><small>Giải đặc biệt</small><b><RollingNumber memo="dcss-pot" value={jpPot} warm={JACKPOT_WARM}/> FC</b></div>
          <div className="dcss-prize is-mini" title="Giải mini đặc biệt · 1/10 quỹ Jackpot FC chung"><small>Giải mini đặc biệt</small><b><RollingNumber memo="dcss-mini" value={miniPrize({ pot: jpPot })} warm={JACKPOT_WARM / 10}/> FC</b></div>
          {/* Hai dòng chúc mừng (người dùng chốt 2026-12-03): thanh XANH (win-jp.webp) = người vừa trúng Giải đặc biệt, thanh TÍM (win-mini.webp) = người vừa trúng Giải mini đặc biệt. */}
          {/* Tin trúng mới nhất từ bảng tin Jackpot chung (cả Cờ tỷ phú / VQTG / bot), như Cờ tỷ phú. */}
          <p className="dcss-win is-jp" aria-live="polite">{jpLatest ? <>Chúc mừng <b>{jpLatest.mine ? 'Bạn' : jpLatest.name}</b><br/>đã nhận <b>{dcssFc(jpLatest.amount)}</b></> : <>Giải đặc biệt<br/>chưa có HLV trúng</>}</p>
          <p className="dcss-win is-mini" aria-live="polite">{jpMini ? <>Chúc mừng <b>{jpMini.mine ? 'Bạn' : jpMini.name}</b><br/>đã nhận <b>{dcssFc(jpMini.amount)}</b></> : <>Giải mini đặc biệt<br/>chưa có HLV trúng</>}</p>
        </aside>}
        {/* Khung Góc chiến thuật (2026-12-03), góc dưới trái màn đầu, đè lên bàn sân: theo ảnh mẫu người dùng gửi (320 × ~675 px nền; 2 ảnh thẻ + nút xám là ảnh người dùng gửi, khung vẽ CSS); neo theo đáy (hàng 944).
            Điểm / số thẻ là SỐ MẪU (DCSS_SAMPLE); mọi nút mới mở hộp "Chưa mở" — chờ luật chơi + máy chủ. */}
        {layer.id === 'pitch' && <div className="dcss-tac" style={{ left: `${20 / 19.2}%`, bottom: `${136 / 10.8}%`, '--tac-btn-bg': `url(${A('btn-grey.webp')})`, '--tac-btn-green': `url(${A('btn-green.webp')})`, '--tac-card-a': `url(${A('tac-card-front.webp')})`, '--tac-card-b': `url(${A('tac-card.webp')})` } as CSSProperties}>
          <div className="dcss-tac-score"><span>Điểm hiện tại của bạn</span><b>{points.toLocaleString('vi-VN')}</b></div>
          <h3>Góc chiến thuật</h3>
          <div className="dcss-tac-box is-cards">
            <h4>Bảng chiến thuật</h4>
            <div className="dcss-tac-cards" role="img" aria-label={`Bảng chiến thuật đang có: ${boardsHave}`}><i/><i/><em>{boardsHave}</em></div>
            {/* Có lượt chọn (Bảng chưa mở hoặc Bảng đang mở dở) → nút xanh lá (btn-green.webp, tô từ btn-grey.webp) — người dùng 2026-12-04. */}
            <button type="button" className={`dcss-tbtn is-main${boardsHave > 0 ? ' is-ready' : ''}`} onClick={() => void openBoard()} disabled={tacBusy}>Chọn thẻ<br/>chiến thuật</button>
          </div>
          <div className="dcss-tac-box">
            <h4>Chọn nhanh bảng chiến thuật</h4>
            <button type="button" className="dcss-tbtn" onClick={() => void runQuick(10)} disabled={tacBusy}>Chọn nhanh 10 lần</button>
            <button type="button" className="dcss-tbtn" onClick={() => void runQuick(100)} disabled={tacBusy}>Chọn nhanh 100 lần</button>
            <button type="button" className="dcss-tbtn is-line" onClick={openQuickSettings}>Cài đặt chọn nhanh</button>
          </div>
          <div className="dcss-tac-box dcss-tac-missions"><h4>Nhiệm vụ chiến thuật</h4>
            {missions.length || x2Left ? <ul>
              {x2Left > 0 && <li className="is-x2">Nhân đôi quà &amp; điểm: còn <b>{x2Left}</b> lượt</li>}
              {missions.map((m, i) => <li key={i}><span>Chơi <b>{m.done}/{m.need}</b> lượt</span><small>{dcssPackNames(m.packs)}</small><i style={{ '--p': m.done / m.need } as CSSProperties}/></li>)}
            </ul> : <p>Chưa có nhiệm vụ</p>}
          </div>
        </div>}
        {/* Cụm giữa đáy màn đầu (2026-12-03), giữa Góc chiến thuật và khung điều khiển (336 → 1372 px nền), neo theo đáy, đè lên mặt trước của bàn — KHÔNG che mặt sân. Tự vẽ CSS / SVG theo bố cục người dùng gửi:
            nút Vòng quay đặc biệt (ảnh spin-btn.webp) · hộp 2 vật phẩm (ảnh item-star / item-heart, số lượng + chọn Có / Không; theo ảnh mẫu người dùng gửi) · khung Tích lũy bảng chiến thuật (chỉnh theo ảnh mẫu + ảnh người dùng gửi: khung play-frame, nút thanh xanh, rãnh thanh tím, ảnh thẻ chiến thuật tac-card.webp ở cuối) · nút Tắt hiệu ứng (chạy thật).
            Số lượng / tiến độ là SỐ MẪU (DCSS_SAMPLE); các nút khác mới mở hộp "Chưa mở" — chờ luật chơi + máy chủ. Đứng trước .dcss-play trong DOM để ngăn kéo BXH trượt đè lên trên. */}
        {layer.id === 'pitch' && <div className="dcss-mid" style={{ left: `${336 / 19.2}%`, bottom: `${166 / 10.8}%`, '--acc-bg': `url(${A('play-frame.webp')})`, '--acc-btn-bg': `url(${A('win-jp.webp')})`, '--acc-track-bg': `url(${A('win-mini.webp')})`, '--acc-card-bg': `url(${A('tac-card.webp')})`, '--spin-bg': `url(${A('spin-btn.webp')})` } as CSSProperties}>
          <button type="button" className="dcss-spin" onClick={() => setPanel(onWheelSpin ? 'wheel' : 'soon')} aria-label={`Vòng quay đặc biệt${wheel.tickets + wheelReady ? ` (${wheel.tickets} lượt quay, ${wheelReady} mốc chờ nhận)` : ''}`}>Vòng quay đặc biệt{wheel.tickets + wheelReady > 0 && <em aria-hidden="true">{wheel.tickets + wheelReady}</em>}</button>
          <div className="dcss-items">
            {DCSS_ITEMS.map(it => <div key={it.id} className="dcss-item">
              <span className="dcss-gem-wrap" tabIndex={0} aria-describedby={`dcss-tip-${it.id}`}>
                <img className="dcss-gem" src={A(it.file)} alt={it.name} draggable={false} decoding="async"/>
                <span className="dcss-item-tip" role="tooltip" id={`dcss-tip-${it.id}`}><b>{it.name}</b>{it.tip.map((p, i) => <span key={i}>{p}</span>)}{it.id === 'heart' && useItem.heart && luckPick.length === 2 && <em>Đang chọn bỏ: xu {luckPick.map(id => DCSS_DISCS.find(d => d.id === id)?.name).join(', xu ')}</em>}</span>
              </span>
              <small>Số lượng: <b>{cardsHave[it.id]}</b></small>
              <div className="dcss-item-use" role="radiogroup" aria-label={`Dùng ${it.name}`}>
                {[true, false].map(v => <label key={String(v)} className={v && cardsHave[it.id] < 1 ? 'is-off' : undefined}><input type="radio" name={`dcss-item-${it.id}`} checked={useItem[it.id] === v} onChange={() => pickItem(it.id, v)}/>{v ? 'Có' : 'Không'}</label>)}
              </div>
            </div>)}
          </div>
          <div className="dcss-mid-right">
            <section className="dcss-acc" aria-label="Tích lũy bảng chiến thuật">
              <header><h3>Tích lũy bảng chiến thuật</h3><span>Cần {dcssPts(tac.goal - points)} điểm</span><button type="button" className="dcss-acc-btn" onClick={() => setPanel('tactics')}><span>Xem </span>danh mục<span> chiến thuật</span></button></header>
              <div className="dcss-acc-bar" role="progressbar" aria-valuemin={0} aria-valuemax={tacNeed} aria-valuenow={tacHave}><b>{tacHave}/{tacNeed}</b><i style={{ '--p': tacHave / tacNeed } as CSSProperties}/>
                {/* Thẻ ở cuối thanh: rê chuột / chạm hiện chú thích Bảng chiến thuật (chữ chép từ ảnh mẫu người dùng gửi 2026-12-04). */}
                <span className="dcss-acc-card" tabIndex={0} aria-describedby="dcss-tip-board"><em aria-hidden="true"/>
                  <span className="dcss-item-tip" role="tooltip" id="dcss-tip-board"><b>Bảng chiến thuật</b><span>Tích đủ điểm, bạn sẽ nhận được 3 bảng chiến thuật. Chọn 1 chiến thuật để triển khai và nhận ưu đãi (Xem danh sách chiến thuật ở Danh sách chiến thuật). Mỗi bảng chiến thuật sẽ có 3 cấp: Chuyên nghiệp, Thế giới, Huyền thoại. Cấp càng cao, ưu đãi càng lớn.</span></span>
                </span></div>
            </section>
            <button type="button" className="dcss-fxbtn" aria-pressed={!fx} onClick={toggleFx}>{fx ? <EyeOff aria-hidden="true"/> : <Eye aria-hidden="true"/>}{fx ? 'Tắt hiệu ứng' : 'Bật hiệu ứng'}</button>
          </div>
        </div>}
        {/* Khung điều khiển lượt chơi (2026-12-03), góc dưới phải màn đầu, đè lên bàn sân: khung = ảnh play-frame.webp người dùng gửi (qua biến --play-bg), bên trong tự vẽ CSS theo bố cục người dùng gửi. Neo theo ĐÁY (hàng 914 của nền; người dùng bảo nâng 30 px từ 944, cùng cụm giữa) để chữ có to ra thì khung nở lên trên.
            Số lượt là SỐ MẪU (DCSS_SAMPLE); bố cục theo ảnh mẫu người dùng gửi (2026-12-03, mẫu 1:1 với nền): cụm rộng 512 px nền (1388 → 1900), hàng trên Chơi bằng + Voucher, khung chính chia đôi; nút chơi mới mở hộp "Chưa mở" — chờ luật chơi + máy chủ. */}
        {layer.id === 'pitch' && <div className="dcss-play" style={{ left: `${1388 / 19.2}%`, bottom: `${166 / 10.8}%`, '--rank-bg': `url(${A('rank-btn.webp')})`, '--play-bg': `url(${A('play-frame.webp')})`, '--voucher-bg': `url(${A('prize-frame.webp')})`, '--first-bg': `url(${A('first-btn.webp')})`, '--buy-blue': `url(${A('buy-blue.webp')})`, '--buy-gold': `url(${A('buy-gold.webp')})`, '--buy-red': `url(${A('buy-red.webp')})` } as CSSProperties}>
          {/* Bảng xếp hạng kiểu ngăn kéo (2026-12-03): nút thẻ đứng (ảnh rank-btn.webp người dùng gửi) ở mép phải, bám ngay trên khung này; bấm thì bảng trượt ra từ mép phải, nút dính mép trái của bảng và chạy theo, bấm lại / Esc thì thu vào.
              .dcss-rankwrap chỉ để cắt phần bảng còn nằm ngoài mép phải. Dữ liệu từ máy chủ (fco_dcss_top), bản dựng thử là BXH mẫu. */}
          <div className={`dcss-rankwrap${rankOpen ? ' is-open' : ''}`}><div className="dcss-rankslide">
            <button type="button" className="dcss-rank" aria-expanded={rankOpen} aria-controls="dcss-rank-panel" onClick={() => { if (!rankOpen) setRankTab('day'); setRankOpen(o => !o); }}>Bảng xếp hạng</button>
            <section id="dcss-rank-panel" className="dcss-rankpanel" aria-label="Bảng xếp hạng" aria-hidden={!rankOpen}>
              <h3>Bảng<br/>xếp hạng</h3>
              <div className="dcss-ranktabs" role="tablist">
                <button type="button" role="tab" aria-selected={rankTab === 'day'} onClick={() => setRankTab('day')}>BXH ngày<br/>{dcssToday()}</button>
                <button type="button" role="tab" aria-selected={rankTab === 'all'} onClick={() => setRankTab('all')}>BXH<br/>tổng</button>
              </div>
              <div className="dcss-ranklist">
                <div className="dcss-rankhead"><span>STT</span><span>Tên</span><span>Điểm</span></div>
                <ol>{rankRows(rankTab).map((r, n) => <li key={n} className={r.mine ? 'is-me' : undefined}><span>{n + 1}</span><span>{r.name}</span><span>{rankPts(r)}</span></li>)}</ol>
                {rankMe(rankTab) && <p className="dcss-rank-me">{rankMe(rankTab)}</p>}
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
            <button type="button" className="dcss-voucher" onClick={() => onPlay && !coupons.length ? say('Bạn chưa có thẻ giảm giá') : setPanel(onPlay ? 'coupons' : 'soon')} aria-label={`Voucher hiện có: ${coupons.length}${coupon ? `, đang dùng giảm ${coupon}%` : ''}`}>
              Voucher hiện có{coupon ? <em className="is-on">−{coupon}%</em> : coupons.length > 0 && <em>{coupons.length}</em>}<i aria-hidden="true"/></button>
          </div>
          {/* Khung chính (ảnh play-frame.webp): trái là nhãn số lượt + 4 nút chơi, vạch dọc, phải là nút 10FC lần đầu (nền = ảnh first-btn.webp người dùng gửi; mới mở hộp "Chưa mở"). */}
          <div className="dcss-play-main">
            <div className="dcss-play-grid">
              <p>Lượt miễn phí<br/>đang có: <b>{DCSS_SAMPLE.freeTurns}</b></p>
              <p>Lượt chơi<br/>đặc biệt: <b>{special}</b> <button type="button" className="dcss-play-info" aria-label="Xem hướng dẫn" onClick={() => setPanel('guide')}>i</button></p>
              <button type="button" className="dcss-btn is-free" onClick={() => setPanel('soon')}>Chơi<br/>miễn phí</button>
              <button type="button" className="dcss-btn is-one" onClick={() => void play(1, { special: true })} disabled={busy || ended || (!!onPlay && special < 1)} title="Dùng 1 lượt chơi đặc biệt">Chơi<br/>1 lần</button>
              <button type="button" className="dcss-btn is-mission" onClick={() => setPanel('soon')}>Nhận<br/>nhiệm vụ</button>
              <button type="button" className="dcss-btn is-ten" onClick={() => void play(Math.min(10, special), { special: true })} disabled={busy || ended || (!!onPlay && special < 1)} title="Dùng tối đa 10 lượt chơi đặc biệt">Chơi<br/>10 lần</button>
            </div>
            <i className="dcss-play-sep" aria-hidden="true"/>
            {/* Chưa chơi lần nào: nút 10FC Lần đầu. Chơi lần đầu xong (người dùng gửi ảnh mẫu 2026-12-04): 4 nút mua lượt 20FC · 1 / 190FC · 10 / 900FC · 50 / 1800FC · 100 lần,
                khung = first-btn.webp (xanh lá) + 3 bản đổi màu buy-blue / buy-gold / buy-red.webp tôi dựng từ chính ảnh đó theo màu ảnh mẫu. */}
            {firstDone ? <div className="dcss-buy" role="group" aria-label="Mua lượt chơi">{DCSS_RULES.prices.map((p, i) => <button key={p.count} type="button" className={`dcss-buy-btn is-${DCSS_BUY_TONES[i]}`} onClick={() => void play(p.count)} disabled={busy || ended}
              aria-label={`Chơi ${p.count} lần · ${dcssDiscounted(p.price, coupon)} FC`}><b>{dcssDiscounted(p.price, coupon)}FC</b><small>{coupon ? `−${coupon}% · ` : ''}{p.count} lần</small></button>)}</div>
              : <button type="button" className="dcss-first" onClick={() => void play(1)} disabled={busy || ended} title="Chơi lượt đầu tiên với giá 10 FC"><b>{dcssDiscounted(DCSS_RULES.firstPrice, coupon)}FC</b><small>Lần đầu</small></button>}
            {ended && <button type="button" className="dcss-ended" onClick={() => setPanel('ended')}><b>Sự kiện đã kết thúc</b><small>Hết hạn 23h59 ngày 10/12 · vẫn nhận được quà chưa nhận</small></button>}
          </div>
        </div>}
      </div>
    </div>)}
    {/* Portal ra body: trang dùng container-type nên position:fixed bên trong bị giới hạn trong khung trang. */}
    {panel && createPortal(<div className="dcss-modal" role="dialog" aria-modal="true" aria-label={PANELS[panel].title} onClick={() => setPanel(null)}>
      {panel === 'notice' || panel === 'soon' ? <DcssNotice text={panel === 'notice' ? notice : PANELS.soon.text} onClose={() => setPanel(null)}/>
      : panel === 'history' ? <DcssHistory load={loadHistory} onClose={() => setPanel(null)}/>
      : panel === 'wheel' ? <DcssGuideBox title={PANELS.wheel.title} variant="wheel" onClose={() => setPanel(null)}>
        <DcssWheelBody wheel={wheel} rot={wheelRot} busy={wheelBusy} spinMs={wheelMs} onClaim={g => void claimWheel(g)} onSpin={c => void spinWheel(c)}/></DcssGuideBox>
      : panel === 'quick' ? <DcssGuideBox title={PANELS.quick.title} variant="quick" onClose={() => setPanel(null)}>
        <DcssQuickSettings saved={quickOrder} draft={quickDraft} setDraft={setQuickDraft} onSave={saveQuickOrder} onCancel={() => setPanel(null)} onCatalog={() => { setTacBack('quick'); setPanel('tactics'); }}/></DcssGuideBox>
      : panel === 'guide' || panel === 'tcguide' || panel === 'mid' || panel === 'end' || panel === 'tactics' ? <DcssGuideBox title={PANELS[panel].title} variant={panel === 'tactics' ? 'tactics' : panel === 'tcguide' ? 'tc' : undefined} onClose={() => { setPanel(panel === 'tactics' ? tacBack : null); setTacBack(null); }}>{panel === 'tactics' ? DCSS_TACTICS_BODY : panel === 'mid' ? DCSS_MID_GUIDE_BODY : panel === 'end' ? DCSS_END_GUIDE_BODY : panel === 'tcguide' ? DCSS_TC_GUIDE_BODY : DCSS_GUIDE_BODY}</DcssGuideBox> : <div className={`dcss-dialog${panel === 'result' ? ' is-result' : panel === 'board' || panel === 'quickres' || panel === 'wheelres' || panel === 'luck' || panel === 'mspick' ? ' is-board' : panel === 'chance' ? ' is-chance' : ''}`} onClick={e => e.stopPropagation()}>
        <header><h2>{panel === 'result' && result ? `${PANELS.result.title} · ${result.plays.length} lượt` : PANELS[panel].title}</h2><button type="button" onClick={() => setPanel(null)} aria-label="Đóng"><X aria-hidden="true"/></button></header>
        {panel === 'result' && result ? <DcssResultBody result={result} shown={hit}/>
          : panel === 'board' ? <DcssBoardBody cards={tacGot?.cards ?? tactic} picked={tacGot} flipped={tacFlip || !!tacGot} busy={tacBusy} left={dcss?.boards ?? 0}
              need={dcssTacticProgress(points).goal - points} onFlip={() => setTacFlip(true)} onPick={i => void pickBoard(i)} onNext={() => void openBoard()}/>
          : panel === 'chance' ? (pending ? <DcssChanceBody pending={pending} busy={busy} onChoose={i => void choose(i)}/> : <p>Không có bộ quà nào đang chờ chọn.</p>)
          : panel === 'mspick' && msPickAt != null ? <DcssMsPickBody points={msPickAt} opts={msPickAt === DCSS_MS.mid ? DCSS_MID_PICK : DCSS_MS_PICK_REWARDS[msPickAt]} left={msLeft(msPickAt)}
              sel={msSel} setSel={setMsSel} busy={msBusy} onCancel={() => setPanel(null)} onOk={() => void confirmMsPick()}
              quick={msQuick} setQuick={setMsQuick} onQuick={c => void confirmMsQuick(c)}/>
          : panel === 'luck' ? <DcssLuckBody draft={luckDraft} setDraft={setLuckDraft} onCancel={() => setPanel(null)} onOk={() => { setLuckPick(luckDraft); setUseItem(s => ({ ...s, heart: true })); setPanel(null); }}/>
          : panel === 'wheelres' && wheelOut ? <DcssWheelResult out={wheelOut} left={wheel.tickets} busy={wheelBusy} onBack={() => setPanel('wheel')}/>
          : panel === 'quickres' && quickOut ? <DcssQuickBody out={quickOut.out} left={dcss?.boards ?? 0} busy={tacBusy} onMore={() => void runQuick(quickOut.count)}/>
          : panel === 'coupons' ? <div className="dcss-cp">{coupons.length ? <>
              <p>Chọn 1 thẻ giảm giá cho lần mua lượt kế tiếp (1, 10, 50 hoặc 100 lần). Mỗi lần mua dùng tối đa 1 thẻ; lượt chơi đặc biệt không dùng thẻ.</p>
              <ul>{[...new Set(coupons)].sort((a, b) => b - a).map(pct => <li key={pct}><label><input type="radio" name="dcss-cp" checked={coupon === pct} onChange={() => setCoupon(pct)}/><b>Giảm {pct}%</b><small>Đang có {coupons.filter(c => c === pct).length}</small></label></li>)}
                <li><label><input type="radio" name="dcss-cp" checked={coupon == null} onChange={() => setCoupon(null)}/>Không dùng</label></li></ul>
              <button type="button" className="dcss-tb-btn" onClick={() => setPanel(null)}>Xong</button>
            </> : <p>Bạn chưa có thẻ giảm giá. Thẻ giảm giá nhận từ Bảng chiến thuật (Góc chiến thuật → Chọn thẻ chiến thuật).</p>}</div>
          : <p>{PANELS[panel].text}</p>}
      </div>}
    </div>, document.body)}
  </section>;
}
