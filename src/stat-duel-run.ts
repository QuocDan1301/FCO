import { duels, points, TOTAL, winner, type Choice, type DuelPlayer, type DuelPool } from './stat-duel';
import type { RankRound } from './wallet-state';

// Một ván Đấu trí chỉ số. Hai nguồn đề cùng một cách gọi:
//   serverRun — ván tính BXH: máy chủ ra đề, tính giờ, chấm (202701020005_fco_stat_duel_board.sql). Chỉ số được hỏi chỉ gửi xuống lúc ask().
//   localRun  — chơi thử: đề tạo ngay trên máy, không gửi gì lên máy chủ.
export const TURN_MS = 10_000;
export type DuelPair = [DuelPlayer, DuelPlayer];
export type DuelEnd = { ms: number; record: boolean; best: number; rank: number | null };
export type DuelGrade = { values: [number, number]; gain: number; next: DuelPair | null; end: DuelEnd | null };
export type DuelRun = {
  ranked: boolean;
  start: () => Promise<{ pair: DuelPair; best: number }>;
  /** Hỏi chỉ số của lượt n và bắt đầu tính giờ; gọi lại thì trả giờ còn lại, không được thêm giờ. */
  ask: (n: number) => Promise<{ stat: string; left: number }>;
  /** choice = null: hết giờ. Gọi lại cùng lượt (rớt mạng) thì nhận kết quả cũ. */
  answer: (n: number, choice: Choice | null, boost: boolean) => Promise<DuelGrade>;
};

type WirePair = [[id: number, level: number], [id: number, level: number]];
export type DuelStart = { run: string; pair: WirePair; best: number };
export type DuelAsk = { stat: string; left: number };
export type DuelAnswer = { values: [number, number]; gain: number; score: number; next: WirePair | null;
  end: { ms: number; record: boolean; best: number; me: { rank: number } | null } | null };
export type DuelRow = { name: string; score: number; ms: number; mine: boolean; effect?: string | null; club?: string | null };
export type DuelBoardState = { round: RankRound; top: DuelRow[]; me: { score: number; ms: number; rank: number } | null; best: number };
export type DuelServer = {
  start: () => Promise<DuelStart>;
  ask: (run: string, n: number) => Promise<DuelAsk>;
  answer: (run: string, n: number, choice: Choice | null, boost: boolean) => Promise<DuelAnswer>;
  board: () => Promise<DuelBoardState>;
};

export function serverRun(pool: DuelPool, server: DuelServer): DuelRun {
  const cards = new Map(pool.cards.map(card => [card.id, card]));
  const read = (pair: WirePair) => pair.map(([id, level]) => {
    const card = cards.get(id);
    if (!card) throw new Error('Bản game trên máy đã cũ. Hãy tải lại trang rồi chơi tiếp.');
    return pool.atLevel(card, level);
  }) as DuelPair;
  let run = '';
  return {
    ranked: true,
    async start() { const r = await server.start(); run = r.run; return { pair: read(r.pair), best: r.best }; },
    ask: n => server.ask(run, n),
    async answer(n, choice, boost) {
      const r = await server.answer(run, n, choice, boost);
      return { values: r.values, gain: r.gain, next: r.next && read(r.next), end: r.end && { ms: r.end.ms, record: r.end.record, best: r.end.best, rank: r.end.me?.rank ?? null } };
    },
  };
}

// Kỷ lục chơi thử lưu trên máy.
const BEST = 'tfc.duel.pxr.highscore.1';
export function localBest() {
  try { return Math.max(0, Number(localStorage.getItem(BEST)) || 0); } catch { return 0; }
}

export function localRun(pool: DuelPool, random = Math.random, now = () => performance.now()): DuelRun {
  const rounds = duels(pool, random), grades: DuelGrade[] = [];
  let asked = 0, askedFor = -1, score = 0, streak = 0, ms = 0, boosted = false;
  return {
    ranked: false,
    start: async () => ({ pair: rounds[0].pair, best: localBest() }),
    async ask(n) {
      if (askedFor !== n) { askedFor = n; asked = now(); }
      return { stat: rounds[n].stat, left: Math.max(0, TURN_MS - (now() - asked)) };
    },
    async answer(n, choice, boost) {
      if (grades[n]) return grades[n];
      const round = rounds[n], right = choice !== null && choice === winner(round), twice = boost && !boosted;
      const took = choice === null ? TURN_MS : Math.min(TURN_MS, now() - asked);
      const gain = right ? points(streak, twice, TURN_MS - took) : 0;
      ms += took;
      score += gain; streak = right ? streak + 1 : 0; boosted ||= twice;
      let end: DuelEnd | null = null;
      if (n === TOTAL - 1) {
        const old = localBest();
        if (score > old) try { localStorage.setItem(BEST, String(score)); } catch { /* trình duyệt chặn lưu */ }
        end = { ms: Math.round(ms), record: score > old, best: Math.max(old, score), rank: null };
      }
      return grades[n] = { values: round.pair.map(p => p.stats[round.stat]) as [number, number], gain, next: rounds[n + 1]?.pair ?? null, end };
    },
  };
}
