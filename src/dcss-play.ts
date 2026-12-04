// Lượt chơi Đường chuyền siêu sao (2026-12-04) — phần dùng chung cho trang (src/DcssPage.tsx) và test; máy chủ: supabase/migrations/202612040002_fco_dcss.sql.
// Luật người dùng: bấm chơi → 1 trong 2 thủ môn chuyền bóng lên, các cầu thủ (mỗi cầu thủ là một xu) chuyền qua lại tối đa 3 đường chuyền
// rồi ngẫu nhiên một cầu thủ sút vào khung thành đối phương; xu nào sút thì nhận quà ở hàng xu đó, mức điểm ngẫu nhiên (điểm càng cao càng khó).
// Xu sút + mức điểm do MÁY CHỦ quyết định (fco_dcss_play); đường chuyền chỉ là hình diễn hoạt dựng trên máy người chơi từ kết quả đó.
import type { DcssDiscId } from './dcss-prizes';

// Hằng số khớp public.fco_dcss_rules() (tests/dcss.test.ts so với migration). Giá theo bảng Hướng dẫn: lượt đầu tiên của tài khoản 10 FC (chỉ khi mua 1 lượt).
export const DCSS_RULES = { prices: [{ count: 1, price: 20 }, { count: 10, price: 190 }], firstPrice: 10, points: [1, 2, 3, 5, 10, 20] } as const;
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