// Lượt chơi Đường chuyền siêu sao (2026-12-04) — phần dùng chung cho trang (src/DcssPage.tsx) và test; máy chủ: supabase/migrations/202612040002_fco_dcss.sql.
// Luật người dùng: bấm chơi → 1 trong 2 thủ môn chuyền bóng lên, các cầu thủ (mỗi cầu thủ là một xu) chuyền qua lại tối đa 3 đường chuyền
// rồi ngẫu nhiên một cầu thủ sút vào khung thành đối phương; xu nào sút thì nhận quà ở hàng xu đó, mức điểm ngẫu nhiên (điểm càng cao càng khó).
// Xu sút + mức điểm do MÁY CHỦ quyết định (fco_dcss_play); đường chuyền chỉ là hình diễn hoạt dựng trên máy người chơi từ kết quả đó.
import { CTP_DRAFT } from './ctp';
import type { DcssDiscId } from './dcss-prizes';

// Hằng số khớp public.fco_dcss_rules() (tests/dcss.test.ts so với migration). Giá theo bảng Hướng dẫn: lượt đầu tiên của tài khoản 10 FC (chỉ khi mua 1 lượt).
export const DCSS_RULES = { prices: [{ count: 1, price: 20 }, { count: 10, price: 190 }, { count: 50, price: 900 }, { count: 100, price: 1800 }], firstPrice: 10, points: [1, 2, 3, 5, 10, 20] } as const;
export const dcssPrice = (count: number, firstDone: boolean): number | null =>
  count === 1 && !firstDone ? DCSS_RULES.firstPrice : DCSS_RULES.prices.find(p => p.count === count)?.price ?? null;

// Cầu thủ đứng trên đĩa xu nào (trùng DCSS_SQUAD trong DcssPage.tsx — test so khớp): đội áo tím p1..p4 (thủ môn p0, đầu sân trái), đội áo trắng w1..w4 (thủ môn w0, đầu sân phải).
export type DcssManId = 'p1' | 'p2' | 'p3' | 'p4' | 'w1' | 'w2' | 'w3' | 'w4';
export type DcssKeeperId = 'p0' | 'w0';
export const DCSS_DISC_MAN: Record<DcssDiscId, DcssManId> = { blue: 'p1', violet: 'p2', cyan: 'p3', red: 'p4', orange: 'w1', yellow: 'w2', green: 'w3', pink: 'w4' };
export const DCSS_MAX_PASSES = 3;

// Một pha bóng: thủ môn CÙNG ĐỘI với cầu thủ sút chuyền lên cho chain[0], bóng đi lần lượt qua chain (cầu thủ cuối = người sút, đứng trên xu trúng),
// rồi sút vào khung thành bên kia. Số đường chuyền giữa các xu = chain.length − 1: ngẫu nhiên 1..3 (passes để ép số đường chuyền, vd. bản chạy nhanh 10 lượt).
// Chỉ chuyền trong cùng đội, không ai tự chuyền cho mình.
export type DcssMove = { keeper: DcssKeeperId; chain: DcssManId[]; goal: 'left' | 'right' };
export function dcssMove(disc: DcssDiscId, rand: () => number = Math.random, passes?: number): DcssMove {
  const shooter = DCSS_DISC_MAN[disc], team = shooter[0] as 'p' | 'w';
  const mates = (Object.values(DCSS_DISC_MAN) as DcssManId[]).filter(m => m[0] === team);
  const n = Math.min(DCSS_MAX_PASSES, Math.max(0, passes ?? 1 + Math.floor(rand() * DCSS_MAX_PASSES)));
  const chain: DcssManId[] = [shooter];
  for (let i = 0; i < n; i++) { const options = mates.filter(m => m !== chain[0]); chain.unshift(options[Math.min(options.length - 1, Math.floor(rand() * options.length))]); }
  return { keeper: `${team}0`, chain, goal: team === 'p' ? 'right' : 'left' };
}

// Bảng Chiến Thuật (bảng luật "06 loại thẻ chức năng" người dùng gửi 2026-12-04, thay mốc 30 / 70 / 100 của bản Hướng dẫn trước): đạt 30 điểm được Bảng đầu tiên,
// sau đó mỗi 100 điểm thêm 1 Bảng (30, 130, 230, …). Mỗi Bảng 3 thẻ khác loại; cấp thẻ 70 / 25 / 5 % là TÔI TỰ ĐẶT (bảng luật không ghi tỷ lệ).
// Khớp public.fco_dcss_tactic_rules() (202612040004_fco_dcss_tactics.sql — tests/dcss.test.ts so khớp).
export const DCSS_TACTIC_RULES = {
  first: 30, step: 100, pick: 3,
  tiers: ['pro', 'world', 'legend'], tierWeights: [70, 25, 5],
  kinds: ['coupon', 'turns', 'gift', 'item', 'x2', 'mission'],
  giftCount: 2,
  cards: {
    pro: { coupon: 15, turns: 3, gift: ['green'], item: { chance: 1, luck: 0 }, x2: 3, mission: { need: 15, packs: ['dcssq-cuut-all-10'] } },
    world: { coupon: 25, turns: 8, gift: ['orange', 'pink'], item: { chance: 0, luck: 1 }, x2: 7, mission: { need: 25, packs: ['dcssq-cuut-109-10'] } },
    legend: { coupon: 35, turns: 15, gift: ['yellow', 'violet'], item: { chance: 1, luck: 1 }, x2: 15, mission: { need: 30, packs: ['dcssq-hazard-10', 'dcssq-gerrard-10'] } },
  },
} as const;
// Số Bảng đã đạt và đoạn đang tích lũy tới Bảng kế: from → goal (thanh "Tích lũy bảng chiến thuật" hiện (điểm − from) / (goal − from)).
export function dcssTacticProgress(points: number) {
  const pts = Math.max(0, Math.floor(points)), { first, step } = DCSS_TACTIC_RULES;
  if (pts < first) return { boards: 0, from: 0, goal: first };
  const extra = Math.floor((pts - first) / step);
  return { boards: 1 + extra, from: first + extra * step, goal: first + (extra + 1) * step };
}
// Giá sau thẻ giảm giá (máy chủ làm tròn lên).
export const dcssDiscounted = (price: number, pct: number | null) => pct ? Math.ceil(price * (100 - pct) / 100) : price;

// TỰ CHỌN SIÊU SAO (202612040010_fco_dcss_draft.sql) — cơ chế như Tuyển chọn Cờ tỷ phú (người dùng 2026-12-04): CÙNG danh sách mùa / cấp thẻ (CTP_DRAFT.levels),
// nhưng theo bảng hướng dẫn DCSS: lượt 1 / 2 / 3 / từ 4 chọn 10 / 8 / 7 / 5 người, tổng giá trị ≤ 10.000M BP (mẫu ghi 7.000M; người dùng tăng 2026-12-04 — 202612040012_fco_dcss_draft_cap_10b.sql); 1 Huy Hiệu = 1 cầu thủ ngẫu nhiên, tỷ lệ nghịch giá.
// Thêm NARUTO + TSUBASA ở +1 (người dùng 2026-12-04; cấp +1 do tôi chọn — +3 trở lên gần hết vượt trần) — máy chủ 202612040011_fco_dcss_draft_naruto_tsubasa.sql.
// featured: ô giữa G. Bale ML luôn có, 10 % mỗi lần (người dùng chọn 2026-12-04; cấp +1 tôi chọn) — 90 % còn lại chia nhóm đã chọn — 202612040014_fco_dcss_draft_bale_ml.sql.
export const DCSS_DRAFT = { cap: 10_000_000_000, sizes: [10, 8, 7, 5], levels: { ...CTP_DRAFT.levels, naruto: 1, tsubasa: 1 } as Readonly<Record<string, number>>,
  featured: { playerId: 4684, level: 1, chance: 0.1 } } as const;
// Quà mốc (202612040016_fco_dcss_milestones.sql — tests/dcss.test.ts so khớp fco_dcss_ms_rules): 1 vòng = 1.500 điểm; mở thưởng mốc 750 / 1.500
// trúng thẻ cầu thủ 1 %, mỗi lần trượt liên tiếp +1 %, tối đa 10 %.
// Giải đặc biệt / Giải mini đặc biệt (202612040017_fco_dcss_jackpot.sql, fco_dcss_jp_rules): quỹ Jackpot FC chung với Cờ tỷ phú, mỗi lượt góp 1 FC,
// nổ từ 10.000 FC (đặc biệt = cả quỹ, quỹ về 2.000; mini = 1/10 quỹ). Tỷ lệ mỗi lượt = tỷ lệ ô Ultimate / Mini Cờ tỷ phú (0,8 % / 6 %) ÷ 28 ô.
// Mỗi HLV: đặc biệt 1 lần / ngày, mini 2 lần / 24 giờ.
export const DCSS_JP = { potPerPlay: 1, jackpotMin: 10000, reset: 2000, specialChance: 0.0003, miniChance: 0.002 } as const;
export const DCSS_MS = { round: 1500, mid: 750, end: 1500, pity: { base: 0.01, step: 0.01, max: 0.1 } } as const;
// Số lần tổng điểm đã chạm mốc p (mỗi vòng một lần) — như fco_dcss_ms_hits.
export const dcssMsHits = (p: number, total: number) => total < p ? 0 : Math.floor((total - p) / DCSS_MS.round) + 1;
export const dcssMsChance = (pity: number) => Math.min(DCSS_MS.pity.max, DCSS_MS.pity.base + DCSS_MS.pity.step * pity);
export const dcssDraftSize = (opened: number) => DCSS_DRAFT.sizes[Math.min(Math.max(0, opened), DCSS_DRAFT.sizes.length - 1)];
