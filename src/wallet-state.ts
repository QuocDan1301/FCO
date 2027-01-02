import { ACCOUNT_LOCKED_MESSAGE } from './account-identity';
import { ACCOUNT_PAUSED_MESSAGE } from './maintenance-state';
import { OTHER_DEVICE_MESSAGE } from './session-guard';
import { dayKey } from './game';
import { TIER_FOREVER } from './profile';
import type { EventReward, Save } from './game';
import { eventState } from './event';
import type { Membership } from './membership';
import type { ServerRecord } from './inventory-sync';
import type { NameEffect } from './name-effects';

// Phần thuần của ví FC (không nạp client Supabase): kiểu dữ liệu máy chủ trả về, thông báo lỗi, áp ví vào bản lưu.
export type Checkin = { claimedToday: boolean; day: number; done: number };
// claimed[i] = số lần đã nhận mốc i (null = chưa nhận).
export type BilacState = { points: number; claimed: (number | null)[]; freeToday: boolean };
// Vòng Quanh Thế Giới: ô quân đang đứng (0 = Bắt đầu), số lượt Chỉ định, còn lượt miễn phí hôm nay (fco_wallet_json 'vqtg').
// claimed[i] = số lần đã nhận quà mốc i của Shop Đổi Vé; paid = đã từng chơi trả FC (mốc 1 vé chỉ nhận bằng lượt trả phí).
export type VqtgState = { pos: number; picks: number; tickets: number; freeToday: boolean; claimed?: number[]; paid?: boolean };
// Cờ tỷ phú (202611220001_fco_ctp.sql): ô đang đứng (1..28, 28 = LUCKY / xuất phát), điểm, lượt miễn phí, số may mắn, đã chơi lượt đầu,
// nhiệm vụ ngày (none → accepted → ready → done).
export type CtpMission = 'none' | 'accepted' | 'ready' | 'done';
export type CtpState = { pos: number; points: number; free: number; lucky: number; firstDone: boolean; mission: CtpMission;
  claimed?: number[]; paid?: boolean; cards?: { chance: number; luck: number }; badges?: number; pending?: boolean; draftOpened?: number };
// Tuyển chọn cầu thủ (202611220004_fco_ctp_draft.sql): cầu thủ nhận được + tỷ lệ từng người trong nhóm đã chọn.
// Đua top Cờ tỷ phú (202611220005_fco_ctp_race.sql): 2 đợt, Top 5 theo điểm kiếm được trong đợt.
export type CtpRaceRow = { rank: number; name: string; points: number; mine: boolean; effect?: NameEffect | null; club?: string | null };
export type CtpRaceRound = { round: number; startsAt: number; endsAt: number; ended: boolean; top: CtpRaceRow[]; me: { points: number; rank: number | null };
  rewards: { rank: number; rewards: CtpReward[]; note: string }[] | null };
export type CtpTop = { rounds: CtpRaceRound[] };
export type CtpDraftResult = { playerId: number; level: number; total: number; chances: { playerId: number; level: number; price: number; chance: number }[]; wallet: Wallet; save?: ServerRecord | null };
// Quà mốc Cờ tỷ phú (202611220002_fco_ctp_milestones.sql): ngoài gói / BP / phiếu thuế còn Thẻ Cơ Hội / Khí Vận và Huy Hiệu Tuyển Chọn.
export type CtpReward = BilacReward | { voucher: number; count: number } | { ctpCard: 'chance' | 'luck'; count: number } | { ctpBadge: number };
export type CtpMilestone = { idx: number; points: number; options: CtpReward[][]; once: boolean; paidOnly: boolean; special: boolean };
export type CtpConfig = { open: boolean; round: number; milestones: CtpMilestone[] };
// save: bản lưu mới khi máy chủ vừa cộng quà vào kho (điểm danh ngày 7), xem src/inventory-sync.ts.
// stp: Star Point (migration 202611110007_fco_star_point.sql), máy chủ chưa chạy migration thì không có.
// tfc: tiền tệ TFC (202612300001_fco_tfc.sql), máy chủ chưa chạy migration thì không có → game ẩn ô TFC.
export type Wallet = { fc: number; stp?: number; tfc?: number; dailyClaimed: boolean; checkin?: Checkin; bilac?: BilacState; vqtg?: VqtgState; ctp?: CtpState; membership?: Membership; event: { points: number; free: number; paid: number; missions: string[] }; admin: boolean; save?: ServerRecord | null; tier?: 'classic' | 'premium' | 'luxury' | 'royal' | 'supreme' | 'imperial'; tierUntil?: number | null; effect?: NameEffect | null; club?: string | null };
export type ServerJackpotWin = { name: string; amount: number; kind: 'special' | 'mini'; time: number; mine: boolean };
export type ServerJackpot = { pot: number; feed: ServerJackpotWin[] };
// Tuyển chọn siêu sao (202612180005_fco_tcss.sql): mỗi lượt sút vào 1 bệ (ped) → ô quà slot (0..5; bệ đỏ = Giải đặc biệt / mini, slot −1), bóng thường / X2 / FREE.
export type TcssPed = 'yellow' | 'green' | 'blue' | 'orange' | 'cyan' | 'pink' | 'red';
export type TcssServerReward = { pack: string; count: number } | { bp: number } | { fc: number; jackpot?: 'special' | 'mini' } | { item: 'chance' | 'luck' | 'badge'; count: number };
export type TcssShot = { ped: TcssPed; slot: number; ball: 'normal' | 'x2' | 'free'; points: number; reward: TcssServerReward; jackpot?: 'special' | 'mini' };
export type TcssPending = { count: number; paid: number; free: boolean; luck: TcssPed[] | null; sets: TcssShot[][] };
export type TcssState = { points: number; plays: number; paidPlays: number; free: number; cards: { chance: number; luck: number }; badges: number; draftOpened: number;
  ms: Record<string, number>; shop: number[]; roundAvail: number; wheel: { earned: number; used: number; reached: number; claimed: number[] }; mission: { accepted: boolean; done: boolean };
  pending: TcssPending | null; open: boolean };
// Quà tích lũy mốc ≤ 80 điểm máy chủ tự nhận ngay sau lượt chơi / lúc mở trang (202612180007_fco_tcss_auto_claim.sql).
// Đua top Tuyển chọn siêu sao 2 đợt (202612190005_fco_tcss_race.sql): như Bi Lắc, Top 10 theo điểm kiếm trong đợt, quà hạng dùng chung (202612190006).
export type TcssRaceRound = { round: number; startsAt: number; endsAt: number; ended: boolean; top: BilacRaceRow[]; me: { points: number; rank: number | null }; rewards: { rank: number; rewards: TcssServerReward[]; note?: string }[] };
export type TcssRace = { rounds: TcssRaceRound[] };
// Đua top Thăng cấp đỉnh cao (202612240027_fco_tcdc_race.sql): cùng dạng với Tuyển chọn siêu sao, quà hạng ở 202612240028.
export type TcdcRace = TcssRace;
// Đổi mật khẩu ở Cài đặt (202612240029): left = số lần thử còn lại, wait = số phút phải đợi, closed = số máy khác bị đăng xuất.
export type ChangePasswordResult = { ok: boolean; reason?: 'wrong' | 'wait' | 'mfa' | 'same' | 'short' | 'long'; left?: number; wait?: number; closed?: number };
export type TcssAuto = { points: number; times: number; rewards: TcssServerReward[] };
export type TcssResult = { state: TcssState; wallet?: Wallet; save?: ServerRecord | null; jackpot?: ServerJackpot; plays?: TcssShot[]; points?: number; paid?: number;
  pending?: TcssPending | null; rewards?: TcssServerReward[]; slots?: number[]; auto?: TcssAuto[] };
export type TcssDraftResult = CtpDraftResult & { state: TcssState };
export type TcssHistKind = 'got' | 'accum' | 'pick' | 'wheel';
export type TcssHistRow = { at: number; data: Record<string, unknown> };
// Thăng cấp đỉnh cao (202612240012_fco_tcdc.sql): mỗi lượt trúng 1 ô (slot 0..7) của bàn ở cấp lv; slot −1 = Giải đặc biệt / mini.
export type TcdcShot = { lv: number; slot: number; points: number; reward: TcssServerReward; jackpot?: 'special' | 'mini' };
export type TcdcPending = { count: number; paid: number; free: boolean; sets: TcdcShot[][] };
export type TcdcState = { points: number; level: number; plays: number; paidPlays: number; free: number; cards: { chance: number; luck: number }; badges: number; draftOpened: number;
  ms: Record<string, number>; shop: Record<string, number>; dayPaid: boolean; wheel: { earned: number; used: number; reached: number; claimed: number[] }; mission: { accepted: boolean; done: boolean };
  pending: TcdcPending | null; open: boolean };
// stages = quà lên cấp vừa trao, auto = mốc một phần quà vừa tự nhận, daily = quà hằng ngày của ngày trước vừa trao (có thể kèm mọi lệnh).
export type TcdcResult = { state: TcdcState; wallet?: Wallet; save?: ServerRecord | null; jackpot?: ServerJackpot; plays?: TcdcShot[]; points?: number; paid?: number; pending?: TcdcPending | null;
  rewards?: TcssServerReward[]; slots?: number[]; goals?: number[]; stages?: { level: number }[]; auto?: { points: number; times: number }[]; daily?: { day: string; daily: number } };
export type TcdcDraftResult = CtpDraftResult & Pick<TcdcResult, 'state' | 'daily'>;
// Bảng xếp hạng HLV (fco_leaderboard): top 10 kỷ lục đập thẻ OVR, top 10 giá trị đội hình, hạng của người xem.
export type LeaderboardOvr = { name: string; ovr: number; playerId: number | null; level: number | null; mine: boolean; effect?: NameEffect | null; club?: string | null };
export type LeaderboardSquad = { name: string; value: number; mine: boolean; effect?: NameEffect | null; club?: string | null };
// Sút phạt đền (migration 202611110005): chuỗi bàn liên tiếp dài nhất.
export type LeaderboardPenalty = { name: string; goals: number; mine: boolean; effect?: NameEffect | null; club?: string | null };
// BXH "Đập +8 nhiều nhất" (fco_plus8_board): số cầu thủ khác nhau đập thành công lên +8, mỗi mùa tối đa 3.
export type Plus8Row = { name: string; count: number; mine: boolean; effect?: NameEffect | null; club?: string | null };
// Vòng đua BXH GLXH + Penalty (fco_rank_round_state, migration 202611140017): quà Top 1–5 (FC, 202612240008), mốc kết thúc, người thắng vòng trước.
export type RankRoundWinner = { rank: number; name: string; score: number; fc: number; pack?: string | null; mine: boolean };
export type RankRound = { round: number; endsAt: number; prizes: number[]; last: Partial<Record<'ranked' | 'weekly' | 'penalty' | 'plus8' | 'duel', RankRoundWinner[]>> };
export type Plus8Board = { top: Plus8Row[]; me: { count: number; rank: number | null } };
// Lịch sử đập +8 của một HLV (fco_plus8_history, 202611140012): counted = được tính điểm (mỗi mùa 3 cầu thủ đạt sớm nhất).
export type Plus8History = { name: string; mine: boolean; club?: string | null; items: { pid: number; at: number; counted: boolean }[] };
// BXH thẻ đặc biệt (fco_custom_leaderboard, 202612130011): kỷ lục OVR đập thành công thẻ riêng sự kiện Tạo thẻ; me = null khi chưa có kỷ lục.
export type CustomLeaderboard = { top: LeaderboardOvr[]; me: { ovr: number; rank: number } | null };
export type Leaderboard = { ovr: LeaderboardOvr[]; squad: LeaderboardSquad[]; penalty?: LeaderboardPenalty[]; me: { ovr: number | null; ovrRank: number | null; squad: number | null; squadRank: number | null; penalty?: number | null; penaltyRank?: number | null } };
export type EventPlayResult = { hits: { level: number; jar: number }[]; paid: number; jarFc: number; jackpotWins: { kind: 'special' | 'mini'; amount: number; time: number }[]; jackpot: ServerJackpot; wallet: Wallet };
// Quà admin tặng (supabase/migrations/202611090002_fco_admin_gifts.sql); claimed chỉ có ở danh sách của admin.
export type AdminGift = { id: number; rewards: EventReward[]; note: string; time: number; claimed?: boolean };
export type LedgerRow = { id?: number; time: number; login: string; delta: number; balance: number; reason: string; note: string | null; admin: boolean };
// Dòng cộng FC do admin thực hiện đổi được giữa nạp ('admin') và tặng ('admin_gift'), xem 202611090010_fco_admin_fc_gift.sql.
export const canMarkGift = (row: LedgerRow) => row.id !== undefined && row.admin && row.delta > 0 && (row.reason === 'admin' || row.reason === 'admin_gift');
export type GiftCodeRow = { hash: string; hint: string; rewards: EventReward[]; expires: string | null; created: string; used: number };
// Sổ nghi vấn gian lận (fco_admin_cheat_flags, migration 202611140010): mỗi HLV một dòng, mỗi loại một mục.
export type CheatKind = { kind: string; hits: number; last: number; detail: Record<string, unknown> | null; fresh: boolean };
// Nhật ký an ninh (202612020003): acc bị xoá + lệnh admin gần đây.
export type DeletedAccount = { user: string; login: string; name: string | null; how: string; by: string | null; ip: string | null; fc: number | null; bp: number | null; cards: number | null; at: number };
export type AdminAction = { admin: string | null; fn: string; aal: string | null; ip: string | null; at: number };
export type SecurityLog = { deleted: DeletedAccount[]; actions: AdminAction[] };
export type CheatSuspect = { user: string; login: string; name: string; locked: boolean; fresh: boolean; last: number; kinds: CheatKind[] };
export type GuardSummary = { suspects: number; anomalies: number; enforced: boolean; version: string | null };
export type AnomalyRow = { id: number; time: number; login: string; flags: string[]; bpBefore: number | null; bpAfter: number; cardsBefore: number | null; cardsAfter: number; packsBefore: number | null; packsAfter: number; history: string[]; reviewed: boolean };
export type StatsSummary = { registered: number; registeredToday: number; registered7: number; online: number; activeToday: number; active7: number; playSecondsToday: number; playSeconds7: number; playSecondsAll: number; topupFcToday: number; topupFc7: number; topupFc30: number; topupFcAll: number; topupVndToday: number; topupVnd7: number; topupVnd30: number; topupVndAll: number; payers: number };
export type StatsDay = { day: string; active: number; seconds: number; topupFc: number; topupVnd: number; registered: number };
export type StatsPlayer = { login: string; registered: number; lastSeen: number | null; online: boolean; playSeconds: number; playSecondsToday: number; topupFc: number; topupVnd: number; fc: number };
// Thống kê FC của chính người chơi (fco_my_fc_stats): topup = FC admin đã cộng, spent = FC đã chi cho Shop và sự kiện.
export type FcStats = { topup: number; spent: number };
// Quản lý tài khoản (fco_admin_accounts): total = mọi tài khoản, matched = số khớp tìm kiếm, accounts = trang hiện tại.
// name: tên HLV (migration 202611190001_fco_admin_accounts_name.sql), null = chưa có tên.
export type AdminAccount = { id: string; login: string; name?: string | null; registered: number; lastSeen: number | null; online: boolean; playSeconds: number; topupFc: number; topupVnd: number; fc: number; bp: number; cards: number; packs: number; hasSave: boolean; locked: boolean; admin: boolean; paused: boolean; unconfirmed?: boolean; sub?: boolean };
// online: số tài khoản đang online (migration 202611090014); chưa chạy migration thì không có.
export type AdminAccountList = { total: number; matched: number; online?: number; accounts: AdminAccount[]; now: number };
export const LEDGER_REASONS: Record<string, string> = { rename: 'Đổi tên HLV', admin: 'Admin nạp', admin_old: 'Admin nạp (trước reset)', daily: 'Quà ngày', shop: 'Mua gói', event: 'Chơi sự kiện', event_jar: 'Hũ sự kiện', jackpot: 'Jackpot', gift: 'Gift code', admin_gift: 'Admin tặng quà', admin_deduct: 'Admin trừ FC', reset: 'Admin reset tài khoản', topup_bonus: 'Khuyến mãi nạp', topup_milestone: 'Quà mốc nạp', dcss: 'Đường chuyền siêu sao', goat: 'G.O.A.T · quay ô', dcss_win: 'Thắng Đường chuyền siêu sao', tcss: 'Tuyển chọn siêu sao', tcss_win: 'Thắng Tuyển chọn siêu sao', tcdc: 'Thăng cấp đỉnh cao', tcdc_win: 'Thắng Thăng cấp đỉnh cao', pk_cup: 'Vô địch giải Penalty', album: 'Mua pack Sổ sưu tầm', album_win: 'Quà Sổ sưu tầm', tfc: 'Đổi sang TFC' };
export type AdminStats = { summary: StatsSummary; days: StatsDay[]; players: StatsPlayer[]; now: number };
// Bi Lắc (supabase/migrations/202611070005_fco_bilac.sql): quà {fc} / {bp} / {pack,count}; quà Giải Đặc Biệt / Phụ trả về {fc, jackpot}.
export type BilacReward = EventReward | { fc: number; jackpot: 'special' | 'mini' } | { jackpot: 'special' | 'mini' };
export type BilacSymbol = 'club' | 'fc' | 'special' | 'bp' | 'card';
export type BilacRow = { id: string; symbol: BilacSymbol | null; kind: 'triple' | 'pair' | 'mixed'; points: number; rewards: BilacReward[] };
export type BilacConfig = { symbols: { id: BilacSymbol; label: string }[]; rows: BilacRow[]; milestones: BilacMilestone[]; round: number; prices: { count: number; price: number }[]; shop?: BilacShopItem[] };
// Ô Shop quà tích lũy đặc biệt (202612110003_fco_bilac_shop.sql): unlock = tổng điểm mở khoá, claimed = HLV đã đổi (mỗi ô 1 lần).
export type BilacShopItem = { id: number; unlock: number; rewards: BilacReward[]; claimed: boolean };
// Đua top Bi Lắc (202612110005_fco_bilac_race.sql): top 10 theo điểm Bi Lắc kiếm trong đợt; endsAt = mốc chốt (ms); quà theo hạng (người dùng gửi sau).
export type BilacRaceRow = { rank: number; name: string; points: number; mine: boolean; effect?: NameEffect | null; club?: string | null };
// Đua top 2 đợt (202612110007_fco_bilac_race_rounds.sql): mỗi đợt bảng riêng, quà hạng dùng chung.
export type BilacRaceRound = { round: number; startsAt: number; endsAt: number; ended: boolean; top: BilacRaceRow[]; me: { points: number; rank: number | null }; rewards: { rank: number; rewards: BilacReward[]; note?: string }[] };
export type BilacRace = { rounds: BilacRaceRound[] };
export type BilacMilestone = { points: number; options: BilacReward[][]; once: boolean };
export type BilacPlay = { balls: BilacSymbol[]; row: string; points: number; reward: BilacReward };
export type BilacResult = { plays: BilacPlay[]; paid: number; points: number; jackpot: ServerJackpot; wallet: Wallet; save?: ServerRecord | null; miniFeed?: VqtgMiniWin[] };
// Vòng Quanh Thế Giới (supabase/migrations/202611130004_fco_vqtg.sql): mỗi lượt lắc roll, đi from → to; pick = được +1 Chỉ định,
// pool = trúng cả Quỹ BP. reward null khi ô không có quà (ô Chỉ định).
// Quà mốc Shop Đổi Vé có thêm phiếu giảm thuế {voucher, count}.
export type VqtgReward = BilacReward | { voucher: number; count: number };
export type VqtgMilestone = { idx: number; tickets: number; options: VqtgReward[][]; once: boolean; paidOnly: boolean };
// Đua top nhận quà hot: top 5 theo vé (fco_vqtg_top).
export type VqtgTopRow = { rank: number; name: string; tickets: number; mine: boolean; effect?: NameEffect | null; club?: string | null };
export type VqtgTop = { ended?: boolean; top: VqtgTopRow[]; me: { tickets: number; rank: number | null }; rewards: { rank: number; rewards: VqtgReward[]; note?: string }[] };
// Tin người trúng Mini Jackpot (BP) của VQTG, lưu riêng với bảng tin Jackpot FC.
export type VqtgMiniWin = { name: string; amount: number; time: number; mine: boolean };
export type VqtgConfig = { tiles: import('./vqtg').VqtgTile[]; prices: { count: number; price: number }[]; bpPool: number; milestones?: VqtgMilestone[]; round?: number; miniFeed?: VqtgMiniWin[] };
export type VqtgPlay = { roll: number; from: number; to: number; kind: import('./vqtg').VqtgTileKind; reward: BilacReward | null; pick?: number; pool?: boolean; tickets?: number };
export type CtpPlay = { roll: number; steps: number; from: number; to: number; kind: import('./ctp').CtpCellKind; reward: BilacReward | null; points: number; double: boolean; bonus: boolean; rail?: string; slot?: number; free?: number; lucky?: number };
// Thẻ Cơ Hội (202611220003_fco_ctp_cards.sql): lần bấm chơi tạo 2 bộ quà A / B chờ chọn (fco_ctp_pick).
export type CtpOutcome = { plays: CtpPlay[]; pos: number; ptsWon: number; freeWon: number };
export type CtpPending = { count: number; mode: 'fc' | 'free'; paid: number; exclude: string[] | null; outcomes: CtpOutcome[] };
export type CtpPendingResult = { pending: CtpPending; paid: number; wallet: Wallet };
// Đường chuyền siêu sao (202612040002_fco_dcss.sql): máy chủ quyết xu sút (disc) + ô quà (slot 0..5 = mức 1, 2, 3, 5, 10, 20 điểm).
// x2 = lượt được Thẻ nhân đôi (quà + điểm đã nhân sẵn).
// jackpot (202612040017_fco_dcss_jackpot.sql): lượt này trúng thêm Giải đặc biệt / Giải mini đặc biệt từ quỹ Jackpot FC chung (quà ô vẫn nhận).
export type DcssShot = { disc: import('./dcss-prizes').DcssDiscId; slot: number; points: number; reward: EventReward; x2?: boolean; jackpot?: { kind: 'special' | 'mini'; fc: number } };
// Bảng chiến thuật (202612040004_fco_dcss_tactics.sql): boards = Bảng chưa mở, board = Bảng đang mở dở (3 thẻ), special = lượt chơi đặc biệt, x2 = số lượt nhân đôi còn lại,
// coupons = % các phiếu giảm giá đang có, cards = Thẻ Cơ Hội / Khí Vận, missions = nhiệm vụ chiến thuật đang làm. Máy chủ chưa chạy 0004 thì các trường này không có.
export type DcssTacticCardRef = { kind: import('./dcss-tactics').DcssTacticKind; tier: 'pro' | 'world' | 'legend' };
export type DcssMission = { tier: 'pro' | 'world' | 'legend'; need: number; done: number; packs: string[] };
export type DcssState = { points: number; plays: number; firstDone: boolean; boards?: number; board?: DcssTacticCardRef[] | null; special?: number; x2?: number; coupons?: number[];
  cards?: { chance: number; luck: number }; missions?: DcssMission[];
  // Vòng Quay Đặc Biệt (202612040006_fco_dcss_wheel.sql): plays = lượt đã trả FC, claimed = các mốc đã nhận (5 … 50), tickets = lượt quay còn, spins = đã quay.
  wheel?: { plays: number; claimed: number[]; tickets: number; spins: number };
  // Thẻ Cơ Hội (202612040007_fco_dcss_cards.sql): 2 bộ quà đang chờ chọn (null = không có).
  pending?: DcssPending | null;
  // Tự chọn siêu sao (202612040010_fco_dcss_draft.sql): Huy Hiệu đang có và số lần đã tuyển chọn.
  badges?: number; draftOpened?: number;
  // Quà mốc từ 100 điểm (202612040016_fco_dcss_milestones.sql): picked = số lần đã chọn ở từng mốc "chọn 1 trong 3"; mid / end = mốc 750 / 1.500
  // (used = lượt mở thưởng đã dùng, pity = số lần trượt liên tiếp, midTokens = lượt chọn quà mốc 750); shopTokens = lượt chọn quà Shop, shop = số lần đã đổi từng ô.
  ms?: DcssMsState };
export type DcssMsState = { picked: Record<string, number>; midUsed: number; midTokens: number; midPity: number; endUsed: number; endPity: number; shopTokens: number; shop: Record<string, number> };
// Kết quả chọn quà mốc / mở thưởng / đổi Shop: hit + reward khi mở thưởng trúng thẻ cầu thủ.
export type DcssMsResult = { hit?: boolean; chance?: number; reward?: { player: number; level: number } | null; state: DcssState; wallet: Wallet; save?: ServerRecord | null };
// picks = Chọn nhanh nhiều lượt ở một mốc (202612050006_fco_dcss_ms_quick.sql): mỗi phần tử 1 lượt, giá trị = phần quà 0 / 1 / 2.
export type DcssMsAction = { pick: [points: number, option: number] } | { picks: [points: number, options: number[]] } | { spin: 'mid' | 'end' } | { shop: number };
export type DcssDraftResult = CtpDraftResult & { state: DcssState };
export type DcssPending = { count: number; paid: number; special: boolean; coupon: number | null; luck: string[] | null; sets: DcssShot[][]; pts: number[] };
export type DcssConfig = { open: boolean; state: DcssState };
// Sự kiện G.O.A.T (202612090006_fco_goat_spin.sql): hits = các ô đã trúng trong vòng hiện tại (0 … 9), trúng đủ 10 ô thì sang vòng mới.
// claimed (202612100006_fco_goat_once_cells.sql): các ô 'chỉ trúng 1 lần' (ô 1 C.Ronaldo, ô 6 L.Messi) tài khoản đã nhận — không quay ra nữa.
export type GoatState = { round: number; hits: number[]; spins: number; spent: number; claimed?: number[] };
// prizes (202612090007_fco_goat_prizes.sql): quà từng ô theo chỉ số 0 … 9, null = ô chưa có quà. reward = quà ô vừa trúng; save = kho máy chủ sau khi cộng (null nếu kho chưa lên máy chủ → game tự cộng).
export type GoatPrize = { bp: number } | { pack: string; count: number } | null;
export type GoatConfig = { open: boolean; rules: { cells: number; prices: number[]; prizes?: GoatPrize[]; weights?: number[]; once?: number[] }; state: GoatState };
// Quay nhiều lượt một lần (202612100007_fco_goat_spin_many.sql, nút QUAY 10 LẦN): cells / rewards theo thứ tự từng lượt, paid = tổng FC.
// Lịch sử nhận quà G.O.A.T (202612100016_fco_goat_history.sql): mỗi lần bấm quay 1 dòng, quà đúng lúc quay.
export type GoatHistRow = { at: string; count: number; paid: number; cells: number[]; rewards: GoatPrize[] };
export type GoatSpinManyResult = { cells: number[]; rewards: GoatPrize[]; paid: number; save?: ServerRecord | null; state: GoatState; wallet: Wallet };
export type GoatSpinResult = { cell: number; paid: number; done: boolean; round: number; reward?: GoatPrize; save?: ServerRecord | null; state: GoatState; wallet: Wallet };
// BXH ngày + BXH tổng Đường chuyền siêu sao (202612040019_fco_dcss_rank.sql): Top 10 + hạng của tôi; tổng kết thúc lúc endsAt (ms), ended = đã chốt.
// Lịch sử nhận quà Đường chuyền siêu sao (202612040020_fco_dcss_history.sql): 'shot' = từng cú sút, loại khác = mỗi lần nhận một dòng (at = mili giây).
export type DcssHistKind = 'shot' | 'ms' | 'wheel' | 'tactic';
export type DcssHistShot = { at: number; shot: DcssShot };
export type DcssHistRow = { at: number; title: string; data: unknown[] };
export type DcssTopRow = { rank: number; name: string; points: number; mine: boolean; effect?: NameEffect | null; club?: string | null };
export type DcssTopMe = { points: number; rank: number | null };
export type DcssTop = { day: { date: string; top: DcssTopRow[]; me: DcssTopMe }; all: { endsAt: number; ended: boolean; top: DcssTopRow[]; me: DcssTopMe } };
export type DcssResult = { plays: DcssShot[]; paid: number; special?: boolean; coupon?: number | null; missions?: DcssMission[]; pending?: DcssPending | null; luck?: string[] | null; chosen?: number;
  state: DcssState; wallet: Wallet; save?: ServerRecord | null; jackpot?: ServerJackpot | null };
export type DcssGift = { disc: import('./dcss-prizes').DcssDiscId; slot: number; reward: EventReward };
// Chọn nhanh (202612040005_fco_dcss_quick_pick.sql): mỗi Bảng đã xử lý (3 thẻ + thẻ tự chọn) và quà Thẻ quà tặng gộp.
export type DcssQuickResult = { picks: { cards: DcssTacticCardRef[]; index: number }[]; prizes: DcssGift[]; state: DcssState; wallet: Wallet; save?: ServerRecord | null };
export type DcssWheelSpin = { spins: { slot: number; reward: import('./dcss-wheel').DcssWheelReward & { count?: number } }[]; state: DcssState; wallet: Wallet; save?: ServerRecord | null };
export type DcssTacticPick = { card: DcssTacticCardRef; prizes: DcssGift[]; state: DcssState; wallet: Wallet; save?: ServerRecord | null };
export type CtpResult = { plays: CtpPlay[]; paid: number; pos: number; points: number; free: number; lucky: number; jackpot: ServerJackpot; wallet: Wallet; save?: ServerRecord | null };
export type VqtgResult = { plays: VqtgPlay[]; paid: number; picks: number; pos: number; tickets: number; bpPool: number; jackpot: ServerJackpot; wallet: Wallet; save?: ServerRecord | null; miniFeed?: VqtgMiniWin[] };
export const LOGIN_FOR_FC = 'Hãy đăng nhập tài khoản để dùng FC.';

const MESSAGES: Record<string, string> = {
  FCO_CLIENT_BLOCKED: 'Bản game này không phải bản chính thức nên không kết nối được máy chủ. Hãy chơi tại https://tfcvip.com',
  FCO_TOPUP_NO_EVENT: 'Hiện không có sự kiện nạp tích luỹ.',
  FCO_TOPUP_EVENT_BAD: 'Thời gian sự kiện không hợp lệ (giờ kết thúc phải sau giờ bắt đầu).',
  FCO_TOPUP_EVENT_OVERLAP: 'Trùng thời gian với một sự kiện nạp tích luỹ khác.',
  FCO_MILESTONE_NOT_REACHED: 'Bạn chưa nạp đủ để nhận mốc này.',
  FCO_MILESTONE_NOT_FOUND: 'Mốc nạp này không còn.',
  FCO_MILESTONE_BAD: 'Mốc nạp không hợp lệ (số FC nguyên dương, không trùng, mỗi mốc 1–10 phần quà, tối đa 20 mốc).',
  FCO_TOPUP_BAD_AMOUNT: 'Số tiền nạp phải từ 5.000đ tới 50.000.000đ và chẵn nghìn.',
  FCO_TOPUP_TOO_MANY: 'Bạn đang có 5 đơn nạp chưa xử lý. Huỷ bớt đơn cũ hoặc chờ admin duyệt.',
  FCO_TOPUP_NOT_FOUND: 'Không tìm thấy đơn nạp.',
  FCO_TOPUP_BAD_TIERS: 'Mốc khuyến mãi không hợp lệ (số tiền chẵn nghìn, không trùng, tối đa 20 mốc).',
  FCO_NOT_ENOUGH_FC: 'Không đủ FC.',
  FCO_GOLD_INVALID: 'Không chọn được CSA vàng này cho thẻ (chưa đủ cấp, sai mùa, sai nhóm GK hoặc trùng CSA khác).',
  FCO_GOLD_SLOT: 'Ô CSA vàng không hợp lệ.',
  FCO_PICK_INVALID: 'Không chọn được chỉ số ẩn này cho thẻ (chưa đủ cấp hoặc sai nhóm thủ môn).',
  FCO_PICK_SLOT: 'Ô chỉ số ẩn không hợp lệ.',
  FCO_NAME_LENGTH: 'Tên HLV cần từ 3 đến 24 ký tự.',
  FCO_NAME_CHARS: 'Tên HLV chỉ dùng chữ, số, dấu cách, dấu chấm, gạch ngang và gạch dưới.',
  FCO_NAME_RESERVED: 'Tên này không được dùng (dễ nhầm với admin / hỗ trợ).',
  FCO_NAME_SAME: 'Tên mới giống tên hiện tại.',
  FCO_NAME_TAKEN: 'Tên này đã có HLV khác dùng. Hãy chọn tên khác.',
  FCO_NAME_COOLDOWN: 'Mỗi 3 ngày chỉ đổi tên được 1 lần.',
  FCO_NOT_ENOUGH_STP: 'Không đủ Star Point.',
  FCO_NOT_ENOUGH_TFC: 'Không đủ TFC. Hãy đổi thêm từ FC.',
  FCO_BAD_CLUB: 'Logo CLB không hợp lệ.',
  FCO_RANKED_TEAM: 'Bộ đội hình đang dùng chưa đủ 11 cầu thủ.',
  FCO_RANKED_WEEKLY_CLOSED: 'GLXH 2.0 đã đóng. Hãy chuyển sang GLXH thường.',
  FCO_RANKED_BANNED: 'Có thẻ thuộc mùa bị cấm hoặc chưa rõ mùa. Hãy chọn lại cầu thủ.',
  FCO_RANKED_WEEK_CHANGED: 'Đã sang tuần mới. Hãy kiểm tra lại danh sách mùa bị cấm trước khi tìm trận.',
  FCO_RANKED_BANS_UNAVAILABLE: 'Máy chủ chưa có đủ 20 mùa thẻ. Vui lòng thử lại sau.',
  FCO_RANKED_CARD: 'Đội hình có thẻ không còn trong kho. Hãy kiểm tra lại Đội hình.',
  FCO_RANKED_WAGE: 'Đội hình vượt mức lương 400. Hãy giảm lương đội hình ở mục Đội hình rồi đá GLXH.',
  FCO_DUEL_TOO_FAST: 'Đợi vài giây rồi vào ván tiếp theo.',
  FCO_DUEL_RUN: 'Ván này đã dừng vì bạn vào ván khác ở nơi khác. Hãy vào ván mới.',
  FCO_DUEL_NO_CARDS: 'Máy chủ chưa có bảng chỉ số thẻ. Admin cần bấm Đồng bộ dữ liệu, trong lúc đó bạn vẫn chơi thử được.',
  FCO_RANKED_TOO_FAST: 'Đợi vài giây rồi đá trận tiếp theo.',
  FCO_RANKED_EARLY: 'Trận đấu chưa kết thúc.',
  FCO_RANKED_IN_PROGRESS: 'Bạn đang có một trận chưa kết thúc.',
  FCO_RANKED_NO_MATCH: 'Trận này đã kết thúc.',
  FCO_BAD_PASSWORD: 'Mật khẩu phải từ 6 đến 72 ký tự.',
  FCO_DEVICE_LIMIT: 'Thiết bị này đã nhận phần quà này cho một tài khoản khác. Mỗi thiết bị chỉ một tài khoản được nhận.',
  // Acc phụ (migration 202611220017): chỉ để mở gói / đập thẻ, không dùng chợ, GLXH, sự kiện jackpot, gift code, nạp.
  FCO_SUB_ACCOUNT: 'Acc phụ không dùng được chức năng này (chỉ mở gói, mua thẻ hệ thống bán, bán thẻ cho hệ thống, đập thẻ và chơi Cờ tỷ phú).',
  FCO_PVP_CLOSED: 'Penalty đối kháng đang chạy thử, sắp mở cho mọi người.',
  FCO_PVP_BUSY: 'Bạn đang ở một trận / phòng Penalty đối kháng khác.',
  FCO_PVP_NO_ROOM: 'Không tìm thấy phòng với mã này, hoặc phòng đã có người vào.',
  FCO_PVP_OWN_ROOM: 'Đây là phòng của bạn, hãy gửi mã cho người khác nhập.',
  FCO_PVP_NOT_FOUND: 'Không tìm thấy trận Penalty đối kháng.',
  FCO_PVP_BAD_PICK: 'Lựa chọn sút / bắt không hợp lệ.',
  FCO_CUP_BUSY: 'Bạn đang ở một giải đấu Penalty (chưa bị loại), xong giải mới vào trận / giải khác được.',
  FCO_CUP_NOT_FOUND: 'Không tìm thấy giải với mã này, hoặc giải đã bắt đầu / đã huỷ.',
  FCO_CUP_FULL: 'Giải đã đủ đội.',
  FCO_CUP_STARTED: 'Giải đã bắt đầu nên không rời được; vắng mặt thì máy đá thay.',
  FCO_CUP_BAD_SIZE: 'Số đội phải là 4, 8, 16 hoặc 32.',
  FCO_SUB_MARKET: 'Acc phụ ở TTCN chỉ mua thẻ hệ thống bán và bán thẻ cho hệ thống (hệ thống mua ngay). Không đặt mua chờ và không giao dịch với người chơi khác.',
  FCO_SUB_TOPUP: 'Acc phụ không nhận FC kiểu Nạp (sẽ tính vào doanh thu). Hãy chọn Tặng quà.',
  FCO_SUB_LOGIN: 'Tên đăng nhập acc phụ cần 3–24 ký tự, chỉ gồm chữ a–z, số và dấu gạch dưới.',
  FCO_SUB_TAKEN: 'Tên đăng nhập này đã có tài khoản dùng.',
  FCO_SUB_ADMIN: 'Không đánh dấu tài khoản admin là acc phụ.',
  FCO_SUB_OPEN_ORDERS: 'Tài khoản còn lệnh chợ đang mở. Huỷ hết lệnh ở TTCN rồi đánh dấu acc phụ.',
  FCO_STP_MISSION_INCOMPLETE: 'Bạn chưa hoàn thành nhiệm vụ này hôm nay.',
  FCO_STP_MISSION_CLAIMED: 'Bạn đã nhận thưởng nhiệm vụ này hôm nay.',
  FCO_STP_MISSION_UNKNOWN: 'Nhiệm vụ không tồn tại.',
  FCO_STP_PACKAGE: 'Gói Star Point này không còn bán.',
  FCO_STP_DAILY_LIMIT: 'Bạn đã mua gói này hôm nay. Mỗi gói Star Point mua 1 lần mỗi ngày, làm mới lúc 00:00.',
  FCO_NO_VOUCHER: 'Bạn không còn phiếu giảm thuế này.',
  FCO_VOUCHER_USELESS: 'Phiếu này không giảm thêm thuế: phiếu không cộng dồn với hạng tài khoản hay gói thành viên.',
  FCO_BAD_VOUCHER: 'Phiếu giảm thuế không hợp lệ.',
  FCO_DAILY_CLAIMED: 'Bạn đã nhận quà hôm nay. Hẹn gặp lại vào ngày mai!',
  FCO_GIFT_INVALID: 'Gift code không đúng.',
  FCO_MISSION_NOT_DONE: 'Nhiệm vụ chưa hoàn thành.',
  FCO_MISSION_CLAIMED: 'Bạn đã nhận thưởng nhiệm vụ này trong kỳ này.',
  FCO_MISSION_UNKNOWN: 'Nhiệm vụ không còn. Hãy mở lại bảng nhiệm vụ.',
  FCO_GIFT_TOO_MANY: 'Bạn nhập sai gift code quá nhiều lần. Hãy thử lại sau 10 phút.',
  FCO_GIFT_EXPIRED: 'Gift code đã hết hạn.',
  FCO_GIFT_USED: 'Bạn đã dùng gift code này rồi.',
  FCO_GIFT_EXISTS: 'Code này đã có.',
  FCO_GIFT_BAD_REWARDS: 'Phần quà không hợp lệ (gói 1–1.000, BP 1–10^15, STP 1–100.000; mỗi mốc 1–10 phần quà, tối đa 20 mốc, không trùng mốc).',
  FCO_PACK_NOT_FOUND: 'Có gói không tồn tại trên máy chủ. Kiểm tra mã gói hoặc bấm Đồng bộ dữ liệu ở Quản trị FC trước.',
  FCO_NO_FREE_PLAYS: 'Bạn không có lượt chơi miễn phí. Hãy làm nhiệm vụ để nhận thêm.',
  FCO_EVENT_CLOSED: 'Sự kiện chưa mở hoặc đã kết thúc.',
  FCO_EVENT_ENDED: 'Sự kiện đã kết thúc — không chơi thêm được, quà chưa nhận vẫn nhận được.',
  FCO_CTP_PENDING: 'Bạn còn một lượt dùng Thẻ Cơ Hội chưa chọn bộ quà. Hãy chọn bộ quà trước.',
  FCO_CTP_NO_PENDING: 'Không còn lượt nào chờ chọn bộ quà.',
  FCO_CTP_NO_CARD: 'Bạn không còn thẻ này.',
  FCO_CTP_BAD_EXCLUDE: 'Hãy chọn đúng 3 màu muốn bỏ.',
  FCO_CTP_NO_BADGE: 'Bạn chưa có Huy Hiệu Tuyển Chọn.',
  FCO_CTP_DRAFT_SIZE: 'Số cầu thủ chọn chưa đúng yêu cầu của lượt này. Hãy tải lại trang.',
  FCO_CTP_DRAFT_PLAYER: 'Có cầu thủ không thuộc danh sách tuyển chọn.',
  FCO_CTP_DRAFT_PRICE: 'Có cầu thủ chưa có giá thị trường, hãy chọn người khác.',
  FCO_CTP_DRAFT_CAP: 'Tổng giá trị nhóm cầu thủ vượt 6 tỷ BP (giá vừa thay đổi?). Hãy bớt cầu thủ đắt.',
  FCO_MISSION_NOT_READY: 'Bạn chưa thắng trận GLXH nào sau khi nhận nhiệm vụ.',
  FCO_MISSION_DONE: 'Bạn đã nhận thưởng nhiệm vụ này hôm nay.',
  FCO_MISSION_INCOMPLETE: 'Chưa hoàn thành nhiệm vụ.',
  FCO_MILESTONE_CLAIMED: 'Bạn đã nhận quà mốc này rồi.',
  FCO_MILESTONE_LOCKED: 'Chưa đủ điểm để nhận quà mốc này.',
  FCO_MILESTONE_CHOICE: 'Hãy chọn một phần quà.',
  // Shop quà tích lũy đặc biệt Bi Lắc (202612110003_fco_bilac_shop.sql).
  FCO_BILAC_SHOP_UNKNOWN: 'Quà này không còn trong shop.',
  FCO_BILAC_SHOP_LOCKED: 'Chưa đủ điểm để mở khóa quà này.',
  FCO_BILAC_SHOP_CLAIMED: 'Bạn đã đổi quà này rồi (mỗi quà 1 lần).',
  FCO_BILAC_SHOP_NO_TURNS: 'Hết lượt chọn quà ở mốc vòng — tích thêm điểm để có lượt mới.',
  FCO_ADMIN_ONLY: 'Chỉ admin mới dùng được chức năng này.',
  FCO_ADMIN_MFA: 'Cần nhập mã xác thực 2 lớp (Google Authenticator) trước khi dùng quyền admin. Đóng rồi mở lại trang Quản trị để nhập mã.',
  FCO_USER_NOT_FOUND: 'Không tìm thấy tài khoản này.',
  FCO_NOT_CUSTOM_CARD: 'Thẻ này không phải thẻ riêng của sự kiện Tạo thẻ.',
  FCO_BAD_LEVEL: 'Cấp thẻ phải từ +1 đến +13.',
  FCO_PIN_FORMAT: 'Mật khẩu cấp 2 phải gồm đúng 4 chữ số.',
  FCO_MAINTENANCE: 'Game đang bảo trì. Vui lòng quay lại sau.',
  FCO_ACCOUNT_PAUSED: `.`,
  FCO_NOT_VERIFIED: 'Tài khoản chưa xác nhận. Hãy nhập mã xác nhận do admin cấp.',
  FCO_BAD_NOTE: 'Ghi chú tối đa 200 ký tự.',
  FCO_MYCARD_NO_TICKET: 'Người chơi này chưa có vé tạo thẻ loại này.',
  FCO_MYCARD_OVR: 'OVR vượt mức tối đa của vé.',
  FCO_MYCARD_INFO: 'Thông tin thẻ chưa đầy đủ hoặc không hợp lệ.',
  FCO_MYCARD_NO_TURN: 'Bạn không còn lượt tạo thẻ loại này. Mở lại trang sự kiện để xem lượt mới nhất.',
  FCO_MYCARD_TOO_FAST: 'Bạn vừa gửi xong, đợi vài giây rồi gửi lại.',
  FCO_MYCARD_PHOTO: 'Ảnh không hợp lệ hoặc quá nặng. Hãy chọn ảnh JPG, PNG hoặc WebP khác.',
  FCO_MYCARD_CLOSED: 'Thông tin này đã đóng. Tải lại danh sách để xem mới nhất.',
  FCO_ANNIV_CLOSED: 'Hiện đã đóng nhận tên cầu thủ.',
  FCO_ANNIV_NAME: 'Tên cầu thủ chưa hợp lệ (2–40 ký tự).',
  FCO_ANNIV_ONE: 'Mỗi lần chỉ nhập 1 cầu thủ. Gửi xong rồi nhập người tiếp theo.',
  FCO_ANNIV_DUP: 'Bạn đã gửi cầu thủ này rồi.',
  FCO_ANNIV_TOO_FAST: 'Bạn gửi hơi nhanh, đợi 1 giây rồi gửi lại.',
  FCO_FEEDBACK_BODY: 'Nội dung góp ý từ 10 đến 1.000 ký tự.',
  FCO_FEEDBACK_TOO_FAST: 'Bạn vừa gửi xong, đợi 10 giây rồi gửi tiếp.',
  FCO_FEEDBACK_LIMIT: 'Bạn đã gửi đủ 10 góp ý trong 24 giờ, quay lại sau nhé.',
  FCO_FEEDBACK_GONE: 'Góp ý này không còn. Bấm Tải lại để xem danh sách mới nhất.',
  FCO_NO_ACCOUNTS: 'Chưa chọn tài khoản nào.',
  FCO_ADMIN_PROTECTED: 'Không thể khoá hoặc xoá tài khoản admin.',
  FCO_ACCOUNT_LOCKED: ACCOUNT_LOCKED_MESSAGE,
  FCO_OTHER_DEVICE: OTHER_DEVICE_MESSAGE,
  FCO_PAGE_SESSION: 'Hãy mở game để làm việc này.',
  FCO_BAD_AMOUNT: 'Số FC không hợp lệ.',
  FCO_BAD_BP: 'Số BP không hợp lệ.',
  FCO_BAD_UPGRADE_RATE: 'Tỉ lệ đập thẻ phải từ 0 đến 100%, tối đa 2 số lẻ, và chỉ chỉnh được từ +14 trở lên.',
  FCO_LEDGER_NOT_FOUND: 'Không tìm thấy dòng sổ cái này.',
  FCO_LEDGER_NOT_ADMIN_CREDIT: 'Chỉ đổi được lần cộng FC do admin thực hiện.',
  // Kho thẻ trên máy chủ (202611100013_fco_inventory_server.sql). Mã dài đứng trước mã là phần con của nó.
  FCO_CATALOG_MISSING: 'Máy chủ chưa có dữ liệu game. Admin cần đồng bộ dữ liệu ở Quản trị FC.',
  FCO_CATALOG_STALE: 'Dữ liệu game vừa thay đổi. Hãy tải lại trang rồi thử lại.',
  FCO_CATALOG_INVALID: 'Dữ liệu đồng bộ không hợp lệ, hãy đồng bộ lại.',
  FCO_UPDATE_REQUIRED: 'Game đã có bản mới. Hãy tải lại trang.',
  FCO_NO_SAVE: 'Chưa tải được kho thẻ trên máy chủ. Hãy tải lại trang.',
  FCO_INVENTORY_LOCAL: 'Kho thẻ chưa chuyển lên máy chủ.',
  FCO_NO_PACKS: 'Hãy chọn vật phẩm còn trong kho để mở.',
  FCO_BAD_COUNT: 'Số lượng không hợp lệ.',
  FCO_WHEEL_NO_SPINS: 'Không đủ lượt quay. Thắng trận GLXH để nhận thêm lượt.',
  FCO_DCSS_NO_BOARD: 'Bạn chưa có Bảng chiến thuật nào để mở.',
  FCO_DCSS_NO_SPECIAL: 'Bạn không đủ lượt chơi đặc biệt.',
  FCO_DCSS_NO_COUPON: 'Bạn không còn thẻ giảm giá này.',
  FCO_DCSS_WHEEL_LOCKED: 'Chưa đạt mốc này hoặc mốc đã được nhận.',
  FCO_DCSS_NO_TICKET: 'Bạn không đủ lượt quay.',
  FCO_DCSS_NO_CARD: 'Bạn không đủ thẻ để dùng cho lượt chơi này.',
  FCO_DCSS_PENDING: 'Bạn còn 2 bộ quà Thẻ Cơ Hội chưa chọn — chọn 1 bộ rồi chơi tiếp.',
  FCO_DCSS_NO_PENDING: 'Không có bộ quà nào đang chờ chọn.',
  FCO_DCSS_MS_LOCKED: 'Chưa đạt mốc này hoặc đã nhận hết lượt chọn quà ở đây.',
  FCO_DCSS_MS_BAD: 'Quà mốc không hợp lệ. Hãy tải lại trang.',
  FCO_DCSS_NO_SPIN: 'Bạn chưa có lượt mở thưởng ở mốc này (mỗi vòng 1.500 điểm có 1 lượt).',
  FCO_DCSS_NO_PICK: 'Bạn chưa có lượt chọn quà (nhận khi mở thưởng mốc 1.500 không trúng thẻ cầu thủ).',
  FCO_DCSS_NO_BADGE: 'Bạn chưa có Huy hiệu Nâng Cấp (đổi ở mốc 10.500 điểm).',
  FCO_DCSS_DRAFT_SIZE: 'Số cầu thủ chọn chưa đúng yêu cầu của lượt này. Hãy tải lại trang.',
  FCO_DCSS_DRAFT_PLAYER: 'Có cầu thủ không thuộc danh sách mùa & cấp thẻ áp dụng.',
  FCO_DCSS_DRAFT_PRICE: 'Có cầu thủ chưa có giá thị trường, hãy chọn người khác.',
  FCO_DCSS_DRAFT_CAP: 'Tổng giá trị nhóm cầu thủ vượt 10.000M BP (giá vừa thay đổi?). Hãy bớt cầu thủ đắt.',
  FCO_TCDC_BAD_LUCK: 'Thẻ khí vận: hãy bấm chọn 1 ô quà trên bàn để loại.',
  FCO_TCDC_NO_BADGE: 'Bạn chưa có Huy Hiệu Thăng Cấp Đỉnh Cao (quà Shop mốc 9.100 điểm).',
  FCO_TCDC_DRAFT_CAP: 'Tổng giá trị nhóm cầu thủ vượt 300M BP (giá vừa thay đổi?). Hãy bớt cầu thủ đắt.',
  FCO_TCSS_BAD_LUCK: 'Thẻ khí vận: chọn đúng 2 cầu thủ khác nhau để loại.',
  FCO_TCSS_PENDING: 'Bạn còn 2 bộ quà Thẻ cơ hội chưa chọn — chọn 1 bộ rồi chơi tiếp.',
  FCO_TCSS_NO_PENDING: 'Không có bộ quà nào đang chờ chọn.',
  FCO_TCSS_NO_CARD: 'Bạn không đủ thẻ để dùng cho lượt chơi này.',
  FCO_TCSS_NO_FREE: 'Bạn chưa có lượt miễn phí: nhận nhiệm vụ rồi thắng 1 trận GLXH (mỗi ngày 1 lượt).',
  FCO_TCSS_BAD_MS: 'Quà mốc không hợp lệ. Hãy tải lại trang.',
  FCO_TCSS_MS_NONE: 'Chưa đạt mốc này hoặc đã hết lượt chọn quà ở đây.',
  FCO_TCSS_SHOP_LOCKED: 'Chưa đủ điểm để mở khoá quà này.',
  FCO_TCSS_SHOP_CLAIMED: 'Bạn đã đổi quà này rồi.',
  FCO_TCSS_NO_SPIN: 'Bạn chưa có lượt Vòng quay đặc biệt — bấm hộp quà ở mốc đã mở để nhận lượt (mỗi 5 lượt chơi bằng FC mở 1 mốc).',
  FCO_TCSS_WHEEL_LOCKED: 'Mốc này chưa mở — chơi thêm lượt bằng FC để mở.',
  FCO_TCSS_WHEEL_CLAIMED: 'Bạn đã nhận lượt quay ở mốc này rồi.',
  FCO_TCSS_WHEEL_NONE: 'Không còn mốc nào để nhận lượt quay.',
  FCO_TCSS_NO_BADGE: 'Bạn chưa có Huy Hiệu Tuyển Chọn Siêu Sao (quà Shop mốc 12.600 điểm).',
  FCO_TCSS_DRAFT_CAP: 'Tổng giá trị nhóm cầu thủ vượt 7.000M BP (giá vừa thay đổi?). Hãy bớt cầu thủ đắt.',
  FCO_PACK_UNAVAILABLE: 'Gói này hiện không mở hoặc mua được.',
  FCO_PACK_EMPTY: 'Gói này chưa có cầu thủ.',
  FCO_NOT_CHOOSE_PACK: 'Gói này không phải gói chỉ định.',
  FCO_CHOOSE_PACK: 'Đây là gói chỉ định: hãy chọn cầu thủ muốn nhận.',
  FCO_NOT_ENOUGH_PACKS: 'Không còn đủ gói trong kho.',
  FCO_BAD_DRAFT: 'Danh sách cầu thủ đã chọn không hợp lệ.',
  // Quản lý tỷ lệ mở thẻ (202612240009_fco_pack_odds.sql).
  FCO_ODDS_REQUEST: 'Yêu cầu mở gói không hợp lệ. Hãy tải lại trang rồi mở lại.',
  FCO_ODDS_CONFLICT: 'Gói này vừa có phiên bản mới (tab khác hoặc admin khác xuất bản). Hãy tải lại gói rồi xuất bản lại.',
  FCO_ODDS_PACK_KIND: 'Chỉ cấu hình được gói rút ngẫu nhiên đang có trên máy chủ (không phải gói chỉ định hay phiếu).',
  FCO_ODDS_TOTAL: 'Tổng tỷ lệ không đúng 100%.',
  FCO_ODDS_NEGATIVE: 'Có tỷ lệ hoặc trọng số bằng 0, âm hoặc không phải số nguyên hợp lệ.',
  FCO_ODDS_EMPTY_GROUP: 'Có nhóm tỷ lệ không có cầu thủ nào, hoặc danh sách thẻ trống / quá dài.',
  FCO_ODDS_REPEATED_CARD: 'Có thẻ xuất hiện hai lần trong cấu hình.',
  FCO_ODDS_BAD_CARD: 'Có thẻ không khớp dữ liệu máy chủ (mã thẻ, cấp hoặc OVR). Hãy Đồng bộ dữ liệu ở Kho thẻ rồi thử lại.',
  FCO_ODDS_BAD_BP: 'Có thẻ thiếu giá BP hoặc giá khác bảng giá trên máy chủ. Hãy Đồng bộ dữ liệu ở Kho thẻ rồi thử lại.',
  FCO_ODDS_NO_VERSION: 'Không tìm thấy phiên bản cấu hình này.',
  FCO_ODDS_INVALID: 'Cấu hình tỷ lệ không hợp lệ.',
  FCO_ODDS_BROKEN: 'Cấu hình tỷ lệ của gói này đang lỗi, gói chưa bị trừ. Hãy báo admin.',
  FCO_BAD_TARGET: 'Chọn thẻ chính có cấp cộng dưới +16.',
  FCO_BAD_MATERIALS: 'Cần chọn từ 1 đến 5 thẻ nguyên liệu khác nhau.',
  FCO_MATERIAL_MISSING: 'Nguyên liệu không còn trong kho.',
  FCO_MATERIAL_LOCKED: 'Có thẻ nguyên liệu đang bị khóa.',
  FCO_MIN_BARS: 'Thẻ riêng cần ít nhất 1 vạch năng lượng mới đập được.',
  FCO_PROTECT_BARS: 'Thẻ đặc biệt cần ít nhất 2 vạch năng lượng mới được bảo vệ. Lượt này chưa đập, không mất gì.',
  FCO_UNKNOWN_PLAYER: 'Không tìm thấy cầu thủ này trong dữ liệu máy chủ.',
  FCO_BAD_PROTECTION: 'Mức bảo vệ nâng cấp không hợp lệ.',
  FCO_PROTECTION_LEVEL: 'Bảo vệ nâng cấp chỉ áp dụng cho thẻ từ +6.',
  FCO_NO_PRICE: 'Thẻ này chưa có giá.',
  FCO_NOT_ENOUGH_BP: 'Không đủ BP.',
  FCO_ALBUM_CLOSED: 'Sổ sưu tầm chưa mở.',
  FCO_ALBUM_CLAIMED: 'Bạn đã nhận rồi.',
  FCO_ALBUM_MISSION: 'Chưa hoàn thành nhiệm vụ này.',
  FCO_ALBUM_LIMIT: 'Vượt số pack được mua hôm nay. Hãy giảm số lượng.',
  FCO_ALBUM_EMPTY: 'Sổ chưa có lá bài nào để mở. Pack của bạn vẫn còn nguyên.',
  FCO_ALBUM_NO_PACK: 'Bạn không còn đủ pack.',
  FCO_ALBUM_NO_REWARD: 'Quà trang này chưa được cập nhật.',
  FCO_ALBUM_NOT_FULL: 'Trang này chưa đủ bài.',
  FCO_ALBUM_RARITY: 'Hai bên phải đưa số lá như nhau ở từng độ hiếm.',
  FCO_ALBUM_SPARE: 'Chỉ đổi được lá đang có từ 2 bản.',
  FCO_ALBUM_NO_CARD: 'Bạn không còn lá bài này.',
  FCO_ALBUM_TRADE_OPEN: 'Bạn đã đủ số tin đang đăng. Gỡ bớt một tin rồi đăng tiếp.',
  FCO_ALBUM_TRADE_DAILY: 'Hôm nay bạn đã đủ số giao dịch. Mai đổi tiếp.',
  FCO_ALBUM_TRADE_GONE: 'Tin hoặc đề nghị này không còn nữa.',
  FCO_ALBUM_TRADE_SELF: 'Đây là tin của bạn.',
  FCO_ALBUM_TRADE_OTHER: 'Người kia đã đủ số giao dịch hôm nay. Để đề nghị lại, mai xác nhận.',
  FCO_ALBUM_OFFER_STALE: 'Không đổi được nữa: một bên đã hết lá dư hoặc tin đã thay đổi.',
  FCO_ALBUM_OFFER_SENT: 'Bạn đã gửi đề nghị cho tin này. Rút lại rồi gửi đề nghị khác.',
  FCO_ALBUM_OFFER_MAX: 'Bạn có quá nhiều đề nghị đang chờ. Rút bớt rồi gửi tiếp.',
  FCO_ALBUM_GEAR_FIT: 'Lá này không gắn được ở đây.',
  FCO_ALBUM_GEAR_PLAYER: 'Thẻ cầu thủ này không còn trong kho.',
  FCO_ALBUM_BAD: 'Lựa chọn không hợp lệ. Hãy tải lại trang.',
  FCO_INVENTORY_FULL: 'Kho thẻ đã đầy (tối đa 500 thẻ, không tính đội hình đang dùng). Hãy bán bớt thẻ hoặc mở ít gói hơn rồi thử lại, không mất gì.',
  FCO_BAD_SELL: 'Danh sách bán không hợp lệ.',
  FCO_CARD_MISSING: 'Thẻ này không còn trong kho. Hãy chọn lại cầu thủ.',
  FCO_CARD_LOCKED: 'Thẻ đang bị khóa. Mở khóa trước khi bán hoặc xóa.',
  FCO_TRADE_LOCKED: 'Thẻ này bị khóa giao dịch: không mua / bán được trên TTCN.',
  FCO_PENALTY_NO_RUN: 'Lượt sút đã kết thúc. Hãy bấm Chơi lại.',
  FCO_PENALTY_TOO_FAST: 'Sút chậm lại một chút rồi thử lại.',
  FCO_PENALTY_BAD_AIM: 'Hướng sút không hợp lệ.',
  FCO_PENALTY_BAD_KIND: 'Kiểu sút không hợp lệ.',
  FCO_PENALTY_BAD_DIVE: 'Lựa chọn thủ môn không hợp lệ.',
  FCO_PENALTY_NO_SHOT: 'Quả sút chưa sẵn sàng, hãy thử lại.',
  FCO_PENALTY_UPDATE: 'Penalty đã đổi sang cách chơi mới. Hãy tải lại trang.',
  FCO_PREMIUM_ONLY: 'Hiệu ứng này chỉ dành cho tài khoản Premium.',
  FCO_LUXURY_ONLY: 'Hiệu ứng này chỉ dành cho tài khoản Luxury.',
  FCO_ROYAL_ONLY: 'Hiệu ứng này độc quyền hạng Royal (nạp đủ 100.000 FC).',
  FCO_SUPREME_ONLY: 'Hiệu ứng này độc quyền hạng Supreme (nạp đủ 200.000 FC).',
  FCO_IMPERIAL_ONLY: 'Hiệu ứng này độc quyền hạng Imperial (nạp đủ 500.000 FC).',
  FCO_PROTECT_DAILY_LIMIT: 'Bạn đã dùng hết lượt bảo vệ nâng cấp bằng BP hôm nay. Lượt đặt lại lúc 0h.',
  FCO_BAD_EFFECT: 'Hiệu ứng không hợp lệ.',
  FCO_BAD_PRICE: 'Giá đặt phải nằm trong ±10% giá thị trường. Giá có thể vừa đổi kỳ, hãy mở lại cửa sổ.',
  FCO_NO_SYSTEM_SALE: 'Hệ thống không bán thẻ này: chỉ mua được từ người chơi khác (đặt mua trên TTCN).',
  FCO_SYSTEM_PLUS1: 'Hệ thống chỉ bán thẻ +1. Thẻ từ +2 mua từ người chơi khác: đặt lệnh mua trên TTCN.',
  FCO_SELL_VIA_MARKET: 'Máy chủ chưa cập nhật cách bán cho hệ thống. Hãy chọn Bán cho người chơi hoặc thử lại sau.',
  FCO_TOO_MANY_ORDERS: 'Bạn đang có quá nhiều lệnh treo (tối đa 100 lệnh bán, 50 lệnh mua). Huỷ bớt hoặc chờ khớp.',
  FCO_ORDER_CLOSED: 'Lệnh này đã khớp, hết hạn hoặc đã huỷ.',
  FCO_NO_SELLER: 'Hiện không có ai bán thẻ này trong mức giá tối đa (hệ thống chỉ bán +1 và hàng phôi). Thử nâng giá tối đa, đổi điều kiện hoặc đặt mua ở TTCN.',
  'Authentication required': 'Phiên đăng nhập đã hết. Hãy đăng nhập lại.',
};
// Máy chủ chưa có hàm được gọi (chưa chạy migration mới): nơi gọi có thể so câu này để quay về cách cũ.
export const MISSING_FUNCTION = 'Máy chủ chưa cài chức năng này (admin cần chạy migration Supabase mới nhất).';
export function walletMessage(error: unknown) {
  const text = error instanceof Error ? error.message : typeof error === 'object' && error && 'message' in error ? String((error as { message: unknown }).message) : String(error);
  const unique = text.match(/FCO_ODDS_UNIQUE_LEFT (\d+)/);
  if (unique) return `Gói này cam kết không ra thẻ trùng và chỉ còn ${unique[1]} thẻ bạn chưa nhận trong vòng này. Hãy mở tối đa ${unique[1]} gói.`;
  const code = Object.keys(MESSAGES).find(key => text.includes(key));
  if (code) return MESSAGES[code];
  if (/PGRST202|Could not find the function/i.test(text)) return MISSING_FUNCTION;
  if (/fetch|network|timeout|abort/i.test(text)) return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
  // Kèm mã / câu lỗi gốc (rút gọn) để biết lỗi gì khi người chơi chụp màn hình gửi admin.
  const raw = (text.match(/FCO_[A-Z0-9_]+/)?.[0] ?? text).replace(/\s+/g, ' ').trim().slice(0, 90);
  return raw ? `Máy chủ FC đang lỗi (${raw}), hãy thử lại sau.` : 'Máy chủ FC đang lỗi, hãy thử lại sau.';
}

// Áp số FC, quà ngày và tiến trình sự kiện (điểm, lượt miễn phí, lượt trả phí, nhiệm vụ trong ngày) từ máy chủ vào bản lưu.
export function applyWallet(state: Save, wallet: Wallet, today = dayKey()): Save {
  const event = eventState(state, today);
  const daily = wallet.dailyClaimed ? today : state.daily === today ? '' : state.daily;
  return { ...state, fc: wallet.fc, ...(wallet.stp !== undefined ? { stp: wallet.stp } : {}), ...(wallet.tfc !== undefined ? { tfc: wallet.tfc } : {}), ...(wallet.tier ? { premiumUntil: wallet.tier === 'premium' ? wallet.tierUntil ?? TIER_FOREVER : null, luxuryUntil: wallet.tier === 'luxury' ? wallet.tierUntil ?? TIER_FOREVER : null, royal: wallet.tier === 'royal' || wallet.tier === 'supreme' || wallet.tier === 'imperial', supreme: wallet.tier === 'supreme' || wallet.tier === 'imperial', imperial: wallet.tier === 'imperial' } : {}), daily, ...(wallet.membership ? { membership: wallet.membership } : {}), event: { ...event, day: today, points: wallet.event.points, free: wallet.event.free, paid: wallet.event.paid, missions: [...wallet.event.missions] } };
}
