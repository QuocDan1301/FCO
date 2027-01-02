import type { PvpAccess, PvpBoard, PvpDive, PvpLiveRow, PvpMatch, PvpShot, PvpWatch } from './pvp';
import type { CupSize, PkCup } from './pkcup';
import { accountClient } from './account-client';
import type { AdminTopupEvents, AdminTopupGifts, AdminTopupList, AdminTopupOrder, TopupConfig, TopupGiftState, TopupGiftTier, TopupOrder, TopupTier, TopupTierState } from './topup-orders';
import { deviceId } from './device-id';
import type { EventReward } from './game';
import type { GiftCode } from './gift-code-rules';
import type { MembershipId } from './membership';
import type { StpItem, StpPackageId } from './stp';
import type { StpMissionId, StpMissionState } from './stp-missions';
import type { GrindState } from './grind-missions';
import type { TopupRace } from './topup-race';
import { normalizeTopupRace } from './topup-race';
import type { RankedBoard, RankedEntry, RankedFinish, RankedMatch, RankedState } from './ranked';
import type { WheelHistRow, WheelSpinResult, WheelState } from './glxh-wheel';
import { LOGIN_FOR_FC, walletMessage } from './wallet-state';
import { MAINTENANCE_CHANGED } from './maintenance-state';
import type { MaintenanceState } from './maintenance-state';
import type { VerifyResult } from './account-verify';
import type { AnnivAdminState, AnnivState } from './anniv';
import type { FeedbackAdminState, FeedbackKind, FeedbackState } from './feedback';
import type { MycardInfo, MycardKind, MycardRequest, MycardState, MycardUse } from './mycard';
import type { ServerRecord } from './inventory-sync';
import type { DuelServer } from './stat-duel-run';
import type { NameEffect } from './name-effects';
import type { AlbumApi } from './album';
import type { LineupBoardId, PublicLineupView } from './public-lineup';
import type { KickDive, KickShot, PenaltyRun, PenaltyStart } from './penalty';
import type { AdminAccountList, AdminGift, AdminStats, AnomalyRow, CheatSuspect, GuardSummary, SecurityLog, BilacConfig, BilacRace, BilacResult, BilacReward, BilacShopItem, CtpConfig, CtpDraftResult, CtpTop, CtpPending, CtpPendingResult, CtpResult, CtpReward, DcssConfig, GoatConfig, GoatSpinManyResult, GoatHistRow, GoatSpinResult, DcssDraftResult, DcssHistKind, DcssHistRow, DcssHistShot, DcssTop, DcssMsAction, DcssMsResult, DcssQuickResult, DcssResult, DcssState, DcssTacticPick, DcssWheelSpin, VqtgConfig, VqtgResult, VqtgReward, VqtgTop, Plus8Board, Plus8History, RankRound, EventPlayResult, FcStats, GiftCodeRow, CustomLeaderboard, Leaderboard, LedgerRow, ServerJackpot, TcssDraftResult, TcssHistKind, TcdcDraftResult, TcdcRace, ChangePasswordResult, TcdcResult, TcssHistRow, TcssRace, TcssResult, TcssState, Wallet } from './wallet-state';
import { checkForUpdate, requestReload } from './update-check';
export * from './wallet-state';

// Ví FC trên máy chủ (supabase/migrations/202611070001_fco_wallet.sql): số FC, quà ngày, gift code, lượt sự kiện và jackpot
// do máy chủ quyết định; trình duyệt chỉ hiển thị và cộng phần BP / gói. Chỉ dùng khi đã đăng nhập tài khoản.
// timeoutMs: game tự huỷ lệnh chờ quá lâu (mặc định 20 giây); đồng bộ dữ liệu kho thẻ cần lâu hơn (2026-11-25: 4.441 cầu thủ vượt 20 giây → báo nhầm 'Không kết nối được').
async function call<T>(fn: string, args: Record<string, unknown> = {}, timeoutMs = 20000): Promise<T> {
  if (!accountClient) throw new Error(LOGIN_FOR_FC);
  const { data, error } = await accountClient.rpc(fn, args).abortSignal(AbortSignal.timeout(timeoutMs));
  if (error) {
    // Lỗi gốc của máy chủ (thông báo cho người chơi đã được dịch gọn): xem ở Console khi cần tìm nguyên nhân.
    console.error(`[fco] ${fn}`, error);
    // Máy chủ vừa báo bảo trì: kiểm tra lại ngay để hiện màn bảo trì, khỏi chờ tới lần kiểm tra định kỳ.
    if (/FCO_MAINTENANCE|FCO_ACCOUNT_PAUSED|FCO_NOT_VERIFIED/.test(error.message ?? '')) window.dispatchEvent(new Event(MAINTENANCE_CHANGED));
    // Dữ liệu game trên máy chủ đã đổi: có bản game mới thì tải lại luôn (bản mới chưa đồng bộ dữ liệu thì chỉ báo lỗi, tránh tải lại liên tục).
    if (/FCO_CATALOG_STALE/.test(error.message ?? '')) void checkForUpdate().then(fresh => { if (fresh) requestReload(); });
    throw new Error(walletMessage(error));
  }
  return data as T;
}

// Dùng chung cho kho thẻ trên máy chủ (src/inventory-server.ts).
export const rpcCall = <T>(fn: string, args: Record<string, unknown> = {}, timeoutMs?: number) => call<T>(fn, args, timeoutMs);
export const fetchServerNow = () => call<number>('fco_server_now');
export const fetchWallet = (seedPoints: number) => call<Wallet>('fco_wallet', { p_seed_points: Math.max(0, Math.floor(seedPoints)) });
// Gửi mã thiết bị đang dùng: giới hạn chống clone chỉ xét máy này (migration 202611170016).
export const claimDailyFc = () => call<Wallet>('fco_claim_daily', { p_device: deviceId() });
// Bảng xếp hạng HLV (supabase/migrations/202611080001_fco_ranks.sql).
export const fetchLeaderboard = () => call<Leaderboard>('fco_leaderboard');
export const fetchCustomLeaderboard = () => call<CustomLeaderboard>('fco_custom_leaderboard');
export const reportUpgradeRank = (ovr: number, playerId: number, level: number) => call<null>('fco_rank_upgrade', { p_ovr: ovr, p_player: playerId, p_level: level });
export const reportSquadRank = (value: number) => call<null>('fco_rank_squad', { p_value: Math.max(0, Math.floor(value)) });
export const spendFc = (amount: number, detail: Record<string, unknown>) => call<Wallet>('fco_spend_fc', { p_amount: amount, p_reason: 'shop', p_detail: detail });
export const buyMembership = (id: MembershipId) => call<Wallet>('fco_buy_membership', { p_tier: id });
// Đổi FC lấy TFC, 100 FC = 1 TFC (202612300001).
export const exchangeTfc = (tfc: number) => call<Wallet>('fco_tfc_exchange', { p_tfc: tfc });
// Gói Star Point (202611110007): save = bản lưu mới khi máy chủ giữ kho, null thì game tự cộng vật phẩm (grantStp).
export const buyStpPackage = (id: StpPackageId) => call<{ wallet: Wallet; save: ServerRecord | null; items: StpItem[]; bought?: string[] }>('fco_stp_buy', { p_package: id });
// Gói Star Point đã mua hôm nay (mỗi gói 1 lần mỗi ngày, 202611120001).
export const fetchStpToday = () => call<{ day: string; bought: string[] }>('fco_stp_today');
// Nhiệm vụ Star Point hằng ngày (202611110012).
export const fetchStpMissions = () => call<StpMissionState>('fco_stp_missions_state');
export const claimStpMission = (id: StpMissionId) => call<{ wallet: Wallet; reward: number; state: StpMissionState }>('fco_stp_mission_claim', { p_id: id });
// Nhiệm vụ cày chay ngày / tuần (migration 202611150006): bảng chỉ đọc + nhận thưởng gói (save = kho máy chủ, null = vào Quà từ Admin).
export const fetchGrind = () => call<GrindState>('fco_grind_state');
export const claimGrind = (id: string) => call<{ rewards: BilacReward[]; save: ServerRecord | null; state: GrindState }>('fco_grind_claim', { p_id: id });
// Xếp hạng giả lập (202611120002).
// Logo CLB tự chọn (202611120004).
export const setClubLogo = (club: string | null) => call<Wallet>('fco_set_club_logo', { p_club: club });
export const fetchRanked = (board: RankedBoard = 'ranked') => call<RankedState>(board === 'weekly' ? 'fco_weekly_state' : 'fco_ranked_state');
// Đội hình đang dùng của HLV ở hạng p_rank trên một BXH (migration 202611120012).
export const viewLineup = (board: LineupBoardId, rank: number) => call<PublicLineupView | null>('fco_view_lineup', { p_board: board, p_rank: rank });
// Dòng LIVE trang chủ (migration 202611120008): tin chúc mừng chung, mới nhất trước.
// name / effect: tên + hiệu ứng tên Premium hiện tại của HLV (migration 202611120009).
export type LiveItem = { id: number; at: number; kind: string; text: string; name?: string | null; effect?: string | null };
export const fetchLiveFeed = () => call<LiveItem[]>('fco_live_feed');
// Tên công khai của các HLV hạng Imperial (202612230004_fco_imperial.sql) để gắn vương miện cạnh tên ở bảng xếp hạng; xem src/imperial.ts.
export const fetchImperialNames = () => call<string[]>('fco_imperial_names');
export const finishRanked = (board: RankedBoard = 'ranked') => call<RankedFinish>(board === 'weekly' ? 'fco_weekly_finish' : 'fco_ranked_finish');
export const abandonRanked = (board: RankedBoard = 'ranked') => call<RankedFinish>(board === 'weekly' ? 'fco_weekly_abandon' : 'fco_ranked_abandon');
export const playRanked = (team: RankedEntry) => call<RankedMatch>('fco_ranked_play', { p_team: team });
export const adminCreditStp = (login: string, amount: number, note: string) => call<{ login: string; stp: number }>('fco_admin_credit_stp', { p_login: login, p_amount: amount, p_note: note });
// Nạp BP theo tiền VND (migration 202611180013_fco_admin_topup_bp.sql): request = mã đợt chống cộng hai lần.
// 1.000đ = 100M BP từ 2026-12-24 (ban đầu 10B, ngày 22–24/12 là 312,5M; BP chia 100 — 202612240015_fco_bp_div100.sql).
export const BP_PER_VND = 100_000;
export const BP_TOPUP_MIN_VND = 1_000, BP_TOPUP_MAX_VND = 50_000_000;
export type BpTopupResult = { repeat: boolean; vnd: number; bp: number; delivered: boolean; balance: number | null };
export const adminTopupBp = (request: string, user: string, vnd: number, note: string) => call<BpTopupResult>('fco_admin_topup_bp', { p_request: request, p_user: user, p_vnd: vnd, p_note: note });
export type BpTopupLog = { totalVnd: number; totalBp: number; items: { vnd: number; bp: number; note: string; delivered: boolean; at: number }[] };
export const adminBpTopups = (user: string) => call<BpTopupLog>('fco_admin_bp_topups', { p_user: user });
// Hệ số tỷ lệ đập thẻ riêng một tài khoản (migration 202611180018_fco_upgrade_boost.sql): ẩn với người chơi; factor null = chỉ đọc, 1 = tắt.
export type UpgradeBoost = { factor: number; note: string; at: number | null };
export const adminUpgradeBoost = (user: string, factor: number | null = null, note = '') => call<UpgradeBoost>('fco_admin_upgrade_boost', { p_user: user, p_factor: factor, p_note: note });
export const adminUpgradeBoosts = () => call<{ user: string; login: string; factor: number; note: string; at: number }[]>('fco_admin_upgrade_boosts');
// Tỷ lệ đập thẻ từ +14 trở lên (migration 202612220005_fco_upgrade_rates.sql): null = chỉ đọc; { cấp: null } = về tỷ lệ gốc.
export type UpgradeRateRow = { level: number; base: number; chance: number | null; at: number | null };
export const adminUpgradeRates = (rates: Record<number, number | null> | null = null) => call<UpgradeRateRow[]>('fco_admin_upgrade_rates', { p_rates: rates });
export const fetchUpgradeRates = () => call<Record<string, number>>('fco_upgrade_rates');
// Trang nạp FC: đơn nạp + mốc khuyến mãi (migration 202611200002_fco_topup_orders.sql).
export const fetchTopupConfig = () => call<TopupConfig>('fco_topup_config');
export const createTopupOrder = (vnd: number) => call<TopupOrder>('fco_topup_order_create', { p_vnd: vnd });
export const createTfcTopupOrder = (vnd: number) => call<TopupOrder>('fco_topup_tfc_order_create', { p_vnd: vnd });   // 202612300019_fco_topup_tfc.sql
export const markTopupPaid = (id: number) => call<TopupOrder>('fco_topup_order_paid', { p_id: id });
export const cancelTopupOrder = (id: number) => call<TopupOrder>('fco_topup_order_cancel', { p_id: id });
export const fetchMyTopupOrders = () => call<TopupOrder[]>('fco_topup_my_orders');
export const adminTopupOrders = (status: 'open' | 'approved' | 'rejected' | 'all', search = '') => call<AdminTopupList>('fco_admin_topup_orders', { p_status: status, p_search: search || null, p_limit: 200 });
export const adminTopupDecide = (id: number, approve: boolean, note = '') => call<AdminTopupOrder & { fc?: number }>('fco_admin_topup_decide', { p_id: id, p_approve: approve, p_note: note });
export const adminTopupTiersSave = (tiers: TopupTier[]) => call<TopupTier[]>('fco_admin_topup_tiers_save', { p_tiers: tiers });
// KM theo tổng nạp cộng dồn (migration 202611200004_fco_topup_cumulative.sql).
export const fetchTopupTiersMe = () => call<TopupTierState>('fco_topup_tiers_me');
export const claimTopupTier = (vnd: number) => call<{ vnd: number; bonus: number; round?: number; wallet: Wallet }>('fco_topup_tier_claim', { p_vnd: vnd });
// Sự kiện nạp tích luỹ có thời gian (migration 202611200005_fco_topup_event.sql).
export const adminTopupEvents = () => call<AdminTopupEvents>('fco_admin_topup_events');
export const adminTopupEventSave = (id: number | null, title: string, startsAt: Date, endsAt: Date) => call<AdminTopupEvents>('fco_admin_topup_event_save', { p_id: id, p_title: title, p_starts: startsAt.toISOString(), p_ends: endsAt.toISOString() });
export const adminTopupEventEnd = (id: number) => call<AdminTopupEvents>('fco_admin_topup_event_end', { p_id: id });
// Sự kiện quà mốc nạp — riêng với sự kiện FC khuyến mãi (202612010003_fco_topup_gift_events.sql).
export const adminTopupGiftEvents = () => call<AdminTopupEvents>('fco_admin_topup_gift_events');
export const adminTopupGiftEventSave = (id: number | null, title: string, startsAt: Date, endsAt: Date) => call<AdminTopupEvents>('fco_admin_topup_gift_event_save', { p_id: id, p_title: title, p_starts: startsAt.toISOString(), p_ends: endsAt.toISOString() });
export const adminTopupGiftEventEnd = (id: number) => call<AdminTopupEvents>('fco_admin_topup_gift_event_end', { p_id: id });
// Mốc quà tích luỹ: gói / BP / STP, song song mốc FC (migration 202611250004_fco_topup_gift_tiers.sql).
export const fetchTopupGiftsMe = () => call<TopupGiftState>('fco_topup_gifts_me');
export const claimTopupGift = (vnd: number) => call<{ vnd: number; round?: number; rewards: TopupGiftTier['rewards']; wallet: Wallet }>('fco_topup_gift_claim', { p_vnd: vnd });
export const adminTopupGiftTiers = () => call<AdminTopupGifts>('fco_admin_topup_gift_tiers');
export const adminTopupGiftTiersSave = (tiers: TopupGiftTier[]) => call<AdminTopupGifts>('fco_admin_topup_gift_tiers_save', { p_tiers: tiers });
// Mọi gói máy chủ đang có (fco_cat_packs, cập nhật khi đồng bộ dữ liệu) — bảng admin gộp với danh sách trong bản build (202612010002_fco_admin_pack_list.sql).
export const adminPackList = () => call<{ id: string; name: string; shop: boolean }[]>('fco_admin_pack_list');
// Code sai: máy chủ trả {error} thay vì báo lỗi để còn ghi lại lần thử (chống dò code, migration 202611140010).
export const redeemGiftHash = async (hash: string) => {
  const result = await call<{ rewards: EventReward[]; wallet: Wallet; save?: ServerRecord | null } | { error: string }>('fco_redeem_gift', { p_hash: hash });
  if ('error' in result) throw new Error(walletMessage(result.error));
  return result;
};
export const claimMissionFc = (id: string) => call<Wallet>('fco_event_mission', { p_id: id });
export const playEventFc = (count: number, mode: 'fc' | 'free') => call<EventPlayResult>('fco_event_play', { p_count: count, p_mode: mode });
// Giờ chơi của chính mình, tính bằng giây (migration 202611230001): hiện ở ô cấp độ cạnh tên HLV.
export const fetchMyPlaySeconds = () => call<number>('fco_my_play_seconds');
export const fetchFcStats = () => call<FcStats>('fco_my_fc_stats');
export const fetchJackpot = () => call<ServerJackpot>('fco_jackpot_state');
// Tuyển chọn siêu sao (202612180005_fco_tcss.sql).
export const fetchTcssRace = () => call<TcssRace>('fco_tcss_race_top'); // Đua top (202612190005_fco_tcss_race.sql)
export const tcssState = () => call<{ state: TcssState; jackpot: ServerJackpot } & Pick<TcssResult, 'auto' | 'save' | 'wallet'>>('fco_tcss_state');
export const tcssMission = () => call<TcssResult>('fco_tcss_mission');
export const tcssPlay = (count: number, opts: { free?: boolean; chance?: boolean; luck?: string[] | null } = {}) =>
  call<TcssResult>('fco_tcss_play', { p_count: count, p_free: !!opts.free, p_chance: !!opts.chance, p_luck: opts.luck ?? null });
export const tcssChoose = (set: number) => call<TcssResult>('fco_tcss_choose', { p_set: set });
export const tcssClaim = (points: number, option = 0, times = 1) => call<TcssResult>('fco_tcss_claim', { p_points: points, p_option: option, p_times: times });
// Chọn nhanh quà mốc: mỗi phần tử = phần quà của 1 lượt, 1–100 lượt (202612180008_fco_tcss_ms_quick.sql).
export const tcssClaimMany = (points: number, choices: number[]) => call<TcssResult>('fco_tcss_claim_many', { p_points: points, p_choices: choices });
export const tcssShop = (item: number) => call<TcssResult>('fco_tcss_shop', { p_item: item });
export const tcssWheel = (count: number) => call<TcssResult>('fco_tcss_wheel', { p_count: count });
// Bấm hộp mốc nhận lượt quay (202612180006_fco_tcss_wheel_claim.sql); goal 1..10, null = mọi mốc đã mở.
export const tcssWheelClaim = (goal: number | null) => call<{ goals: number[]; state: TcssState }>('fco_tcss_wheel_claim', { p_goal: goal });
export const tcssDraft = (ids: number[]) => call<TcssDraftResult>('fco_tcss_draft', { p_players: ids });
export const tcssHistory = (kind: TcssHistKind) => call<TcssHistRow[]>('fco_tcss_history', { p_kind: kind });
// Thăng cấp đỉnh cao (202612240012_fco_tcdc.sql). skip = ô bị Thẻ khí vận loại (0..7); goal null = mọi mốc vòng quay đã mở.
export const tcdcState = () => call<TcdcResult>('fco_tcdc_state');
export const tcdcMission = () => call<TcdcResult>('fco_tcdc_mission');
export const tcdcPlay = (count: number, opts: { free?: boolean; chance?: boolean; skip?: number | null } = {}) =>
  call<TcdcResult>('fco_tcdc_play', { p_count: count, p_free: !!opts.free, p_chance: !!opts.chance, p_skip: opts.skip ?? null });
export const tcdcChoose = (set: number) => call<TcdcResult>('fco_tcdc_choose', { p_set: set });
export const tcdcClaim = (points: number, choices: number[]) => call<TcdcResult>('fco_tcdc_claim', { p_points: points, p_choices: choices });
export const tcdcShop = (item: number) => call<TcdcResult>('fco_tcdc_shop', { p_item: item });
export const tcdcWheelClaim = (goal: number | null) => call<TcdcResult>('fco_tcdc_wheel_claim', { p_goal: goal });
export const tcdcWheel = (count: number) => call<TcdcResult>('fco_tcdc_wheel', { p_count: count });
export const tcdcDraft = (ids: number[]) => call<TcdcDraftResult>('fco_tcdc_draft', { p_players: ids });
export const fetchTcdcRace = () => call<TcdcRace>('fco_tcdc_race_top'); // Đua top (202612240027_fco_tcdc_race.sql)
export const tcdcHistory = (kind: TcssHistKind) => call<TcssHistRow[]>('fco_tcdc_history', { p_kind: kind });
// gift = true: tặng FC (không tính vào Đã nạp / doanh thu), cần migration 202611090010. Nạp thường không gửi p_gift để vẫn chạy khi chưa có migration.
export const adminCredit = (login: string, amount: number, note: string, gift = false) => call<{ login: string; fc: number }>('fco_admin_credit', { p_login: login, p_amount: amount, p_note: note, ...(gift ? { p_gift: true } : {}) });
export const adminLedgerMarkGift = (id: number, gift: boolean) => call<{ id: number; reason: string }>('fco_admin_ledger_mark_gift', { p_id: id, p_gift: gift });
export const adminLedger = (login?: string) => call<LedgerRow[]>('fco_admin_ledger', { p_limit: 100, p_login: login || null });
export const adminGiftCodes = () => call<GiftCodeRow[]>('fco_admin_gift_codes');
export const adminGiftSave = (code: GiftCode) => call<GiftCodeRow[]>('fco_admin_gift_save', { p_hash: code.hash, p_hint: code.hint, p_rewards: code.rewards, p_expires: code.expires });
export const adminGiftDelete = (hash: string) => call<GiftCodeRow[]>('fco_admin_gift_delete', { p_hash: hash });
// Chống gian lận (202611140010): sổ nghi vấn, đánh dấu đã xem, tóm tắt cho nút riêng của admin.
export const adminCheatFlags = (all = false) => call<CheatSuspect[]>('fco_admin_cheat_flags', { p_all: all });
export const adminCheatReview = (user: string, kind: string | null = null) => call<CheatSuspect[]>('fco_admin_cheat_review', { p_user: user, p_kind: kind });
export const adminGuardSummary = () => call<GuardSummary>('fco_admin_guard_summary');
// Nhật ký an ninh: acc bị xoá (ai xoá, còn bao nhiêu thẻ / BP) + lệnh admin gần đây (202612020003).
export const adminSecurityLog = (limit = 50) => call<SecurityLog>('fco_admin_security_log', { p_limit: limit });
export const adminAnomalies = () => call<AnomalyRow[]>('fco_admin_anomalies', { p_limit: 200, p_include_reviewed: false });
export const adminAnomalyReview = (id: number, all = false) => call<AnomalyRow[]>('fco_admin_anomaly_review', { p_id: id, p_all: all });
// views: lượt xem thẻ gom trên máy (src/player-views.ts), gửi kèm để khỏi thêm lệnh máy chủ.
export const heartbeat = (views: Record<string, number> | null = null) => call<null>('fco_heartbeat', { p_device: deviceId(), ...(views ? { p_views: views } : {}) });
// 5 cầu thủ được xem nhiều nhất 7 ngày gần đây (Tâm điểm TTCN).
export const fetchPlus8Board = () => call<Plus8Board>('fco_plus8_board');
// Đấu trí chỉ số, ván tính BXH (202701020005_fco_stat_duel_board.sql).
export const duelServer: DuelServer = {
  start: () => call('fco_duel_start'),
  ask: (run, n) => call('fco_duel_ask', { p_run: run, p_n: n }),
  answer: (run, n, choice, boost) => call('fco_duel_answer', { p_run: run, p_n: n, p_choice: choice, p_boost: boost }),
  board: () => call('fco_duel_board'),
};
// Hỏi vòng đua BXH; hết giờ thì máy chủ chốt quà + reset trước khi trả (gọi trước khi tải BXH).
export const fetchRankRound = () => call<RankRound>('fco_rank_round_state');
// rank = hạng 1..10 trên bảng, null = của mình.
export const fetchPlus8History = (rank: number | null) => call<Plus8History | null>('fco_plus8_history', { p_rank: rank });
export const fetchTopViewed = () => call<{ id: number; views: number }[]>('fco_top_viewed');
// Nghi clone (202611110014).
export type CloneAccount = { id: string; login: string; registered: number; lastSeen: number | null; topup: number; locked: boolean; admin: boolean };
export type CloneGroup = { kind: 'device' | 'ip'; key: string; allowed: boolean; accounts: CloneAccount[] };
export const adminCloneGroups = () => call<CloneGroup[]>('fco_admin_clone_groups');
export const adminDeviceAllow = (device: string, allow: boolean) => call<null>('fco_admin_device_allow', { p_device: device, p_allow: allow });
export const fetchMaintenanceState = () => call<MaintenanceState>('fco_maintenance_state');
// Mã xác nhận tài khoản (202612100020).
export const verifyRedeem = (code: string) => call<VerifyResult>('fco_verify_redeem', { p_code: code });
export type VerifyCodeRow = { hash: string; hint: string; note: string; created: number; usedBy: string | null; usedAt: number | null };
export type VerifyAdminState = { required: boolean; verified: number; unverified: number; codes: VerifyCodeRow[]; created?: string[] };
export const adminVerifyCodes = () => call<VerifyAdminState>('fco_admin_verify_codes');
export const adminVerifyCreate = (count: number, note: string) => call<VerifyAdminState>('fco_admin_verify_create', { p_count: count, p_note: note });
export const adminVerifyDelete = (hash: string) => call<VerifyAdminState>('fco_admin_verify_delete', { p_hash: hash });
export const adminVerifyRequired = (required: boolean) => call<VerifyAdminState>('fco_admin_verify_required', { p_required: required });
// Sự kiện Tạo thẻ cầu thủ của bạn (202612100021).
export const fetchMycard = () => call<MycardState>('fco_mycard_me');
// Điền thông tin thẻ ngay trên trang (202612250003). photo = data URL ảnh mới, null = giữ ảnh đã gửi. Ảnh nặng nên chờ lâu hơn lệnh thường.
export const submitMycard = (kind: MycardKind, info: MycardInfo, photo: string | null) => call<MycardState>('fco_mycard_submit', { p_kind: kind, p_info: info, p_photo: photo }, 90000);
export const mycardPhoto = (id: number) => call<string | null>('fco_mycard_photo', { p_id: id }, 60000);
export const adminMycardPhoto = (id: number) => call<string | null>('fco_admin_mycard_photo', { p_id: id }, 60000);
export const adminMycardPending = () => call<number>('fco_admin_mycard_pending');
export const adminMycardReturn = (id: number, reason: string) => call<MycardAdminState>('fco_admin_mycard_return', { p_id: id, p_reason: reason });
export type MycardAdminPlayer = { id: string; name: string; fc: number; maxOvr: number | null; tier: string; universal: boolean; normalUsed: MycardUse; universalUsed: MycardUse; resetAt?: number | null; requests?: MycardRequest[]; round?: number; usedFc?: number };
export type MycardAdminState = { startsAt: number; endsAt: number | null; players: MycardAdminPlayer[] };
export const adminMycardList = () => call<MycardAdminState>('fco_admin_mycard_list');
export const adminMycardUse = (user: string, kind: 'normal' | 'universal', used: boolean, ovr: number | null = null, note = '') =>
  call<MycardAdminState>('fco_admin_mycard_use', { p_user: user, p_kind: kind, p_used: used, p_ovr: ovr, p_note: note });
export const adminMycardEvent = (starts: string, ends: string | null) => call<MycardAdminState>('fco_admin_mycard_event', { p_starts: starts, p_ends: ends });
// Tặng thẻ riêng (src/custom-cards.ts) vào hàng chờ Quà từ Admin của tài khoản (202612100023_fco_custom_card_nani.sql).
export const adminMycardGrant = (user: string, player: number, level = 1, note = '') => call<{ id: number }>('fco_admin_mycard_grant', { p_user: user, p_player: player, p_level: level, p_note: note });
// Mùa kỷ niệm TFC VIP: tên cầu thủ người chơi muốn thêm (202612250008).
export const fetchAnniv = () => call<AnnivState>('fco_anniv_me');
export const sendAnniv = (name: string) => call<AnnivState>('fco_anniv_send', { p_name: name });
export const adminAnnivList = (search: string, limit: number, offset: number) => call<AnnivAdminState>('fco_admin_anniv_list', { p_search: search || null, p_limit: limit, p_offset: offset });
export const adminAnnivToggle = (on: boolean) => call<boolean>('fco_admin_anniv_toggle', { p_on: on });
// Góp ý của người chơi (202612260002_fco_feedback.sql).
export const fetchFeedback = () => call<FeedbackState>('fco_feedback_me');
export const sendFeedback = (kind: FeedbackKind, body: string, page: string) => call<FeedbackState>('fco_feedback_send', { p_kind: kind, p_body: body, p_page: page });
export const adminFeedbackList = (fresh: boolean, kind: FeedbackKind | null, search: string, limit: number, before: number | null) => call<FeedbackAdminState>('fco_admin_feedback_list', { p_new: fresh, p_kind: kind, p_search: search || null, p_limit: limit, p_before: before });
export const adminFeedbackSeen = (id: number, seen: boolean) => call<number>('fco_admin_feedback_seen', { p_id: id, p_seen: seen });
export const adminFeedbackNew = () => call<number>('fco_admin_feedback_new');
export const adminMaintenanceSet = (enabled: boolean, message: string) => call<MaintenanceState>('fco_admin_maintenance_set', { p_enabled: enabled, p_message: message });
export const adminAccounts = (search: string, sort: string, limit: number, offset: number, status: string | null = null) => call<AdminAccountList>('fco_admin_accounts', { p_search: search || null, p_sort: sort, p_limit: limit, p_offset: offset, p_status: status });
// target: danh sách id, hoặc all = mọi tài khoản khớp tìm kiếm + bộ lọc đang xem (kể cả ở trang khác).
export const adminAccountsPause = (paused: boolean, target: { users: string[] } | { all: true; search: string; status: string | null }) => call<{ changed: number; skippedAdmins: number }>('fco_admin_accounts_pause', 'all' in target ? { p_paused: paused, p_all: true, p_search: target.search || null, p_status: target.status } : { p_paused: paused, p_users: target.users });
// Đặt lại mật khẩu người chơi (202611110015): mật khẩu tạm 6–72 ký tự, đăng xuất mọi thiết bị.
// Đổi mật khẩu của chính mình ở Cài đặt (202612240029_fco_change_password.sql).
export const changePassword = (old: string, next: string) => call<ChangePasswordResult>('fco_change_password', { p_old: old, p_new: next });
export const adminResetPassword = (user: string, password: string) => call<{ login: string }>('fco_admin_reset_password', { p_user: user, p_password: password });
// Xác nhận Gmail hộ người chơi không nhận được mail mã (migration 202611160002).
// Acc phụ (migration 202611220017): admin tạo tài khoản đăng nhập bằng tên, hoặc đánh dấu tài khoản có sẵn; dữ liệu không tính vào BXH / thống kê.
export const adminSubCreate = (login: string, password: string, name: string, note: string) => call<{ id: string; login: string; name: string }>('fco_admin_sub_create', { p_login: login, p_password: password, p_name: name || null, p_note: note || null });
export const adminSubSet = (id: string, sub: boolean) => call<{ login: string; sub: boolean; purged: Record<string, number> }>('fco_admin_sub_set', { p_user: id, p_sub: sub });
export const adminConfirmEmail = (id: string) => call<{ login: string; already: boolean }>('fco_admin_confirm_email', { p_user: id });
// Người chơi quên mật khẩu cấp 2 (202612050005_fco_second_pin.sql): admin xoá, lần đăng nhập sau người chơi tạo lại.
export const adminPinReset = (id: string) => call<{ reset: boolean }>('fco_admin_pin_reset', { p_user: id });
// Admin đổi mật khẩu cấp 2 (202612090002_fco_admin_pin_set.sql): đặt 4 số mới, chưa có thì tạo; mở khoá nếu đang bị khoá vì nhập sai.
export const adminPinSet = (id: string, pin: string) => call<{ changed: boolean }>('fco_admin_pin_set', { p_user: id, p_pin: pin });
export const adminAccountLock = (id: string, locked: boolean) => call<{ locked: boolean }>('fco_admin_account_lock', { p_user: id, p_locked: locked });
export const adminAccountReset = (id: string, resetFc: boolean) => call<{ reset: boolean; fc: number }>('fco_admin_account_reset', { p_user: id, p_reset_fc: resetFc });
// Xoá hàng loạt (migration 202611100010): mỗi lần tối đa 200 tài khoản, remaining = số còn lại cần gọi tiếp.
export const adminAccountsDelete = (target: { users: string[] } | { all: true; search: string; status: string | null }) => call<{ deleted: number; skippedAdmins: number; remaining: number }>('fco_admin_accounts_delete', 'all' in target ? { p_all: true, p_search: target.search || null, p_status: target.status } : { p_users: target.users });
// Loại tài khoản Classic / Premium (migration 202611110003): tier = null chỉ đọc.
// tier 'premium' = thêm 7 ngày (cộng dồn khi còn hạn, migration 202611110013); until = hạn Premium (ms).
export const adminAccountTier = (user: string, tier: 'classic' | 'premium' | 'luxury' | null = null) => call<{ tier: 'classic' | 'premium' | 'luxury' | 'royal' | 'supreme' | 'imperial'; until?: number | null }>('fco_admin_account_tier', { p_user: user, p_tier: tier });
// Hiệu ứng avatar + tên (migration 202611110004): chỉ tài khoản Premium đặt được, null = tắt.
// Đổi tên HLV (migration 202611160004, 202701020001): lần đầu miễn phí, sau đó 100 FC; 3 ngày / lần; không trùng tên.
export type RenameInfo = { name: string; changes: number; nextAt: number | null; cost: number; now: number };
export const fetchRenameInfo = () => call<RenameInfo>('fco_rename_info');
export const renameCoach = (name: string) => call<{ name: string; cost: number; changes: number; nextAt: number }>('fco_rename', { p_name: name });
export const setNameEffect = (effect: NameEffect | null) => call<Wallet>('fco_set_name_effect', { p_effect: effect });
export const adminAccountDelete = (id: string) => call<{ deleted: boolean }>('fco_admin_account_delete', { p_user: id });
// Quà admin: FC (vào ví ngay), gói hoặc BP (BP từ migration 202611180017_fco_admin_gift_bp.sql; chờ trong hàng Quà từ Admin, game tự nhận).
// album: pack Sổ sưu tầm, cộng thẳng vào sổ (202612310006_fco_admin_gift_album.sql).
export type AdminGiftInput = { fc: number } | { pack: string; count: number } | { bp: number } | { album: number };
const giftArgs = (gift: AdminGiftInput) => 'fc' in gift ? { p_fc: gift.fc } : 'bp' in gift ? { p_bp: gift.bp } : 'album' in gift ? { p_album: gift.album } : { p_pack: gift.pack, p_count: gift.count };
export const adminSendGift = (user: string, gift: AdminGiftInput, note: string) => call<{ id: number; fc: number | null }>('fco_admin_send_gift', { p_user: user, ...giftArgs(gift), p_note: note });
// Tặng quà hàng loạt (migration 202611130002): mỗi lần tối đa 200 tài khoản, remaining = số còn lại; cùng batch không tặng trùng.
export const adminGiftBulk = (batch: string, target: { users: string[] } | { all: true; search: string; status: string | null }, gift: AdminGiftInput, note: string) =>
  call<{ sent: number; remaining: number; total: number }>('fco_admin_gift_bulk', { p_batch: batch, ...('all' in target ? { p_all: true, p_search: target.search, p_status: target.status } : { p_users: target.users }), ...giftArgs(gift), p_note: note });
// Admin trừ FC (migration 202611130003): lý do 'admin_deduct', không tính Đã nạp / doanh thu. clamp: không đủ thì trừ hết số còn lại,
// không thì bỏ qua (skipped). Mỗi lần tối đa 200 tài khoản; cùng batch không trừ hai lần; done / doneFc = cả đợt tới giờ.
export const adminDeduct = (batch: string, target: { users: string[] } | { all: true; search: string; status: string | null }, amount: number, clamp: boolean, note: string) =>
  call<{ deducted: number; fc: number; balance: number | null; skipped: number; remaining: number; done: number; doneFc: number }>('fco_admin_deduct', { p_batch: batch, p_amount: amount, ...('all' in target ? { p_all: true, p_search: target.search, p_status: target.status } : { p_users: target.users }), p_clamp: clamp, p_note: note });
// Thu hồi BP (migration 202701010001): cùng cách với trừ FC, trừ thẳng số dư trong kho máy chủ, mỗi lượt 50 tài khoản.
// adminRecall gộp hai loại tiền về một kết quả: total = tổng đã thu trong cả đợt, balance = số còn lại (chỉ khi vừa trừ trong lượt này).
export type RecallTarget = { users: string[] } | { all: true; search: string; status: string | null };
export type RecallResult = { done: number; total: number; balance: number | null; skipped: number; remaining: number };
export const adminRecall = async (kind: 'bp' | 'fc', batch: string, target: RecallTarget, amount: number, clamp: boolean, note: string): Promise<RecallResult> => {
  if (kind === 'fc') { const r = await adminDeduct(batch, target, amount, clamp, note); return { done: r.done, total: r.doneFc, balance: r.balance, skipped: r.skipped, remaining: r.remaining }; }
  const r = await call<{ done: number; doneBp: number; balance: number | null; skipped: number; remaining: number }>('fco_admin_recall_bp', { p_batch: batch, p_amount: amount, ...('all' in target ? { p_all: true, p_search: target.search, p_status: target.status } : { p_users: target.users }), p_clamp: clamp, p_note: note });
  return { done: r.done, total: r.doneBp, balance: r.balance, skipped: r.skipped, remaining: r.remaining };
};
export const adminBpRecalls = (user: string) => call<{ totalBp: number; items: { bp: number; left: number; note: string; time: number }[] }>('fco_admin_bp_recalls', { p_user: user });
export const adminGiftList = (user: string) => call<AdminGift[]>('fco_admin_gift_list', { p_user: user });
export const fetchMyGifts = () => call<AdminGift[]>('fco_my_admin_gifts');
export const ackMyGifts = (ids: number[]) => call<number>('fco_my_admin_gifts_ack', { p_ids: ids });
export const adminStats = (search?: string) => call<AdminStats>('fco_admin_stats', { p_search: search || null, p_limit: 300 });
// Mini game Sút phạt đền (migration 202611110005): máy chủ quyết định thủ môn bắt hay không và ghi kỷ lục.
// Penalty đối kháng (202611240006_fco_penalty_pvp.sql).
export const pvpCurrent = () => call<PvpMatch | null>('fco_pvp_current');
export const pvpFind = () => call<PvpMatch>('fco_pvp_find');
export const pvpRoomCreate = () => call<PvpMatch>('fco_pvp_room_create');
export const pvpRoomJoin = (code: string) => call<PvpMatch>('fco_pvp_room_join', { p_code: code });
export const pvpState = (id: number) => call<PvpMatch>('fco_pvp_state', { p_id: id });
export const pvpPick = (id: number, round: number, shot: PvpShot | null, dive: PvpDive | null) => call<PvpMatch>('fco_pvp_pick', { p_id: id, p_round: round, p_shot: shot, p_dive: dive });
export const pvpLeave = (id: number) => call<PvpMatch>('fco_pvp_leave', { p_id: id });
export const pvpBoard = () => call<PvpBoard>('fco_pvp_board');
export const pvpAccess = () => call<PvpAccess>('fco_pvp_access');
// Xem trực tiếp trận đối kháng (202611290002_fco_pvp_spectate.sql): chỉ đọc.
export const pvpLive = () => call<PvpLiveRow[]>('fco_pvp_live');
export const pvpWatch = (id: number) => call<PvpWatch>('fco_pvp_watch', { p_id: id });
export const adminPvpOpen = (open: boolean) => call<PvpAccess>('fco_admin_pvp_open', { p_open: open });
// Giải đấu Penalty loại trực tiếp (202612070003_fco_pk_cup.sql).
export const cupCurrent = () => call<PkCup | null>('fco_pk_cup_current');
export const cupCreate = (size: CupSize) => call<PkCup>('fco_pk_cup_create', { p_size: size });
export const cupJoin = (code: string) => call<PkCup>('fco_pk_cup_join', { p_code: code });
export const cupLeave = (id: number) => call<PkCup>('fco_pk_cup_leave', { p_id: id });
export const cupStart = (id: number) => call<PkCup>('fco_pk_cup_start', { p_id: id });
export const cupState = (id: number) => call<PkCup>('fco_pk_cup_state', { p_id: id });
export const penaltyStart = () => call<PenaltyStart>('fco_penalty_start');
// Kiểu sút (migration 202611110006): kiểu Thường không gửi p_kind để máy chủ chưa chạy migration mới vẫn nhận.
// Penalty kiểu FC Online (202612070001_fco_penalty_fco.sql): vai sút gửi kiểu / lực / hướng lúc khoá; vai bắt: máy chọn sẵn cú sút rồi gửi lựa chọn thủ môn.
export const penaltyKick = (shot: KickShot) => call<PenaltyRun>('fco_penalty_kick', { p_kind: shot.kind, p_power: shot.power, p_x: shot.x });
export const penaltyKeepStart = () => call<{ ready: boolean; streak: number; pressure: boolean }>('fco_penalty_keep_start');
export const penaltySave = (d: KickDive) => call<PenaltyRun>('fco_penalty_save', { p_pos: d.pos, p_dive: d.dive, p_dt: Math.round(d.dt) });
export const fetchBilacConfig = () => call<BilacConfig>('fco_bilac_config');
export const fetchBilacRace = () => call<BilacRace>('fco_bilac_race_top');
export const playBilac = (count: number, mode: 'fc' | 'free') => call<BilacResult>('fco_bilac_play', { p_count: count, p_mode: mode });
export const claimBilac = (index: number, choice: number | null) => call<{ rewards: BilacReward[]; wallet: Wallet; save?: ServerRecord | null }>('fco_bilac_claim', { p_index: index, p_choice: choice });
// Chọn nhanh quà mốc (202612120002_fco_bilac_ms_quick.sql): nhiều lượt của một mốc trong một lần, mỗi phần tử = phần quà của 1 lượt (tối đa 100).
export const claimBilacMany = (index: number, choices: number[]) => call<{ rewards: BilacReward[]; count: number; wallet: Wallet; save?: ServerRecord | null }>('fco_bilac_claim_many', { p_index: index, p_choices: choices });
// Shop quà tích lũy đặc biệt (202612110003_fco_bilac_shop.sql): đổi 1 ô = trừ 1 lượt chọn quà của mốc vòng (1.250 điểm).
export const buyBilacShop = (item: number) => call<{ rewards: BilacReward[]; wallet: Wallet; save?: ServerRecord | null; shop: BilacShopItem[] }>('fco_bilac_shop_buy', { p_item: item });
export const fetchVqtgConfig = () => call<VqtgConfig>('fco_vqtg_config');
// Cờ tỷ phú (202611220001_fco_ctp.sql).
export const playCtp = (count: number, mode: 'fc' | 'free', chance = false, exclude: string[] | null = null) =>
  call<CtpResult | CtpPendingResult>('fco_ctp_play', { p_count: count, p_mode: mode, p_chance: chance, p_exclude: exclude });
export const fetchCtpPending = () => call<CtpPending | null>('fco_ctp_pending');
export const pickCtp = (choice: number) => call<CtpResult>('fco_ctp_pick', { p_choice: choice });
export const ctpDraft = (players: number[]) => call<CtpDraftResult>('fco_ctp_draft', { p_players: players });
export const fetchCtpTop = () => call<CtpTop>('fco_ctp_top');
// Tự chọn siêu sao của Đường chuyền siêu sao (202612040010_fco_dcss_draft.sql).
export const dcssDraft = (players: number[]) => call<DcssDraftResult>('fco_dcss_draft', { p_players: players });
// Quà mốc từ 100 điểm (202612040016_fco_dcss_milestones.sql): chọn 1 trong 3 ở mốc (750 = lượt chọn mốc 750), mở thưởng mốc 750 / 1.500, đổi ô Shop.
export const dcssMilestone = (act: DcssMsAction) => 'pick' in act ? call<DcssMsResult>('fco_dcss_ms_pick', { p_points: act.pick[0], p_option: act.pick[1] })
  : 'picks' in act ? call<DcssMsResult>('fco_dcss_ms_pick_many', { p_points: act.picks[0], p_options: act.picks[1] })
  : 'spin' in act ? call<DcssMsResult>('fco_dcss_ms_spin', { p_kind: act.spin }) : call<DcssMsResult>('fco_dcss_ms_shop', { p_index: act.shop });
export const ctpMissionAccept = () => call<{ wallet: Wallet }>('fco_ctp_mission_accept');
export const ctpMissionClaim = () => call<{ wallet: Wallet }>('fco_ctp_mission_claim');
export const fetchCtpConfig = () => call<CtpConfig>('fco_ctp_config');
// Đường chuyền siêu sao (202612040002_fco_dcss.sql): 1 / 10 / 50 / 100 lượt bằng FC. Có thẻ giảm giá / lượt đặc biệt thì gọi fco_dcss_play_ex (202612040004_fco_dcss_tactics.sql);
// không thì vẫn gọi bản cũ để game mới chạy được cả khi máy chủ chưa chạy 0004.
// Thẻ Cơ Hội (chance) / Thẻ Khí Vận (luck = 2 xu bỏ đi) → fco_dcss_play_cards (202612040007_fco_dcss_cards.sql).
export const playDcss = (count: number, opts: { coupon?: number | null; special?: boolean; chance?: boolean; luck?: string[] | null } = {}) => opts.chance || opts.luck
  ? call<DcssResult>('fco_dcss_play_cards', { p_count: count, p_coupon: opts.coupon ?? null, p_special: !!opts.special, p_chance: !!opts.chance, p_luck: opts.luck ?? null })
  : opts.coupon || opts.special
  ? call<DcssResult>('fco_dcss_play_ex', { p_count: count, p_coupon: opts.coupon ?? null, p_special: !!opts.special })
  : call<DcssResult>('fco_dcss_play', { p_count: count });
// Chọn 1 trong 2 bộ quà Thẻ Cơ Hội (0 / 1).
export const chooseDcss = (set: number) => call<DcssResult>('fco_dcss_choose', { p_set: set });
// Bảng chiến thuật: mở Bảng (rút 3 thẻ) / chọn 1 thẻ.
export const drawDcssTactic = () => call<{ state: DcssState }>('fco_dcss_tactic_draw');
export const pickDcssTactic = (index: number) => call<DcssTacticPick>('fco_dcss_tactic_pick', { p_index: index });
// Chọn nhanh tối đa count Bảng theo thứ tự ưu tiên loại thẻ (202612040005_fco_dcss_quick_pick.sql).
export const quickDcssTactic = (count: number, order: string[]) => call<DcssQuickResult>('fco_dcss_tactic_quick', { p_count: count, p_order: order });
export const fetchDcssConfig = () => call<DcssConfig>('fco_dcss_config');
// Sự kiện G.O.A.T (202612090006_fco_goat_spin.sql): trạng thái bảng + quay 1 lượt (máy chủ trừ FC, chọn ô chưa trúng).
export const fetchGoatConfig = () => call<GoatConfig>('fco_goat_config');
export const spinGoat = () => call<GoatSpinResult>('fco_goat_spin');
export const spinGoatMany = (count: number) => call<GoatSpinManyResult>('fco_goat_spin_many', { p_count: count });
export const fetchGoatHistory = () => call<GoatHistRow[]>('fco_goat_history');
// Vòng quay quà GLXH (202612170002_fco_glxh_wheel.sql): lượt còn lại / đã nhận hôm nay + quay 1 … 50 lượt (máy chủ chọn ô, cộng quà vào kho).
export const fetchGlxhWheel = () => call<WheelState>('fco_glxh_wheel_state');
export const spinGlxhWheel = (count: number) => call<WheelSpinResult>('fco_glxh_wheel_spin', { p_count: count });
// Lịch sử đã nhận (202612170004_fco_glxh_wheel_history.sql): 100 lần quay gần nhất.
export const fetchGlxhWheelHistory = () => call<WheelHistRow[]>('fco_glxh_wheel_history');
// BXH ngày + BXH tổng (202612040019_fco_dcss_rank.sql); gọi cũng chốt ngày đã qua / tổng đã hết giờ và trao quà Top 10.
export const fetchDcssTop = () => call<DcssTop>('fco_dcss_top');
// Lịch sử nhận quà trong sự kiện (202612040020_fco_dcss_history.sql): 'shot' → 200 cú gần nhất, loại khác → 100 lần nhận gần nhất.
export const fetchDcssHistory = (kind: DcssHistKind) => call<DcssHistShot[] | DcssHistRow[]>('fco_dcss_history', { p_kind: kind });
// Vòng Quay Đặc Biệt (202612040006_fco_dcss_wheel.sql): nhận lượt quay ở một mốc (null = mọi mốc đã đạt), quay 1 / 5 / 11 lần.
export const claimDcssWheel = (goal: number | null) => call<{ claimed: number[]; tickets: number; state: DcssState }>('fco_dcss_wheel_claim', { p_goal: goal });
export const spinDcssWheel = (count: number) => call<DcssWheelSpin>('fco_dcss_wheel_spin', { p_count: count });
export const claimCtp = (index: number, choices: number[]) => call<{ rewards: CtpReward[]; count: number; wallet: Wallet; save?: ServerRecord | null }>('fco_ctp_claim', { p_index: index, p_choices: choices });
export const playVqtg = (count: number, mode: 'fc' | 'free', pick?: number) => call<VqtgResult>('fco_vqtg_play', { p_count: count, p_mode: mode, ...(pick ? { p_pick: pick } : {}) });
export const fetchVqtgTop = () => call<VqtgTop>('fco_vqtg_top');
// Top Đặc Huấn ở trang chủ (migration 202611180005_fco_topup_race.sql).
// stage: 1–3 = chặng đó của tháng hiện tại (202612020001); bỏ trống = chặng đang chạy.
export const fetchTopupRace = (stage?: number) => call<Parameters<typeof normalizeTopupRace>[0]>('fco_topup_top', stage ? { p_stage: stage } : {}).then(normalizeTopupRace);
export const claimVqtg = (index: number, choice: number | null) => call<{ rewards: VqtgReward[]; wallet: Wallet; save?: ServerRecord | null }>('fco_vqtg_claim', { p_index: index, p_choice: choice });
// Chọn nhanh Shop Đổi Vé (202611140008): nhiều lượt một mốc trong một lần, choices = lựa chọn từng lượt; quà cùng loại máy chủ gộp sẵn.
export const claimVqtgMany = (index: number, choices: number[]) => call<{ rewards: VqtgReward[]; count: number; wallet: Wallet; save?: ServerRecord | null }>('fco_vqtg_claim_many', { p_index: index, p_choices: choices });

// Sổ sưu tầm (supabase/migrations/202612270011_fco_album.sql, đổi bài 202612270012_fco_album_trade_confirm.sql).
export const albumApi: AlbumApi = {
  state: () => call('fco_album_state'),
  claimPack: source => call('fco_album_claim_pack', { p_source: source }),
  buy: count => call('fco_album_buy', { p_with: 'tfc', p_count: count }),
  open: count => call('fco_album_open', { p_count: count }),
  claimPage: page => call('fco_album_claim_page', { p_page: page }),
  trades: () => call('fco_album_trades'),
  post: (want, give) => call('fco_album_post', { p_want: want, p_give: give }),
  postCancel: id => call('fco_album_post_cancel', { p_id: id }),
  offer: (post, give, take) => call('fco_album_offer', { p_post: post, p_give: give, p_take: take }),
  offerCancel: id => call('fco_album_offer_cancel', { p_id: id }),
  answer: (id, ok) => call('fco_album_offer_answer', { p_id: id, p_ok: ok }),
  gear: () => call('fco_album_gear'),
  attach: (card, to) => call('fco_album_attach', { p_card: card, p_uid: 'uid' in to ? to.uid : null, p_set: 'set' in to ? to.set : null }),
  detach: card => call('fco_album_detach', { p_card: card }),
};
