// Giải đấu Penalty loại trực tiếp (người dùng 2026-12-07, migration 202612070003_fco_pk_cup.sql): kiểu dữ liệu, luật và phần tính thuần.
// Ai cũng tạo giải 8 đội (từ 202612080001_fco_pk_cup_8.sql; trước đó 4 / 8 / 16 / 32), mời bằng mã; bắt đầu thì ô trống là máy. Mỗi trận theo luật Penalty đối kháng; vắng mặt thì máy đá thay.
// Vô địch +500 FC (1 lần / ngày, acc phụ / máy đá thay ở chung kết / thiết bị đã nhận cho acc khác thì không nhận). Kết quả do máy chủ quyết.
// Từ 202612170001_fco_pk_cup_min_humans.sql: giải dưới minHumans người thật (không tính máy, acc phụ) thì vô địch không nhận quà ('few').

// Khớp fco_pk_cup_rules() trên máy chủ (tests/pkcup.test.ts kiểm tra).
export const CUP_RULES = { sizes: [8], prize: 500, prizePerDay: 1, minHumans: 4, openMinutes: 60 } as const;
// Game hỏi trạng thái giải mỗi 2 giây khi đang chờ / đang đá (máy chủ chỉ ghi khi có trận cần chốt).
export const CUP_POLL_MS = 2000;

export type CupSize = typeof CUP_RULES.sizes[number];
export type CupPlayer = { slot: number; name: string; club: string | null; bot: boolean; me: boolean; out: number | null };
export type CupGame = { round: number; idx: number; a: number; b: number; score: [number, number] | null; winner: number | null; match: number | null; live: boolean };
export type CupPrizeNote = 'bot' | 'sub' | 'few' | 'away' | 'daily' | 'device' | 'error';
export type PkCup = {
  id: number; code: string | null; size: number; status: 'open' | 'playing' | 'done' | 'cancelled'; round: number; rounds: number;
  isHost: boolean; host: string; now: number; createdAt: number;
  // Còn trong giải: đang chờ bắt đầu, hoặc đang đá mà chưa bị loại.
  active: boolean;
  players: CupPlayer[]; games: CupGame[]; myMatch: number | null; champion: number | null; prize: number; prizeNote: CupPrizeNote | null;
};

// Tên vòng: vòng cuối là Chung kết, trước đó Bán kết, Tứ kết, rồi Vòng 1/8, 1/16.
export const roundName = (round: number, rounds: number) => {
  const left = rounds - round;
  return left <= 0 ? 'Chung kết' : left === 1 ? 'Bán kết' : left === 2 ? 'Tứ kết' : `Vòng 1/${2 ** left}`;
};
export const roundsOf = (size: number) => Math.round(Math.log2(size));

export type BracketSide = CupPlayer | null;
export type BracketGame = { idx: number; a: BracketSide; b: BracketSide; score: [number, number] | null; winner: BracketSide; live: boolean; mine: boolean };
export type BracketRound = { round: number; name: string; games: BracketGame[] };
// Nhánh đấu đủ mọi vòng: trận chưa tạo thì điền người thắng của hai trận vòng trước (chưa có thì để trống).
export function bracket(cup: Pick<PkCup, 'size' | 'players' | 'games'>): BracketRound[] {
  const rounds = roundsOf(cup.size), bySlot = new Map(cup.players.map(p => [p.slot, p]));
  const out: BracketRound[] = [];
  for (let r = 1; r <= rounds; r++) {
    const games: BracketGame[] = [];
    for (let i = 0; i < cup.size >> r; i++) {
      const g = cup.games.find(x => x.round === r && x.idx === i);
      const prev = r === 1 ? null : out[r - 2].games;
      const a = g ? bySlot.get(g.a) ?? null : r === 1 ? bySlot.get(2 * i) ?? null : prev![2 * i].winner;
      const b = g ? bySlot.get(g.b) ?? null : r === 1 ? bySlot.get(2 * i + 1) ?? null : prev![2 * i + 1].winner;
      const winner = g && g.winner !== null ? bySlot.get(g.winner) ?? null : null;
      games.push({ idx: i, a, b, score: g?.score ?? null, winner, live: !!g?.live, mine: !!(a?.me || b?.me) });
    }
    out.push({ round: r, name: roundName(r, rounds), games });
  }
  return out;
}

// Vì sao vô địch không nhận 500 FC.
export const PRIZE_NOTE: Record<CupPrizeNote, string> = {
  bot: 'Máy vô địch nên không có quà.',
  sub: 'Acc phụ không nhận quà giải đấu.',
  few: `Giải có dưới ${CUP_RULES.minHumans} người thật nên không có quà ${CUP_RULES.prize} FC.`,
  away: 'Máy đá thay ở trận chung kết nên không nhận 500 FC.',
  daily: 'Hôm nay đã nhận quà giải đấu rồi (mỗi ngày 1 lần).',
  device: 'Thiết bị này đã nhận quà giải đấu hôm nay cho tài khoản khác.',
  error: 'Chưa trả được quà, hãy báo admin.',
};
// Tôi bị loại ở vòng nào (null = còn trong giải / chưa bắt đầu).
export const myOut = (cup: Pick<PkCup, 'players'>) => cup.players.find(p => p.me)?.out ?? null;
export const champion = (cup: Pick<PkCup, 'players' | 'champion'>) => cup.champion === null ? null : cup.players.find(p => p.slot === cup.champion) ?? null;
