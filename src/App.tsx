import UniformCardInformation from './UniformCardInformation';
import NavDragon from './NavDragon';
import { clubFullName } from './club-names';
import CardIdentity from './CardIdentity';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { OVR_WHITE } from './ovr-color';
import type { CSSProperties, ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LogIn, ArrowBigUp, ArrowLeftRight, ArrowRight, Bell, Check, CircleHelp, FileText, CirclePlus, House, ShieldPlus, ChevronDown, ChevronRight, Coins, Gift, History, Info, Layers3, Maximize2, MessageSquareText, PackageOpen, PackagePlus, Plus, Search, Settings2, Shield, ShoppingBag, Sparkles, Trophy, X, Zap, ShieldAlert, ShieldCheck } from 'lucide-react';
import { DAILY_FC, MAX_INVENTORY_OPEN, MAX_LEVEL, PROTECT_MIN_LEVEL, TIERS, UPGRADE_LEVELS, buyPacks, random, shopPacks, claimDaily, defaultDraft, openDraft, dayKey, defaultUnopened, PACK_LEVELS, getPackStock, getPlayer, initialSave, isPackAvailable, money, openPacks, openSelectedPacks, ovr, packs, players, seasons, STORAGE_KEY, uid, upgrade, minUpgradeEnergy, protectionBlocked, upgradeInfo, validateSave } from './game';
import SquadManager from './SquadManager';
import TargetPicker, { DEFAULT_PICKER_VIEW } from './TargetPicker';
import UpgradeProtection from './UpgradeProtection';
import './upgrade-bridge.css';
import './daily-gift.css';
import RanksPage from './RanksPage';
import UpgradeRanksPage from './UpgradeRanksPage';
import Plus8Page from './Plus8Page';
import PenaltyPage from './PenaltyPage';
import PlayerDetail from './PlayerDetail';
import './penalty.css';
import './pkcup.css';  // Giải đấu Penalty (src/PenaltyCup.tsx)
import './stp.css';
import './ranked.css';
import RankedPage from './RankedPage';
import type { RankedBoard } from './ranked';
import HomeModes from './HomeModes';
import StatDuelPage, { DuelBanner } from './StatDuelPage';
import ZaloIcon from './ZaloIcon';
import { TermsContent } from './Terms';
import UpdateBanner from './UpdateBanner';
import { checkForUpdate, reloadIntoView, setUpdateHold, takeNextView, updateReady } from './update-check';
import { CURSOR_COLORS, applyFxCursor, saveFxCursor, savedFxCursor } from './fx-cursor';
import { ELECTRIC, installClickFx } from './click-fx';
import './click-fx.css';
import { clubLogoUrl } from './club-logo';
import TfcExchange from './TfcExchange';
import { TFC_ICON, tfcCost } from './tfc';
import { STP_ICON, findStpPackage, grantStp, stpSummary, voucherName } from './stp';
import type { StpPackageId, TaxVoucher } from './stp';
import StpMissions from './StpMissions';
import { claimableMissions } from './stp-missions';
import type { StpMissionId, StpMissionState } from './stp-missions';
import { claimableGrind } from './grind-missions';
import type { GrindPeriod, GrindState } from './grind-missions';
import { applyAdminGifts, applyGiftRewards, giftRewardText, prepareGiftCode } from './gift-codes';
import { parseUpgradeRates, setUpgradeRates, upgradeRateFor } from './upgrade-rates';
import { fetchUpgradeRates, viewLineup, adminGuardSummary, playDcss, dcssDraft, dcssMilestone, fetchDcssConfig, fetchGoatConfig, fetchGoatHistory, fetchGlxhWheel, fetchGlxhWheelHistory, spinGlxhWheel, fetchMycard, fetchAnniv, sendAnniv, fetchFeedback, sendFeedback, spinGoat, spinGoatMany, fetchDcssTop, fetchDcssHistory, drawDcssTactic, pickDcssTactic, quickDcssTactic, claimDcssWheel, spinDcssWheel, chooseDcss } from './wallet';
import { LOGIN_FOR_FC, duelServer, pvpAccess, setClubLogo, fetchMyPlaySeconds, fetchTopupRace, fetchRanked, finishRanked, abandonRanked, playRanked, buyStpPackage, claimStpMission, fetchStpMissions, fetchGrind, claimGrind, fetchStpToday, penaltyKick, penaltyStart, penaltyKeepStart, penaltySave, setNameEffect as setNameEffectOnServer, fetchRenameInfo, renameCoach, ackMyGifts, applyWallet, claimBilac, claimBilacMany, buyBilacShop, fetchBilacRace, claimDailyFc, claimMissionFc, fetchBilacConfig, fetchVqtgConfig, playCtp, ctpMissionAccept, ctpMissionClaim, fetchCtpConfig, claimCtp, fetchCtpPending, pickCtp, ctpDraft, fetchCtpTop, fetchVqtgTop, fetchTopViewed, fetchPlus8Board, fetchPlus8History, fetchRankRound, playVqtg, claimVqtg, claimVqtgMany, fetchJackpot, fetchLeaderboard, fetchCustomLeaderboard, fetchMyGifts, fetchServerNow, fetchWallet, heartbeat, playBilac, playEventFc, redeemGiftHash, reportSquadRank, reportUpgradeRank, spendFc, buyMembership, exchangeTfc } from './wallet';
import { ADMIN_MFA_EVENT, adminHasAal2 } from './admin-mfa';
import { openAdminPage } from './admin-page';
import type { GuardSummary } from './wallet-state';
import { walletMessage } from './wallet-state';
import { CHECKIN_REWARDS, checkinReward } from './checkin';
import type { BilacReward, BilacShopItem, BilacState, Checkin, VqtgState, CtpState, CtpResult, DcssMsAction, DcssMsResult, DcssQuickResult, DcssResult, DcssState, DcssTacticPick, DcssWheelSpin, Wallet } from './wallet-state';
import UpgradeConfirm from './UpgradeConfirm';
import SettingsPanel, { nextOpenMode, openModeOf, type OpenMode, type SettingKey } from './SettingsPanel';
import { paidTier } from './profile';
import ProfileCard from './ProfileCard';
import './profile.css';
import './name-effects.css';
import { avatarEffectClass, nameEffectClass } from './name-effects';
import type { NameEffect } from './name-effects';
import { buyInChunks, buyLimit } from './market-bulk';
import { INVENTORY_BLOCKED, INVENTORY_LOADING, fetchOldCardCut, fetchInventoryNoCap, adminSyncCatalog, fetchInventoryState, inventoryMode, serverClaimGifts, serverOpen, serverOpenDraft, serverRelease, serverGold, serverPick, serverShop, serverUpgrade, serverMarketBulkBuy, serverMarketSell, serverSell, serverMarketBuy, serverMarketCancel, serverMarketClaim, serverMarketTake, fetchMarketTakeQuote, fetchMarketBook, fetchMarketDepth, fetchMarketQuotes, fetchMyOrders } from './inventory-server';
import BuyOrderDialog from './BuyOrderDialog';
import type { InventoryState, ServerRecord, MarketDepth } from './inventory-server';
import { pickValid } from './trait-picks';
import type { PickSlot } from './trait-picks';
import { catalogVersion } from './inventory-catalog';
import type { CloudSaveStore } from './cloud-save';
import { emptyBridge, recordOutcome } from './upgrade/engine';
import ReadyTunnel from './ReadyTunnel';
import { activeProtection, protectionApplies, protectionCost, setProtection, upgradeWithProtection } from './insurance';
import { evaluateRestore, fodderRestore, restoreApplies } from './restore';
import { autoPickMaterials } from './autoPick';
import { addToSquad, getLineups, inventoryRoom, LINEUP_NAMES, membersOf, SQUAD_WAGE_CAP, isLocked, lineupSummary, releaseCard, normalizeSquad, removeFromSet, selectLineup, setReserve, swapPositions, teamColorBonuses, toggleLock } from './squad';
import type { Card, Entry, Pack, Player, Save, Tier } from './game';
import PackOpening from './cinema/PackOpening';
import PackImage from './PackImage';
import ViewportPages from './ViewportPages';
import Progressive from './Progressive';
import PackStage from './cinema/PackStage';
import { GATE_CROSS, OPENING_CUES, OPENING_ENTRY, OPENING_RESULT, openingPhase } from './cinema/timeline';
import { unlockCinemaAudio } from './cinema/audio';
import { AGE_RATING, STAT_DUEL_ENABLED, ALBUM_ENABLED, ALBUM_PREVIEW, AUDIO_ENABLED, EVENT_BILAC_ENABLED, EVENT_CTP_ENABLED, EVENT_DCSS_ENABLED, EVENT_DCSS_PREVIEW, EVENT_GOAT_ENABLED, EVENT_GOAT_PREVIEW, EVENT_MYCARD_ENABLED, EVENT_NCSS_ENABLED, EVENT_TCDC_ENABLED, EVENT_TCDC_PREVIEW, EVENT_TCSS_ENABLED, EVENT_TCSS_PREVIEW, EVENT_VQTG_ENABLED, UNLIMITED_COINS, ZALO_GROUP } from './config';
import BilacPage from './BilacPage';
import VqtgPage from './VqtgPage';
import CtpPage from './CtpPage';
import DcssPage from './DcssPage';
import GoatPage, { type GoatSpinTurn } from './GoatPage';
import type { WheelTurn } from './GlxhWheel';
import { wheelSummary } from './glxh-wheel';
import HomeEventBanners, { BilacHomeBanner, DcssHomeBanner, GoatHomeBanner, MyCardHomeBanner, SeasonGuideBanner, TcdcHomeBanner, TcssHomeBanner } from './HomeEventBanners';
import TcdcPage from './TcdcPage';
import TcssPage from './TcssPage';
import MyCardPage from './MyCardPage';
import AlbumPage from './AlbumPage';
import { albumApi } from './wallet';
import type { AlbumGear } from './album-gear';
import EventMenu, { type EventMenuItem } from './EventMenu';
import { UpdateNotes, UpdateNotesBanner } from './UpdateNotes';
import { UPDATE_NOTES, latestUpdate, markUpdateSeen, updateUnseen } from './update-notes';
import SeasonGuide from './SeasonGuide';
import FeedbackPanel from './FeedbackPanel';
import AnnivPicks, { AnnivHomeBanner, useAnniv } from './AnnivPicks';
import { grantBilac, summarizeBilac, bilacRewardText } from './bilac';
import { noteView, restoreViews, takeViews } from './player-views';
import TransferMarket, { forgetTopViewed } from './TransferMarket';
import UpgradeMarket from './UpgradeMarket';
import LineupBoard from './LineupBoard';
import LockerRoom from './LockerRoom';
import ManagerPicker from './ManagerPicker';
import DraftPicker, { DraftSummary } from './DraftPicker';
import Inventory from './Inventory';
import PackShop from './PackShop';
import PackPreview from './PackPreview';
import { useCardFace, useItmOver } from './card-swap';
import CardGeometry from './CardGeometry';
import { faceOf, personKey, setMinifaces } from './portraits';
import { goldExtras, goldTraitName } from './gold-traits';
import type { GoldSlot } from './gold-traits';
import { accountClient } from './account-client';
import BackgroundMusic from './BackgroundMusic';
import type { MusicType } from './BackgroundMusic';
import RollingMoney, { UpgradePriceChange } from './RollingMoney';
import { Flag } from './flags';
import { useHomeNight } from './home-time';
import { isCustomCard } from './custom-cards';
import { buyPlayer, sellCards, isTradeLocked, TRADE_LOCKED, marketQuote, compareMarketPrices, setMarketClock, setOldCardCut, SYSTEM_BUY_LEVEL, hasSystemSale } from './market';
import { MEMBERSHIP_DAYS, MEMBERSHIPS } from './membership';
import type { MembershipId } from './membership';
import { usePricePeriod } from './use-price-period';
import type { MarketTrade, SellItem } from './market';
import SellDialog from './SellDialog';
import TopupRaceBoard, { TopupRaceBanner, useTopupRace } from './TopupRaceBoard';
import PenaltyPvp from './PenaltyPvp';
import AssetProgressRing from './AssetProgress';
import type { MarketPending } from './inventory-server';
import { isConstrainedDevice, prefetchImages } from './preload';
import { getTeamLogo } from './teamLogos';
import { asset } from './asset';
import { posGroup, seasonShort } from './badges';
import { extraOf } from './player-extra';
import EventPage from './EventPage';
import { EVENT_MISSIONS, claimMilestone, eventState, findPack, grantRewards, missionProgress, recordEventPlay } from './event';


const cardSortOptions = [
  { value: 'ovr', label: 'OVR: cao → thấp' },
  { value: 'ovr-asc', label: 'OVR: thấp → cao' },
  { value: 'name', label: 'Tên: A → Z' },
  { value: 'name-desc', label: 'Tên: Z → A' },
  { value: 'position', label: 'Vị trí: A → Z' },
  { value: 'position-desc', label: 'Vị trí: Z → A' },
  { value: 'level', label: 'Cấp thẻ: cao → thấp' },
  { value: 'level-asc', label: 'Cấp thẻ: thấp → cao' },
  { value: 'new', label: 'Mới nhận' },
  { value: 'season', label: 'Theo mùa giải' },
] as const;
type CardSort = typeof cardSortOptions[number]['value'];

// Định dạng giờ của trang Lịch sử tạo một lần (toLocaleString dựng bộ định dạng mới cho từng dòng).
const historyTime = new Intl.DateTimeFormat('vi-VN', { hour: 'numeric', minute: 'numeric', second: 'numeric', day: 'numeric', month: 'numeric', year: 'numeric' });
// Bộ so sánh tiếng Việt tạo một lần: localeCompare(…, 'vi') dựng collator mới mỗi lần gọi nên sắp xếp rất chậm.
const viCollator = new Intl.Collator('vi');
function compareCards(a: Card, b: Card, sort: CardSort) {
  const playerA = getPlayer(a), playerB = getPlayer(b);
  const byName = () => viCollator.compare(playerA.name, playerB.name);
  let order = 0;
  switch (sort) {
    case 'ovr': order = ovr(b) - ovr(a); break;
    case 'ovr-asc': order = ovr(a) - ovr(b); break;
    case 'name': order = byName(); break;
    case 'name-desc': order = -byName(); break;
    case 'position': order = playerA.pos.localeCompare(playerB.pos); break;
    case 'position-desc': order = playerB.pos.localeCompare(playerA.pos); break;
    case 'level': order = b.level - a.level; break;
    case 'level-asc': order = a.level - b.level; break;
    case 'new': order = b.received - a.received; break;
    case 'season': order = viCollator.compare(seasons[playerA.tier], seasons[playerB.tier]); break;
  }
  return order || ovr(b) - ovr(a) || byName() || b.level - a.level || b.received - a.received || a.uid.localeCompare(b.uid);
}

function CardSortSelect({ id, value, onChange }: { id: string; value: CardSort; onChange: (value: CardSort) => void }) {
  return <label className="card-sort" htmlFor={id}><span>Sắp xếp theo</span><select id={id} value={value} onChange={e => onChange(e.target.value as CardSort)}>{cardSortOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>;
}

// Lịch sử lưu từ trước khi bỏ tiền xu vẫn ghi "xu": hiển thị theo đơn vị duy nhất BP.
const historyDetail = (entry: Entry) => (entry.type === 'upgrade' ? entry.detail.replace(/ · Tỷ lệ [0-9.,]+%/g, '') : entry.detail).replace(/(^|[\s(])xu(?=$|[\s·.,)])/g, '$1BP').replace(/(\d{1,3}(?:[.,]\d{3})+|\d{7,})(?=\s*BP)/g, value => money(Number(value.replace(/[.,]/g, ''))));

type View = 'packs' | 'stat-duel' | 'upgrade' | 'collection' | 'lineup' | 'inventory' | 'history' | 'market' | 'shop' | 'event' | 'bilac' | 'vqtg' | 'ctp' | 'dcss' | 'goat' | 'tcss' | 'tcdc' | 'mycard' | 'album' | 'ranks' | 'upgrade-ranks' | 'penalty' | 'ranked' | 'plus8' | 'locker' | 'missions' | 'pvp';
type Animation = { id: string; kind: 'pack'; cards: Card[]; pack: Pack; quick: boolean } | { id: string; kind: 'upgrade'; card: Card; success: boolean; before: number; droppedLevel: number | null; restoredLevel: number | null; shielded?: boolean };
const preview = (id: number): Card => ({ uid: `preview-${id}`, playerId: id, level: 1, received: 0 });
let audioContext: AudioContext | undefined;
function playSound(kind: 'charge' | 'success' | 'fail' | 'click', enabled: boolean) {
  if (!AUDIO_ENABLED || !enabled) return;
  try {
    audioContext ??= new AudioContext();
    void audioContext.resume();
    const context = audioContext;
    if (kind === 'success') {
      const buffer = context.createBuffer(1, context.sampleRate * .65, context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / samples.length, 3);
      const noise = context.createBufferSource(); noise.buffer = buffer;
      const lowpass = context.createBiquadFilter(); lowpass.type = 'lowpass'; lowpass.frequency.value = 220;
      const gain = context.createGain(); gain.gain.value = .55;
      noise.connect(lowpass); lowpass.connect(gain); gain.connect(context.destination); noise.start();
    }
    const notes = kind === 'success' ? [261.6, 329.6, 392, 523.2] : kind === 'fail' ? [150, 110, 65] : kind === 'charge' ? [65, 98, 130, 196] : [440];
    notes.forEach((frequency, i) => {
      const osc = context.createOscillator();
      const gain = context.createGain();
      const t = context.currentTime + i * 0.12;
      osc.type = kind === 'charge' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(frequency, t);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      osc.connect(gain); gain.connect(context.destination);
      osc.start(t); osc.stop(t + 1);
    });
  } catch { /* Âm thanh không khả dụng không làm gián đoạn trò chơi. */ }
}


const shortPrice = (n: number | null) => n === null ? 'Chưa có giá' : money(n);

// Huy hiệu cấp thẻ +1 → +16 (+14 … +16 thêm 2026-12-22); đường dẫn viết đầy đủ để bản mothe.html nhúng được ảnh.
const levelBadges = [asset('/assets/levels-v2/lv-1.webp'), asset('/assets/levels-v2/lv-2.webp'), asset('/assets/levels-v2/lv-3.webp'), asset('/assets/levels-v2/lv-4.webp'), asset('/assets/levels-v2/lv-5.webp'), asset('/assets/levels-v2/lv-6.webp'), asset('/assets/levels-v2/lv-7.webp'), asset('/assets/levels-v2/lv-8.webp'), asset('/assets/levels-v2/lv-9.webp'), asset('/assets/levels-v2/lv-10.webp'), asset('/assets/levels-v2/lv-11.webp'), asset('/assets/levels-v2/lv-12.webp'), asset('/assets/levels-v2/lv-13.webp'), asset('/assets/levels-v2/lv-14.webp'), asset('/assets/levels-v2/lv-15.webp'), asset('/assets/levels-v2/lv-16.webp')];
const levelBadge = (level: number) => levelBadges[Math.min(levelBadges.length, Math.max(1, level)) - 1];
// Trang quản trị gói chỉ có khi chạy npm run dev: bản build thay import.meta.env.DEV bằng false nên bỏ hẳn mã trang này.
const PackAdmin = import.meta.env.DEV ? lazy(() => import('./admin/PackAdmin')) : null;

// Các cột của menu xổ xuống ở thanh tím trên cùng (chỉ hiển thị).
const MEGA_MENU = [
  ['Nhà quản lý', 'Phòng truyền thống', 'SVĐ', 'Trao đổi', 'Giao dịch cầu thủ'],
  ['Trang chính', 'Hội CĐV', 'Nhiệm vụ', 'Đào tạo cầu thủ', 'Tập luyện chiến thuật'],
  ['Nâng cấp cầu thủ', 'HLV', 'Chỉ số ẩn'],
  ['Đăng ký cầu thủ', 'Đội hình', 'Chiến thuật đội', 'Vai trò cầu thủ', 'Team color'],
  ['Huấn luyện cơ bản', 'Trung tâm Xu hướng', 'Hướng dẫn người mới'],
];

// bonus: OVR team color khi cầu thủ đang đá chính, cộng thẳng vào số OVR trên thẻ.
// Khung thẻ ICON TM động (người dùng 2026-11-30, scripts/make-itm-card-anim.py): khung động dùng chung + lớp riêng từng thẻ (itm-over/<id>.webp) xếp chồng
// lên ảnh thẻ tĩnh; ảnh tĩnh chỉ ẩn khi cả hai lớp đã tải xong (lỗi tải → vẫn là thẻ tĩnh). Thẻ đã đổi miniface: lớp riêng ghép lại với miniface mới
// (useItmOver, 2026-12-01) nên vẫn động. Bật Giảm chuyển động: giữ thẻ tĩnh.
// Điện thoại cũng chạy khung động (người dùng 2026-12-01: "mở game trên điện thoại thì các thẻ mùa ITM là ảnh tĩnh"): mọi thẻ dùng CHUNG một ảnh
// khung động (0,9 MB, trình duyệt giải mã một lần cho mọi thẻ), lớp riêng từng thẻ là ảnh tĩnh nhỏ chỉ tải khi thẻ hiện — không nặng thêm đáng kể.
// Mùa IP (tier 'prime', người dùng 2026-12-01: "Thêm ảnh động cho mùa IP tại khungtheIP.mp4", scripts/make-ip-card-anim.py): cùng cách,
// khung ip-frame-anim.webp + lớp riêng ip-over/<id>.webp.
const CARD_ANIM: Partial<Record<string, { frame: string; over: string }>> = {
  // 2026-12-15 ("Còn thẻ vẫn dùng khung cũ"): ảnh thẻ tĩnh dựng lại trên khung mới (itm-faces/<id>.webp), lớp riêng chỉ còn nét phần riêng (itm-over-v2/).
  eternal: { frame: asset('/assets/itm-frame-anim-v2.webp'), over: '/assets/itm-over-v2/' },
  prime: { frame: asset('/assets/ip-frame-anim.webp'), over: '/assets/ip-over/' },
  // Mùa EL (người dùng 2026-12-01: "thay ảnh thẻ cầu thủ mùa EL bằng khungtheEL.mp4", scripts/make-el-card-anim.py).
  el: { frame: asset('/assets/el-frame-anim.webp'), over: '/assets/el-over/' },
  // Mùa MY (2026-12-06, scripts/import-my.py): khung thẻ động từ khungtheMY.mp4 (cánh đập, ngọc lấp lánh) + lớp riêng my-over/<id>.webp.
  my: { frame: asset('/assets/my-frame-anim.webp'), over: '/assets/my-over/' },
  // Mùa PXR (2026-12-15, scripts/import-pxr.py): khung thẻ trống động phượng hoàng lửa (C:\workspace\phoenix\Phoenix-V6.webp, không đổi màu) + lớp riêng pxr-over/<id>.webp (khi có cầu thủ).
  pxr: { frame: asset('/assets/pxr-frame-anim.webp'), over: '/assets/pxr-over/' },
  // Mùa BLUE LOCK (2026-12-23, scripts/import-bluelock.py): khung thẻ 3D Break Limit kết xuất Blender (xích đứt, ổ khoá vỡ, tia điện) + lớp riêng bluelock-over/<id>.webp.
  bluelock: { frame: asset('/assets/bluelock-frame-anim.webp'), over: '/assets/bluelock-over/' },
};
// Lớp riêng đã sửa sau khi lên bản chạy thật: tên file thêm hậu tố để người chơi không dính ảnh cũ trong cache (4843: LW + miniface to, 2026-12-14).
const OVER_REV: Partial<Record<number, string>> = { 4843: '-v2', 4854: '-v2', 4913: '-v2', 5658: '-v2', 5685: '-v2' };
// PXR, BLUE LOCK: lớp riêng luôn cùng hậu tố với ảnh thẻ (…-card-v2.webp ↔ <id>-v2.webp), khỏi kê từng mã (2026-12-27, vẽ lại chữ vị trí cả mùa).
const overRev = (p: Pick<Player, 'id' | 'tier' | 'cardFace'>) => p.tier === 'pxr' || p.tier === 'bluelock' ? /-card(-v\d+)\.webp$/.exec(p.cardFace ?? '')?.[1] ?? '' : OVER_REV[p.id] ?? '';
const ITM_ANIM_ON = typeof navigator !== 'undefined';
export function PlayerCard({ card, className = '', compact = false, bonus = 0, debug = false }: { card: Card; className?: string; compact?: boolean; bonus?: number; debug?: boolean }) {
  const player = getPlayer(card), shownOvr = ovr(card) + bonus;
  const cardTeam = player.tier === 'eternal' || player.tier === 'prime' || player.tier === 'vietnam' ? player.nation : clubFullName(player.club);
  const [failed, setFailed] = useState(false);
  const face = useCardFace(player);
  // Thẻ đã đổi miniface: lớp riêng được ghép lại với miniface mới (useItmOver) nên vẫn chạy khung động; ghép xong mới bật.
  const anim = CARD_ANIM[player.tier];
  const itmOver = useItmOver(player, anim ? asset(`${anim.over}${player.id}${overRev(player)}.webp`) : '', ITM_ANIM_ON && !!anim && !!player.cardFace);
  const itmAnim = !!itmOver;
  const [itmLoaded, setItmLoaded] = useState(0);   // bit 1 = khung động, bit 2 = lớp riêng của thẻ
  useEffect(() => { setItmLoaded(v => v & 1); }, [itmOver]);
  const itmLive = itmAnim && itmLoaded === 3;
  const theme = card.level >= 5 ? 'enhanced' : card.level > 1 ? 'upgraded' : player.tier;
  // Thẻ ICON TM không còn vệt sáng quét ngang (người dùng 2026-11-30: "xóa vệt sáng trên thẻ đi") — khung thẻ đã tự chuyển động.
  const sheen = player.tier === 'prime' || player.tier === 'el' ? <span className={`itm-sheen ${player.cardFace ? 'itm-sheen-masked' : ''}`} aria-hidden="true" style={{ '--itm-sheen-mask': player.cardFace ? `url("${player.cardFace}")` : undefined, '--itm-sheen-delay': `${-(player.id % 11) * .47}s` } as CSSProperties}><span className="itm-sheen-streak"/></span> : null;
  // Thẻ có ảnh mặt trước riêng: OVR và cấp thẻ vẽ đè lên ảnh để đổi theo mỗi lần nâng cấp; tên vẽ lại bằng chữ (tên in trên ảnh đã xoá).
  if (player.cardFace) return <CardGeometry tier={player.tier} compact={compact} className={className} debug={debug} label={`${player.name}, OVR ${shownOvr}, ${player.pos}, ${seasons[player.tier]}, cộng ${card.level}`}><div data-level={card.level} className={`player-card card-artwork face-art season-${player.tier} face-${player.id} ${itmLive ? 'itm-live' : ''} ${compact ? 'compact' : ''}`} aria-label={`${player.name}, OVR ${shownOvr}, ${player.pos}, ${seasons[player.tier]}, cộng ${card.level}`}>
    <img className="face-art-img" src={face} alt="" loading={compact ? 'lazy' : 'eager'}/>{itmAnim && <span className="itm-anim" aria-hidden="true"><img className="itm-anim-frame" src={anim?.frame} alt="" onLoad={() => setItmLoaded(v => v | 1)} onError={() => setItmLoaded(0)}/><img className="itm-anim-over" src={itmOver} alt="" onLoad={() => setItmLoaded(v => v | 2)} onError={() => setItmLoaded(0)}/></span>}{(player.tier === 'eternal' || player.tier === 'prime') && face === player.cardFace && <i className={player.tier === 'prime' ? 'itm-badge ip-badge' : 'itm-badge'} aria-hidden="true"/>}{player.tier === 'tsubasa' && <span className="tsu-fx" aria-hidden="true" style={{ '--tsu-mask': `url("${player.cardFace}")`, '--tsu-delay': `${-(player.id % 7) * .5}s` } as CSSProperties}><i className="tsu-star s1"/><i className="tsu-star s2"/><i className="tsu-star s3"/><i className="tsu-star s4"/></span>}{player.tier === 'naruto' && <><span className="nar-aura" aria-hidden="true" style={{ '--nar-delay': `${-(player.id % 7) * .6}s` } as CSSProperties}/><span className="nar-fx" aria-hidden="true" style={{ '--nar-mask': `url("${player.cardFace}")`, '--nar-delay': `${-(player.id % 7) * .6}s` } as CSSProperties}><i className="nar-chakra"/><i className="nar-ember e1"/><i className="nar-ember e2 is-teal"/><i className="nar-ember e3"/><i className="nar-ember e4"/><i className="nar-ember e5 is-teal"/><i className="nar-ember e6"/></span><span className="nar-leaves" aria-hidden="true" style={{ '--nar-delay': `${-(player.id % 7) * .6}s` } as CSSProperties}><i className="nar-leaf l1"/><i className="nar-leaf l2"/><i className="nar-leaf l3"/></span></>}{player.tier === 'db' && <><span className="db-aura" aria-hidden="true" style={{ '--db-delay': `${-(player.id % 7) * .7}s` } as CSSProperties}/><span className="db-fx" aria-hidden="true" style={{ '--db-mask': `url("${player.cardFace}")`, '--db-delay': `${-(player.id % 7) * .7}s` } as CSSProperties}><i className="db-ball b1"/><i className="db-ball b2"/><i className="db-ball b3"/><i className="db-ball b4"/><i className="db-ball b5"/><i className="db-ball b6"/><i className="db-ball b7"/><i className="db-wish"/><i className="db-eye"/><i className="db-bolt k1"/><i className="db-bolt k2"/><i className="db-spark s1"/><i className="db-spark s2"/><i className="db-spark s3"/><i className="db-spark s4"/><i className="db-spark s5"/></span></>}{sheen}<strong className="face-art-ovr">{shownOvr}</strong><img className="face-art-level" src={levelBadge(card.level)} alt={`+${card.level}`}/><CardIdentity player={player} source={face}/><UniformCardInformation player={player} card={card} source={face} rating={shownOvr} levelBadge={levelBadge(card.level)}/>
    {(player.tier === 'el' || player.tier === 'my' || player.tier === 'pxr' || player.tier === 'bluelock') && Number.isInteger(card.serial) && <span className="card-serial" title={`Thẻ ${player.name} thứ ${card.serial} được mở trong game`}>#{card.serial}</span>}
  </div></CardGeometry>;
  return <CardGeometry tier={player.tier} native={false} compact={compact} className={className} debug={debug} label={`${player.name}, OVR ${shownOvr}, ${player.pos}, ${seasons[player.tier]}, cộng ${card.level}`}><div className={`player-card card-artwork ${theme} ${compact ? 'compact' : ''}`} aria-label={`${player.name}, OVR ${shownOvr}, ${player.pos}, ${seasons[player.tier]}, cộng ${card.level}`}>
    <div className="card-inside"><div className="card-etching"/><div className="card-topline">{seasons[player.tier]}<span>◆</span></div><div className="card-rating"><strong>{shownOvr}</strong><span>{player.pos}</span><Flag code={player.flag}/><div className="club-mini" title={cardTeam}>{player.tier === 'eternal' ? player.flag : cardTeam.slice(0, 2).toUpperCase()}</div></div>
      <img className={`player-photo ${!player.image || failed ? 'placeholder-photo' : ''}`} src={failed || !player.image ? asset('/assets/silhouette.svg') : player.image} onError={() => setFailed(true)} alt={player.image && !failed ? player.name : `Hình đại diện ${player.name}`} loading={compact ? 'lazy' : 'eager'}/>
      <div className="season-crest">{player.tier === 'eternal' ? 'TM' : player.tier === 'prime' ? 'IP' : player.tier === 'vietnam' ? 'VN' : player.tier === 'prm' ? 'PRM' : player.tier === 'mdl' ? 'MDL' : player.tier === 'amb' ? 'FCA' : player.tier === 'uc' ? 'UC' : player.tier === 'wg' ? 'WG' : player.tier === 'ut' ? 'UT' : player.tier === 'cu' ? 'CU' : player.tier === 'gru' ? 'GRU' : player.tier === 'rtn' ? 'RTN' : player.tier === 'dc' ? 'DC' : player.tier === 'cc' ? 'CC' : player.tier === 'bld' ? 'BLD' : player.tier === 'wb' ? 'WB' : player.tier === 'spt' ? 'SPT' : player.tier === 'bdo' ? 'BDO' : player.tier === 'hw23' ? '23HW' : player.tier === 'ep24' ? '24EP' : player.tier === 'ptg' ? 'PTG' : player.tier === 'le' ? 'LE' : player.tier === 'hg' ? 'HG' : player.tier === 'spl' ? 'SPL' : player.tier === 'ln' ? 'LN' : player.tier === 'fa' ? 'FA' : player.tier === 'lol' ? 'LOL' : player.tier === 'cap' ? 'CAP' : player.tier === 'boe21' ? 'E21' : player.tier === 'btb' ? 'BTB' : player.tier === 'ebs' ? 'EBS' : player.tier === 'juventus' ? 'JUVE' : player.tier === 'jnm' ? 'JNM' : player.tier === 'hr24' ? '24HR' : player.tier === 'chelsea' ? 'CA' : player.tier === 'hr26' ? '26HR' : player.tier === 'ld' ? 'LD' : player.tier === 'ws' ? 'WS' : player.tier === 'tsubasa' ? 'TSU' : player.tier === 'naruto' ? 'NS' : player.tier === 'dcb' ? 'DCB' : player.tier === 'dr' ? 'DR' : player.tier === 'ts25' ? '25TS' : player.tier === 'ty26' ? '26TY' : player.tier === 'ml' ? 'ML' : player.tier === 'my' ? 'MY' : player.tier === 'db' ? 'DB' : player.tier === 'pxr' ? 'PXR' : player.tier === 'ucl25' ? '25UCL' : player.tier === 'fac' ? 'FAC' : player.tier === 'ty26n' ? '26TY-N' : player.tier === 'bluelock' ? 'BL' : player.tier === 'tkl' ? 'TKL' : player.tier === 'el' ? 'EL' : player.tier === 'hr25' ? '25HR' : player.tier === 'up26' ? '26UP' : player.tier === 'live' ? 'LIVE' : player.tier === 'stellar' ? 'TT' : 'N7'}</div>
      <div className="card-bottom"><img className="card-level" src={levelBadge(card.level)} alt={`+${card.level}`}/><strong className="player-name">{player.name}</strong><span className="card-club">{cardTeam}</span><div className="card-stats">{['Tốc độ', 'Dứt điểm', 'Chuyền'].map((s, i) => <span key={s}><b>{Math.max(60, ovr(card) - i * 3 + (player.pos === 'ST' ? 2 : 0))}</b>{s}</span>)}</div></div>
    </div>{sheen}
  </div></CardGeometry>;
}

function Stadium({ cinematic = false, reduced = false, night = false }: { cinematic?: boolean; reduced?: boolean; night?: boolean }) {
  return <div className={`stadium ${cinematic ? 'cinematic' : ''} ${reduced ? 'still' : ''} ${night ? 'night' : ''}`} aria-hidden="true">
    <svg className="stadium-structure" viewBox="0 0 1440 700" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="sky" x2="0" y2="1"><stop stopColor="#050a12"/><stop offset=".65" stopColor="#112335"/><stop offset="1" stopColor="#07151c"/></linearGradient><linearGradient id="stand" x2="0" y2="1"><stop stopColor="#17242e"/><stop offset="1" stopColor="#071019"/></linearGradient><radialGradient id="lamp"><stop stopColor="#e1faff" stopOpacity=".9"/><stop offset=".08" stopColor="#7cd7ff" stopOpacity=".6"/><stop offset="1" stopColor="#58aeeb" stopOpacity="0"/></radialGradient><pattern id="crowd" width="13" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".8" fill="#759aae" opacity=".45"/><circle cx="8" cy="6" r=".7" fill="#dfcda0" opacity=".35"/></pattern></defs>
      <rect width="1440" height="700" fill="url(#sky)"/><path d="M0 130Q720 440 1440 130V490Q720 365 0 490Z" fill="url(#stand)"/><path d="M0 180Q720 440 1440 180V475Q720 360 0 475Z" fill="url(#crowd)"/>{[0, 1, 2, 3, 4].map(i => <path key={i} d={`M0 ${180 + i * 58}Q720 ${440 - i * 6} 1440 ${180 + i * 58}`} stroke="#4d6b7c" strokeWidth="3" fill="none" opacity=".2"/>)}
      <path d="M-40 103Q720 455 1480 103" stroke="#64879a" strokeWidth="5" fill="none" opacity=".5"/><path d="M-40 112Q720 462 1480 112" stroke="#a3daf4" strokeWidth="2" fill="none" opacity=".5"/>{Array.from({ length: 24 }, (_, i) => <path key={i} d={`M${i * 64 - 20} ${100 + Math.sin(i / 23 * Math.PI) * 175}l${(12 - i) * 2} 36`} stroke="#405c70" strokeWidth="2"/>)}
      <ellipse cx="720" cy="640" rx="1000" ry="210" fill="#102325"/><path d="M0 540h1440M100 700l310-210m930 210-310-210M720 490v210" stroke="#80b7aa" strokeWidth="1" opacity=".15"/><ellipse cx="720" cy="570" rx="150" ry="35" fill="none" stroke="#87b5b0" opacity=".12"/>
      {[130, 360, 1080, 1310].map((x, i) => <g key={x}><ellipse cx={x} cy={i === 1 || i === 2 ? 220 : 130} rx="170" ry="140" fill="url(#lamp)"/><rect x={x - 34} y={i === 1 || i === 2 ? 217 : 127} width="68" height="4" rx="2" fill="#d8f8ff" opacity=".8"/></g>)}
    </svg><div className="light-beam beam-one"/><div className="light-beam beam-two"/><div className="stadium-fog"/><div className="stadium-vignette"/>
    <div className="particles">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--x': `${(i * 43 + 11) % 100}%`, '--delay': `${-i * .7}s`, '--duration': `${6 + i % 6}s` } as CSSProperties}/>)}</div>
  </div>;
}

function PackArt({ pack, small = false }: { pack: Pack; small?: boolean }) {
  // Gói ICON TM dùng mặt sau thẻ ICON The Moment (nền kem, vân vàng, áo đấu trắng).
  // Gói có cấp gắn huy hiệu cấp lên ảnh gói: cấp cao nhất ở trước, mỗi cấp thấp hơn lùi một bậc phía sau (lệch lên trên, sang phải),
  // cấp thấp nhất sau cùng — gói +2~+4 là +4 trước, +3 rồi +2 phía sau; gói cấp cố định (26TS +5) chỉ một huy hiệu. Gói ra +1 không gắn.
  const [minLevel, maxLevel] = pack.levels ?? PACK_LEVELS;
  const badgeLevels = maxLevel > 1 ? Array.from({ length: maxLevel - minLevel + 1 }, (_, i) => minLevel + i) : [];
  return <div className={`pack-art ${pack.color} ${pack.back ? 'tm-back' : ''} ${small ? 'small' : ''}`} aria-hidden="true"><div className="pack-side"/><div className="pack-face">{pack.back && <img className={`tm-back-img${pack.backAspect ? ' is-wide' : ''}`} style={pack.backAspect ? { '--ba': pack.backAspect } as CSSProperties : undefined} src={pack.back} alt=""/>}{badgeLevels.map(level => <img key={level} className="pack-level-badge" style={{ '--behind': maxLevel - level, '--stack': maxLevel - minLevel } as CSSProperties} src={levelBadge(level)} alt=""/>)}<div className="pack-shine"/><span className="pack-art-name">TFC VIP</span><div className="pack-emblem"><Trophy strokeWidth={1}/></div><b>{pack.short}</b><span>{pack.range}</span><div className="pack-art-bottom">HUYỀN THOẠI</div></div></div>;
}

// Khung Thông tin cầu thủ: mùa INFINITE PRIME (tier prime) có nền riêng — cẩm thạch kem, viền đỏ, cánh + lụa đỏ (player-detail.css, pd-ip; người dùng 2026-11-25).
// TSUBASA: khung riêng pd-tsu; EL: pd-el (2026-11-25). ICON TM (eternal): nền lụa kem pd-itm (2026-11-30). NARUTO: nền mây kem pd-nar (2026-12-01). DB: nền giấy rồng thần pd-db (2026-12-09). PXR: giấy kem viền đỏ phượng hoàng pd-pxr (2026-12-15).
const detailModalClass = (card: Pick<Card, 'playerId'>) => { const t = getPlayer(card).tier; return t === 'prime' ? 'pd-modal pd-ip' : t === 'tsubasa' ? 'pd-modal pd-tsu' : t === 'el' ? 'pd-modal pd-el' : t === 'eternal' ? 'pd-modal pd-itm' : t === 'naruto' ? 'pd-modal pd-nar' : t === 'db' ? 'pd-modal pd-db' : t === 'pxr' ? 'pd-modal pd-pxr' : t === 'bluelock' ? 'pd-modal pd-bl' : 'pd-modal'; };
function Modal({ children, onClose, onSkip, label, className = '', still = false }: { children: ReactNode; onClose: () => void; onSkip?: () => void; label: string; className?: string; still?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const skipRef = useRef(onSkip); skipRef.current = onSkip;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    let skippingWithSpace = false;
    const isSpace = (e: KeyboardEvent) => e.code === 'Space' || e.key === ' ';
    const key = (e: KeyboardEvent) => {
      if (isSpace(e) && (skippingWithSpace || skipRef.current)) {
        const editing = e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
        if (!skippingWithSpace && (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || editing)) return;
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat && !skippingWithSpace) {
          skippingWithSpace = true;
          skipRef.current?.();
        }
        return;
      }
      if (e.key === 'Escape') closeRef.current();
      if (e.key === 'Tab') {
        const nodes = Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, a[href], [tabindex="0"]') || []).filter(el => el.offsetParent !== null && !el.closest('[inert]'));
        const first = nodes[0]; const last = nodes[nodes.length - 1];
        if (!first) { e.preventDefault(); return; }
        if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (document.activeElement === last || document.activeElement === ref.current)) { e.preventDefault(); first.focus(); }
      }
    };
    const keyUp = (e: KeyboardEvent) => {
      if (isSpace(e) && skippingWithSpace) {
        e.preventDefault();
        e.stopPropagation();
        skippingWithSpace = false;
      }
    };
    const blur = () => { skippingWithSpace = false; };
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', blur);
    return () => {
      document.body.style.overflow = oldOverflow;
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', blur);
      previous?.focus();
    };
  }, []);
  // Ngăn kéo (settings-drawer, người dùng 2026-12-23: "khi nhấn vào cài đặt, bảng cài đặt sẽ chạy ra và hiện bên phải"): bảng trượt từ mép phải vào, đóng thì trượt
  // ngược ra; nền tối mờ dần. still (Giảm chuyển động) → hiện ngay, không trượt.
  const cinema = className.includes('cinema-modal'), drawer = className.includes('settings-drawer');
  return <motion.div initial={cinema || drawer ? { opacity: 0 } : false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: still ? 0 : drawer ? .26 : .32 }} className={`modal-backdrop ${className}`} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><motion.div initial={cinema ? false : drawer ? { x: '100%' } : { opacity: 0, y: 12 }} animate={drawer ? { x: 0 } : { opacity: 1, y: 0 }} exit={drawer ? { x: '100%' } : { opacity: 0 }} transition={drawer ? { duration: still ? 0 : .3, ease: [.22, .8, .3, 1] } : { duration: .18 }} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref} className="modal-panel">{children}</motion.div></motion.div>;
}

// Mốc "đã xem" của thanh dock (lưu riêng, ngoài bản lưu game): history = thời điểm hoạt động mới nhất đã thấy ở Lịch sử,
// packs = số gói trong kho lúc mở Vật phẩm. Chấm xanh / số trên chuông chỉ hiện khi có thứ mới hơn mốc này.
const readSeen = (key: string) => {
  try { const value = JSON.parse(localStorage.getItem(key) ?? 'null'); if (Number.isFinite(value?.history) && Number.isFinite(value?.packs)) return { history: value.history as number, packs: value.packs as number }; } catch { /* Coi như chưa xem gì. */ }
  return { history: 0, packs: 0 };
};

// online: đã đăng nhập tài khoản; FC (số dư, quà ngày, gift code, mua gói, sự kiện, jackpot) đi qua máy chủ (src/wallet.ts).
// online = false chỉ còn dùng trong test (không còn chế độ khách).
// joined: ngày tạo tài khoản (ms), hiện ở Thông tin HLV.
type AppProps = { storage?: Pick<Storage, 'getItem' | 'setItem'>; storageKey?: string; accountName?: string; accountEmail?: string | null; joined?: number | null; syncStatus?: string; onLogout?: () => void; onDeleteAccount?: () => void; signingOut?: boolean; online?: boolean };

// ZaloIcon: src/ZaloIcon.tsx (dùng chung với trang đăng nhập).

const NO_SELLER = walletMessage(new Error('FCO_NO_SELLER'));
export default function App({ storage = localStorage, storageKey = STORAGE_KEY, accountName, accountEmail = null, joined = null, syncStatus, onLogout, onDeleteAccount, signingOut = false, online = false }: AppProps = {}) {
  const seenKey = `${storageKey}:seen`;
  const [loadNotice] = useState(() => { try { const raw = storage.getItem(storageKey); return raw && !validateSave(JSON.parse(raw)) ? 'Dữ liệu cũ không hợp lệ. Đã mở bộ dữ liệu khởi đầu.' : ''; } catch { return 'Không đọc được dữ liệu đã lưu. Kiểm tra quyền lưu trữ của trình duyệt.'; } });
  // Bản lưu thô gần nhất mà tab này đã đọc hoặc ghi; khác với localStorage nghĩa là tab khác vừa ghi.
  const storedRaw = useRef<string | null>(null);
  // Kết quả đập thẻ đã lưu nhưng chưa đưa vào state: màn đập thẻ che kín App nên hoãn vẽ lại (rất nặng) tới khi đóng màn đó.
  const pendingSave = useRef<Save | null>(null);
  const [save, setSave] = useState<Save>(() => { try { const raw = storage.getItem(storageKey); storedRaw.current = raw; const value: unknown = raw ? JSON.parse(raw) : null; if (validateSave(value)) return value; } catch { /* Hiển thị thông báo và bộ dữ liệu khởi đầu. */ } return initialSave(); });
  const latest = useRef(save); latest.current = pendingSave.current ?? save;
  // Miniface người chơi chọn: báo cho portraits.ts trước khi vẽ con (sân, danh sách… dùng faceOf).
  setMinifaces(save.minifaces);
  // Lưu các thay đổi chuyển đổi bản lưu ngay khi mở trang, trước thao tác đầu tiên.
  useEffect(() => {
    try {
      const raw = storedRaw.current, migrated = JSON.stringify(latest.current);
      if (raw !== null && raw !== migrated && storage.getItem(storageKey) === raw) {
        storage.setItem(storageKey, migrated); storedRaw.current = migrated;
      }
    } catch { /* Vẫn cho chơi; commit sẽ báo lỗi nếu lần lưu tiếp theo thất bại. */ }
  }, []);
  const busy = useRef(false);
  // Kho thẻ trên máy chủ (src/inventory-server.ts): server = máy chủ mở gói / đập / mua bán / cộng quà; local = game tự làm như trước
  // (máy chủ chưa có bộ dữ liệu khớp bản game này và chưa bắt buộc); blocked = đã bắt buộc mà dữ liệu lệch; loading = đang hỏi máy chủ.
  const [inventory, setInventory] = useState<InventoryState | null>(null);
  const [inventoryMissing, setInventoryMissing] = useState(false);
  const [catalogId, setCatalogId] = useState<string | null>(null);
  const [, setRateKey] = useState(''); // Tỷ lệ admin chỉnh đổi thì vẽ lại màn đập / bảng tỷ lệ.
  const invMode = inventoryMode(online, inventory, catalogId, inventoryMissing);
  const serverMode = invMode === 'server';
  const reloadInventory = useRef<() => void>(() => {});
  const inventoryGate = () => invMode === 'blocked' ? INVENTORY_BLOCKED : invMode === 'loading' ? INVENTORY_LOADING : null;
  useEffect(() => {
    if (!online) return;
    void catalogVersion().then(setCatalogId);
    // Máy chủ chưa chạy migration kho thẻ thì chạy như trước; lỗi mạng thì để lần sau hỏi lại.
    const load = () => fetchInventoryState().then(state => { setInventory(state); setInventoryMissing(false); }).catch(e => { if (/chưa cài chức năng/.test((e as Error).message)) setInventoryMissing(true); });
    // Tỷ lệ đập +14 trở lên admin chỉnh (202612220005); lỗi / máy chủ chưa có thì giữ số đang hiện.
    const loadRates = () => fetchUpgradeRates().then(data => { const next = parseUpgradeRates(data); setUpgradeRates(next); setRateKey(JSON.stringify(next)); }).catch(() => {});
    void load(); void loadRates();
    reloadInventory.current = () => void load();
    const visible = () => { if (document.visibilityState === 'visible') { void load(); void loadRates(); } };
    document.addEventListener('visibilitychange', visible);
    // Hỏi lại định kỳ (chỉ đọc, nhẹ): admin vừa đồng bộ dữ liệu thì máy người chơi tự về chế độ kho máy chủ, chợ người chơi bật lại
    // mà không cần tải lại trang (người dùng 2026-11-18: "đồng bộ rồi mà" tab Lịch sử chuyển nhượng vẫn mất).
    const poll = window.setInterval(() => { if (document.visibilityState === 'visible') { void load(); void loadRates(); } }, 120_000);
    return () => { document.removeEventListener('visibilitychange', visible); window.clearInterval(poll); };
  }, [online]);
  // Đánh dấu bản lưu inv = 1 khi máy chủ giữ kho (máy chủ gộp bản lưu và tự cộng quà), bỏ dấu khi quay về chạy như trước.
  useEffect(() => {
    if (invMode !== 'server' && invMode !== 'local') return;
    const want = invMode === 'server';
    if ((latest.current.inv === 1) === want || busy.current) return;
    const next: Save = { ...latest.current };
    if (want) next.inv = 1; else delete next.inv;
    commit(next);
  }, [invMode]);
  useEffect(() => { if (invMode === 'blocked') notify(INVENTORY_BLOCKED); }, [invMode]);
  // Nhận bản lưu máy chủ trả về sau một thao tác kho (giữ số FC đang hiện, máy chủ không lưu FC trong bản lưu).
  // deferRender: như commit, giữ ở pendingSave tới khi đóng màn đập thẻ.
  const adoptRecord = (record: ServerRecord, deferRender = false): Save => {
    const store = storage as Partial<CloudSaveStore>;
    if (typeof store.adopt !== 'function') throw new Error('Chưa kết nối kho thẻ trên máy chủ.');
    const fc = latest.current.fc;
    store.adopt(record);
    const raw = storage.getItem(storageKey);
    const data: unknown = raw ? JSON.parse(raw) : null;
    if (!validateSave(data)) return latest.current;
    const next: Save = fc === undefined || data.fc !== undefined ? data : { ...data, fc };
    storedRaw.current = raw;
    latest.current = next;
    if (deferRender) pendingSave.current = next; else { pendingSave.current = null; setSave(next); }
    return next;
  };
  // Vừa tải lại để lấy bản mới khi đang chuyển trang: mở thẳng trang người chơi muốn tới (update-check.ts).
  // Trang sự kiện đang ẩn (EVENT_*_ENABLED = false) thì mở về trang chủ, kể cả khi tải lại sau cập nhật đúng lúc đang ở trang đó.
  const [view, setView] = useState<View>(() => { const next = takeNextView() as View | null; return (next === 'stat-duel' && !STAT_DUEL_ENABLED && !import.meta.env.DEV) || (next === 'bilac' && !EVENT_BILAC_ENABLED) || (next === 'vqtg' && !EVENT_VQTG_ENABLED) || next === 'ctp' || (next === 'dcss' && !(EVENT_DCSS_ENABLED || EVENT_DCSS_PREVIEW)) || (next === 'goat' && !(EVENT_GOAT_ENABLED || EVENT_GOAT_PREVIEW)) || (next === 'tcss' && !(EVENT_TCSS_ENABLED || EVENT_TCSS_PREVIEW)) || (next === 'tcdc' && !(EVENT_TCDC_ENABLED || EVENT_TCDC_PREVIEW)) || (next === 'mycard' && !EVENT_MYCARD_ENABLED) || (next === 'album' && !(ALBUM_ENABLED || ALBUM_PREVIEW)) || (next === 'event' && !EVENT_NCSS_ENABLED) ? 'packs' : next ?? 'packs'; });
  const mainRef = useRef<HTMLElement>(null);
  const [selectedPack, setSelectedPack] = useState(packs[0]);
  const [readyPack, setReadyPack] = useState<Pack | null>(null);
  const [packPrepared, setPackPrepared] = useState(false);
  const [entryStarted, setEntryStarted] = useState(false);
  const [flipStarted, setFlipStarted] = useState(false);
  const [packSkipReady, setPackSkipReady] = useState(false);
  const [preparationId, setPreparationId] = useState(0);
  const readyAvailable = readyPack ? getPackStock(save, readyPack) : 0;
  // Mở nhiều thẻ: tối đa theo chỗ trống của kho cầu thủ (người dùng 2026-12-26); noCap = tài khoản được miễn giới hạn kho.
  const [noCap, setNoCap] = useState<boolean | null>(null);
  useEffect(() => { if (online) fetchInventoryNoCap().then(free => setNoCap(free === true)).catch(() => { /* máy chủ chưa có hàm: tính theo 500 */ }); }, [online]);
  const cardRoom = useMemo(() => inventoryRoom(save, noCap), [save, noCap]);
  const readyBatch = Math.min(10, readyAvailable, cardRoom);
  const autoBatch = useRef(false);
  const inventoryBatch = useRef<Pack[] | null>(null);
  // Gói chỉ định chọn từ kho Vật phẩm: mở tối đa MAX_INVENTORY_OPEN gói cùng loại một lượt như nút ở kho; mở từ màn chính thì 10 như gói thường.
  const draftBatch = readyPack?.choose && inventoryBatch.current?.some(p => p.id === readyPack.id) ? Math.min(MAX_INVENTORY_OPEN, readyAvailable, cardRoom) : readyBatch;
  // Mở lại từ màn kết quả: số gói tự mở ngay khi sân khấu chuẩn bị xong (không bấm lại ở màn chuẩn bị), và lượt đó rút ngắn chờ trước khi lật gói.
  const againCount = useRef(0), fastEntry = useRef(false), fastEntryId = useRef<string | null>(null);
  // Ảnh thẻ không tải trước khi vào game: tải sẵn ảnh thẻ vừa rút lúc bắt đầu mở gói, hầm chạy vài giây là đủ để về kịp màn lật thẻ.
  // Mở tới 500 gói một lượt: chỉ tải trước ảnh ~60 thẻ (đủ thẻ chính + dải thẻ phụ đầu), phần còn lại tải khi cuộn tới.
  const prefetchCards = (cards: Card[]) => prefetchImages([...new Set(cards.flatMap(card => { const p = getPlayer(card); return [p.cardFace, getTeamLogo(p)]; }))].slice(0, 120));
  // Phiếu giảm thuế (gói loại phiếu, tạo ở trang quản trị gói): "Dùng" cộng hết số phiếu đang có vào phiếu bán cầu thủ, không có màn mở gói.
  const redeemVouchers = async (list: Pack[]) => {
    const items = list.filter(p => p.voucher && getPackStock(latest.current, p) > 0);
    if (busy.current || !items.length) return;
    const gate = inventoryGate(); if (gate) { notify(gate); return; }
    const text = items.map(p => `${getPackStock(latest.current, p)} phiếu giảm thuế ${p.voucher}%`).join(', ');
    busy.current = true;
    try {
      if (serverMode) adoptRecord((await serverOpen(items.map(p => p.id), null)).save);
      else if (!commit(openSelectedPacks(latest.current, items).state)) return;
    } catch (e) { notify((e as Error).message); }
    finally { busy.current = false; }
  };
  const prepareOpening = (pack: Pack, selection?: Pack[]) => {
    if (pack.voucher) { void redeemVouchers(selection ?? [pack]); return; }
    if (busy.current || !isPackAvailable(pack)) return;
    if (inventoryRoom(latest.current, noCap) < 1) { notify(walletMessage(new Error('FCO_INVENTORY_FULL'))); return; }
    inventoryBatch.current = selection ?? null;
    autoBatch.current = !!selection;
    prefetchImages([pack.back, pack.tunnel]);
    setPreparationId(id => id + 1); setDraftIds(null); setEntryStarted(false); setPackPrepared(false); setSelectedPack(pack); setReadyPack(pack);
  };
  const [toast, setToast] = useState(loadNotice);
  const [help, setHelp] = useState(false);
  const [terms, setTerms] = useState(false);   // Cài đặt → Điều khoản dịch vụ (src/Terms.tsx)
  const [settings, setSettings] = useState(false);
  // Top Đặc Huấn: banner dưới avatar ở trang chủ, bấm mở bảng (TopupRaceBoard.tsx). Banner chỉ hiện khi máy chủ đã chạy bản hàng tháng
  // (202612020001: có stage) — đợt cũ đã kết thúc thì không hiện lại.
  const topupRace = useTopupRace(() => fetchTopupRace(), online);
  const [anniv, setAnniv] = useAnniv(fetchAnniv, online); // mùa kỷ niệm TFC VIP: nhập tên cầu thủ (2026-12-25), chỉ hiện khi admin bật
  const [annivOpen, setAnnivOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false); // bảng góp ý, nút cạnh hộp quà (2026-12-26)
  const [topupOpen, setTopupOpen] = useState(false);
  const [seasonGuideOpen, setSeasonGuideOpen] = useState(false); // bảng Ý nghĩa các mùa thẻ (banner dưới băng chuyền, 2026-12-06)
  // Bảng Thông tin cập nhật (banner dưới Ý nghĩa các mùa thẻ, 2026-12-06); updateFresh = chưa mở bản mới nhất → nhãn MỚI.
  const [updateNotesOpen, setUpdateNotesOpen] = useState(false);
  const [updateFresh, setUpdateFresh] = useState(() => updateUnseen());
  const openUpdateNotes = () => { setUpdateNotesOpen(true); markUpdateSeen(); setUpdateFresh(false); };
  const [profileOpen, setProfileOpen] = useState(false);
  // Loại tài khoản Classic / Premium do admin đặt (ví trên máy chủ), hiện ở Thông tin HLV.
  const [accountTier, setAccountTier] = useState<Wallet['tier'] | null>(null);
  // Hiệu ứng avatar + tên của tài khoản Premium (máy chủ chỉ trả về khi là Premium).
  const [nameEffect, setNameEffect] = useState<NameEffect | null>(null);
  // Con trỏ chuột theo hiệu ứng Premium (bật / tắt trong Thông tin HLV, lưu trên máy này).
  const [fxCursor, setFxCursor] = useState(savedFxCursor);
  const toggleFxCursor = (on: boolean) => { setFxCursor(on); saveFxCursor(on); };
  useEffect(() => { applyFxCursor(paidTier(accountTier) && fxCursor ? nameEffect : null); return () => applyFxCursor(null); }, [accountTier, nameEffect, fxCursor]);
  // Hiệu ứng click điện tử (src/click-fx.ts): màu xanh điện, Premium / Luxury bật con trỏ hiệu ứng thì theo màu hiệu ứng; tắt khi Giảm chuyển động.
  const clickFx = useRef({ colors: ELECTRIC, on: true });
  clickFx.current = { colors: paidTier(accountTier) && fxCursor && nameEffect ? CURSOR_COLORS[nameEffect] : ELECTRIC, on: !save.reduced };
  useEffect(() => installClickFx(() => clickFx.current.colors, () => clickFx.current.on), []);
  // Logo CLB tự chọn: avatar trên thanh trên cùng, Thông tin HLV, BXH, đội GLXH (máy chủ lưu, migration 202611120004).
  const [clubLogo, setClubLogoState] = useState<string | null>(null);
  const chooseClub = async (club: string | null) => {
    try { const wallet = await setClubLogo(club); noteWallet(wallet); return true; }
    catch (e) { notify((e as Error).message); return false; }
  };
  // Đổi tên HLV (migration 202611160004): hiện tên mới ngay, làm mới FC, làm mới phiên để tên còn sau khi tải lại.
  const [renamed, setRenamed] = useState<string | null>(null);
  const coachName = renamed ?? accountName;
  const renameCoachName = async (name: string) => {
    try {
      const r = await renameCoach(name); setRenamed(r.name);
      if (r.cost > 0) void refreshWallet();
      void accountClient?.auth.refreshSession().catch(() => { /* lần đăng nhập sau sẽ có tên mới */ });
      return true;
    } catch (e) { notify((e as Error).message); return false; }
  };
  const chooseEffect = async (effect: NameEffect | null) => {
    try { const wallet = await setNameEffectOnServer(effect); noteWallet(wallet); return true; }
    catch (e) { notify((e as Error).message); return false; }
  };
  const [musicType, setMusicType] = useState<MusicType>(() => {
    try { return localStorage.getItem('fco-background-music-type') === 'instrumental' ? 'instrumental' : 'vocals'; }
    catch { return 'vocals'; }
  });
  // Nhạc nền bật / tắt trong Cài đặt (người dùng 2026-11-24). TỰ ĐỘNG BẬT (người dùng 2026-12-06: "Tự động bật nhạc", thay quyết định không tự bật
  // ngày 2026-11-23): mặc định bật, vào game là phát; người chơi tắt trong Cài đặt thì nhớ trên máy (fco-background-music = 'off'), lần sau không tự bật.
  const [musicOn, setMusicOnState] = useState(() => {
    try { return localStorage.getItem('fco-background-music') !== 'off'; }
    catch { return true; }
  });
  const setMusicOn = (on: boolean) => {
    setMusicOnState(on);
    try { localStorage.setItem('fco-background-music', on ? 'on' : 'off'); } catch { /* Vẫn bật / tắt khi trình duyệt không cho lưu. */ }
  };
  // Nhạc chủ đề (từ 2026-12-24 là nhạc BLUE LOCK, trước đó Dragon Ball; người dùng 2026-12-06: "nhạc này sẽ tự động bật và có nút Nhạc chủ đề để bật tắt, khi người chơi tắt thì đưa về lại nhạc gốc"):
  // mặc định bật; tắt trong Cài đặt thì nhớ trên máy (fco-theme-music = 'off') và phát nhạc gốc theo Loại nhạc nền.
  // Nền trang chủ: 18:00–05:59 cảnh đêm, 06:00–17:59 cảnh ngày (src/home-time.ts).
  const homeNight = useHomeNight();
  const [themeMusic, setThemeMusicState] = useState(() => {
    try { return localStorage.getItem('fco-theme-music') !== 'off'; }
    catch { return true; }
  });
  const setThemeMusic = (on: boolean) => {
    setThemeMusicState(on);
    try { localStorage.setItem('fco-theme-music', on ? 'on' : 'off'); } catch { /* Vẫn đổi nhạc khi trình duyệt không cho lưu. */ }
  };
  const changeMusicType = (value: MusicType) => {
    setMusicType(value);
    try { localStorage.setItem('fco-background-music-type', value); } catch { /* Vẫn đổi nhạc khi trình duyệt không cho lưu. */ }
  };
  // Mở thẳng trang quản trị bằng địa chỉ #quan-tri (chỉ khi chạy npm run dev).
  const [adminOpen, setAdminOpen] = useState(() => import.meta.env.DEV && location.hash.startsWith('#quan-tri'));
  const [upgradeMusicActive, setUpgradeMusicActive] = useState(false);
  // Đang mở trận GLXH: tắt nhạc nền, trận chỉ có tiếng khán đài + còi.
  const [rankedBoard, setRankedBoard] = useState<RankedBoard>('ranked');
  const [rankedMatchActive, setRankedMatchActive] = useState(false);
  // Xem trước gói ở Shop (top cầu thủ) cùng số lượng đang chọn ở khung gói đó.
  const [packPreview, setPackPreview] = useState<{ pack: Pack; count: number } | null>(null);
  // Thông tin cầu thủ mở từ Xem trước gói (thẻ xem thử, không có nút nâng cấp); mở chồng lên, Esc đóng cửa sổ này trước.
  const [previewCard, setPreviewCard] = useState<Card | null>(null);
  const [detail, setDetail] = useState<Card | null>(null);
  // Đếm lượt mở Thông tin cầu thủ (Tâm điểm TTCN "Được xem nhiều nhất").
  useEffect(() => { if (detail) noteView(detail.playerId); }, [detail?.uid, detail?.playerId]);
  // Xem thẻ chưa sở hữu (TTCN, gói…) mở bảng xem trước riêng — cũng tính lượt xem.
  useEffect(() => { if (previewCard) noteView(previewCard.playerId); }, [previewCard?.uid, previewCard?.playerId, previewCard?.level]);
  // Gói chỉ định: danh sách N cầu thủ đã chọn lần trước của từng gói (mở lại gói cùng loại thì giữ danh sách).
  const draftMemory = useRef(new Map<string, number[]>());
  // Danh sách đã chốt ở lượt mở gói chỉ định hiện tại (null = đang lập danh sách trong DraftPicker).
  const [draftIds, setDraftIds] = useState<number[] | null>(null);
  // Đặt mua thẻ từ +2 (chợ giữa người chơi; hệ thống chỉ bán +1).
  // direct: mở từ màn đập thẻ → thẻ mua được vào thẳng kho (migration 202611170015).
  const [buyOrder, setBuyOrder] = useState<(Pick<Card, 'playerId' | 'level'> & { direct?: boolean }) | null>(null);
  const [animation, setAnimation] = useState<Animation | null>(null);
  // Không tải lại sang bản mới giữa lúc mở gói / đập thẻ / xem trận GLXH (update-check.ts).
  useEffect(() => { setUpdateHold('app', !!animation || upgradeMusicActive || rankedMatchActive); return () => setUpdateHold('app', false); }, [animation, upgradeMusicActive, rankedMatchActive]);
  const packAnimation = animation?.kind === 'pack' ? animation : null;
  const flipping = !!readyPack && !!packAnimation && flipStarted;
  const [phase, setPhase] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [targetId, setTargetId] = useState('');
  const [materialIds, setMaterialIds] = useState<string[]>([]);
  const [hoveredMaterialId, setHoveredMaterialId] = useState('');
  // Tab bên phải màn nâng cấp: phôi trong kho, mua cầu thủ, mua hàng loạt.
  const [matTab, setMatTab] = useState<'owned' | 'buy' | 'bulk'>('owned');
  const [matSort, setMatSort] = useState<`${'position' | 'name' | 'ovr' | 'level' | 'price'}-${'asc' | 'desc'}`>('ovr-desc');
  const [picker, setPicker] = useState<'target' | 'material' | null>(null);
  // Danh sách đổ xuống chọn thẻ chính; mở ngay dưới nút "Thay đổi cầu thủ".
  const [targetOpen, setTargetOpen] = useState(false), changeRef = useRef<HTMLButtonElement>(null);
  const [pickerView, setPickerView] = useState(DEFAULT_PICKER_VIEW);
  // Ảnh chụp thẻ chính và phôi lúc mở màn xác nhận, để màn vẫn hiện đúng sau khi đập xong (phôi đã bị tiêu hao).
  const [protectOpen, setProtectOpen] = useState(false), [confirm, setConfirm] = useState<{ target: Card; materials: Card[] } | null>(null);
  const [query, setQuery] = useState('');
  const [collectionFiltersOpen, setCollectionFiltersOpen] = useState(false);
  const [position, setPosition] = useState('');
  const [season, setSeason] = useState('');
  const [level, setLevel] = useState('');
  const [minOvr, setMinOvr] = useState('');
  const [sort, setSort] = useState<CardSort>('ovr');
  const [historyType, setHistoryType] = useState('');
  const savedTarget = save.cards.find(c => c.uid === targetId);
  const pendingUpgrade = animation?.kind === 'upgrade' && phase < (animation.restoredLevel !== null ? 4 : 3) ? animation : null;
  const target = savedTarget && pendingUpgrade?.card.uid === savedTarget.uid ? { ...savedTarget, level: pendingUpgrade.before } : savedTarget;
  const materials = materialIds.map(id => save.cards.find(c => c.uid === id)).filter((c): c is Card => !!c);
  const info = target ? upgradeInfo(target, materials) : { energy: 0, bars: 0, chance: 0, cost: 100000 };
  const hoveredMaterial = !animation && info.energy < 100 && materials.length < 5 && !materialIds.includes(hoveredMaterialId) ? save.cards.find(card => card.uid === hoveredMaterialId && card.uid !== targetId) : undefined;
  // Thẻ đặc biệt đã chọn mức bảo vệ nhưng chưa nạp đủ 2 vạch: lượt này không được bảo vệ.
  const guardShort = !!target && protectionApplies(target) && protectionBlocked(target, info.energy) && (save.protection?.pct ?? 0) > 0;
  const needBar = !!target && target.level < MAX_LEVEL && info.energy < minUpgradeEnergy(target);
  const previewEnergy = target && target.level < MAX_LEVEL && hoveredMaterial ? upgradeInfo(target, [...materials, hoveredMaterial]).energy : info.energy;
  const toggleMaterial = (uid: string) => {
    setHoveredMaterialId('');
    setMaterialIds(ids => {
      if (ids.includes(uid)) return ids.filter(id => id !== uid);
      const current = ids.map(id => save.cards.find(c => c.uid === id)).filter((c): c is Card => !!c);
      if (!target || ids.length >= 5 || upgradeInfo(target, current).energy >= 100 || isLocked(save, uid)) return ids;
      return [...ids, uid];
    });
  };
  // Chọn tự động: thay lựa chọn hiện tại bằng bộ phôi rẻ nhất đủ 5 vạch (bỏ thẻ khóa và thẻ trong đội hình).
  const autoPick = () => {
    if (!target || target.level >= MAX_LEVEL) return;
    setHoveredMaterialId('');
    const picked = autoPickMaterials(target, save.cards.filter(c => c.uid !== targetId && !save.squad?.includes(c.uid) && !isLocked(save, c.uid)));
    if (!picked.ids.length) { notify('Không có thẻ nào dùng làm phôi được.'); return; }
    setMaterialIds(picked.ids);
  };
  useEffect(() => { setHoveredMaterialId(''); }, [targetId, matSort, view]);
  const bestOwned = save.cards.length ? Math.max(...save.cards.map(ovr)) : 0;
  const [currentDay, setCurrentDay] = useState(dayKey);
  useEffect(() => { const timer = setInterval(() => setCurrentDay(dayKey()), 30000); return () => clearInterval(timer); }, []);
  const dailyClaimed = save.daily === currentDay;
  // Đang ở Lịch sử / Vật phẩm thì dời mốc đã xem tới hiện tại; ở màn khác chỉ hạ mốc gói khi kho giảm (mở gói) để lần nhận gói sau vẫn báo.
  // Như danh sách Kho vật phẩm: không đếm gói chưa mở bán (chưa có cầu thủ).
  const packTotal = packs.filter(isPackAvailable).reduce((sum, pack) => sum + getPackStock(save, pack), 0);
  const latestEntry = save.history.reduce((latest, entry) => Math.max(latest, entry.time), 0);
  const [seen, setSeen] = useState(() => readSeen(seenKey));
  const nextSeen = { history: view === 'history' ? Math.max(seen.history, latestEntry) : seen.history, packs: view === 'inventory' ? packTotal : Math.min(seen.packs, packTotal) };
  if (nextSeen.history !== seen.history || nextSeen.packs !== seen.packs) setSeen(nextSeen);
  useEffect(() => { try { localStorage.setItem(seenKey, JSON.stringify(seen)); } catch { /* Không lưu được thì chỉ nhớ trong phiên này. */ } }, [seen]);
  const unseenCount = save.history.filter(entry => entry.time > seen.history).length;
  // Trang chủ: nút "Mở gói ngay" mở gói của mùa đang giới thiệu (ICON TM); tin Live lấy từ lịch sử thật + mẹo.
  const featuredPack = packs.find(pack => pack.id === 'eternal') ?? selectedPack;
  // Dòng LIVE và logo TFC VIP trên thanh trên cùng đã bỏ khỏi trang chủ (người dùng 2026-11-23).
  // Ô cấp độ cạnh tên HLV (thanh trên cùng) = số giờ chơi của tài khoản, tải lại mỗi 5 phút.
  const [playSeconds, setPlaySeconds] = useState<number | null>(null);
  useEffect(() => {
    if (!online) { setPlaySeconds(null); return; }
    let alive = true;
    // Số máy chủ không lùi số đang hiện (giữa hai lần hỏi game tự đếm thêm).
    const load = () => { void fetchMyPlaySeconds().then(s => { if (alive) setPlaySeconds(prev => Math.max(prev ?? 0, Number(s) || 0)); }).catch(() => {}); };
    load();
    const timer = window.setInterval(load, 300000);
    // Thanh cấp độ tăng dần dần (người dùng 2026-11-24): mỗi giây đang mở game (tab đang xem) cộng 1 giây chơi, thanh lấp đầy dần tới cấp sau.
    const tick = window.setInterval(() => { if (document.visibilityState === 'visible') setPlaySeconds(prev => prev === null ? prev : prev + 1); }, 1000);
    return () => { alive = false; clearInterval(timer); clearInterval(tick); };
  }, [online]);
  const playLevel = playSeconds === null ? null : Math.floor(playSeconds / 3600);
  const playProgress = playSeconds === null ? 0 : (playSeconds % 3600) / 3600;
  // Thông báo nổi góc dưới (người dùng 2026-12-01: "bỏ tất cả các thông báo này ngoại trừ thông báo liên quan đến admin", giữ thông báo lỗi):
  // chỉ gọi cho LỖI / lý do không làm được và thông báo Admin (quà Admin, đồng bộ dữ liệu); thao tác thành công không báo — kết quả hiện ngay trên màn.
  const notify = (message: string) => setToast(message);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 5500); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => {
    const sync = (e: StorageEvent) => { if (e.key === storageKey && !busy.current) { try { const raw = storage.getItem(storageKey); if (!raw) return; const data: unknown = JSON.parse(raw); if (validateSave(data)) { storedRaw.current = raw; latest.current = data; setSave(data); setMaterialIds([]);
      // Bản từ máy chủ (máy khác đồng bộ, admin reset) không có FC: chỉ hỏi lại để hiển thị, không ghi bản lưu kẻo hai máy đồng bộ qua lại mãi.
      if (online && data.fc === undefined) void fetchWallet(0).then(wallet => { noteWallet(wallet); setSave(current => applyWallet(current, wallet)); }).catch(() => { /* Lần làm mới ví sau sẽ cập nhật. */ });
    } } catch { /* Bỏ qua bản lưu không hợp lệ ở cửa sổ khác. */ } } };
    window.addEventListener('storage', sync); return () => window.removeEventListener('storage', sync);
  }, []);
  // Không ghi đè thay đổi của tab khác (ví dụ tab này bỏ lỡ sự kiện đồng bộ khi đang chạy hiệu ứng): tải lại bản mới nhất và bỏ thao tác này.
  const adoptStored = (raw: string | null) => {
    storedRaw.current = raw;
    try { const data: unknown = raw ? JSON.parse(raw) : null; if (validateSave(data)) { latest.current = data; setSave(data); setMaterialIds([]); } } catch { /* Bản lưu hỏng: lần ghi sau sẽ thay thế. */ }
  };
  // deferRender: vẫn lưu localStorage ngay, nhưng giữ state ở pendingSave tới closeConfirm (không vẽ lại App giữa lúc hiệu ứng chạy).
  const commit = (next: Save, deferRender = false) => {
    let current: string | null = storedRaw.current;
    try { current = storage.getItem(storageKey); } catch { /* Không đọc được thì để setItem bên dưới báo lỗi. */ }
    if (current !== storedRaw.current) { adoptStored(current); notify('Dữ liệu vừa thay đổi ở tab khác nên thao tác này chưa được lưu. Đã tải lại dữ liệu mới nhất, hãy thử lại.'); return false; }
    try { const raw = JSON.stringify(next); storage.setItem(storageKey, raw); storedRaw.current = raw; latest.current = next; if (deferRender) pendingSave.current = next; else { pendingSave.current = null; setSave(next); } return true; }
    catch { notify('Không thể lưu dữ liệu. Hãy cho phép lưu trữ hoặc giải phóng bộ nhớ trước khi chơi tiếp.'); return false; }
  };
  // Quy tắc đội hình mới (11 + 7 + 10): chuyển dữ liệu cũ MỘT lần khi người chơi mở Đăng ký cầu thủ / Đội hình (đánh dấu squadRules).
  useEffect(() => {
    if (view !== 'collection' && view !== 'lineup') return;
    const next = normalizeSquad(latest.current);
    if (next !== latest.current) commit(next);
  }, [view, save.squadRules]);
  // Cửa sổ Bán (SellDialog): mọi nút Bán mở tab bán lẻ của thẻ đó; nút Bán hàng loạt mở tab hàng loạt.
  const [sellOpen, setSellOpen] = useState<{ tab: 'single' | 'bulk'; uid?: string } | null>(null);
  const [eventMenuOpen, setEventMenuOpen] = useState(false);   // bảng chọn sự kiện (nút "Sự kiện" ở thanh dưới)
  const sellOnServer = async (items: SellItem[], voucher: TaxVoucher | null) => {
    busy.current = true;
    try {
      const sold = items.map(item => latest.current.cards.find(c => c.uid === item.uid)).filter((c): c is Card => !!c);
      // Bán ngay (202611180010): khớp lệnh mua sẵn có của người chơi, còn lại hệ thống mua ngay (tối đa giá tham chiếu, 202611270001); BP chờ nhận ở Lịch sử chuyển nhượng.
      const result = await serverMarketSell(items, voucher);
      adoptRecord(result.save);
      // Bán là xong ngay → có BP chờ nhận: bật chấm xanh ở nút TTCN liền, không chờ lượt hỏi máy chủ 30 giây (số BP chính xác cập nhật ở lượt hỏi sau).
      if (result.placed > 0) setMarketPending(p => ({ ...p, sells: p.sells + result.placed }));
      const ids = new Set(items.map(item => item.uid));
      setMaterialIds(list => list.filter(id => !ids.has(id)));
      if (ids.has(targetId)) { setTargetId(''); setMaterialIds([]); }
      const what = sold.length === 1 ? `${getPlayer(sold[0]).name} +${sold[0].level}` : `${result.placed} cầu thủ`;
      const bySystem = result.placed - result.matched;
      playSound('success', latest.current.sound);
      return true;
    } catch (error) { notify((error as Error).message); return false; }
    finally { busy.current = false; }
  };
  const sellFromDialog = (items: SellItem[], voucher: TaxVoucher | null = null): boolean | Promise<boolean> => {
    if (busy.current) return false;
    const gate = inventoryGate(); if (gate) { notify(gate); return false; }
    if (serverMode) return sellOnServer(items, voucher);
    busy.current = true;
    try {
      const result = sellCards(latest.current, items, UNLIMITED_COINS, voucher);
      if (!commit(result.state)) { notify('Chưa lưu được giao dịch. Hãy kiểm tra quyền lưu trữ rồi thử lại.'); return false; }
      const ids = new Set(items.map(item => item.uid));
      setMaterialIds(list => list.filter(id => !ids.has(id)));
      if (ids.has(targetId)) { setTargetId(''); setMaterialIds([]); }
      const what = result.sold.length === 1 ? `${getPlayer(result.sold[0]).name} +${result.sold[0].level}` : `${result.sold.length} cầu thủ`;
      playSound('success', latest.current.sound);
      return true;
    } catch (error) { notify((error as Error).message); return false; }
    finally { busy.current = false; }
  };
  const requestTrade = (pending: MarketTrade, direct = false) => {
    if (busy.current) return;
    if (isTradeLocked(pending.card)) { notify(TRADE_LOCKED); return; }
    if (pending.kind === 'sell') { setSellOpen({ tab: 'single', uid: pending.card.uid }); return; }
    // Mua trên chợ (cửa sổ Đặt mua): +1 có hệ thống bán không giới hạn trong sổ lệnh (migration 202611170003), từ +2 chỉ người chơi bán.
    if (serverMode) { setBuyOrder({ playerId: pending.card.playerId, level: pending.card.level, direct }); return; }
    if (pending.card.level > SYSTEM_BUY_LEVEL) { notify(inventoryGate() || 'Thẻ từ +2 chỉ mua được từ người chơi khác (cần kết nối máy chủ).'); return; }
    const quote = marketQuote(pending.card);
    if (!quote.available) { notify(quote.reason); return; }
    setBuyOrder({ playerId: pending.card.playerId, level: pending.card.level, direct });
  };
  // Cửa sổ Mua khi chưa có kho máy chủ (chế độ cục bộ, 2026-11-25: thay hộp "Xác nhận mua cầu thủ"): không có sổ lệnh người chơi,
  // chỉ hệ thống bán thẻ +1 theo giá tham chiếu (mua ngay, thẻ vào thẳng kho). Có kho máy chủ thì cửa sổ dùng sổ lệnh thật.
  const localDepth = async (playerId: number, level: number): Promise<MarketDepth> => {
    const card = { playerId, level }, quote = marketQuote(card);
    return { bids: [], asks: [], volume: 0, sys: level <= SYSTEM_BUY_LEVEL && hasSystemSale(card) && quote.available ? { price: quote.price, left: null } : null };
  };
  const localBuy = async (card: Pick<Card, 'playerId' | 'level'>, count: number, maxPrice: number) => {
    if (busy.current) return false;
    const gate = inventoryGate(); if (gate) { notify(gate); return false; }
    if (isTradeLocked(card)) { notify(TRADE_LOCKED); return false; }
    if (card.level > SYSTEM_BUY_LEVEL) { notify('Hệ thống chỉ bán thẻ +1. Thẻ từ +2 mua từ người chơi khác (cần kết nối máy chủ).'); return false; }
    const quote = marketQuote(card);
    if (!quote.available) { notify(quote.reason); return false; }
    if (quote.price > maxPrice) { notify('Giá của hệ thống đã thay đổi. Hãy mở lại cửa sổ mua.'); return false; }
    busy.current = true;
    try {
      let next = latest.current;
      for (let i = 0; i < count; i++) next = buyPlayer(next, card.playerId, card.level, UNLIMITED_COINS).state;
      if (!commit(next)) { notify('Chưa lưu được giao dịch. Hãy kiểm tra quyền lưu trữ rồi thử lại.'); return false; }
      // Không hiện thông báo "Đã mua … Thẻ đã vào kho." (người dùng 2026-11-30): thẻ hiện ngay trong danh sách.
      playSound('success', latest.current.sound);
      return true;
    } catch (e) { notify((e as Error).message); return false; }
    finally { busy.current = false; }
  };
  const localPlace = async (card: Pick<Card, 'playerId' | 'level'>, price: number, count: number) => {
    const quote = marketQuote(card);
    if (!(card.level <= SYSTEM_BUY_LEVEL && hasSystemSale(card) && quote.available && price >= quote.price)) { notify('Chưa kết nối máy chủ chợ nên không treo lệnh mua được: chỉ mua ngay thẻ +1 của hệ thống (đặt giá từ giá hệ thống trở lên).'); return false; }
    return localBuy(card, count, price);
  };
  // Đặt mua (chợ giữa người chơi): mua ngay nếu có lệnh bán giá ≤ giá đặt, không thì giữ BP và treo lệnh tới khi khớp hoặc tới kỳ đổi giá kế tiếp (202612240025).
  const placeBuyOrder = async (card: Pick<Card, 'playerId' | 'level'>, price: number, direct = false) => {
    if (busy.current) return false;
    const gate = inventoryGate(); if (gate) { notify(gate); return false; }
    busy.current = true;
    try {
      const result = await serverMarketBuy(card.playerId, card.level, price, direct);
      adoptRecord(result.save);
      if ((result.system || result.matched) && !direct) setMarketPending(p => ({ ...p, cards: p.cards + 1 }));
      const where = direct ? 'Thẻ đã vào kho.' : 'Thẻ chờ nhận ở TTCN › Lịch sử chuyển nhượng.';
      playSound('success', latest.current.sound);
      return true;
    } catch (e) { notify((e as Error).message); return false; }
    finally { busy.current = false; }
  };
  // Cửa sổ Mua › Mua thường với số lượng > 1: dừng ở lệnh lỗi, báo gộp một lần.
  const placeBuyOrders = async (card: Pick<Card, 'playerId' | 'level'>, price: number, count: number, direct = false) => {
    if (count <= 1) return placeBuyOrder(card, price, direct);
    if (busy.current) return false;
    const gate = inventoryGate(); if (gate) { notify(gate); return false; }
    busy.current = true;
    let ordered = 0;
    try {
      // Mua hết phần đang có người bán trong giá trước (gộp lệnh), còn thiếu mới treo lệnh từng cái.
      let saved: ServerRecord | null = null;
      const now = await buyInChunks(count, async n => { const r = await serverMarketBulkBuy(card.playerId, card.level, n, price, direct); saved = r.save; return r; });
      let { bought, spent } = now, error = now.error === NO_SELLER ? '' : now.error;
      if (saved) try { adoptRecord(saved); } catch (e) { error = (e as Error).message; }
      for (let i = bought; i < count && !error; i++) {
        try {
          const result = await serverMarketBuy(card.playerId, card.level, price, direct);
          adoptRecord(result.save);
          if (result.system || result.matched) { bought++; spent += result.price; } else ordered++;
        } catch (e) { error = (e as Error).message; }
      }
      if (bought && !direct) setMarketPending(p => ({ ...p, cards: p.cards + bought }));
      const name = `${getPlayer(card).name} +${card.level}`;
      const parts = [bought && `đã mua ${bought} × ${name} (${money(spent)} BP, ${direct ? 'thẻ đã vào kho' : 'thẻ chờ nhận ở TTCN › Lịch sử chuyển nhượng'})`, ordered && `đã đặt mua ${ordered} lệnh giá ${money(price)} BP (đang giữ BP, treo tới khi khớp; huỷ thì trả lại)`].filter(Boolean);
      if (parts.length) { if (error) notify(`${parts.join('; ')}${error ? `. Dừng ở lệnh ${bought + ordered + 1}: ${error}` : '.'}`.replace(/^./, c => c.toUpperCase())); playSound('success', latest.current.sound); }
      else if (error) notify(error);
      return !error;
    } finally { busy.current = false; }
  };
  const cancelMarketOrder = async (orderId: number) => {
    if (busy.current) return false;
    busy.current = true;
    try { const result = await serverMarketCancel(orderId); adoptRecord(result.save); return true; }
    catch (e) { notify((e as Error).message); return false; }
    finally { busy.current = false; }
  };
  // Phần chờ nhận ở chợ (thẻ mua được, BP bán được) và phần tự trả (lệnh hết hạn): hỏi định kỳ, không có gì thì máy chủ không ghi.
  const [marketPending, setMarketPending] = useState<MarketPending>({ cards: 0, bp: 0, sells: 0 });
  const claimingMarket = useRef(false);
  const claimMarket = async () => {
    if (!online || !serverMode || claimingMarket.current || busy.current || pendingSave.current) return;
    claimingMarket.current = true;
    try {
      const claimed = await serverMarketClaim();
      if (claimed.save && !busy.current) adoptRecord(claimed.save);
      if (claimed.pending) setMarketPending(claimed.pending);
      if (claimed.texts.length) { playSound('success', latest.current.sound); }
    } catch { /* Lượt sau thử lại. */ }
    finally { claimingMarket.current = false; }
  };
  // Nút "Nhận tất cả" ở Lịch sử chuyển nhượng: 'buy' = thẻ mua được, 'sell' = BP bán được (migration 202611170011).
  // 'sell': thuế tính lúc nhận (202612090005) — voucher = phiếu giảm thuế chọn trong bảng nhận BP, ids = chỉ nhận các lần bán đã tick.
  const takeMarket = async (kind: 'buy' | 'sell', voucher: number | null = null, ids: number[] | null = null) => {
    if (busy.current) return false;
    const gate = inventoryGate(); if (gate) { notify(gate); return false; }
    busy.current = true;
    try {
      const result = await serverMarketTake(kind, voucher, ids);
      if (result.save) adoptRecord(result.save);
      if (result.pending) setMarketPending(result.pending);
      // Nhận cả nghìn dòng một lần: thông báo gọn bằng tổng máy chủ trả về (gotBp / gotCards), không nối hết từng dòng.
      if (result.texts.length) {
        const cards = result.gotCards ?? result.texts.filter(t => t.startsWith('Nhận thẻ')).length;
        playSound('success', latest.current.sound);
      }
      else notify('Không còn gì để nhận.');
      return true;
    } catch (e) { notify((e as Error).message); return false; }
    finally { busy.current = false; }
  };
  const claimMarketRef = useRef(claimMarket);
  claimMarketRef.current = claimMarket;
  useEffect(() => {
    if (!online || !serverMode) return;
    void claimMarketRef.current();
    const poll = window.setInterval(() => { if (document.visibilityState === 'visible') void claimMarketRef.current(); }, 30_000);
    return () => window.clearInterval(poll);
  }, [online, serverMode]);
  // Mua hàng loạt ở màn nâng cấp: mua đủ số lượng hoặc không mua thẻ nào (buyPlayer báo lỗi khi thiếu BP giữa chừng).
  // Mua hàng loạt qua chợ: mỗi thẻ lấy nguồn rẻ nhất (người chơi treo bán / hệ thống bán +1 và hàng phôi) không vượt giá tối đa.
  const bulkBuyOnServer = async (card: Pick<Card, 'playerId' | 'level'>, count: number, maxPrice: number, direct = false) => {
    if (busy.current) return false;
    const gate = inventoryGate(); if (gate) { notify(gate); return false; }
    busy.current = true;
    try {
      let saved: ServerRecord | null = null;
      const result = await buyInChunks(count, async n => { const r = await serverMarketBulkBuy(card.playerId, card.level, n, maxPrice, direct); saved = r.save; return r; });
      if (!result.bought) { notify(result.error); return false; }
      // Mua thẳng vào kho (màn nâng cấp): về ngay tab Cầu thủ đang sở hữu, trước khi nạp bản lưu (lỗi nạp không giữ người chơi ở tab mua).
      if (direct) setMatTab('owned');
      if (saved) adoptRecord(saved);
      if (result.bought < count) notify(`Đã mua ${result.bought}${result.bought < count ? `/${count}` : ''} × ${getPlayer(card).name} +${card.level}, tổng ${money(result.spent)} BP. ${direct ? 'Thẻ đã vào kho.' : 'Thẻ chờ nhận ở TTCN › Lịch sử chuyển nhượng.'}${result.error && result.error !== NO_SELLER ? ` Dừng lại: ${result.error}` : ' Không còn ai bán thêm trong mức giá tối đa hoặc bạn đã hết BP.'}`); playSound('success', latest.current.sound);
      if (!direct) setMarketPending(p => ({ ...p, cards: p.cards + result.bought }));
      return true;
    } catch (e) { notify((e as Error).message); return false; }
    finally { busy.current = false; }
  };
  const bulkBuy = (card: Pick<Card, 'playerId' | 'level'>, count: number, maxPrice: number) => {
    if (busy.current) return;
    if (isTradeLocked(card)) { notify(TRADE_LOCKED); return; }
    if (serverMode || inventoryGate()) { void bulkBuyOnServer(card, count, maxPrice, true); return; }   // màn đập thẻ: vào thẳng kho
    if (card.level > SYSTEM_BUY_LEVEL) { notify('Hệ thống chỉ bán thẻ +1. Thẻ từ +2 mua từ người chơi khác (cần kết nối máy chủ).'); return; }
    try {
      let next = latest.current;
      for (let i = 0; i < count; i++) next = buyPlayer(next, card.playerId, card.level, UNLIMITED_COINS).state;
      if (!commit(next)) return;
      playSound('success', latest.current.sound); setMatTab('owned');
    } catch (e) { notify((e as Error).message); }
  };
  // Mua gói bằng FC: kiểm tra trên bản lưu, trừ FC ở máy chủ, rồi thêm gói vào kho với số FC máy chủ trả về.
  const purchasePacks = async (pack: Pack, count: number, quiet = false) => {
    if (busy.current) return false;
    if (!online) { notify(LOGIN_FOR_FC); return false; }
    const gate = inventoryGate(); if (gate) { notify(gate); return false; }
    busy.current = true;
    try {
      buyPacks(latest.current, pack, count, UNLIMITED_COINS);
      if (serverMode) {
        // Máy chủ trừ FC theo giá gói của bộ dữ liệu và thêm gói vào kho.
        const result = await serverShop(pack.id, count);
        adoptRecord(result.save);
        if (!commit(applyWallet(latest.current, result.wallet))) return false;
      } else {
        const wallet = await spendFc(pack.price * count, { pack: pack.id, count });
        const next = applyWallet(buyPacks(latest.current, pack, count, true), wallet);
        if (!commit(next)) return false;
      }
      if (!quiet) { playSound('success', latest.current.sound); }
      return true;
    } catch (error) { notify((error as Error).message); return false; }
    finally { busy.current = false; }
  };
  // Gói thành viên: máy chủ tự tính giá và hạn, trình duyệt chỉ áp ví trả về và ghi lịch sử.
  const purchaseMembership = async (id: MembershipId) => {
    if (busy.current) return false;
    if (!online) { notify(LOGIN_FOR_FC); return false; }
    const item = MEMBERSHIPS.find(entry => entry.id === id)!;
    busy.current = true;
    try {
      const wallet = await buyMembership(id);
      const entry = { id: uid(), time: Date.now(), type: 'shop' as const, title: `Mua ${item.name}`, detail: `${MEMBERSHIP_DAYS} ngày · Giảm ${item.discount}% thuế bán · −${money(item.price)} FC` };
      commit(applyWallet({ ...latest.current, history: [entry, ...latest.current.history].slice(0, 200) }, wallet));
      playSound('success', latest.current.sound);
      return true;
    } catch (error) { notify((error as Error).message); return false; }
    finally { busy.current = false; }
  };
  // Đổi FC lấy TFC (ô TFC trên thanh trên cùng): máy chủ trừ FC, cộng TFC.
  const [tfcOpen, setTfcOpen] = useState(false);
  const exchange = async (count: number) => {
    if (busy.current) return false;
    if (!online) { notify(LOGIN_FOR_FC); return false; }
    busy.current = true;
    try {
      const wallet = await exchangeTfc(count);
      const entry = { id: uid(), time: Date.now(), type: 'shop' as const, title: 'Đổi FC sang TFC', detail: `+${money(count)} TFC · −${money(tfcCost(count))} FC` };
      commit(applyWallet({ ...latest.current, history: [entry, ...latest.current.history].slice(0, 200) }, wallet));
      playSound('success', latest.current.sound);
      return true;
    } catch (error) { notify((error as Error).message); return false; }
    finally { busy.current = false; }
  };
  // Gói Star Point: máy chủ trừ STP; máy chủ giữ kho thì vật phẩm đã vào kho (save), ngược lại game tự cộng (grantStp).
  // Gói Star Point đã mua hôm nay: tải khi vào Shop; máy chủ chưa chạy migration thì để null (không khoá nút).
  const [stpBought, setStpBought] = useState<string[] | null>(null);
  useEffect(() => { if (online && view === 'shop') void fetchStpToday().then(r => setStpBought(r.bought)).catch(() => setStpBought(null)); }, [online, view]);
  const purchaseStp = async (id: StpPackageId) => {
    if (busy.current) return false;
    if (!online) { notify(LOGIN_FOR_FC); return false; }
    const gate = inventoryGate(); if (gate) { notify(gate); return false; }
    const pkg = findStpPackage(id);
    if (!pkg) return false;
    busy.current = true;
    try {
      const result = await buyStpPackage(id);
      if (result.bought) setStpBought(result.bought);
      if (result.save) adoptRecord(result.save);
      const next = result.save ? latest.current : grantStp(latest.current, pkg);
      if (!commit(applyWallet(next, result.wallet))) return false;
      playSound('success', latest.current.sound);
      return true;
    } catch (error) { notify((error as Error).message); return false; }
    finally { busy.current = false; }
  };
  // Nhiệm vụ Star Point hằng ngày: tải khi đăng nhập, mỗi lần đổi màn và khi mở bảng (máy chủ tự ghi nhận nhiệm vụ đạt).
  const [missions, setMissions] = useState<StpMissionState | null>(null);
  const [missionsError, setMissionsError] = useState('');
  // Tab mở sẵn: thanh dưới → nhiệm vụ ngày (cày chay), ô STP trên thanh trên cùng → Star Point; false = đóng.
  // Nhiệm vụ là một trang (view 'missions'), không còn hộp thoại (người dùng 2026-11-24); missionsTab = tab mở sẵn khi vào trang.
  // Penalty đối kháng: chỉ hiện lối vào khi máy chủ cho tài khoản này chơi (202611240008 — đang thử nghiệm thì chỉ admin + acc phụ).
  const [pvpAllowed, setPvpAllowed] = useState(false);
  useEffect(() => { if (online && view === 'penalty') void pvpAccess().then(a => setPvpAllowed(a.allowed)).catch(() => setPvpAllowed(false)); }, [online, view]);
  const [missionsTab, setMissionsTab] = useState<GrindPeriod | 'stp'>('day');
  const openMissions = (tab: GrindPeriod | 'stp') => { setMissionsTab(tab); switchView('missions'); };
  const [grind, setGrind] = useState<GrindState | null>(null);
  const refreshMissions = () => { if (!online) return; void fetchStpMissions().then(state => { setMissions(state); setMissionsError(''); }).catch(e => setMissionsError((e as Error).message));
    void fetchGrind().then(setGrind).catch(e => setMissionsError((e as Error).message)); };
  useEffect(refreshMissions, [online, view]);
  const claimMission = async (id: StpMissionId) => {
    try {
      const result = await claimStpMission(id);
      commit(applyWallet(latest.current, result.wallet));
      setMissions(result.state);
      playSound('success', latest.current.sound);
      return true;
    } catch (error) { notify((error as Error).message); refreshMissions(); return false; }
  };
  // Nhiệm vụ cày chay: kho ở máy chủ thì nhận bản lưu mới ngay; không thì quà vào Quà từ Admin và game tự nhận.
  const claimGrindMission = async (id: string) => {
    try {
      const result = await claimGrind(id);
      if (result.save) adoptRecord(result.save);
      setGrind(result.state);
      const names = result.rewards.map(r => 'pack' in r && typeof r.pack === 'string' ? findPack(r.pack)?.name ?? r.pack : '').filter(Boolean).join(', ');
      playSound('success', latest.current.sound);
      return true;
    } catch (error) { notify((error as Error).message); refreshMissions(); return false; }
  };
  // Shop "Mở ngay": mua rồi vào thẳng màn mở, tự mở đúng số gói vừa mua (như nút mở lại ở màn kết quả).
  const buyAndOpen = async (pack: Pack, count: number) => { if (await purchasePacks(pack, count, true)) { prepareOpening(pack); againCount.current = count; } };
  const receiveTestPacks = () => {
    if (!UNLIMITED_COINS || busy.current) return;
    const count = getPackStock(latest.current, selectedPack);
    if (!Number.isSafeInteger(count + 10)) return;
    commit({ ...latest.current, unopened: { ...defaultUnopened(), ...latest.current.unopened, [selectedPack.id]: count + 10 } });
  };
  // Bản hiệu ứng mở thẻ: Đầy đủ (video) / Trung bình (đường hầm 3D cũ, Save.open3d) / Giảm lag (2D, Save.light). Hai cờ đổi cùng một lần lưu.
  const setOpenMode = (mode: OpenMode) => { commit({ ...latest.current, light: mode === 'light', open3d: mode === 'medium' }); };
  const updateSetting = (key: SettingKey, value: boolean) => { if (commit({ ...latest.current, [key]: value }) && key === 'sound' && value) playSound('click', true); };
  useEffect(() => {
    // Gói chỉ định không tự mở: người chơi phải lập danh sách cầu thủ trước (DraftPicker).
    if (!packPrepared || !readyPack || packAnimation || readyPack.choose) return;
    if (againCount.current) {
      const count = Math.min(againCount.current, getPackStock(latest.current, readyPack), inventoryRoom(latest.current, noCap));
      againCount.current = 0;
      if (count >= 1) { fastEntry.current = true; open(readyPack, count); }
      return;
    }
    if (!autoBatch.current) return;
    autoBatch.current = false;
    if (inventoryBatch.current) { open(readyPack, 1, inventoryBatch.current); return; }
    const batch = Math.min(10, getPackStock(latest.current, readyPack), inventoryRoom(latest.current, noCap));
    if (batch >= 2) open(readyPack, batch);
  }, [packPrepared, readyPack]);
  // Chạy hiệu ứng mở gói cho các thẻ vừa nhận (dùng chung cho mở thường, mở theo lựa chọn và gói chỉ định).
  const startPackAnimation = (cards: Card[], pack: Pack, fast: boolean) => {
    prefetchCards(cards);
    unlockCinemaAudio(latest.current.sound);
    const id = uid(); fastEntryId.current = fast ? id : null; fastEntry.current = false;
    setPackSkipReady(false); setFlipStarted(false); setEntryStarted(false); setSceneReady(false); setPhase(0); setAnimation({ id, kind: 'pack', cards, pack, quick: !!latest.current.quick });
  };
  const openOnServer = async (pack: Pack, count: number, selection?: Pack[]) => {
    try {
      const result = selection ? await serverOpen(selection.map(p => p.id), null) : await serverOpen([pack.id], count);
      adoptRecord(result.save);
      if (!result.cards.length) { busy.current = false; fastEntry.current = false; return; }
      startPackAnimation(result.cards, pack, fastEntry.current);
    } catch (e) { notify((e as Error).message); busy.current = false; fastEntry.current = false; }
  };
  const open = (pack: Pack, count: number, selection?: Pack[]) => {
    if (busy.current || !packPrepared) return;
    const gate = inventoryGate(); if (gate) { notify(gate); return; }
    busy.current = true;
    if (serverMode) { void openOnServer(pack, count, selection); return; }
    try {
      const result = selection ? openSelectedPacks(latest.current, selection, random, inventoryRoom(latest.current, noCap)) : openPacks(latest.current, pack, count);
      if (!commit(result.state)) { busy.current = false; return; }
      if (!result.cards.length) { busy.current = false; fastEntry.current = false; return; }
      prefetchCards(result.cards);
      unlockCinemaAudio(latest.current.sound);
      const id = uid(); fastEntryId.current = fastEntry.current ? id : null; fastEntry.current = false;
      setPackSkipReady(false); setFlipStarted(false); setEntryStarted(false); setSceneReady(false); setPhase(0); setAnimation({ id, kind: 'pack', cards: result.cards, pack, quick: !!latest.current.quick });
    } catch (e) { notify((e as Error).message); busy.current = false; }
  };
  // Mở gói chỉ định: mỗi gói nhận ngẫu nhiên 1 trong N cầu thủ đã chọn (mở 1 hoặc nhiều gói một lượt), rồi chạy hiệu ứng mở gói như gói thường.
  const openDraftPack = (pack: Pack, playerIds: number[], count = 1) => {
    if (busy.current || !packPrepared) return;
    const gate = inventoryGate(); if (gate) { notify(gate); return; }
    busy.current = true;
    if (serverMode) {
      fastEntry.current = false;
      void serverOpenDraft(pack.id, playerIds, count).then(result => { adoptRecord(result.save); startPackAnimation(result.cards, pack, false); })
        .catch(e => { notify((e as Error).message); busy.current = false; });
      return;
    }
    try {
      const result = openDraft(latest.current, pack, playerIds, random, count);
      if (!commit(result.state)) { busy.current = false; return; }
      prefetchCards(result.cards);
      unlockCinemaAudio(latest.current.sound);
      fastEntryId.current = null; fastEntry.current = false;
      setPackSkipReady(false); setFlipStarted(false); setEntryStarted(false); setSceneReady(false); setPhase(0); setAnimation({ id: uid(), kind: 'pack', cards: result.cards, pack, quick: !!latest.current.quick });
    } catch (e) { notify((e as Error).message); busy.current = false; }
  };
  useEffect(() => {
    if (!packAnimation || !readyPack) return;
    const base = OPENING_ENTRY[packAnimation.quick ? 'quick' : 'standard'];
    const entry = fastEntryId.current === packAnimation.id ? { ...base, wait: 300 } : base;
    const flipTimer = window.setTimeout(() => setFlipStarted(true), entry.wait);
    const cameraTimer = window.setTimeout(() => setEntryStarted(true), entry.wait + (save.reduced ? 0 : entry.flip - entry.cameraLead));
    // Chuyển sang hầm 3D khi đã đi vào hết cổng phòng chờ (màn hình trắng), đúng lúc camera 3D xuyên qua vùng sáng.
    const handoffTimer = window.setTimeout(() => setReadyPack(null), entry.wait + (save.reduced ? 0 : entry.flip + GATE_CROSS[packAnimation.quick ? 'quick' : 'standard']));
    return () => { clearTimeout(flipTimer); clearTimeout(cameraTimer); clearTimeout(handoffTimer); };
  }, [packAnimation?.id, !!readyPack, save.reduced]);
  useEffect(() => {
    if (!packAnimation || readyPack || phase < 4) return;
    if (phase > 4) { setPackSkipReady(true); return; }
    const cues = OPENING_CUES[packAnimation.quick ? 'quick' : 'standard'];
    // Chờ đến giữa nhịp vị trí để chữ đã hiện rõ trước khi cho phép bỏ qua.
    const timer = window.setTimeout(() => setPackSkipReady(true), (cues[4] - cues[3]) / 2);
    return () => clearTimeout(timer);
  }, [packAnimation?.id, packAnimation?.quick, !!readyPack, phase]);
  // Quản lí CT: thêm / bỏ cầu thủ khỏi đội hình riêng.
  // Cầu thủ trong đội hình không dùng làm phôi: đưa vào đội hình thì bỏ khỏi các phôi đang chọn.
  // Bản lưu chưa chuyển sang quy tắc mỗi bộ một đội (thiếu squadRules: tài khoản mới / vừa bị reset / lần chuyển đổi chưa lưu được):
  // squad.ts coi mọi cầu thủ đã đăng ký là Thay thế của bộ đang chọn → bộ B, C hiện y như A và thêm vào B thì A cũng có
  // (người dùng 2026-12-05: thêm cầu thủ vào đội hình B, C thì không lưu). Mọi thao tác đội hình chuyển đổi trước rồi mới làm.
  const squadState = () => normalizeSquad(latest.current);
  const addSquad = (uid: string) => { if (busy.current) return; try { if (commit(addToSquad(squadState(), uid))) setMaterialIds(ids => ids.filter(id => id !== uid)); } catch (e) { notify((e as Error).message); } };
  const removeSquad = (uid: string) => { if (!busy.current) { const s = squadState(); commit(removeFromSet(s, getLineups(s).active, uid)); } };
  const selectSquadSet = (index: number) => { if (!busy.current) commit(selectLineup(squadState(), index)); };
  const swapSquad = (a: string, b: string) => { if (busy.current) return false; try { const s = squadState(); return commit(swapPositions(s, getLineups(s).active, a, b)); } catch (e) { notify((e as Error).message); return false; } };
  const reserveSquad = (uid: string, on: boolean) => { if (busy.current) return; try { const s = squadState(); commit(setReserve(s, getLineups(s).active, uid, on)); } catch (e) { notify((e as Error).message); } };
  const updateLineup = (update: (state: Save) => Save) => { if (busy.current) return; try { commit(update(squadState())); } catch (e) { notify((e as Error).message); } };
  const lockCard = (uid: string) => { if (busy.current) return; try { commit(toggleLock(latest.current, uid)); } catch (e) { notify((e as Error).message); } };
  const deleteOnServer = async (cardId: string) => {
    const gate = inventoryGate(); if (gate) { notify(gate); return; }
    busy.current = true;
    try {
      releaseCard(latest.current, cardId); // báo thẻ khoá như trước khi gửi lên máy chủ
      const result = await serverRelease([cardId]);
      adoptRecord(result.save);
      commit({ ...latest.current, squad: (latest.current.squad ?? []).filter(id => id !== cardId) });
      setMaterialIds(ids => ids.filter(id => id !== cardId)); if (targetId === cardId) setTargetId('');
    } catch (e) { notify((e as Error).message); }
    finally { busy.current = false; }
  };
  const deleteCard = (uid: string) => {
    if (busy.current) return;
    if (serverMode || inventoryGate()) { void deleteOnServer(uid); return; }
    try { if (commit(releaseCard(latest.current, uid))) { setMaterialIds(ids => ids.filter(id => id !== uid)); if (targetId === uid) setTargetId(''); } } catch (e) { notify((e as Error).message); }
  };
  // Nâng cấp một cầu thủ cụ thể (Quản lí CT / chi tiết cầu thủ): vào thẳng màn nâng cấp với thẻ đó làm thẻ chính, không sổ danh sách chọn cầu thủ.
  // Gọi sau switchView vì switchView để trống thẻ chính và mở danh sách khi mới vào màn nâng cấp.
  const upgradeCard = (uid: string) => { switchView('upgrade'); setTargetId(uid); setMaterialIds([]); setTargetOpen(false); };
  // inline: không mở màn kết quả cũ, trả kết quả về để màn xác nhận tự hiện thẻ lên / rớt ngay trên sân khấu.
  const closeConfirm = () => {
    setConfirm(null);
    const pending = pendingSave.current;
    if (pending) { pendingSave.current = null; setSave(pending); setMaterialIds([]); }
  };
  // Đập thẻ trên máy chủ: máy chủ tính năng lượng, tỷ lệ, rớt cấp, bảo vệ, khôi phục; ở đây chỉ ghi dây đập (nhật ký) và mức bảo vệ.
  const enhanceOnServer = async (inline: boolean, card: Card) => {
    const gate = inventoryGate(); if (gate) { notify(gate); return null; }
    busy.current = true;
    try {
      const usedMaterials = latest.current.cards.filter(c => materialIds.includes(c.uid));
      const pct = activeProtection(latest.current, card, upgradeInfo(card, usedMaterials).energy), before = card.level;
      const r = await serverUpgrade(card.uid, materialIds, pct);
      // Admin: máy chủ tính khôi phục khác game → luật trên máy chủ cũ (chưa Đồng bộ dữ liệu / chưa chạy migration khôi phục).
      if (isAdmin) { const local = evaluateRestore(card, usedMaterials); if (local.chance !== r.restoreChance || (local.chance > 0 && local.floor !== r.keep)) notify(`Máy chủ tính khôi phục ${r.restoreChance}% · giữ +${r.keep}, game tính ${local.chance}% · giữ +${local.floor}: cần Đồng bộ dữ liệu và chạy migration 202611290001_fco_restore_to_fodder_level.sql`); }
      const adopted = adoptRecord(r.save, inline);
      let bridge = adopted.bridge;
      try { bridge = recordOutcome(adopted.bridge ?? emptyBridge(), before, r.success ? { success: true } : { success: false, drop: r.drop ?? 1 }); } catch { /* Dây đập chỉ để xem lại. */ }
      commit({ ...adopted, ...(bridge ? { bridge } : {}), ...(pct > 0 && !adopted.protection?.fixed ? { protection: { pct: 0, fixed: false } } : {}) }, inline);
      const result = { success: r.success, result: r.card, droppedLevel: r.drop, restoredLevel: r.restored, shielded: r.shielded };
      if (inline) { busy.current = false; return result; }
      setMaterialIds([]); setPhase(result.restoredLevel !== null ? 4 : 3); setAnimation({ id: uid(), kind: 'upgrade', card: result.result, success: result.success, before, droppedLevel: result.shielded ? null : result.droppedLevel, restoredLevel: result.restoredLevel, shielded: result.shielded });
      return result;
    } catch (e) { notify((e as Error).message); busy.current = false; return null; }
  };
  const enhance = async (inline = false) => {
    if (busy.current || !target) return null;
    if (serverMode || inventoryGate()) return enhanceOnServer(inline, target);
    busy.current = true;
    try {
      const result = upgradeWithProtection(latest.current, targetId, materialIds, undefined, UNLIMITED_COINS, { role: 'main', leapRng: random, pct: activeProtection(latest.current, target, info.energy) });
      if (!commit(result.state, inline)) { busy.current = false; return null; }
      if (online && result.success && !isCustomCard(result.result.playerId)) void reportUpgradeRank(ovr(result.result), result.result.playerId, result.result.level).catch(() => { /* BXH: lần đập sau gửi lại */ });
      if (inline) { busy.current = false; return result; }
      // Hiệu ứng dồn năng lượng đã chạy ở màn xác nhận: vào thẳng màn kết quả (bỏ các pha đập cũ).
      setMaterialIds([]); setPhase(result.restoredLevel !== null ? 4 : 3); setAnimation({ id: uid(), kind: 'upgrade', card: result.result, success: result.success, before: target.level, droppedLevel: result.shielded ? null : result.droppedLevel, restoredLevel: result.restoredLevel, shielded: result.shielded });
      return result;
    } catch (e) { notify((e as Error).message); busy.current = false; return null; }
  };
  const hasRecovery = animation?.kind === 'upgrade' && animation.restoredLevel !== null;
  const finalPhase = animation?.kind === 'pack' ? OPENING_RESULT : hasRecovery ? 4 : 3;
  const finished = !!animation && phase >= finalPhase;
  const showingDrop = hasRecovery && phase === 3 && !finished;
  const skip = () => setPhase(finalPhase);
  const closeAnimation = () => { if (!finished) { setReadyPack(null); skip(); return; } setAnimation(null); busy.current = false; };
  const closePackSession = () => {
    if (packAnimation && !finished && !packSkipReady) return;
    if (packAnimation) closeAnimation(); else setReadyPack(null);
  };
  useEffect(() => {
    if (!animation || (animation.kind === 'pack' && !sceneReady && !save.reduced)) return;
    const started = Date.now();
    const last = finalPhase;
    // Giảm chuyển động chỉ rút ngắn màn mở gói; nâng cấp vào thẳng kết quả nên không có mốc nào.
    const times = animation.kind === 'pack' ? (save.reduced ? [80] : OPENING_CUES[animation.quick ? 'quick' : 'standard']) : [];
    const advance = () => {
      const elapsed = Date.now() - started + 10;
      const next = animation.kind === 'pack' ? (save.reduced ? last : openingPhase(elapsed, animation.quick)) : times.filter(at => elapsed >= at).length;
      setPhase(previous => Math.max(previous, next));
    };
    const timers = times.map(at => setTimeout(advance, at));
    document.addEventListener('visibilitychange', advance);
    return () => { timers.forEach(clearTimeout); document.removeEventListener('visibilitychange', advance); };
  }, [animation?.id, save.reduced, sceneReady]);
  useEffect(() => { if (finished && animation?.kind === 'upgrade') playSound(!animation.success ? 'fail' : 'success', latest.current.sound); }, [finished, animation?.id]);
  // Chỉ hộp chọn thẻ (picker) dùng danh sách đã sắp xếp: tính khi hộp mở, không sắp lại ở mỗi lần App vẽ lại (hoạt cảnh, hẹn giờ…).
  const sortedCards = useMemo(() => picker ? [...save.cards].sort((a, b) => compareCards(a, b, sort)) : [], [picker, save.cards, sort]);
  // Mỗi lần vào Nâng cấp thẻ: để trống thẻ chính và phôi (không tự chọn cầu thủ), mở sẵn danh sách chọn cầu thủ.
  const switchView = (next: View) => {
    // Đã có bản mới: chuyển trang là lúc tải lại sang bản mới (đang bận thì chờ xong).
    if (updateReady() && next !== view) { reloadIntoView(next); } if (next === 'upgrade' && view !== 'upgrade') { setTargetId(''); setMaterialIds([]); setTargetOpen(true); setMatTab('owned'); setPickerView(DEFAULT_PICKER_VIEW); } setView(next); mainRef.current?.scrollTo({ top: 0, behavior: 'instant' }); };
  // Thanh dưới cuộn ngang trên điện thoại: đưa mục đang mở vào giữa khi đổi trang.
  // Đo ở khung hình sau (bố cục trang mới đã tính xong) để không ép trình duyệt tính bố cục ngay trong lúc bấm.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const bar = document.querySelector('.app-dock-items'), active = bar?.querySelector('.active');
      if (!bar || !active || bar.scrollWidth <= bar.clientWidth) return;
      const b = bar.getBoundingClientRect(), a = active.getBoundingClientRect();
      bar.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
    });
    return () => cancelAnimationFrame(frame);
  }, [view]);
  // Quà mỗi ngày: bấm mở bảng xem quà (dailyOpen), bấm Nhận trong bảng mới nhận.
  const [dailyOpen, setDailyOpen] = useState(false);
  const daily = () => { setDailyOpen(true); setGiftMessage(null); };
  // Gift code: băm code, máy chủ kiểm tra và cộng FC; phần BP / gói cộng vào bản lưu mới nhất (src/gift-codes.ts).
  const [giftInput, setGiftInput] = useState('');
  const [giftBusy, setGiftBusy] = useState(false);
  const [giftMessage, setGiftMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const redeemGift = async () => {
    if (giftBusy) return;
    setGiftBusy(true); setGiftMessage(null);
    try {
      if (!online) throw new Error(LOGIN_FOR_FC);
      const found = await prepareGiftCode(giftInput);
      const redeemed = await redeemGiftHash(found.hash);
      // Máy chủ giữ kho: BP / gói đã vào kho trên máy chủ (save), chỉ cần nhận bản lưu mới.
      if (redeemed.save) adoptRecord(redeemed.save);
      const result = redeemed.save ? { text: redeemed.rewards.map(giftRewardText).join(', '), state: applyWallet(latest.current, redeemed.wallet) } : applyGiftRewards(applyWallet(latest.current, redeemed.wallet), found.code, redeemed.rewards);
      if (commit(result.state)) { setGiftInput(''); setGiftMessage({ ok: true, text: `Đã nhận ${result.text}.` }); playSound('success', latest.current.sound); }
    } catch (e) { setGiftMessage({ ok: false, text: (e as Error).message }); }
    finally { setGiftBusy(false); }
  };
  // Quà mỗi ngày + điểm danh 7 ngày (src/checkin.ts): máy chủ cộng FC và giữ chuỗi; gói của mốc hôm nay thêm vào kho ở đây.
  const [checkin, setCheckin] = useState<Checkin | null>(null);
  const claimDailyGift = async () => {
    if (!online) { notify(LOGIN_FOR_FC); return; }
    try {
      const wallet = await claimDailyFc(), today = dayKey();
      // Ngày 7: máy chủ giữ kho thì gói đã vào kho và lịch sử do máy chủ ghi.
      if (wallet.save) adoptRecord(wallet.save);
      const day = wallet.checkin?.day ?? 0, bonus = day ? checkinReward(day) : null;
      const bonusText = bonus ? ` + điểm danh ngày ${day}: ${giftRewardText(bonus)}` : '';
      let state: Save = wallet.save ? latest.current : { ...latest.current, history: [{ id: uid(), time: Date.now(), type: 'gift' as const, title: day ? `Điểm danh ngày ${day}` : 'Quà điểm danh mỗi ngày', detail: `+${money(DAILY_FC)} FC${bonusText}` }, ...latest.current.history].slice(0, 200) };
      if (!wallet.save && bonus && 'pack' in bonus) state = grantRewards(state, [bonus]);
      if (wallet.checkin) setCheckin(wallet.checkin);
      if (commit(applyWallet(state, wallet, today))) { playSound('success', latest.current.sound); }
    } catch (e) { notify((e as Error).message); }
  };
  // Lượt sự kiện: máy chủ trừ FC / lượt miễn phí, quay hũ, góp vào quỹ Giải Đặc Biệt chung và thử trúng; FC trúng máy chủ cộng vào ví.
  // Trình duyệt ghi hũ trúng (điểm, nhật ký, BP / gói) rồi lấy số FC và tiến trình sự kiện từ máy chủ.
  const playEventTurns = async (count: number, mode: 'fc' | 'free') => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const played = await playEventFc(count, mode);
      const result = recordEventPlay(latest.current, played.hits, mode, played.paid, false, true);
      if (!commit(applyWallet(result.state, played.wallet))) return null;
      return { ...result, jackpotWins: played.jackpotWins.map(w => ({ ...w, name: 'Bạn', mine: true })), jackpotPaid: played.paid, jackpot: played.jackpot };
    } catch (e) { notify((e as Error).message); return null; }
  };
  const claimEventGift = (index: number, choice: number | null) => { try { const result = claimMilestone(latest.current, index, choice); return commit(result.state) ? result.rewards : null; } catch (e) { notify((e as Error).message); return null; } };
  const claimEventMission = async (id: string) => {
    if (!online) { notify(LOGIN_FOR_FC); return false; }
    try {
      const mission = EVENT_MISSIONS.find(item => item.id === id);
      if (!mission) throw new Error('Không tìm thấy nhiệm vụ này.');
      if (eventState(latest.current).missions.includes(id)) throw new Error('Bạn đã nhận thưởng nhiệm vụ này hôm nay.');
      if (missionProgress(latest.current, mission) < mission.goal) throw new Error(`Chưa hoàn thành: ${mission.title}.`);
      const wallet = await claimMissionFc(id);
      const next = applyWallet({ ...latest.current, history: [{ id: uid(), time: Date.now(), type: 'event' as const, title: `Nhiệm vụ sự kiện · ${mission.title}`, detail: `+${mission.free} lượt chơi miễn phí` }, ...latest.current.history].slice(0, 200) }, wallet);
      if (!commit(next)) return false;
      return true;
    } catch (e) { notify((e as Error).message); return false; }
  };
  // Ví FC: tải khi vào game (lần đầu tạo ví thì điểm sự kiện lấy từ bản lưu), và mỗi khi quay lại tab (admin có thể vừa cộng FC).
  const [isAdmin, setIsAdmin] = useState(false);
  // Phiên đã qua mã 2 lớp (aal2): máy chủ chỉ nhận lệnh admin khi có (202612020002). Chưa có thì không tự gọi lệnh admin nền.
  const [adminMfa, setAdminMfa] = useState(false);
  useEffect(() => {
    if (!isAdmin) return;
    let alive = true;
    void adminHasAal2().then(ok => { if (alive) setAdminMfa(ok); });
    const unlocked = () => setAdminMfa(true);
    // Trang Quản trị là trang riêng (quan-tri.html, 2026-12-05): quay lại tab game thì hỏi lại mã 2 lớp (vừa nhập ở trang kia, dùng chung phiên)
    // và tải lại kho (admin có thể vừa đồng bộ / tặng quà cho chính mình).
    const back = () => { if (document.visibilityState !== 'visible') return; void adminHasAal2().then(ok => { if (alive) setAdminMfa(ok); }); reloadInventory.current(); };
    addEventListener(ADMIN_MFA_EVENT, unlocked); document.addEventListener('visibilitychange', back);
    return () => { alive = false; removeEventListener(ADMIN_MFA_EVENT, unlocked); document.removeEventListener('visibilitychange', back); };
  }, [isAdmin]);
  // Nút khiên Chống gian lận (chỉ admin, người dùng 2026-11-14): mở thẳng mục Chống gian lận; tóm tắt hỏi máy chủ 3 phút / lần khi đang mở game.
  const [guard, setGuard] = useState<GuardSummary | null>(null);
  // Tự đồng bộ dữ liệu kho thẻ khi ADMIN mở bản game mới mà máy chủ còn dữ liệu cũ (dự phòng cho bước tự đồng bộ trên GitHub Actions,
  // người dùng 2026-11-14). Mỗi mã dữ liệu chỉ thử một lần mỗi phiên; lỗi thì để admin bấm tay ở mục Chống gian lận.
  const autoSynced = useRef<string | null>(null);
  useEffect(() => {
    // Bản chạy thử (npm run dev) và tab đang chạy bản CŨ (đã có bản mới hơn trên web) không được tự đồng bộ: ghi đè dữ liệu cũ lên máy chủ
    // sẽ chặn mọi người chơi đang dùng bản mới (sự cố 2026-11-14).
    if (import.meta.env.DEV || !isAdmin || !adminMfa || !online || !inventory || !catalogId || inventory.version === catalogId || autoSynced.current === catalogId) return;
    autoSynced.current = catalogId;
    void checkForUpdate().then(newer => {
      if (newer) { notify('Tab này đang chạy bản game cũ nên không tự đồng bộ. Hãy tải lại trang.'); return; }
      return adminSyncCatalog().then(state => { setInventory(state); notify('Đã tự đồng bộ dữ liệu kho thẻ của bản game mới lên máy chủ.'); });
    }).catch(e => notify(`Chưa tự đồng bộ được dữ liệu kho thẻ: ${(e as Error).message}`));
  }, [isAdmin, adminMfa, online, inventory?.version, catalogId]);
  useEffect(() => {
    if (!isAdmin || !adminMfa) return;
    let alive = true;
    const load = () => { if (document.visibilityState === 'visible') void adminGuardSummary().then(g => { if (alive) setGuard(g); }).catch(() => { /* lần sau thử lại */ }); };
    load(); const id = setInterval(load, 180_000);
    return () => { alive = false; clearInterval(id); };
  }, [isAdmin, adminMfa]);
  const [bilac, setBilac] = useState<BilacState | null>(null);
  const [vqtg, setVqtg] = useState<VqtgState | null>(null);
  const [ctp, setCtp] = useState<CtpState | null>(null);
  // BXH giá trị đội hình: gửi "Giá trị ĐH" của đội hình đang dùng mỗi khi đổi (chờ 3 giây để gộp các thao tác liên tiếp).
  const pricePeriodNow = usePricePeriod();
  // Lấy giờ máy chủ khi mở game và khi quay lại tab. Lỗi thì giữ đồng hồ đang có, giá vẫn hiển thị bình thường.
  useEffect(() => {
    if (!online) return;
    let cutLoaded = false;
    const sync = () => {
      const sent = Date.now();
      // Mốc nâng OVR (202612230003): chưa tải được thì cửa sổ Bán coi thẻ 34 mùa là thẻ cũ, báo giá thấp.
      if (!cutLoaded) fetchOldCardCut().then(ms => { cutLoaded = true; setOldCardCut(ms); }).catch(() => { /* thử lại lần sau */ });
      fetchServerNow().then(now => { const received = Date.now(); setMarketClock(now + (received - sent) / 2, received); }).catch(() => { /* thử lại lần sau */ });
    };
    const onVisible = () => { if (document.visibilityState === 'visible') sync(); };
    sync();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [online]);
  const [managerOpen, setManagerOpen] = useState(false);
  const toggleFavorite = (id: number) => { const cur = latest.current.favorites ?? []; commit({ ...latest.current, favorites: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id].slice(-300) }); };
  const chooseManager = (id: string | null) => { const next = { ...latest.current }; if (id) next.manager = id; else delete next.manager; commit(next); setManagerOpen(false); };
  // Lá bài Sổ sưu tầm đang gắn (máy chủ giữ, không ghi vào bản lưu): lineupSave = bản lưu + lá gắn, chỉ dùng cho các màn tính OVR đội của mình.
  const [gear, setGear] = useState<AlbumGear | undefined>(undefined), [albumStart, setAlbumStart] = useState<'book' | 'gear'>('book');
  useEffect(() => { if (!online || !ALBUM_ENABLED) return; let on = true; albumApi.gear().then(r => { if (on) setGear(r.gear); }).catch(() => { /* mở Sổ sưu tầm sẽ hỏi lại */ }); return () => { on = false; }; }, [online]);
  const lineupSave = useMemo(() => gear ? { ...save, gear } as Save : save, [save, gear]);
  const squadSummary = useMemo(() => { const lineups = getLineups(save); return lineupSummary(lineupSave, lineups.sets[lineups.active]); }, [save.cards, save.squad, save.lineups, gear, pricePeriodNow]);
  const squadValue = squadSummary.value, squadWage = squadSummary.wage;
  const colorBonuses = useMemo(() => teamColorBonuses(lineupSave), [save.cards, save.squad, save.lineups, gear]);
  const reportedSquad = useRef<number | null>(null);
  useEffect(() => {
    if (!online || reportedSquad.current === squadValue) return;
    const id = window.setTimeout(() => { reportSquadRank(squadValue).then(() => { reportedSquad.current = squadValue; }).catch(() => { /* thử lại lần đổi sau */ }); }, 3000);
    return () => window.clearTimeout(id);
  }, [online, squadValue]);
  const noteWallet = (wallet: Wallet) => { if ('club' in wallet) setClubLogoState(wallet.club ?? null); if (wallet.tier) setAccountTier(wallet.tier); if ('effect' in wallet) setNameEffect(wallet.effect ?? null); if (wallet.checkin) setCheckin(wallet.checkin); if (wallet.bilac) setBilac(wallet.bilac); if (wallet.vqtg) setVqtg(wallet.vqtg); if (wallet.ctp) setCtp(wallet.ctp); };
  const refreshWallet = async () => {
    if (!online) return;
    try { const wallet = await fetchWallet(eventState(latest.current).points); setIsAdmin(wallet.admin); noteWallet(wallet); commit(applyWallet(latest.current, wallet)); }
    catch (e) { notify((e as Error).message); }
  };
  // Quà admin tặng: thêm vào bản lưu rồi mới báo máy chủ đã nhận. Đang chạy hiệu ứng thì để lượt sau, kẻo lộ kết quả đang chờ. Lỗi mạng cũng để lượt sau.
  // Đổi miniface một cầu thủ (mọi mùa): value null = về mặc định. Lưu trong bản lưu (đồng bộ máy chủ như cài đặt khác).
  // CSA vàng thêm (+7 / +11): kho máy chủ → fco_inv_gold; kho cục bộ → sửa thẻ trong bản lưu (cùng luật, src/gold-traits.ts).
  const chooseGold = async (cardUid: string, slot: GoldSlot, trait: string | null) => {
    if (serverMode) {
      try { const r = await serverGold(cardUid, slot, trait); adoptRecord(r.save); setDetail(r.card); }
      catch (e) { notify((e as Error).message); }
      return;
    }
    const gate = inventoryGate(); if (gate) { notify(gate); return; }
    const cur = latest.current.cards.find(c => c.uid === cardUid); if (!cur) return;
    const p = getPlayer(cur), gold = { ...(cur.gold ?? {}) };
    if (trait) gold[slot] = trait; else delete gold[slot];
    const next: Card = { ...cur, gold };
    if (trait && !goldExtras(next, p.tier, p.pos).includes(trait)) { notify('Không chọn được CSA vàng này cho thẻ (chưa đủ cấp, sai mùa, sai nhóm GK hoặc trùng CSA khác).'); return; }
    if (!Object.keys(gold).length) delete next.gold;
    if (commit({ ...latest.current, cards: latest.current.cards.map(c => c.uid === cardUid ? next : c) })) { setDetail(next); }
  };
  // Chỉ số ẩn tự chọn xám (+5) / bạc (+8): kho máy chủ → fco_inv_pick; kho cục bộ → sửa thẻ trong bản lưu (cùng luật, src/trait-picks.ts).
  const choosePick = async (cardUid: string, slot: PickSlot, trait: number | null) => {
    if (serverMode) {
      try { const r = await serverPick(cardUid, slot, trait); adoptRecord(r.save); setDetail(r.card); }
      catch (e) { notify((e as Error).message); }
      return;
    }
    const gate = inventoryGate(); if (gate) { notify(gate); return; }
    const cur = latest.current.cards.find(c => c.uid === cardUid); if (!cur) return;
    const p = getPlayer(cur), pick = { ...(cur.pick ?? {}) };
    if (trait !== null && !pickValid(slot, trait, cur.level, p.pos)) { notify('Không chọn được chỉ số ẩn này cho thẻ (chưa đủ cấp hoặc sai nhóm thủ môn).'); return; }
    if (trait !== null) pick[slot] = trait; else delete pick[slot];
    const next: Card = { ...cur, pick };
    if (!Object.keys(pick).length) delete next.pick;
    if (commit({ ...latest.current, cards: latest.current.cards.map(c => c.uid === cardUid ? next : c) })) { setDetail(next); }
  };
  const chooseMiniface = (key: string, value: string | null) => {
    const m = { ...(latest.current.minifaces ?? {}) };
    if (value) m[key] = value; else delete m[key];
    commit({ ...latest.current, minifaces: m });
  };
  const claimingGifts = useRef(false);
  const claimAdminGifts = async () => {
    if (!online || claimingGifts.current || busy.current || pendingSave.current) return;
    claimingGifts.current = true;
    try {
      if (serverMode) {
        const claimed = await serverClaimGifts();
        if (claimed.save) adoptRecord(claimed.save);
        if (claimed.texts.length) { notify(`Bạn nhận được quà từ Admin: ${claimed.texts.join(', ')}.`); playSound('success', latest.current.sound); }
        if (claimed.fc) await refreshWallet();
        return;
      }
      // Kho do máy chủ giữ (inv = 1) nhưng bộ dữ liệu chưa khớp (admin chưa / đồng bộ nhầm bản): KHÔNG tự cộng quà trên máy —
      // máy chủ sẽ bỏ phần này khi gộp bản lưu nên gói mất mà quà đã bị đánh dấu nhận. Để quà chờ tới khi khớp, máy chủ tự cộng.
      if (latest.current.inv === 1) return;
      const gifts = await fetchMyGifts();
      if (!gifts.length || busy.current || pendingSave.current) return;
      const result = applyAdminGifts(latest.current, gifts);
      if (result.texts.length && !commit(result.state)) return;
      if (result.ids.length) await ackMyGifts(result.ids);
      if (result.texts.length) { notify(`Bạn nhận được quà từ Admin: ${result.texts.join(', ')}.`); playSound('success', latest.current.sound); }
      if (result.fc) await refreshWallet();
    } catch { /* Lượt kiểm tra sau sẽ thử lại. */ }
    finally { claimingGifts.current = false; }
  };
  // Lỗi cũ (2026-11-16): hẹn giờ / sự kiện bên dưới gọi bản claimAdminGifts tạo lúc vừa đăng nhập — khi kho máy chủ còn 'loading'
  // (serverMode = false, inv = 1) nên luôn bỏ qua: quà trong hàng chờ (admin tặng, Top BXH…) không bao giờ tự về. Luôn gọi bản mới nhất qua ref,
  // và hỏi ngay khi kho máy chủ vừa sẵn sàng.
  const claimGiftsRef = useRef(claimAdminGifts);
  claimGiftsRef.current = claimAdminGifts;
  useEffect(() => { if (serverMode) void claimGiftsRef.current(); }, [serverMode]);
  useEffect(() => {
    if (!online) return;
    void refreshWallet();
    void claimGiftsRef.current();
    const visible = () => { if (document.visibilityState === 'visible') { void refreshWallet(); void claimGiftsRef.current(); } };
    document.addEventListener('visibilitychange', visible);
    const poll = window.setInterval(() => { if (document.visibilityState === 'visible') void claimGiftsRef.current(); }, 60_000);
    return () => { document.removeEventListener('visibilitychange', visible); window.clearInterval(poll); };
  }, [online]);
  // Bi Lắc: máy chủ đá bóng, chọn quà và cộng FC; ở đây cộng BP / gói vào bản lưu và ghi lịch sử.
  const playBilacTurns = async (count: number, mode: 'fc' | 'free') => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const result = await playBilac(count, mode);
      if (result.save) { noteWallet(result.wallet); adoptRecord(result.save); return commit(applyWallet(latest.current, result.wallet)) ? result : null; }
      const rewards = result.plays.map(p => p.reward);
      const granted = grantBilac(latest.current, rewards, `Bi Lắc · ${count} lượt${mode === 'free' ? ' miễn phí' : ''}`, `${summarizeBilac(rewards).map(bilacRewardText).join(', ')} · +${result.points} điểm${result.paid ? ` · −${money(result.paid)} FC` : ''}`);
      noteWallet(result.wallet);
      if (granted.missing.length) notify(`Gói ${granted.missing.join(', ')} không còn trong game nên chưa được thêm.`);
      return commit(applyWallet(granted.state, result.wallet)) ? result : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  // Vòng Quanh Thế Giới: máy chủ lắc, đi quân, chọn quà và cộng FC; kho do máy chủ giữ thì nhận bản lưu mới, nếu không thì cộng BP / gói như Bi Lắc.
  const playVqtgTurns = async (count: number, mode: 'fc' | 'free', pick?: number) => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const result = await playVqtg(count, mode, pick);
      if (result.save) { noteWallet(result.wallet); adoptRecord(result.save); return commit(applyWallet(latest.current, result.wallet)) ? result : null; }
      const rewards = result.plays.flatMap(p => p.reward ? [p.reward] : []);
      const picks = result.plays.filter(p => p.pick).length;
      const granted = grantBilac(latest.current, rewards, `Vòng Quanh Thế Giới · ${count} lượt${mode === 'free' ? ' miễn phí' : ''}${pick ? ` · chỉ định ${pick}` : ''}`,
        `${summarizeBilac(rewards).map(bilacRewardText).join(', ') || 'Không có quà'}${picks ? ` · +${picks} Chỉ định` : ''}${result.paid ? ` · −${money(result.paid)} FC` : ''}`);
      noteWallet(result.wallet);
      if (granted.missing.length) notify(`Gói ${granted.missing.join(', ')} không còn trong game nên chưa được thêm.`);
      return commit(applyWallet(granted.state, result.wallet)) ? result : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  // Cờ tỷ phú: máy chủ quyết số lắc / ô / quà (fco_ctp_play) và cộng quà vào kho máy chủ; chưa giữ kho thì cộng trên máy như VQTG.
  // chance = dùng Thẻ Cơ Hội (máy chủ trả 2 bộ quà chờ chọn), exclude = 3 dải màu bỏ ra (Thẻ Khí Vận).
  const playCtpTurns = async (count: number, mode: 'fc' | 'free', chance = false, exclude: string[] | null = null) => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const out = await playCtp(count, mode, chance, exclude);
      if ('pending' in out) { noteWallet(out.wallet); return commit(applyWallet(latest.current, out.wallet)) ? out : null; }
      return applyCtpResult(out, count, mode);
    } catch (e) { notify((e as Error).message); return null; }
  };
  // Tuyển chọn cầu thủ: máy chủ trao thẻ vào kho máy chủ và trả bản lưu mới.
  const draftCtp = async (ids: number[]) => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const out = await ctpDraft(ids);
      noteWallet(out.wallet);
      if (out.save) adoptRecord(out.save);
      return commit(applyWallet(latest.current, out.wallet)) ? out : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  const pickCtpTurn = async (choice: number) => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try { return applyCtpResult(await pickCtp(choice), 0, 'fc'); }
    catch (e) { notify((e as Error).message); return null; }
  };
  const applyCtpResult = (result: CtpResult, count: number, mode: 'fc' | 'free') => {
    {
      if (result.save) { noteWallet(result.wallet); adoptRecord(result.save); return commit(applyWallet(latest.current, result.wallet)) ? result : null; }
      const rewards = result.plays.flatMap(p => p.reward ? [p.reward] : []);
      const granted = grantBilac(latest.current, rewards, `Cờ tỷ phú · ${count || result.plays.filter(p => !p.bonus).length} lượt${mode === 'free' ? ' miễn phí' : ''}`,
        `${summarizeBilac(rewards).map(bilacRewardText).join(', ') || 'Không có quà'}${result.paid ? ` · −${money(result.paid)} FC` : ''}`);
      noteWallet(result.wallet);
      if (granted.missing.length) notify(`Gói ${granted.missing.join(', ')} không còn trong game nên chưa được thêm.`);
      return commit(applyWallet(granted.state, result.wallet)) ? result : null;
    }
  };
  // Đường chuyền siêu sao (202612040002_fco_dcss.sql): máy chủ quyết xu sút + ô quà, trừ FC, cộng quà FC vào ví, BP / gói vào kho máy chủ (chưa giữ kho thì cộng trên máy như Cờ tỷ phú).
  // opts: thẻ giảm giá (%) cho lần mua này / dùng lượt chơi đặc biệt (Bảng chiến thuật, 202612040004_fco_dcss_tactics.sql). Xong nhiệm vụ chiến thuật thì gói nhiệm vụ đi kèm.
  // Sự kiện G.O.A.T: quay 1 lượt (202612090006_fco_goat_spin.sql) — máy chủ trừ FC theo bảng giá và chọn ô chưa trúng; ở đây chỉ cập nhật ví.
  // Người dùng 2026-12-10: "chưa quay xong nhưng bp đã cộng" → máy chủ vẫn trừ FC + cộng quà ngay trong lượt (an toàn), nhưng game GIỮ kết quả lại:
  // claim() mới nhận bản lưu / cộng quà vào save — GoatPage gọi khi đèn dừng ở ô trúng (hoặc khi rời trang giữa chừng). FC trên bảng tự trừ trước.
  const spinGoatTurn = async (count = 1): Promise<GoatSpinTurn | null> => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    // Nút QUAY 10 LẦN (người dùng 2026-12-10: "Thêm nút quay 10 lần"): máy chủ quay cả 10 lượt một lần (202612100007), quà cũng chỉ cộng khi đèn dừng.
    if (count > 1) try {
      const result = await spinGoatMany(count);
      noteWallet(result.wallet);
      let claimed = false;
      const claim = () => {
        if (claimed) return;
        claimed = true;
        if (result.save) { adoptRecord(result.save); commit(applyWallet(latest.current, result.wallet)); return; }
        const rewards = result.rewards.filter((r): r is NonNullable<typeof r> => !!r);
        if (rewards.length) {
          const granted = grantBilac(latest.current, rewards, `G.O.A.T · quay ${count} lần`, `${count} lượt · −${money(result.paid)} FC`);
          if (granted.missing.length) notify(`Gói ${granted.missing.join(', ')} không còn trong game nên chưa được thêm.`);
          commit(applyWallet(granted.state, result.wallet));
          return;
        }
        commit(applyWallet(latest.current, result.wallet));
      };
      return { result, claim };
    } catch (e) { notify((e as Error).message); return null; }
    try {
      const result = await spinGoat();
      noteWallet(result.wallet);
      // Máy chủ còn bản fco_goat_spin cũ (chưa chạy 202612090007) thì kết quả không có 'reward' → báo rõ thay vì im lặng không cộng quà.
      if (!('reward' in result)) notify('Máy chủ chưa có quà G.O.A.T: lượt này đã trừ FC nhưng không có quà. Admin cần chạy migration 202612090007 + 202612090008 rồi Đồng bộ dữ liệu.');
      let claimed = false;
      const claim = () => {
        if (claimed) return;
        claimed = true;
        // Quà trong ô (202612090007 / 0008): kho trên máy chủ thì nhận bản lưu máy chủ trả về, chưa thì tự cộng như các sự kiện khác.
        if (result.save) { adoptRecord(result.save); commit(applyWallet(latest.current, result.wallet)); return; }
        if (result.reward) {
          const granted = grantBilac(latest.current, [result.reward], `G.O.A.T · ô ${result.cell + 1}`, `${'bp' in result.reward ? `${money(result.reward.bp)} BP` : findPack(result.reward.pack)?.name ?? result.reward.pack} · −${money(result.paid)} FC`);
          if (granted.missing.length) notify(`Gói ${granted.missing.join(', ')} không còn trong game nên chưa được thêm.`);
          commit(applyWallet(granted.state, result.wallet));
          return;
        }
        commit(applyWallet(latest.current, result.wallet));
      };
      return { result, claim };
    } catch (e) { notify((e as Error).message); return null; }
  };
  // Vòng quay quà GLXH (202612170002_fco_glxh_wheel.sql): máy chủ trừ lượt + cộng quà vào kho ngay khi quay; game nhận bản lưu khi vòng dừng
  // (claim, GlxhWheel gọi — kể cả khi đóng bảng giữa chừng), như G.O.A.T. Kho chưa lên máy chủ thì tự cộng như các sự kiện khác.
  const spinGlxhWheelTurn = async (count: number): Promise<WheelTurn | null> => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const result = await spinGlxhWheel(count);
      let claimed = false;
      const claim = () => {
        if (claimed) return;
        claimed = true;
        if (result.save) { adoptRecord(result.save); return; }
        const granted = grantBilac(latest.current, result.rewards, `Vòng quay GLXH · quay ${count} lần`, wheelSummary(result.rewards).map(r => r.text).join(', '));
        if (granted.missing.length) notify(`Gói ${granted.missing.join(', ')} không còn trong game nên chưa được thêm.`);
        commit(granted.state);
      };
      return { result, claim };
    } catch (e) { notify((e as Error).message); return null; }
  };
  const playDcssTurns = async (count: number, opts: { coupon?: number | null; special?: boolean; chance?: boolean; luck?: string[] | null } = {}): Promise<DcssResult | null> => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const result = await playDcss(count, opts);
      noteWallet(result.wallet);
      if (result.save) { adoptRecord(result.save); return commit(applyWallet(latest.current, result.wallet)) ? result : null; }
      const rewards = [...result.plays.map(p => p.reward), ...(result.missions ?? []).flatMap(m => m.packs.map(pack => ({ pack, count: 1 })))];
      const granted = grantBilac(latest.current, rewards, `Đường chuyền siêu sao · ${count} lượt`, `${summarizeBilac(rewards).map(bilacRewardText).join(', ') || 'Không có quà'} · ${result.special ? 'lượt đặc biệt' : `−${money(result.paid)} FC`}`);
      if (granted.missing.length) notify(`Gói ${granted.missing.join(', ')} không còn trong game nên chưa được thêm.`);
      return commit(applyWallet(granted.state, result.wallet)) ? result : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  // Thẻ Cơ Hội (202612040007_fco_dcss_cards.sql): chọn 1 trong 2 bộ quà → nhận quà bộ đó như một lượt chơi.
  const chooseDcssSet = async (set: number): Promise<DcssResult | null> => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const result = await chooseDcss(set);
      noteWallet(result.wallet);
      if (result.save) { adoptRecord(result.save); return commit(applyWallet(latest.current, result.wallet)) ? result : null; }
      const rewards = result.plays.map(p => p.reward);
      const granted = grantBilac(latest.current, rewards, `Đường chuyền siêu sao · ${result.plays.length} lượt (Thẻ Cơ Hội)`, summarizeBilac(rewards).map(bilacRewardText).join(', ') || 'Không có quà');
      if (granted.missing.length) notify(`Gói ${granted.missing.join(', ')} không còn trong game nên chưa được thêm.`);
      return commit(applyWallet(granted.state, result.wallet)) ? result : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  // Bảng chiến thuật Đường chuyền siêu sao: mở Bảng trả trạng thái mới; chọn thẻ có thể kèm quà (Thẻ quà tặng) như lượt chơi.
  const drawDcss = async (): Promise<DcssState | null> => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try { return (await drawDcssTactic()).state; } catch (e) { notify((e as Error).message); return null; }
  };
  const pickDcss = async (index: number): Promise<DcssTacticPick | null> => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const result = await pickDcssTactic(index);
      noteWallet(result.wallet);
      if (result.save) { adoptRecord(result.save); return commit(applyWallet(latest.current, result.wallet)) ? result : null; }
      const rewards = result.prizes.map(p => p.reward);
      if (!rewards.length) return commit(applyWallet(latest.current, result.wallet)) ? result : null;
      const granted = grantBilac(latest.current, rewards, 'Đường chuyền siêu sao · Thẻ quà tặng', summarizeBilac(rewards).map(bilacRewardText).join(', ') || 'Không có quà');
      if (granted.missing.length) notify(`Gói ${granted.missing.join(', ')} không còn trong game nên chưa được thêm.`);
      return commit(applyWallet(granted.state, result.wallet)) ? result : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  const quickDcss = async (count: number, order: string[]): Promise<DcssQuickResult | null> => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const result = await quickDcssTactic(count, order);
      noteWallet(result.wallet);
      if (result.save) { adoptRecord(result.save); return commit(applyWallet(latest.current, result.wallet)) ? result : null; }
      const rewards = result.prizes.map(p => p.reward);
      if (!rewards.length) return commit(applyWallet(latest.current, result.wallet)) ? result : null;
      const granted = grantBilac(latest.current, rewards, `Đường chuyền siêu sao · Chọn nhanh ${result.picks.length} Bảng chiến thuật`, summarizeBilac(rewards).map(bilacRewardText).join(', ') || 'Không có quà');
      if (granted.missing.length) notify(`Gói ${granted.missing.join(', ')} không còn trong game nên chưa được thêm.`);
      return commit(applyWallet(granted.state, result.wallet)) ? result : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  // Vòng Quay Đặc Biệt Đường chuyền siêu sao (202612040006_fco_dcss_wheel.sql): nhận lượt quay ở mốc; quay thì quà FC vào ví, gói vào kho máy chủ (chưa giữ kho thì cộng trên máy).
  const claimDcssWheelGoal = async (goal: number | null): Promise<DcssState | null> => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try { return (await claimDcssWheel(goal)).state; } catch (e) { notify((e as Error).message); return null; }
  };
  // Tuyển chọn siêu sao (202612180005_fco_tcss.sql): mọi lệnh trả trạng thái sự kiện; lệnh có đổi ví / kho thì kèm wallet + save (kho máy chủ).
  const runTcss = async <T extends { wallet?: Wallet; save?: ServerRecord | null }>(task: () => Promise<T>): Promise<T | null> => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const out = await task();
      if (!out.wallet) return out;
      noteWallet(out.wallet);
      if (out.save) adoptRecord(out.save);
      return commit(applyWallet(latest.current, out.wallet)) ? out : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  const draftDcss = async (ids: number[]) => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const out = await dcssDraft(ids);
      noteWallet(out.wallet);
      if (out.save) adoptRecord(out.save);
      return commit(applyWallet(latest.current, out.wallet)) ? out : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  // Quà mốc từ 100 điểm (202612040016_fco_dcss_milestones.sql): chọn quà / mở thưởng / đổi Shop — quà vào kho máy chủ.
  const milestoneDcss = async (act: DcssMsAction): Promise<DcssMsResult | null> => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const out = await dcssMilestone(act);
      noteWallet(out.wallet);
      if (out.save) adoptRecord(out.save);
      return commit(applyWallet(latest.current, out.wallet)) ? out : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  const spinDcss = async (count: number): Promise<DcssWheelSpin | null> => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const result = await spinDcssWheel(count);
      noteWallet(result.wallet);
      if (result.save) { adoptRecord(result.save); return commit(applyWallet(latest.current, result.wallet)) ? result : null; }
      const rewards = result.spins.map(s => 'pack' in s.reward ? { pack: s.reward.pack, count: s.reward.count ?? 1 } : { fc: s.reward.fc }) as BilacReward[];
      const granted = grantBilac(latest.current, rewards, `Đường chuyền siêu sao · Vòng Quay Đặc Biệt ${count} lần`, summarizeBilac(rewards).map(bilacRewardText).join(', ') || 'Không có quà');
      if (granted.missing.length) notify(`Gói ${granted.missing.join(', ')} không còn trong game nên chưa được thêm.`);
      return commit(applyWallet(granted.state, result.wallet)) ? result : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  const ctpMission = async (action: 'accept' | 'claim') => {
    if (!online) { notify(LOGIN_FOR_FC); return; }
    try { const { wallet } = action === 'accept' ? await ctpMissionAccept() : await ctpMissionClaim(); noteWallet(wallet); commit(applyWallet(latest.current, wallet)); }
    catch (e) { notify((e as Error).message); }
  };
  // Quà mốc Cờ tỷ phú: máy chủ giữ kho thì nhận bản lưu mới (thẻ / huy hiệu nằm ở ví máy chủ); không thì cộng gói / BP / phiếu trên máy.
  const claimCtpMilestone = async (index: number, choices: number[]) => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const result = await claimCtp(index, choices);
      if (result.save) { noteWallet(result.wallet); adoptRecord(result.save); return commit(applyWallet(latest.current, result.wallet)) ? result.rewards : null; }
      const vouchers = result.rewards.filter((r): r is { voucher: number; count: number } => 'voucher' in r);
      const others = result.rewards.filter((r): r is BilacReward => 'bp' in r || 'fc' in r || 'pack' in r);
      const granted = grantBilac(latest.current, others, 'Cờ tỷ phú · Quà mốc', [...others.map(bilacRewardText), ...vouchers.map(v => voucherName(v.voucher))].join(' + '));
      const taxVouchers = { ...granted.state.taxVouchers };
      for (const v of vouchers) { const key = `${v.voucher}` as `${TaxVoucher}`; taxVouchers[key] = (taxVouchers[key] ?? 0) + v.count; }
      noteWallet(result.wallet);
      return commit(applyWallet({ ...granted.state, taxVouchers }, result.wallet)) ? result.rewards : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  // Shop Đổi Vé (VQTG): máy chủ giữ kho thì nhận bản lưu mới; không thì cộng gói / BP / phiếu thuế trên máy như Bi Lắc.
  // choice là mảng = Chọn nhanh nhiều lượt (claimVqtgMany).
  const claimVqtgMilestone = async (index: number, choice: number | null | number[]) => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const result = Array.isArray(choice) ? await claimVqtgMany(index, choice) : await claimVqtg(index, choice);
      if (result.save) { noteWallet(result.wallet); adoptRecord(result.save); return commit(applyWallet(latest.current, result.wallet)) ? result.rewards : null; }
      const vouchers = result.rewards.filter((r): r is { voucher: number; count: number } => 'voucher' in r);
      const others = result.rewards.filter((r): r is BilacReward => !('voucher' in r));
      const granted = grantBilac(latest.current, others, 'Vòng Quanh Thế Giới · Quà mốc vé', [...others.map(bilacRewardText), ...vouchers.map(v => voucherName(v.voucher))].join(' + '));
      const taxVouchers = { ...granted.state.taxVouchers };
      for (const v of vouchers) { const key = `${v.voucher}` as `${TaxVoucher}`; taxVouchers[key] = (taxVouchers[key] ?? 0) + v.count; }
      noteWallet(result.wallet);
      return commit(applyWallet({ ...granted.state, taxVouchers }, result.wallet)) ? result.rewards : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  // Shop quà tích lũy đặc biệt Bi Lắc (202612110003_fco_bilac_shop.sql): như nhận quà mốc, trả thêm danh sách ô shop mới.
  const buyBilacShopItem = async (item: number): Promise<{ rewards: BilacReward[]; shop: BilacShopItem[] } | null> => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      const result = await buyBilacShop(item);
      if (result.save) { noteWallet(result.wallet); adoptRecord(result.save); return commit(applyWallet(latest.current, result.wallet)) ? { rewards: result.rewards, shop: result.shop } : null; }
      const granted = grantBilac(latest.current, result.rewards, 'Bi Lắc · Shop quà tích lũy đặc biệt', result.rewards.map(bilacRewardText).join(' + '));
      noteWallet(result.wallet);
      return commit(applyWallet(granted.state, result.wallet)) ? { rewards: result.rewards, shop: result.shop } : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  const claimBilacMilestone = async (index: number, choice: number | null, many?: number[]) => {
    if (!online) { notify(LOGIN_FOR_FC); return null; }
    try {
      // many: chọn nhanh nhiều lượt của mốc (fco_bilac_claim_many), quà máy chủ đã gộp sẵn.
      const result = many?.length ? await claimBilacMany(index, many) : await claimBilac(index, choice);
      if (result.save) { noteWallet(result.wallet); adoptRecord(result.save); return commit(applyWallet(latest.current, result.wallet)) ? result.rewards : null; }
      const granted = grantBilac(latest.current, result.rewards, 'Bi Lắc · Quà mốc điểm', result.rewards.map(bilacRewardText).join(' + '));
      noteWallet(result.wallet);
      return commit(applyWallet(granted.state, result.wallet)) ? result.rewards : null;
    } catch (e) { notify((e as Error).message); return null; }
  };
  // Thống kê cho admin (online, giờ chơi): báo máy chủ mỗi phút khi tab game đang hiện; máy chủ tự tính giờ chơi (tối đa 90 giây mỗi lần).
  useEffect(() => {
    if (!online) return;
    const beat = () => {
      if (document.visibilityState !== 'visible') return;
      const views = takeViews();
      // Lỗi (mạng, hoặc máy chủ chưa chạy migration lượt xem): giữ lượt xem cho lần sau, vẫn báo đang chơi không kèm lượt xem.
      void heartbeat(views).then(() => { if (views) forgetTopViewed(); }).catch(() => { restoreViews(views); if (views) void heartbeat().catch(() => { /* lần sau gửi lại */ }); });
    };
    beat();
    const id = setInterval(beat, 60_000);
    document.addEventListener('visibilitychange', beat);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', beat); };
  }, [online]);
  const resetFilters = () => { setQuery(''); setPosition(''); setSeason(''); setLevel(''); setMinOvr(''); setSort('ovr'); };

  // Giao diện sự kiện (Nâng Cấp Siêu Sao, Bi Lắc, Vòng Quanh Thế Giới, Cờ tỷ phú): ẩn thanh trên và thanh dưới, chỉ còn trang sự kiện và một nút thoát (người dùng 2026-11-24).
  // Sự kiện chọn được ở nút "Sự kiện" (thanh dưới): mỗi sự kiện một banner trong bảng chọn. Sự kiện đang dựng chỉ có ở bản chạy thử (preview).
  const eventChoices: (EventMenuItem & { id: View })[] = [
    ...(STAT_DUEL_ENABLED || import.meta.env.DEV ? [{ id: 'stat-duel' as View, name: 'Đấu trí chỉ số', preview: !STAT_DUEL_ENABLED, banner: <DuelBanner onOpen={() => { setEventMenuOpen(false); switchView('stat-duel'); }}/> }] : []),
    // Thăng cấp đỉnh cao (người dùng 2026-12-24, thay Tuyển chọn siêu sao; mở cùng ngày).
    ...(EVENT_TCDC_ENABLED || EVENT_TCDC_PREVIEW ? [{ id: 'tcdc' as View, name: 'Thăng cấp đỉnh cao', preview: !EVENT_TCDC_ENABLED, banner: <TcdcHomeBanner onOpen={() => { setEventMenuOpen(false); switchView('tcdc'); }}/> }] : []),
    // Tuyển chọn siêu sao thay Bi Lắc (người dùng 2026-12-18); đang dựng → chỉ bản chạy thử thấy (preview) tới khi bật EVENT_TCSS_ENABLED.
    ...(EVENT_TCSS_ENABLED || EVENT_TCSS_PREVIEW ? [{ id: 'tcss' as View, name: 'Tuyển chọn siêu sao', preview: !EVENT_TCSS_ENABLED, banner: <TcssHomeBanner onOpen={() => { setEventMenuOpen(false); switchView('tcss'); }}/> }] : []),
    // Bi Lắc mở lại thay Đường chuyền siêu sao (người dùng 2026-12-11), chung nút "Sự kiện" với Tạo thẻ + G.O.A.T.
    ...(EVENT_BILAC_ENABLED ? [{ id: 'bilac' as View, name: 'Bi Lắc', preview: false, banner: <BilacHomeBanner onOpen={() => { setEventMenuOpen(false); switchView('bilac'); }}/> }] : []),
    ...(EVENT_DCSS_ENABLED || EVENT_DCSS_PREVIEW ? [{ id: 'dcss' as View, name: 'Đường chuyền siêu sao', preview: !EVENT_DCSS_ENABLED, banner: <DcssHomeBanner onOpen={() => { setEventMenuOpen(false); switchView('dcss'); }}/> }] : []),
    ...(EVENT_MYCARD_ENABLED ? [{ id: 'mycard' as View, name: 'Tạo thẻ cầu thủ của bạn', preview: false, banner: <MyCardHomeBanner onOpen={() => { setEventMenuOpen(false); switchView('mycard'); }}/> }] : []),
    ...(EVENT_GOAT_ENABLED || EVENT_GOAT_PREVIEW ? [{ id: 'goat' as View, name: 'G.O.A.T', preview: !EVENT_GOAT_ENABLED, banner: <GoatHomeBanner onOpen={() => { setEventMenuOpen(false); switchView('goat'); }}/> }] : []),
  ];
  const eventFull = view === 'stat-duel' || view === 'event' || view === 'bilac' || view === 'vqtg' || view === 'ctp' || view === 'dcss' || view === 'goat' || view === 'tcss' || view === 'tcdc';
  return <div className={`app min-h-screen antialiased ${save.reduced ? 'reduced-motion' : ''}${eventFull ? ' event-full' : ''}`}><UpdateBanner/>
    {eventFull && view !== 'stat-duel' && view !== 'dcss' && view !== 'goat' && view !== 'tcss' && view !== 'tcdc' && <button type="button" className="event-exit" onClick={() => switchView('packs')} aria-label="Thoát sự kiện, về trang chủ" title="Thoát · về trang chủ"><LogIn size={24}/></button>}
    <header className="topbar"><button className={`avatar${paidTier(accountTier) ? avatarEffectClass(nameEffect) : ''}`} aria-label="Thông tin HLV" onClick={() => setProfileOpen(true)} title={coachName ? `Huấn luyện viên ${coachName}` : undefined}>{clubLogoUrl(clubLogo) ? <img className="avatar-club" src={clubLogoUrl(clubLogo)!} alt=""/> : coachName ? coachName.slice(0, 3).toUpperCase() : 'HLV'}</button><div className="topbar-id"><div className="topbar-id-row"><b className={`topbar-id-name${paidTier(accountTier) ? nameEffectClass(nameEffect) : ''}`}>{coachName || 'HLV'}</b><span className="topbar-id-level" title={playLevel === null ? 'Giờ chơi' : `Giờ chơi: ${playLevel} · ${Math.floor(playProgress * 100)}% tới cấp ${playLevel + 1}`} aria-label={`Giờ chơi: ${playLevel === null ? 'chưa có' : playLevel}`}><i className="topbar-id-level-fill" style={{ width: `${playProgress * 100}%` }} aria-hidden="true"/><b>{playLevel === null ? '—' : playLevel}</b></span><button type="button" className="topbar-id-search" onClick={() => setProfileOpen(true)} aria-label="Thông tin HLV" title="Thông tin HLV"><Search size={15}/></button></div><nav className={`topbar-bar${paidTier(accountTier) && avatarEffectClass(nameEffect) ? ` fx-bar fx-${nameEffect}` : ''}`} aria-label="Menu HLV"><NavDragon/><button type="button" onClick={() => setProfileOpen(true)}>Đại diện thông tin đội</button><button type="button" className={view === 'packs' ? 'active' : undefined} onClick={() => switchView('packs')}>Club House</button><button type="button" className={view === 'collection' ? 'active' : undefined} onClick={() => switchView('collection')}>Quản lý cầu thủ</button><button type="button" className={view === 'lineup' ? 'active' : undefined} onClick={() => switchView('lineup')}>Quản lý đội hình</button><button type="button" onClick={() => setHelp(true)}>Hướng dẫn chơi</button></nav>
      {/* Menu xổ xuống khi trỏ vào thanh tím (người dùng 2026-11-24): hiện nhóm mục kiểu FC Online, chỉ để hiển thị, chức năng gắn sau. */}
      <div className="topbar-mega"><div className="topbar-mega-panel">
        <div className="topbar-mega-cols">{MEGA_MENU.map((col, i) => <ul key={i}>{col.map(item => <li key={item}>{item === 'Nhà quản lý' ? <button type="button" className="topbar-mega-link" onClick={() => setManagerOpen(true)}>{item}</button> : item}</li>)}</ul>)}</div>
        <dl className="topbar-mega-stats"><div><dt>Giá trị đội</dt><dd>{money(squadValue)} BP</dd></div><div><dt>Lương</dt><dd>{squadWage}/{SQUAD_WAGE_CAP}</dd></div></dl>
      </div></div></div>{view !== 'packs' && <span className="topbar-page-title" aria-hidden="true">{({ collection:'Đăng ký cầu thủ', lineup:'Đội hình', market:'Thị trường chuyển nhượng', upgrade:'Nâng cấp cầu thủ', inventory:'Vật phẩm', shop:'Shop', locker:'Phòng thay đồ', history:'Lịch sử', missions:'Trung tâm nhiệm vụ', album:'Sổ sưu tầm' } as Partial<Record<View,string>>)[view] ?? ''}</span>}{view !== 'packs' && <button type="button" className="topbar-bar-exit" onClick={() => switchView('packs')} aria-label="Thoát, về trang chủ" title="Thoát · về trang chủ"><LogIn size={22}/></button>}{AGE_RATING && view === 'packs' && <div className="age-notice" role="note"><b>{AGE_RATING}<sup>+</sup></b><span>Chơi quá 180 phút một ngày sẽ ảnh hưởng xấu đến sức khỏe.</span></div>}<div className="topbar-actions"><div className="wallet"><img className="coin-icon currency-icon" src={asset('/assets/currency-bp-v2.png')} alt="BP"/><div><small>{UNLIMITED_COINS ? 'Chế độ thử nghiệm' : 'Số dư của bạn'}</small><b>{UNLIMITED_COINS ? '∞' : money(save.balance)} <span>BP</span></b></div></div><div className="wallet wallet-fc" title="FC dùng để chơi sự kiện Nâng Cấp Siêu Sao"><img className="coin-icon currency-icon" src={asset('/assets/currency-fc.png')} alt="FC"/><div><small>FC của bạn</small><b>{UNLIMITED_COINS ? '∞' : money(save.fc ?? 0)} <span>FC</span></b></div></div>{/* TFC chỉ dùng mua pack Sổ sưu tầm nên hiện cùng lúc với sổ. */}{(ALBUM_ENABLED || ALBUM_PREVIEW) && save.tfc !== undefined && <button className="wallet wallet-tfc" onClick={() => setTfcOpen(true)} title="TFC · bấm để đổi từ FC" aria-label={`TFC ${money(save.tfc)} · Đổi FC sang TFC`}><img className="coin-icon currency-icon" src={asset(TFC_ICON)} alt="TFC"/><div><small>TFC của bạn</small><b>{money(save.tfc)} <span>TFC</span></b></div></button>}<button className="wallet wallet-stp" onClick={() => openMissions('stp')} title="Star Point · bấm để xem nhiệm vụ nhận STP" aria-label={`Star Point ${money(save.stp ?? 0)} · Nhiệm vụ Star Point${claimableMissions(missions) ? ` · ${claimableMissions(missions)} phần thưởng chờ nhận` : ''}`}><img className="coin-icon currency-icon" src={asset(STP_ICON)} alt="STP"/><div><small>Star Point</small><b>{money(save.stp ?? 0)} <span>STP</span></b></div>{claimableMissions(missions) > 0 && <i className="wallet-stp-dot" aria-hidden="true"/>}</button>{isAdmin && (() => { const unsafe = !!guard && (!guard.enforced || guard.version !== catalogId), todo = guard ? guard.suspects + guard.anomalies : 0;
  return <button className={`topbar-guard ${unsafe ? 'is-alert' : guard ? 'is-ok' : ''}`} onClick={() => openAdminPage('guard')}
    aria-label={`Chống gian lận${unsafe ? ' · chưa bảo vệ' : todo ? ` · ${todo} việc cần xem` : ''}`} title={unsafe ? 'Chống gian lận · CHƯA BẢO VỆ' : 'Chống gian lận'}>
    {unsafe ? <ShieldAlert size={20}/> : <ShieldCheck size={20}/>}{(unsafe || todo > 0) && <i className="topbar-guard-badge" aria-hidden="true">{unsafe ? '!' : todo > 99 ? '99+' : todo}</i>}</button>; })()}<AssetProgressRing/><button className={`topbar-gift ${dailyClaimed ? '' : 'has-gift'}`} onClick={daily} aria-label={dailyClaimed ? 'Quà mỗi ngày · đã điểm danh hôm nay' : `Quà mỗi ngày · nhận ${money(DAILY_FC)} FC`} title={dailyClaimed ? 'Quà mỗi ngày · đã nhận hôm nay' : `Quà mỗi ngày · nhận ${money(DAILY_FC)} FC`}><Gift size={22}/>{!dailyClaimed && <i className="topbar-gift-dot" aria-hidden="true"/>}</button><button type="button" className="topbar-feedback" onClick={() => { if (!online) return notify(LOGIN_FOR_FC); void fetchAnniv().then(setAnniv).catch(() => {}); setFeedbackOpen(true); }} aria-haspopup="dialog" aria-label="Góp ý" title="Góp ý · báo lỗi"><MessageSquareText size={20}/></button><BackgroundMusic enabled={musicOn} showButton={false} suspended={upgradeMusicActive || view === 'penalty' || (view === 'ranked' && rankedMatchActive)} musicType={themeMusic ? 'theme' : musicType}/></div></header>
    <main ref={mainRef} className={`main-content view-${view}`}>
      {view === 'packs' && <>
        <section className="hero" aria-label="Trang chủ"><Stadium reduced={save.reduced} night={homeNight}/><HomeEventBanners reduced={save.reduced} below={<><UpdateNotesBanner latest={latestUpdate()} fresh={updateFresh} onOpen={openUpdateNotes}/><SeasonGuideBanner onOpen={() => setSeasonGuideOpen(true)}/></>} banners={[
          // Băng chuyền banner sự kiện (2026-12-06): Đường chuyền siêu sao (bấm vào sự kiện) + Đặc huấn (bấm mở bảng), 3 giây đổi, rê chuột thì dừng.
          // G.O.A.T đứng đầu băng chuyền (người dùng 2026-12-10: "Thêm banner GOAT ngoài trang chủ"); cùng điều kiện với nút trong menu Sự kiện:
          // người chơi thấy khi EVENT_GOAT_ENABLED = true, bản chạy thử (npm run dev) thấy luôn để xem trước.
          // Tạo thẻ cầu thủ của bạn (người dùng 2026-12-10: "banner nằm trên băng chuyền banner ngoài trang chủ"): đứng đầu băng chuyền.
          // Tuyển chọn siêu sao (2026-12-18, đang dựng): bản chạy thử thấy để xem trước, người chơi thấy khi EVENT_TCSS_ENABLED = true.
          ...(anniv?.enabled ? [{ key: 'anniv', node: <AnnivHomeBanner onOpen={() => setAnnivOpen(true)}/> }] : []),
          ...(EVENT_TCDC_ENABLED || EVENT_TCDC_PREVIEW ? [{ key: 'tcdc', node: <TcdcHomeBanner onOpen={() => switchView('tcdc')}/> }] : []),
          ...(EVENT_TCSS_ENABLED || EVENT_TCSS_PREVIEW ? [{ key: 'tcss', node: <TcssHomeBanner onOpen={() => switchView('tcss')}/> }] : []),
          ...(EVENT_MYCARD_ENABLED ? [{ key: 'mycard', node: <MyCardHomeBanner onOpen={() => switchView('mycard')}/> }] : []),
          ...(EVENT_GOAT_ENABLED || EVENT_GOAT_PREVIEW ? [{ key: 'goat', node: <GoatHomeBanner onOpen={() => switchView('goat')}/> }] : []),
          // Bi Lắc thay Đường chuyền siêu sao trên băng chuyền (2026-12-11).
          ...(EVENT_BILAC_ENABLED ? [{ key: 'bilac', node: <BilacHomeBanner onOpen={() => switchView('bilac')}/> }] : []),
          ...(EVENT_DCSS_ENABLED ? [{ key: 'dcss', node: <DcssHomeBanner onOpen={() => switchView('dcss')}/> }] : []),
          ...(topupRace?.stage ? [{ key: 'topup', node: <TopupRaceBanner race={topupRace} onOpen={() => setTopupOpen(true)}/> }] : [])]}/><div className="hero-content"><motion.div initial={save.reduced ? false : { opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: .5 }} className="hero-modes-wrap"><HomeModes onRanked={() => switchView('ranked')} onPenalty={() => switchView('penalty')} onUpgrade={() => switchView('upgrade')} onUpgradeRanks={() => switchView('upgrade-ranks')} onRanks={() => switchView('ranks')} onPlus8={() => switchView('plus8')} onAlbum={ALBUM_ENABLED || ALBUM_PREVIEW ? () => { setAlbumStart('book'); switchView('album'); } : undefined}/></motion.div>
          {/* 3 thẻ đại diện trang chủ: mùa BLUE LOCK (người dùng 2026-12-24) — giữa Cristiano Ronaldo 5561 (người dùng: "đưa ronaldo vào giữa"), trái L. Messi 5557, phải Ronaldo (R9) 5594; đều OVR 139. */}
          <div className="hero-cards"><div className="hero-orbit"/><div className="hero-card-back back-left"><PlayerCard card={preview(5557)}/></div><div className="hero-card-back back-right"><PlayerCard card={preview(5594)}/></div><motion.div className="hero-card-front" initial={save.reduced ? false : { opacity: 0, y: 40, rotateY: -25 }} animate={{ opacity: 1, y: 0, rotateY: -8 }} transition={{ duration: 1, delay: .15 }}><PlayerCard card={preview(5561)}/></motion.div><div className="card-pedestal"/></div>
        </div></section>
      </>}
      {view === 'upgrade' && <section className="workspace upgrade-workspace fco-upgrade">
        <div className="fco-left">
          <div className="fco-target">
            <button className="fco-target-card" onClick={() => setTargetOpen(open => !open)} aria-label="Chọn thẻ cầu thủ chính">{target ? <PlayerCard card={target}/> : <span className="empty-card fco-placeholder" aria-hidden="true"><img src={asset('/assets/fc-empty-card.svg')} alt=""/></span>}</button>
            <div className="fco-stats">
              <h2>{target ? <><b className={`squad-season season-tag-${getPlayer(target).tier}`}>{seasonShort(getPlayer(target).tier)}</b>{getPlayer(target).name}</> : 'Chọn cầu thủ'}</h2>
              {!target && <dl className="fco-empty-stats">{['Cấp thẻ', 'C.Số', 'Tỷ lệ thành công', 'Kỹ thuật', 'Giá'].map(label => <div key={label}><dt>{label}</dt><dd><b>–</b></dd></div>)}</dl>}
              {target && (() => { // Có phôi đưa vào thì hiện thẳng giá trị của cấp kế tiếp (màu xanh); chưa có phôi thì hiện giá trị hiện tại.
                const preview = target.level < MAX_LEVEL && materials.length > 0; const shown = preview ? { ...target, level: target.level + 1 } : target; return <dl className={preview ? 'fco-preview' : ''}>
                <div><dt>Cấp thẻ</dt><dd><img className="fco-badge" src={levelBadge(shown.level)} alt={`+${shown.level}`}/>{preview && <span className="fco-delta">+1</span>}</dd></div>
                <div><dt>C.Số</dt><dd><b style={OVR_WHITE}>{ovr(shown)}</b>{preview && <span className="fco-delta">+{ovr(shown) - ovr(target)}</span>}</dd></div>
                <div><dt>Tỷ lệ thành công</dt><dd><b>{info.chance}%</b></dd></div>
                <div><dt>Kỹ thuật</dt><dd>{(() => { const skill = extraOf(target.playerId)?.skill ?? 0; return <span className="fco-stars" role="img" aria-label={skill ? `${skill} sao` : 'Chưa rõ'}>{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < skill ? 'on' : ''}>★</i>)}</span>; })()}</dd></div>
                <div><dt>Giá</dt><dd><b className="fco-price"><RollingMoney value={marketQuote(shown).price} reduced={save.reduced}/></b></dd></div>
              </dl>; })()}
            </div>
          </div>
          <button ref={changeRef} className={`fco-change ${targetOpen ? 'is-open' : ''}`} aria-expanded={targetOpen} onClick={() => setTargetOpen(open => !open)}>Thay đổi cầu thủ<svg viewBox="0 0 14 9" width="15" height="10" aria-hidden="true"><path d="M0 0h14L7 9z" fill="currentColor"/></svg></button>
          {targetOpen && <TargetPicker save={save} targetId={targetId} top={changeRef.current?.offsetTop ?? 0} onPick={uid => { setTargetId(uid); setMaterialIds([]); setTargetOpen(false); }} onClose={() => setTargetOpen(false)} view={pickerView} onView={setPickerView} levelBadge={levelBadge} seasonShort={seasonShort}/>}
          {(() => { // Tăng tỉ lệ luôn hiển thị không áp dụng; khôi phục cấp thẻ = cơ hội giữ cấp khi đập xịt từ +2.
            const restore = target && restoreApplies(target) ? evaluateRestore(target, materials) : null;
            const perk = (label: ReactNode, icon: ReactNode, value: string | null, hint?: string, onClick?: () => void, off = 'Không áp dụng') => <div className={`fco-row fco-perk ${value ? 'is-on' : ''}`}><span>{label}</span>{onClick ? <button className="fco-perk-btn" title={hint} onClick={onClick}>{icon}{value ?? 'Chọn mức bảo vệ'}</button> : <b title={hint}>{icon}{value ?? off}</b>}</div>;
            const guard = target && protectionApplies(target) ? activeProtection(save, target, info.energy) : null, guardCost = target && guard ? protectionCost(target, guard) : null;
            return <>{perk('Tăng tỉ lệ nâng cấp', <ArrowBigUp size={22}/>, null)}
              {perk(<>Khôi phục cấp thẻ<i className="fco-help" title="Thẻ từ +2 đập thất bại có cơ hội khôi phục khi dùng phôi bản sao, tức cùng cầu thủ và cùng mùa (cộng dồn, tối đa 100%): bản sao bằng hoặc cao hơn cấp thẻ 100% (giữ nguyên cấp); thấp hơn 1 cấp 85%, +3 trở lên 50%, +1/+2 20%, khôi phục thì thẻ lên lại đúng cấp của bản sao (VD đập +4 dùng bản sao +3 mà rớt thì về +3). Phôi khác cầu thủ hoặc khác mùa không có khôi phục.">?</i></>, <CirclePlus size={20}/>, restore?.chance ? `Áp dụng ${restore.chance}% · giữ +${restore.floor}` : null, restore === null ? 'Áp dụng cho thẻ từ +2' : restore.chance ? `Thất bại: ${restore.chance}% cơ hội thẻ không rớt dưới +${restore.floor}` : 'Dùng bản sao, thẻ cùng mùa hoặc cùng cầu thủ khác mùa để có khôi phục')}
              {/* Dòng thông tin Bảo vệ nâng cấp (chỉ hiện, người dùng 2026-12-21): chọn mức ở nút Bảo vệ nâng cấp thanh dưới.
                  Đang dùng thì bên phải hiện khiên xanh + "Bảo vệ cấp độ nâng cấp BP (100%)" chữ xanh như FC Online; chưa dùng thì dòng thường "Không áp dụng". */}
              {guard ? <div className="fco-row fco-perk is-on fco-guard-on"><span>Bảo vệ nâng cấp</span><b title={`Bảo vệ ${guard}% khi thất bại${guardCost ? ` · ${shortPrice(guardCost)}` : ''}`}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 1.6 3.4 4.8v6.1c0 5.4 3.7 9.9 8.6 11.5 4.9-1.6 8.6-6.1 8.6-11.5V4.8z" fill="#1fe36b"/><path d="M7.6 12.6 12 8.4l4.4 4.2M7.6 16.2 12 12l4.4 4.2" fill="none" stroke="#0c2416" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/></svg>
                Bảo vệ cấp độ nâng cấp BP ({guard}%)</b></div>
                : perk('Bảo vệ nâng cấp', <ShieldPlus size={20}/>, null, guard === null ? `Áp dụng cho thẻ từ +${PROTECT_MIN_LEVEL}` : guardShort ? 'Thẻ đặc biệt cần ít nhất 2 vạch năng lượng mới được bảo vệ' : 'Chọn mức ở nút Bảo vệ nâng cấp bên dưới', undefined, guardShort ? 'Cần từ 2 vạch' : undefined)}</>;
          })()}
          <div className="fco-row"><span>Tăng % nâng cấp<i className="fco-help" title="Mỗi vạch = 20% năng lượng. Phôi càng cao OVR càng nạp nhiều; đủ 5 vạch thì tỉ lệ đạt mức tối đa của cấp. Thẻ riêng cần ít nhất 1 vạch mới đập được.">?</i></span><div className={`fco-energy ${info.energy >= 100 ? 'is-full' : ''}`} aria-label={`Năng lượng ${info.energy}%${previewEnergy > info.energy ? ` · Xem trước ${previewEnergy}%` : ''}`} style={{ '--fco-energy': info.energy, '--fco-preview-energy': previewEnergy, '--energy-duration': save.reduced ? '0s' : '.4s' } as CSSProperties}>{[1, 2, 3, 4, 5].map(n => <i key={n} style={{ '--energy-start': (n - 1) * 20 } as CSSProperties} className={info.energy >= n * 20 ? 'full' : info.energy > (n - 1) * 20 ? 'part' : ''}><b>{n}</b></i>)}</div></div>
          <div className="fco-row fco-used"><span>Cầu thủ sử dụng</span><div className="fco-stack">{!materials.length && <span className="fco-used-blank">Chọn cầu thủ sử dụng.<br/>Bạn có thể chứa tối đa 5 CT</span>}{Array.from({ length: 5 }, (_, n) => materials[n] ? <button key={materials[n].uid} className="fco-used-card" style={{ zIndex: n + 1, '--n': n } as CSSProperties} onClick={() => setMaterialIds(ids => ids.filter(id => id !== materials[n].uid))} aria-label={`Bỏ nguyên liệu ${getPlayer(materials[n]).name}${target && restoreApplies(target) && fodderRestore(target, materials[n]).power > 0 ? ' · tăng cơ hội khôi phục' : ''}`}><PlayerCard card={materials[n]} compact/>{target && restoreApplies(target) && fodderRestore(target, materials[n]).power > 0 && <span className="fco-twin-mark" aria-hidden="true"><CirclePlus size={14}/></span>}</button> : <span key={n} className="fco-used-empty" style={{ '--n': n } as CSSProperties}/>)}</div></div>
        </div>
        <div className="fco-right">
          <div className="fco-tabs um-tabs" role="tablist" aria-label="Nguồn cầu thủ">{([['owned', 'Cầu thủ đang sở hữu'], ['buy', 'Mua cầu thủ'], ['bulk', 'Mua hàng loạt']] as const).map(([key, label]) => <button key={key} role="tab" aria-selected={matTab === key} className={matTab === key ? 'active' : undefined} onClick={() => setMatTab(key)}>{label}</button>)}</div>
          {matTab === 'owned' ? <><div className="fco-hint"><p>Tỷ lệ thành công sẽ cao hơn khi sử dụng cầu thủ có chỉ số cao.</p><strong>{materials.length}/5</strong></div>
          <div className="fco-table" role="table">
            <div className="fco-head" role="row"><span role="columnheader">Tăng</span>{([
              ['position', 'Vị trí'], ['name', 'Tên cầu thủ'], ['ovr', 'OVR'], ['level', 'Thẻ'], ['price', 'Giá'],
            ] as const).map(([key, label]) => <span key={key} className="fco-col" role="columnheader" aria-sort={matSort === `${key}-asc` ? 'ascending' : matSort === `${key}-desc` ? 'descending' : 'none'}><button className={`fco-col-btn ${matSort.startsWith(key) ? 'on' : ''}`} data-sort={key} aria-label={`Sắp xếp ${label} ${matSort === `${key}-asc` ? 'giảm dần' : 'tăng dần'}`} onClick={() => setMatSort(current => current === `${key}-asc` ? `${key}-desc` : `${key}-asc`)}>{label}<ChevronDown size={12}/></button></span>)}<span role="columnheader"/></div>
            <div className="fco-body" role="rowgroup" aria-label="Chọn cầu thủ làm phôi nâng cấp" tabIndex={0} key={`${matSort}-${targetId}`}><Progressive items={save.cards.filter(c => c.uid !== targetId && !save.squad?.includes(c.uid)).sort((a, b) => { const [key, dir] = matSort.split('-'); const comparison = key === 'name' ? viCollator.compare(getPlayer(a).name, getPlayer(b).name) : key === 'position' ? getPlayer(a).pos.localeCompare(getPlayer(b).pos, 'en') : key === 'price' ? compareMarketPrices(a, b, dir === 'desc') : key === 'level' ? a.level - b.level : ovr(a) - ovr(b); return (key === 'price' || dir === 'asc' ? 1 : -1) * comparison || ovr(b) - ovr(a) || b.level - a.level; }).map(c => { const p = getPlayer(c); const picked = materialIds.includes(c.uid); const full = !picked && (materialIds.length >= 5 || info.energy >= 100); const locked = isLocked(save, c.uid); const boost = target ? upgradeInfo(target, [c]).energy : 0; return <button key={c.uid} role="row" className={`fco-line ${picked ? 'picked' : ''}`} disabled={!target || full || locked} title={locked ? 'Thẻ đang khóa, không dùng làm nguyên liệu' : undefined} onMouseEnter={() => setHoveredMaterialId(!picked && !full ? c.uid : '')} onMouseLeave={() => setHoveredMaterialId('')} onFocus={() => setHoveredMaterialId(!picked && !full ? c.uid : '')} onBlur={() => setHoveredMaterialId('')} onClick={() => toggleMaterial(c.uid)}>
              <span className="fco-boost" aria-label={`Tăng ${boost}% năng lượng`} title={`${boost}% năng lượng · ${Number((boost / 20).toFixed(3))} vạch`}>{[1, 2, 3, 4, 5].map(n => <i key={n} style={{ '--energy-fill': `${Math.min(100, Math.max(0, boost - (n - 1) * 20) * 5)}%` } as CSSProperties} className={boost >= n * 20 ? 'on' : boost > (n - 1) * 20 ? 'part' : ''}/>)}</span>
              <span className={`fco-pos pos-${posGroup(p.pos)}`}>{p.pos}</span>
              <span className="fco-name"><span className={`fco-miniface${faceOf(p).portrait ? ' is-portrait' : ''}`} aria-hidden="true"><img src={faceOf(p).src} alt="" loading="lazy" onError={e => { if (!e.currentTarget.src.endsWith('/assets/silhouette.svg')) e.currentTarget.src = asset('/assets/silhouette.svg'); }}/></span><b>{p.name}</b></span>
              <span className="fco-ovr" style={OVR_WHITE}>{ovr(c)}</span>
              <span><img className="fco-badge" src={levelBadge(c.level)} alt={`+${c.level}`}/></span>
              <span className="fco-cost">{shortPrice(marketQuote(c).price)}</span>
              <span className="fco-check">{picked && <Check size={18}/>}</span>
            </button>; })}/>{save.cards.length <= 1 ? <p className="fine-print">Kho chưa có thẻ nào để làm nguyên liệu.</p> : null}</div>
          </div>
          <div className="fco-actions"><button className="fco-ghost" onClick={() => setMaterialIds([])} disabled={!materials.length}><X size={15}/>Bỏ chọn</button>{(() => { // Bảo vệ nâng cấp: nút ở thanh dưới, ngay bên trái Chọn tự động (người dùng 2026-12-21; trước là một dòng ở cột trái).
            const guard = target && protectionApplies(target) ? activeProtection(save, target, info.energy) : null, guardCost = target && guard ? protectionCost(target, guard) : null;
            return <button className={`fco-ghost fco-protect${guard ? ' is-on' : ''}`} onClick={() => setProtectOpen(true)} disabled={guard === null} title={guard === null ? `Áp dụng cho thẻ từ +${PROTECT_MIN_LEVEL}` : guardShort ? 'Thẻ đặc biệt cần ít nhất 2 vạch năng lượng mới được bảo vệ' : 'Chọn mức bảo vệ khi thất bại'}><ShieldPlus size={15}/>{guardShort ? 'Bảo vệ: cần 2 vạch' : guard ? `Bảo vệ ${guard}%${guardCost ? ` · ${shortPrice(guardCost)}` : ''}` : 'Bảo vệ nâng cấp'}</button>;
          })()}<button className="fco-ghost" onClick={autoPick} disabled={!target || target.level >= MAX_LEVEL} title="Chọn tối đa 5 phôi đủ 5 vạch với tổng giá thấp nhất"><Sparkles size={15}/>Chọn tự động</button><button className="fco-go" onClick={() => { if (!target) return; setTargetOpen(false); setConfirm({ target, materials }); }} disabled={!target || !materials.length || target.level >= MAX_LEVEL || info.chance <= 0} title={needBar ? 'Thẻ riêng cần ít nhất 1 vạch năng lượng mới đập được. Hãy thêm phôi hoặc chọn phôi OVR cao hơn.' : materials.length && info.chance <= 0 ? 'Phôi quá thấp so với thẻ chính nên tỷ lệ thành công là 0%. Hãy thêm phôi OVR cao hơn.' : undefined}>{target?.level === MAX_LEVEL ? 'Đã đạt cấp tối đa' : needBar ? 'Cần ít nhất 1 vạch' : materials.length && info.chance <= 0 ? 'Phôi quá thấp' : 'Tiếp theo'}<ArrowRight size={18}/></button></div></>
          : <UpgradeMarket mode={matTab} target={target} free={UNLIMITED_COINS} balance={save.balance} onBuy={offer => requestTrade({ kind: 'buy', card: { uid: `market-${offer.playerId}-${offer.level}`, playerId: offer.playerId, level: offer.level, received: 0 } }, true)} onBulkBuy={bulkBuy} levelBadge={levelBadge} maxCount={buyLimit(cardRoom, 0, true)}/>}
        </div>
      </section>}
      {(view === 'collection' || view === 'lineup') && <nav className="squad-tabs" aria-label="Quản lý đội"><button type="button" className={view === 'collection' ? 'active' : undefined} aria-current={view === 'collection' ? 'page' : undefined} onClick={() => switchView('collection')}>Đăng ký cầu thủ</button><button type="button" className={view === 'lineup' ? 'active' : undefined} aria-current={view === 'lineup' ? 'page' : undefined} onClick={() => switchView('lineup')}>Đội hình</button><button type="button" onClick={() => notify('Chiến thuật đội sắp ra mắt.')}>Chiến thuật đội</button><button type="button" onClick={() => notify('Vai trò cầu thủ sắp ra mắt.')}>Vai trò cầu thủ</button><button type="button" onClick={() => notify('Team color sắp ra mắt.')}>Team color</button></nav>}
      {view === 'collection' && <SquadManager save={lineupSave} onAdd={addSquad} onRemove={removeSquad} onReserve={reserveSquad} onSelectSet={selectSquadSet} onSwap={swapSquad} onDetail={setDetail} onDelete={deleteCard} onSell={card => requestTrade({ kind: 'sell', card })} onUpgrade={upgradeCard} onLock={lockCard} onLineup={() => switchView('lineup')} onBulkSell={() => setSellOpen({ tab: 'bulk' })} levelBadge={levelBadge} seasonShort={seasonShort}/>}
          {view === 'lineup' && <LineupBoard save={lineupSave} onGear={ALBUM_ENABLED || ALBUM_PREVIEW ? () => { setAlbumStart('gear'); switchView('album'); } : undefined} coachName={coachName} onUpdate={updateLineup} onDetail={setDetail} onUpgrade={upgradeCard} onLock={lockCard} onManage={() => switchView('collection')} levelBadge={levelBadge} seasonShort={seasonShort} renderPitchCard={save.pitchCards ? (card, bonus) => <PlayerCard card={card} compact bonus={bonus}/> : undefined}/>}
      {view === 'shop' && <PackShop save={save} packs={shopPacks} free={UNLIMITED_COINS} onBuy={(pack, count) => purchasePacks(pack, count)} onBuyMembership={purchaseMembership} onBuyStp={purchaseStp} stpBought={stpBought} online={online} onOpenNow={buyAndOpen} onPreview={(pack, count) => setPackPreview({ pack, count })} onInventory={() => switchView('inventory')} renderArt={pack => <PackArt pack={pack}/>}/>}
      {view === 'inventory' && <Inventory save={save} room={cardRoom} packs={packs} onUse={pack => prepareOpening(pack)} onShop={() => switchView('shop')} onUseSelected={selection => { const lead = (cardRoom < 1 ? selection.find(p => p.voucher) : selection.find(p => !p.voucher)) ?? selection[0]; if (lead) prepareOpening(lead, selection); }} onClose={() => switchView('packs')} renderArt={pack => <PackArt pack={pack}/>} testMode={UNLIMITED_COINS} onReceiveTest={receiveTestPacks}/>}
      {view === 'market' && <TransferMarket favorites={save.favorites} onFavorite={toggleFavorite} loadBook={serverMode ? fetchMarketBook : undefined} loadMine={serverMode ? fetchMyOrders : undefined} ordersNotice={online && !serverMode ? (invMode === 'loading' ? INVENTORY_LOADING : 'Kho thẻ đang chạy trên máy bạn vì bản game khác dữ liệu trên máy chủ, nên chợ giữa người chơi tạm dừng. Hãy tải lại trang; nếu vẫn vậy, chờ admin đồng bộ dữ liệu.') : undefined} onCancelOrder={cancelMarketOrder} onRefreshClaims={() => claimMarketRef.current()} pending={serverMode ? marketPending : undefined} onTake={takeMarket} loadTakeQuote={serverMode ? fetchMarketTakeQuote : undefined} onRelist={() => setSellOpen({ tab: 'bulk' })} loadTopViewed={online ? fetchTopViewed : undefined} save={save} free={UNLIMITED_COINS} onTrade={requestTrade} onHistory={() => { setHistoryType('market'); switchView('history'); }} onOpenPacks={() => switchView('inventory')} renderCard={card => <PlayerCard card={card}/>} levelBadge={levelBadge} onDetail={card => save.cards.some(c => c.uid === card.uid) ? setDetail(card) : setPreviewCard(card)}/>}
      {view === 'locker' && <LockerRoom effect={paidTier(accountTier) && avatarEffectClass(nameEffect) ? nameEffect ?? undefined : undefined} save={save} onUpdate={updateLineup} onExit={() => switchView('packs')} onManage={() => switchView('collection')} seasonShort={seasonShort} minifaceOf={p => save.minifaces?.[personKey(p)] ?? null} onMiniface={(p, value) => chooseMiniface(personKey(p), value)}/>}
      {view === 'missions' && <section className="workspace missions-page" aria-label="Trung tâm nhiệm vụ"><StpMissions key={missionsTab} initialTab={missionsTab} localUpgrade={online && invMode === 'local'} state={missions} grind={grind} onClaimGrind={claimGrindMission} error={missionsError} stp={save.stp ?? 0} onClaim={claimMission} onClose={() => switchView('packs')}/></section>}
      {view === 'plus8' && <Plus8Page loadRound={online ? fetchRankRound : undefined} load={online ? fetchPlus8Board : undefined} loadHistory={online ? fetchPlus8History : undefined} online={online} onUpgrade={() => switchView('upgrade')}/>}
      {view === 'ranks' && <RanksPage load={fetchLeaderboard} loadRanked={fetchRanked} loadRound={online ? fetchRankRound : undefined} online={online} levelBadge={levelBadge} viewLineup={viewLineup}/>}
          {view === 'upgrade-ranks' && <UpgradeRanksPage load={fetchLeaderboard} loadSpecial={fetchCustomLeaderboard} online={online} levelBadge={levelBadge} viewLineup={viewLineup}/>}
      {view === 'ranked' && <RankedPage key={rankedBoard} board={rankedBoard} onBoard={setRankedBoard} draftKey={`${storageKey}:weekly`} save={lineupSave} online={online} load={fetchRanked} play={playRanked} finish={async () => { const r = await finishRanked(rankedBoard); if (r.tierReward?.length) void refreshWallet(); return r; }} abandon={() => abandonRanked(rankedBoard)} onLineup={() => switchView('lineup')} onMatchChange={setRankedMatchActive} viewLineup={viewLineup} levelBadge={levelBadge} wheel={{ load: fetchGlxhWheel, spin: spinGlxhWheelTurn, history: fetchGlxhWheelHistory }}/>}
      {view === 'penalty' && <PenaltyPage online={online} reduced={!!save.reduced} onStart={penaltyStart} onKick={penaltyKick} onKeepStart={penaltyKeepStart} onSave={penaltySave} onPvp={pvpAllowed ? () => switchView('pvp') : undefined}/>}
      {view === 'pvp' && <PenaltyPvp online={online} reduced={!!save.reduced} onBack={() => switchView('penalty')} onRefresh={refreshWallet}/>}
      {EVENT_BILAC_ENABLED && view === 'bilac' && <BilacPage fc={save.fc ?? 0} bilac={bilac} loadConfig={fetchBilacConfig} loadJackpot={fetchJackpot} loadRace={fetchBilacRace} onPlay={playBilacTurns} onClaim={claimBilacMilestone} onShop={buyBilacShopItem} onRefresh={refreshWallet}/>}
      {EVENT_VQTG_ENABLED && view === 'vqtg' && <VqtgPage fc={save.fc ?? 0} vqtg={vqtg} loadConfig={fetchVqtgConfig} loadTop={fetchVqtgTop} loadJackpot={fetchJackpot} onPlay={playVqtgTurns} onClaim={claimVqtgMilestone} onRefresh={refreshWallet} onHistory={() => { setHistoryType('event'); switchView('history'); }}/>}
      {EVENT_CTP_ENABLED && view === 'ctp' && <CtpPage preview={!EVENT_CTP_ENABLED} fc={save.fc ?? 0} ctp={ctp} loadJackpot={fetchJackpot} onPlay={playCtpTurns} onMission={ctpMission} onRefresh={refreshWallet} loadConfig={fetchCtpConfig} onClaim={claimCtpMilestone} loadPending={fetchCtpPending} onPick={pickCtpTurn} onDraft={draftCtp} renderCard={card => <PlayerCard card={card} compact/>} loadTop={fetchCtpTop}/>}
      {(ALBUM_ENABLED || ALBUM_PREVIEW) && view === 'album' && <AlbumPage preview={!ALBUM_ENABLED} tfc={save.tfc ?? 0} run={runTcss} notify={notify} onExchange={() => setTfcOpen(true)} save={save} gear={gear} onGear={setGear} start={albumStart}/>}
      {EVENT_MYCARD_ENABLED && view === 'mycard' && <MyCardPage name={coachName ?? 'HLV'} load={fetchMycard}/>}
      {(STAT_DUEL_ENABLED || import.meta.env.DEV) && view === 'stat-duel' && <StatDuelPage server={online ? duelServer : undefined} renderCard={card => <PlayerCard card={card}/>} onExit={() => switchView('packs')}/>}
      {(EVENT_TCDC_ENABLED || EVENT_TCDC_PREVIEW) && view === 'tcdc' && <TcdcPage preview={!EVENT_TCDC_ENABLED} name={coachName ?? 'HLV'} fc={save.fc ?? 0} run={runTcss} renderCard={card => <PlayerCard card={card}/>} onExit={() => switchView('packs')}/>}
      {(EVENT_TCSS_ENABLED || EVENT_TCSS_PREVIEW) && view === 'tcss' && <TcssPage preview={!EVENT_TCSS_ENABLED} name={coachName ?? 'HLV'} fc={save.fc ?? 0} run={runTcss} renderCard={card => <PlayerCard card={card}/>} onExit={() => switchView('packs')}/>}
      {(EVENT_GOAT_ENABLED || EVENT_GOAT_PREVIEW) && view === 'goat' && <GoatPage preview={!EVENT_GOAT_ENABLED} name={coachName ?? 'HLV'} fc={save.fc ?? 0} bp={save.balance} loadConfig={fetchGoatConfig} loadHistory={fetchGoatHistory} onSpin={spinGoatTurn} onExit={() => switchView('packs')}/>}
      {(EVENT_DCSS_ENABLED || EVENT_DCSS_PREVIEW) && view === 'dcss' && <DcssPage preview={!EVENT_DCSS_ENABLED} name={coachName ?? 'HLV'} fc={save.fc ?? 0} onRefresh={refreshWallet} loadConfig={fetchDcssConfig} loadTop={fetchDcssTop} onPlay={playDcssTurns} onDraw={drawDcss} onPick={pickDcss} onQuick={quickDcss} onWheelClaim={claimDcssWheelGoal} onWheelSpin={spinDcss} onChoose={chooseDcssSet} onDraft={draftDcss} onMilestone={milestoneDcss} loadJackpot={fetchJackpot} loadHistory={fetchDcssHistory} renderCard={card => <PlayerCard card={card}/>} onExit={() => switchView('packs')}/>}
      {EVENT_NCSS_ENABLED && view === 'event' && <EventPage save={save} free={UNLIMITED_COINS} onPlay={playEventTurns} onClaim={claimEventGift} onMission={claimEventMission} serverJackpot={online ? fetchJackpot : undefined}/>}
      {view === 'history' && <section className="workspace history-workspace"><div className="page-heading"><div><h1>Dấu ấn hành trình</h1><p>Lưu tối đa 200 hoạt động gần nhất trên trình duyệt này.</p></div><select aria-label="Lọc loại lịch sử" value={historyType} onChange={e => setHistoryType(e.target.value)}><option value="">Tất cả hoạt động</option><option value="pack">Mở gói</option><option value="upgrade">Nâng cấp</option><option value="gift">Điểm danh</option><option value="market">Chuyển nhượng</option><option value="shop">Mua gói</option><option value="event">Sự kiện</option></select></div>{save.history.filter(e => !historyType || e.type === historyType).length ? <ViewportPages className="history-list" itemHeight={92} resetKey={historyType}>{save.history.filter(e => !historyType || e.type === historyType).map(e => <article className="history-item" key={e.id}><div className={`history-icon ${e.success === false ? 'failure' : ''}`}>{e.type === 'pack' ? <PackageOpen size={21}/> : e.type === 'gift' ? <Gift size={21}/> : e.type === 'market' ? <ArrowLeftRight size={21}/> : e.type === 'shop' ? <ShoppingBag size={21}/> : e.type === 'event' ? <Sparkles size={21}/> : <Zap size={21}/>}</div><div><h2>{e.title}</h2><p>{historyDetail(e)}</p></div><time>{historyTime.format(e.time)}</time></article>)}</ViewportPages> : <div className="empty-state"><History size={38}/><h2>Trang sử đang chờ bạn</h2><p>Mở gói, nâng cấp hoặc nhận quà điểm danh để bắt đầu.</p><button className="primary-button" onClick={() => switchView('inventory')}>Kho vật phẩm<ArrowRight size={16}/></button></div>}</section>}
    </main>
      {(() => { // Thanh menu dưới kiểu FC Online, luôn hiện ở mọi màn (điều hướng chính của game): mục chữ ngăn bằng vạch mảnh, chấm xanh = có thứ mới; biểu tượng bên phải.
        const hasPacks = packTotal > 0, missionsReady = claimableMissions(missions) + claimableGrind(grind);
        // Nút "Sự kiện" (người dùng 2026-12-09): có từ 2 sự kiện trở lên thì mở bảng banner để chọn (EventMenu); chỉ 1 thì vào thẳng.
        const eventItem = eventChoices.length ? [{ label: 'Sự kiện', view: (eventChoices.some(ev => ev.id === view) ? view : eventChoices[0].id) as View,
          hint: eventChoices.length > 1 ? `Chọn sự kiện · ${eventChoices.map(ev => ev.name).join(', ')}` : eventChoices[0].name + (eventChoices[0].preview ? ' · đang dựng (bản chạy thử)' : ''),
          onClick: () => { if (eventChoices.length > 1) setEventMenuOpen(true); else switchView(eventChoices[0].id); } }] : [];
        const marketTodo = serverMode && (marketPending.cards > 0 || marketPending.sells > 0);
        const items: { label: string; view?: View; hint?: string; dot?: boolean; onClick: () => void }[] = [
          { label: 'Đăng kí cầu thủ', view: 'collection', onClick: () => switchView('collection') },
          // Trung tâm nhiệm vụ Star Point (trước gắn ở Shop): chấm xanh = có phần thưởng chờ nhận.
          { label: 'Trung tâm nhiệm vụ', view: 'missions' as View, hint: missionsReady ? `Trung tâm nhiệm vụ · ${missionsReady} phần thưởng chờ nhận` : 'Nhiệm vụ ngày, tuần và Star Point', dot: missionsReady > 0, onClick: () => openMissions('day') },
          { label: 'Phòng thay đồ', view: 'locker', hint: 'Trang phục, số áo và ảnh cầu thủ', onClick: () => switchView('locker') },
          // Chấm xanh = có giao dịch chờ nhận ở Lịch sử chuyển nhượng: thẻ mua được / BP bán được (người dùng 2026-12-09: "khi có giao dịch thì TTCN sẽ có chấm xanh").
          { label: 'TTCN', view: 'market', hint: marketTodo ? `Thị trường chuyển nhượng · ${[marketPending.cards ? `${marketPending.cards} thẻ chờ nhận` : '', marketPending.sells ? `${marketPending.sells} lần bán chờ nhận BP` : ''].filter(Boolean).join(', ')}` : 'Thị trường chuyển nhượng', dot: marketTodo, onClick: () => switchView('market') },
          { label: 'Vật phẩm', view: 'inventory', hint: hasPacks ? 'Có gói chưa mở' : undefined, dot: packTotal > seen.packs, onClick: () => switchView('inventory') },
          { label: 'Shop', view: 'shop', onClick: () => switchView('shop') },
          ...(EVENT_NCSS_ENABLED ? [{ label: 'Sự kiện', view: 'event' as View, hint: 'Nâng Cấp Siêu Sao', onClick: () => switchView('event') }] : []),
          // Bi Lắc (2026-12-11): không còn nút riêng — nằm trong eventItem (bảng chọn sự kiện), tránh hai nút "Sự kiện".
          ...(EVENT_VQTG_ENABLED ? [{ label: 'Sự kiện', view: 'vqtg' as View, hint: 'Vòng Quanh Thế Giới', onClick: () => switchView('vqtg') }] : []),
          // Bi Lắc + Tạo thẻ + G.O.A.T (trước đó Đường chuyền siêu sao): chung một nút "Sự kiện", chọn trong bảng banner (eventChoices / EventMenu).
          ...eventItem,
          // Cờ tỷ phú: chỉ hiện khi EVENT_CTP_ENABLED (2026-12-03 ẩn hẳn, kể cả nút xem trước của admin).
          ...(EVENT_CTP_ENABLED ? [{ label: EVENT_CTP_ENABLED ? 'Sự kiện' : 'Cờ tỷ phú', view: 'ctp' as View, hint: EVENT_CTP_ENABLED ? 'Cờ tỷ phú' : 'Cờ tỷ phú · xem trước (chỉ admin)', onClick: () => switchView('ctp') }] : []),
        ];
        return <nav className={`app-dock dock-fx${paidTier(accountTier) && avatarEffectClass(nameEffect) ? ` fx-bar fx-${nameEffect}` : ''}`} aria-label="Menu nhanh"><NavDragon reverse offset={11}/>
          <div className="app-dock-items">{items.map(item => <button key={item.label} className={item.view === view ? 'active' : undefined} aria-current={item.view === view ? 'page' : undefined} onClick={item.onClick} title={item.hint} aria-label={item.hint ? `${item.label} · ${item.hint}` : undefined}>{item.dot && <i className="app-dock-dot" aria-hidden="true"/>}{item.label}</button>)}</div>
          <div className="app-dock-icons">
            <button className={view === 'packs' ? 'active' : undefined} aria-current={view === 'packs' ? 'page' : undefined} onClick={() => switchView('packs')} aria-label="Trang chủ" title="Trang chủ"><House size={22}/></button>
            <button className="dock-zalo" onClick={() => window.open(ZALO_GROUP, '_blank', 'noopener,noreferrer')} aria-label="Nhóm Zalo cộng đồng" title="Tham gia nhóm Zalo"><ZaloIcon/></button>
            <button className={view === 'history' ? 'active' : undefined} onClick={() => switchView('history')} aria-label={`Lịch sử${unseenCount ? ` · ${unseenCount} hoạt động mới` : ''}`} title="Lịch sử"><Bell size={22}/>{unseenCount > 0 && <b>{unseenCount > 99 ? '99+' : unseenCount}</b>}</button>
            <button className="dock-optional" onClick={() => setSettings(true)} aria-label="Cài đặt" title="Cài đặt"><Settings2 size={22}/></button>
          </div>
        </nav>;
      })()}
    <AnimatePresence>{toast && <motion.div className="toast" role="status" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}><Info size={18}/><span>{toast}</span><button className="icon-button" aria-label="Đóng thông báo" onClick={() => setToast('')}><X size={15}/></button></motion.div>}</AnimatePresence>
    <AnimatePresence>
      {buyOrder && <BuyOrderDialog key={`${buyOrder.playerId}-${buyOrder.level}`} card={buyOrder} balance={!serverMode && UNLIMITED_COINS ? Number.MAX_SAFE_INTEGER : save.balance} renderCard={card => <PlayerCard card={card}/>} levelBadge={levelBadge} seasonShort={seasonShort} loadDepth={serverMode ? fetchMarketDepth : localDepth} limit={buyLimit(cardRoom, marketPending.cards, !serverMode || !!buyOrder.direct)} onPlace={serverMode ? (c, price, count) => placeBuyOrders(c, price, count, !!buyOrder.direct) : localPlace} onBuyNow={serverMode ? (c, count, max) => bulkBuyOnServer(c, count, max, !!buyOrder.direct) : localBuy} onClose={() => setBuyOrder(null)}/>}
      {eventMenuOpen && eventChoices.length > 1 && <EventMenu events={eventChoices} onClose={() => setEventMenuOpen(false)}/>}
      {sellOpen && <SellDialog key={`${sellOpen.tab}-${sellOpen.uid ?? ''}`} loadDepth={serverMode ? fetchMarketDepth : undefined} loadQuotes={serverMode ? fetchMarketQuotes : undefined} save={save} initial={sellOpen} free={UNLIMITED_COINS} renderCard={card => <PlayerCard card={card}/>} levelBadge={levelBadge} seasonShort={seasonShort} onSell={sellFromDialog} onClose={() => setSellOpen(null)}/>}
      {packPreview && <Modal key="pack-preview" className="pack-preview-modal" label={`Xem trước ${packPreview.pack.name}`} onClose={() => { if (!previewCard) setPackPreview(null); }}><PackPreview online={online} onPlayer={setPreviewCard} pack={packPreview.pack} count={packPreview.count} free={UNLIMITED_COINS} balance={save.fc ?? 0} onClose={() => setPackPreview(null)} onBuy={() => { const target = packPreview; void purchasePacks(target.pack, target.count).then(ok => { if (ok) setPackPreview(null); }); }} onOpenNow={() => { setPackPreview(null); void buyAndOpen(packPreview.pack, packPreview.count); }}/></Modal>}
      {previewCard && <Modal key="preview-player" className={detailModalClass(previewCard)} label="Thông tin cầu thủ" onClose={() => setPreviewCard(null)}><PlayerDetail favorites={save.favorites} onFavorite={toggleFavorite} compareCards={save.cards} bonusOf={c => colorBonuses.get(c.uid) ?? 0} lineupName={LINEUP_NAMES[getLineups(save).active]} card={previewCard} maxLevel={MAX_LEVEL} levelBadge={levelBadge} renderCard={card => <PlayerCard card={card} compact/>} onClose={() => setPreviewCard(null)}/></Modal>}
      {profileOpen && <Modal label="Thông tin HLV" onClose={() => setProfileOpen(false)}><ProfileCard save={save} accountId={coachName} accountEmail={accountEmail} club={clubLogo} onClub={online ? chooseClub : undefined} joined={joined} tier={accountTier} effect={nameEffect} onEffect={chooseEffect} loadRename={online ? fetchRenameInfo : undefined} onRename={online ? renameCoachName : undefined} cursorOn={fxCursor} onCursor={toggleFxCursor} onClose={() => setProfileOpen(false)} onSettings={() => { setProfileOpen(false); setSettings(true); }} onSave={profile => { commit({ ...latest.current, profile: { ...profile, ...latest.current.profile } }); }}/></Modal>}
      {tfcOpen && <Modal label="Đổi FC sang TFC" className="tfc-modal" onClose={() => setTfcOpen(false)}><TfcExchange fc={save.fc ?? 0} tfc={save.tfc ?? 0} onExchange={exchange} onClose={() => setTfcOpen(false)}/></Modal>}
      {seasonGuideOpen && <Modal label="Ý nghĩa các mùa thẻ" className="sg-modal" onClose={() => setSeasonGuideOpen(false)}><div className="modal-heading"><h2>Ý nghĩa các mùa thẻ</h2><button className="icon-button" aria-label="Đóng" onClick={() => setSeasonGuideOpen(false)}><X/></button></div><SeasonGuide/></Modal>}
      {updateNotesOpen && <Modal label="Thông tin cập nhật" className="un-modal" onClose={() => setUpdateNotesOpen(false)}><div className="modal-heading"><h2>Thông tin cập nhật</h2><button className="icon-button" aria-label="Đóng" onClick={() => setUpdateNotesOpen(false)}><X/></button></div><UpdateNotes notes={UPDATE_NOTES}/></Modal>}
      {feedbackOpen && <Modal label="Góp ý" className="fb-modal" onClose={() => setFeedbackOpen(false)}><div className="modal-heading"><h2>Góp ý cho TFC VIP</h2><button className="icon-button" aria-label="Đóng" onClick={() => setFeedbackOpen(false)}><X/></button></div><FeedbackPanel names={anniv?.enabled ? { state: anniv, load: fetchAnniv, send: sendAnniv, onState: setAnniv } : undefined} load={fetchFeedback} send={(kind, body) => sendFeedback(kind, body, view)}/></Modal>}
      {annivOpen && anniv && <Modal label="Mùa kỷ niệm TFC VIP" className="av-modal" onClose={() => setAnnivOpen(false)}><div className="modal-heading"><h2>Mùa kỷ niệm TFC VIP</h2><button className="icon-button" aria-label="Đóng" onClick={() => setAnnivOpen(false)}><X/></button></div><AnnivPicks state={anniv} load={fetchAnniv} send={sendAnniv} onState={setAnniv}/></Modal>}
      {topupOpen && topupRace && <Modal label="Top Đặc Huấn" className="tr-modal" onClose={() => setTopupOpen(false)}><TopupRaceBoard race={topupRace} loadStage={fetchTopupRace} onClose={() => setTopupOpen(false)}/></Modal>}
      {settings && <Modal key="settings" className="settings-drawer" still={!!save.reduced} label="Cài đặt trò chơi" onClose={() => setSettings(false)}><SettingsPanel flags={save} audioEnabled={AUDIO_ENABLED} onSetting={updateSetting} onOpenMode={setOpenMode} musicOn={musicOn} setMusicOn={setMusicOn} themeMusic={themeMusic} setThemeMusic={setThemeMusic} musicType={musicType} onMusicType={changeMusicType} coachName={coachName} syncStatus={syncStatus} signingOut={signingOut} onLogout={onLogout} onDeleteAccount={onDeleteAccount ? () => { setSettings(false); onDeleteAccount(); } : undefined} onAdmin={isAdmin ? () => { setSettings(false); openAdminPage(); } : undefined} onPackAdmin={import.meta.env.DEV ? () => { setSettings(false); setAdminOpen(true); } : undefined} onHelp={() => { setSettings(false); setHelp(true); }} onTerms={() => { setSettings(false); setTerms(true); }} onClose={() => setSettings(false)}/></Modal>}
      {import.meta.env.DEV && PackAdmin && adminOpen && <Suspense fallback={null}><PackAdmin renderArt={pack => <PackArt pack={pack}/>} onClose={() => { setAdminOpen(false); history.replaceState(null, '', location.pathname + location.search); }}/></Suspense>}
      {/* Người dùng 2026-12-15: thất bại mà được giữ cấp (Bảo vệ nâng cấp, hoặc Khôi phục cấp thẻ giữ +y) thì màn đập hiện thẻ rớt về (cấp được giữ − 1) rồi lên lại cấp được giữ (vd +8 → +9 xịt: +7 rồi về +8), thay cho cấp rớt thật; kết quả / lịch sử trên máy chủ không đổi. */}
      {confirm && <UpgradeConfirm onMusicActiveChange={setUpgradeMusicActive} target={confirm.target} materials={confirm.materials} energy={upgradeInfo(confirm.target, confirm.materials).energy} restore={restoreApplies(confirm.target) ? evaluateRestore(confirm.target, confirm.materials) : null} protection={protectionApplies(confirm.target) ? (energy => { const pct = activeProtection(save, confirm.target, energy); return { pct, cost: protectionCost(confirm.target, pct), blocked: !pct && (save.protection?.pct ?? 0) > 0 }; })(upgradeInfo(confirm.target, confirm.materials).energy) : null} reduced={save.reduced} light={!!save.lightUpgrade} renderCard={(card, compact) => <PlayerCard card={card} compact={compact}/>} seasonShort={seasonShort} onBack={closeConfirm} onReveal={success => playSound(success ? 'success' : 'fail', latest.current.sound)} levelBadge={levelBadge} onConfirm={async () => { const result = await enhance(true); if (!result) { setConfirm(null); return null; } const recovered = !result.success && (!!result.shielded || result.restoredLevel !== null); return { success: result.success, card: result.result, before: confirm.target.level, restored: recovered, dropped: recovered ? Math.max(1, result.result.level - 1) : result.droppedLevel ?? undefined }; }}/>}
      {protectOpen && target && protectionApplies(target) && <Modal className="bp-protect-modal" label="Bảo vệ nâng cấp" onClose={() => setProtectOpen(false)}><UpgradeProtection renderCard={card => <PlayerCard card={card}/>} card={target} pct={save.protection?.pct ?? 0} fixed={save.protection?.fixed ?? false} balance={save.balance} free={UNLIMITED_COINS} onChange={(pct, fixed) => { try { commit(setProtection(latest.current, pct, fixed)); } catch (e) { notify((e as Error).message); } }} onClose={() => setProtectOpen(false)}/></Modal>}
      {dailyOpen && <Modal className="daily-modal" label="Quà mỗi ngày" onClose={() => setDailyOpen(false)}>
        <div className="modal-heading"><div><h2>Quà mỗi ngày</h2><p>Điểm danh mỗi ngày (giờ Việt Nam) để nhận quà bên dưới.</p></div><button className="icon-button" aria-label="Đóng" onClick={() => setDailyOpen(false)}><X/></button></div>
        <div className="daily-gift"><span className="daily-fc-card"><img src={asset('/assets/event/fc-card.webp')} alt=""/><b>{money(DAILY_FC)}</b></span><strong>{money(DAILY_FC)} FC mỗi ngày</strong></div>
        <div className="checkin" aria-label="Điểm danh 7 ngày">
          <p className="checkin-title">Điểm danh 7 ngày <small>Bỏ lỡ một ngày hoặc đủ 7 ngày thì quay lại ngày 1.</small></p>
          <ol className="checkin-days">{CHECKIN_REWARDS.map((reward, i) => {
            const day = i + 1, done = (checkin?.done ?? 0) >= day, today = !!checkin && !checkin.claimedToday && checkin.day === day;
            return <li key={day} className={`${done ? 'is-done' : ''} ${today ? 'is-today' : ''}`} aria-label={`Ngày ${day}: ${giftRewardText(reward)}${done ? ', đã nhận' : today ? ', nhận hôm nay' : ''}`}>
              <small>Ngày {day}</small>{'fc' in reward ? <b className="checkin-fc">{money(reward.fc)}<span>FC</span></b> : 'pack' in reward ? <span className="checkin-pack">{findPack(reward.pack)?.back && <PackImage pack={findPack(reward.pack)!}/>}<em>{findPack(reward.pack)?.name ?? reward.pack}</em></span> : null}
              {done && <i className="checkin-check" aria-hidden="true"><Check size={14}/></i>}</li>;
          })}</ol>
        </div>
        <button className="primary-button daily-claim" disabled={dailyClaimed} onClick={() => { claimDailyGift(); setDailyOpen(false); }}>{dailyClaimed ? 'Đã nhận hôm nay · Quay lại vào ngày mai' : 'Nhận'}</button>
        <form className="gift-code" onSubmit={e => { e.preventDefault(); void redeemGift(); }}>
          <label htmlFor="gift-code-input">Gift code</label>
          <div className="gift-code-row"><input id="gift-code-input" value={giftInput} onChange={e => { setGiftInput(e.target.value); setGiftMessage(null); }} placeholder="Nhập gift code" maxLength={40} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-describedby={giftMessage ? 'gift-code-message' : undefined}/><button type="submit" className="secondary-button" disabled={giftBusy || !giftInput.trim()}>{giftBusy ? 'Đang kiểm tra…' : 'Đổi'}</button></div>
          {giftMessage && <p id="gift-code-message" className={`gift-code-message ${giftMessage.ok ? 'is-ok' : 'is-error'}`} role={giftMessage.ok ? 'status' : 'alert'}>{giftMessage.text}</p>}
        </form>
      </Modal>}
      {terms && <Modal label="Điều khoản dịch vụ" onClose={() => setTerms(false)}><div className="modal-heading"><h2>Điều khoản dịch vụ</h2><button className="icon-button" aria-label="Đóng điều khoản" onClick={() => setTerms(false)}><X/></button></div><TermsContent/></Modal>}
      {help && <Modal label="Hướng dẫn và thông tin" onClose={() => setHelp(false)}><div className="modal-heading"><h2>Chơi theo cách của bạn</h2><button className="icon-button" aria-label="Đóng hướng dẫn" onClick={() => setHelp(false)}><X/></button></div><div className="help-content"><h3>Mở gói cầu thủ</h3><p>Bắt đầu với 15.000.000 BP và 2 thẻ tặng sẵn; Kho vật phẩm trống. Mua gói trong Shop (hoặc nhận gói từ sự kiện), rồi vào Kho vật phẩm, nhấn Dùng trên gói muốn mở, nhấn Mở 1 vật phẩm hoặc mở tất cả số còn lại, tối đa 10 thẻ mỗi lượt. Mở bao nhiêu trừ bấy nhiêu gói. Mỗi gói (ALL) ra 1 thẻ +1: cầu thủ OVR càng cao so với mức thấp nhất của gói và giá +1 càng đắt thì càng hiếm (xem tỷ lệ khi bấm vào ảnh gói ở Shop). Gói có ghi khoảng cấp (ví dụ +1~+5) mới ra cấp cao hơn, mỗi cấp hiếm hơn cấp trước khoảng 5 lần (gói mốc khoảng 3,2 lần). Kết quả được tính theo tỷ lệ công bố và lưu trước khi hoạt cảnh bắt đầu. Bỏ qua không thay đổi kết quả.</p><h3>Nâng cấp thẻ</h3><p>Chọn thẻ chính và 1–5 nguyên liệu từ kho. Một vạch tương ứng 20% năng lượng, tổng tối đa 5 vạch (100%). Phôi bằng OVR thẻ chính nạp 1 vạch; mỗi OVR cao hơn thêm 0,15 vạch, cao hơn từ 15 OVR thì đủ 5 vạch. Phôi thấp hơn nạp ít dần: kém 1 OVR 0,7 vạch, kém 2 đến 4 OVR khoảng 0,45 đến 0,41 vạch, kém 5 OVR 0,2 vạch, kém 6 OVR 0,02 vạch rồi giảm tiếp; kém từ 10 OVR trở lên không nạp được. Năng lượng từng phôi làm tròn đến 0,1%.</p><p>Tỷ lệ thành công = tỷ lệ tối đa của cấp × số vạch / 5. Thẻ riêng (thẻ từ sự kiện Tạo thẻ cầu thủ của bạn) cần ít nhất 1 vạch mới đập được. Nâng cấp không tốn phí BP.</p><div className="upgrade-rate-table">{UPGRADE_LEVELS.slice(1).map((rule, i) => <span key={i}><b>+{i + 1} → +{i + 2}</b>OVR +{rule.ovrGain} · {String(upgradeRateFor(i + 2, rule.chance)).replace('.', ',')}%</span>)}</div><p>Thành công: tăng 1 cấp cộng; OVR tăng thêm theo bảng trên và cộng dồn từ cấp +1. Thất bại: thẻ rớt về một cấp thấp hơn theo bảng xác suất của từng cấp (đập cấp càng cao càng dễ rớt sâu, không rớt quá +8), tối thiểu +1. Thẻ từ +2 có cơ hội khôi phục khi dùng phôi bản sao (cùng cầu thủ, cùng mùa), cộng dồn tối đa 100%; khôi phục thì thẻ không rớt dưới mức giữ. Bản sao bằng hoặc cao hơn cấp thẻ chính: 100%, thấp hơn 1 cấp: 85% (đều giữ nguyên cấp); bản sao +3 trở lên: 50%, +1/+2: 20% (giữ tối thiểu +5, không quá cấp thẻ chính). Phôi khác cầu thủ hoặc khác mùa (kể cả cùng cầu thủ ở mùa khác) không có khôi phục. Mọi kết quả đều tiêu hao nguyên liệu và phí, trừ phí BP trong chế độ thử. Cấp tối đa +{MAX_LEVEL}.</p><h3>Thị trường chuyển nhượng</h3><p>Hệ thống chỉ bán thẻ +1 theo giá tham chiếu. Thẻ từ +2 mua bán giữa người chơi: đặt mua hoặc treo bán với giá trong ±10% giá tham chiếu; lệnh mua giá ≥ lệnh bán thì tự khớp theo giá của lệnh đang chờ sẵn. Treo bán thì thẻ rời kho ngay; 3 phút chưa ai mua thì hệ thống nhận đúng giá treo. Đặt mua thì giữ BP ngay; 24 giờ chưa khớp thì trả lại BP. Huỷ lệnh đang treo ở tab Lịch sử chuyển nhượng. Thuế bán 40% (gói SVIP Class còn 28%, Premium còn 20%; tài khoản Premium / Luxury giảm riêng). Phần nhận từ lệnh khớp tự về kho sau ít giây.</p><h3>Quà mỗi ngày</h3><p>Bấm hộp quà trên thanh trên cùng để xem quà rồi bấm Nhận: {money(DAILY_FC)} FC mỗi ngày theo giờ Việt Nam (UTC+7), dùng để chơi sự kiện Nâng Cấp Siêu Sao. Ngày mới bắt đầu lúc 00:00. Không có mua BP bằng tiền thật.</p><h3>Dữ liệu và nguồn ảnh</h3><p>{players.length} cầu thủ mẫu, mùa giải và chỉ số do dự án đặt cho trải nghiệm giả lập. Tên CLB minh họa giai đoạn sự nghiệp, không đại diện đội hình hiện tại. Khung thẻ, huy hiệu, hình đại diện và sân vận động được thiết kế riêng.</p><p>Ảnh <a href="https://commons.wikimedia.org/wiki/File:Lionel_Messi_WC2022.jpg" target="_blank" rel="noreferrer">Lionel Messi WC2022</a> — Hossein Zohrevand / Tasnim News Agency, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Ảnh được cắt và áp dụng mặt nạ hiển thị; phần ảnh biến đổi theo giấy phép gốc. Cầu thủ chưa có ảnh dùng hình đại diện do dự án vẽ.</p><p>Dự án giả lập do người hâm mộ thực hiện, không liên kết với EA Sports hoặc FC Online.</p></div></Modal>}
      {managerOpen && <Modal className="mp-modal" label="Chọn nhà quản lý" onClose={() => setManagerOpen(false)}><ManagerPicker value={save.manager} onChoose={chooseManager} onClose={() => setManagerOpen(false)}/></Modal>}
      {detail && <Modal className={detailModalClass(detail)} label="Thông tin cầu thủ" onClose={() => setDetail(null)}><PlayerDetail favorites={save.favorites} onFavorite={toggleFavorite} compareCards={save.cards} bonusOf={c => colorBonuses.get(c.uid) ?? 0} lineupName={LINEUP_NAMES[getLineups(save).active]} inLineup={membersOf(getLineups(save).sets[getLineups(save).active]).includes(detail.uid)} card={detail} bonus={colorBonuses.get(detail.uid)} maxLevel={MAX_LEVEL} levelBadge={levelBadge} renderCard={card => <PlayerCard card={card} compact bonus={colorBonuses.get(card.uid)}/>} onUpgrade={() => { setDetail(null); upgradeCard(detail.uid); }} onGold={(slot, trait) => chooseGold(detail.uid, slot, trait)} onPick={(slot, trait) => choosePick(detail.uid, slot, trait)} onClose={() => setDetail(null)}
          miniface={{ value: save.minifaces?.[personKey(getPlayer(detail))] ?? null, onChoose: value => chooseMiniface(personKey(getPlayer(detail)), value) }}/></Modal>}
      {picker && <Modal className="picker-modal" label={picker === 'target' ? 'Chọn thẻ chính' : 'Chọn nguyên liệu'} onClose={() => setPicker(null)}><div className="modal-heading"><h2>{picker === 'target' ? 'Chọn thẻ chính' : `Chọn nguyên liệu (${materialIds.length}/5)`}</h2><button className="icon-button" aria-label="Đóng chọn cầu thủ" onClick={() => setPicker(null)}><X/></button></div><p className="modal-description">{picker === 'target' ? `Chọn thẻ dưới +${MAX_LEVEL} để bắt đầu nâng cấp.` : 'Thẻ đã chọn sẽ bị tiêu hao. Năng lượng tính theo OVR hiện tại, kể cả khi trùng cầu thủ.'}</p><CardSortSelect id="picker-sort" value={sort} onChange={setSort}/><ViewportPages className="picker-list" itemHeight={58} resetKey={`${picker}-${sort}`}>{sortedCards.filter(c => picker === 'target' ? c.level < MAX_LEVEL : c.uid !== targetId).map(c => <button className={`picker-row ${materialIds.includes(c.uid) && picker === 'material' ? 'selected' : ''}`} key={c.uid} disabled={picker === 'material' && ((materialIds.length >= 5 || info.energy >= 100) && !materialIds.includes(c.uid) || isLocked(save, c.uid))} onClick={() => { if (picker === 'target') { setTargetId(c.uid); setMaterialIds([]); setPicker(null); } else toggleMaterial(c.uid); }}><span className={`picker-ovr ${getPlayer(c).tier}`}>{ovr(c)}</span><span className="picker-name"><b>{getPlayer(c).name}</b><small>{getPlayer(c).pos} · {seasons[getPlayer(c).tier]} · +{c.level}</small></span>{picker === 'material' ? <span className="picker-check">{materialIds.includes(c.uid) && <Check size={16}/>}</span> : <ChevronRight size={17}/>}</button>)}{!save.cards.filter(c => picker === 'target' ? c.level < MAX_LEVEL : c.uid !== targetId).length && <p className="fine-print">Chưa có thẻ phù hợp. Hãy mở thêm gói cầu thủ.</p>}</ViewportPages>{picker === 'material' && <button className="primary-button modal-bottom-button" onClick={() => setPicker(null)}>Xác nhận {materialIds.length} nguyên liệu<Check size={18}/></button>}</Modal>}
      {(readyPack || packAnimation) && <Modal key="pack-session" className={`cinema-modal ${readyPack ? 'pack-ready-modal' : finished ? 'is-finished' : ''} ${flipping ? 'is-flipping' : ''}`} label={readyPack ? 'Chuẩn bị mở thẻ' : 'Mở gói cầu thủ'} onClose={closePackSession} onSkip={packAnimation && !finished && packSkipReady ? closeAnimation : undefined}>
        <PackStage preparationId={preparationId} pack={(readyPack || packAnimation!.pack)} cards={packAnimation?.cards} phase={phase} playing={!!packAnimation && (!readyPack || entryStarted)} quick={packAnimation?.quick ?? !!save.quick} reduced={save.reduced} light={!!save.light} medium={!!save.open3d} onPrepared={() => setPackPrepared(true)} onReady={() => setSceneReady(true)}/>
        {readyPack ? <div className={`ready-screen ${save.reduced ? 'flip-reduced' : ''}`} style={{ '--rt-accent': readyPack.accent, '--flip-duration': `${OPENING_ENTRY[packAnimation?.quick ? 'quick' : 'standard'].flip / 1000}s`, '--tunnel-delay': `${Math.max(0, (OPENING_ENTRY[packAnimation?.quick ? 'quick' : 'standard'].flip - OPENING_ENTRY[packAnimation?.quick ? 'quick' : 'standard'].cameraLead - 260) / 1000)}s`, '--glitch-delay': `${OPENING_ENTRY[packAnimation?.quick ? 'quick' : 'standard'].flip * .74 / 1000}s`, '--glitch-duration': `${(OPENING_ENTRY[packAnimation?.quick ? 'quick' : 'standard'].flip * .26 + OPENING_ENTRY[packAnimation?.quick ? 'quick' : 'standard'].glitch) / 1000}s`, '--dive-at': `${(OPENING_ENTRY[packAnimation?.quick ? 'quick' : 'standard'].flip + OPENING_ENTRY[packAnimation?.quick ? 'quick' : 'standard'].glitch - (OPENING_ENTRY[packAnimation?.quick ? 'quick' : 'standard'].flip * .26 + OPENING_ENTRY[packAnimation?.quick ? 'quick' : 'standard'].glitch) * .25) / 1000}s`, '--dive-duration': `${(GATE_CROSS[packAnimation?.quick ? 'quick' : 'standard'] - OPENING_ENTRY[packAnimation?.quick ? 'quick' : 'standard'].glitch + (OPENING_ENTRY[packAnimation?.quick ? 'quick' : 'standard'].flip * .26 + OPENING_ENTRY[packAnimation?.quick ? 'quick' : 'standard'].glitch) * .25) / 1000}s` } as CSSProperties}>
          <Stadium cinematic reduced={save.reduced}/>
          <ReadyTunnel flipping={flipping && !save.reduced} quick={!!packAnimation?.quick} light={!!save.light} medium={!!save.open3d} reduced={save.reduced} accent={readyPack.accent} art={readyPack.tunnel ?? readyPack.back}/>
          <div className="ready-header"><h2 className="ready-title">{readyPack.name} đang mở</h2>{!packAnimation && <button className="ready-close" onClick={closePackSession} aria-label={flipping ? 'Bỏ qua' : 'Đóng'} aria-keyshortcuts={flipping ? "Space" : undefined} title={flipping ? "Bỏ qua (phím cách)" : 'Đóng'}>{flipping && <span>Bỏ qua</span>}<X size={34} strokeWidth={2.4}/></button>}</div>
          {readyPack.choose && !packAnimation && !draftIds ? <DraftPicker key={preparationId} pack={readyPack} initial={draftMemory.current.get(readyPack.id) ?? defaultDraft(readyPack)} seasonShort={seasonShort} onConfirm={ids => { draftMemory.current.set(readyPack.id, ids); setDraftIds(ids); }} onLeave={closePackSession}/> : <>
          {readyPack.choose && draftIds && !packAnimation && <DraftSummary pack={readyPack} ids={draftIds} seasonShort={seasonShort} onEdit={() => setDraftIds(null)}/>}
          <div className="ready-count"><span>Số gói sở hữu</span><b>SL:{readyAvailable}</b></div>
          <div className="ready-content">
            {flipping && !save.reduced && <span className="ready-fx" aria-hidden="true"><i className="fx-pillar"/><i className="fx-ring"/><i className="fx-ring"/><i className="fx-wave"/></span>}
            <div className="ready-art"><div className={`ready-flip ${readyPack.back ? 'tm-flip' : ''}${readyPack.backAspect ? ' is-wide' : ''}`} style={readyPack.back ? { '--tm-mask': `url("${readyPack.back}")` } as CSSProperties : undefined} aria-hidden="true"><div className="flip-face flip-front"><PackArt pack={readyPack}/></div><div className="flip-face flip-back"><img src={asset('/assets/tfc-vip-opening-logo.webp')} alt=""/><span>TFC VIP</span><strong>{readyPack.short}</strong><i>VINH QUANG ĐANG CHỜ</i></div>{flipping && !save.reduced && <div className="ready-glitch" aria-hidden="true"><i/></div>}</div><span className="ready-art-halo"/></div>
            <div className="ready-actions" style={{ visibility: packAnimation ? 'hidden' : undefined }} aria-hidden={!!packAnimation} inert={!!packAnimation}>
              {readyPack.choose && draftIds ? <>
              <button className="ready-open ready-open-one" onClick={() => openDraftPack(readyPack, draftIds)} disabled={!packPrepared || !!animation || readyAvailable < 1 || cardRoom < 1}>Mở 1 vật phẩm</button>
              <button className="ready-open ready-open-batch" onClick={() => openDraftPack(readyPack, draftIds, draftBatch)} disabled={!packPrepared || !!animation || draftBatch < 2}>{draftBatch > 0 ? `Mở ${draftBatch} vật phẩm` : readyAvailable > 0 ? 'Kho đã đầy' : 'Hết vật phẩm'}</button>
              </> : <>
              <button className="ready-open ready-open-one" onClick={() => open(readyPack, 1)} disabled={!packPrepared || !!animation || readyAvailable < 1 || cardRoom < 1}>Mở 1 vật phẩm</button>
              <button className="ready-open ready-open-batch" onClick={() => open(readyPack, readyBatch)} disabled={!packPrepared || !!animation || readyBatch < 2}>{readyBatch > 0 ? `Mở ${readyBatch} vật phẩm` : readyAvailable > 0 ? 'Kho đã đầy' : 'Hết vật phẩm'}</button>
              </>}
              <button className="ready-leave" onClick={closePackSession}>Rời<X size={18} strokeWidth={2.6}/></button>
            </div>
            <p className="ready-note" aria-live="polite"><Shield size={13}/>{packAnimation && !flipStarted ? 'Đang chuẩn bị mở…' : packPrepared && !packAnimation && readyAvailable > 0 && cardRoom < 1 ? 'Kho cầu thủ đã đầy. Bán bớt thẻ rồi mở tiếp, gói vẫn còn nguyên.' : packPrepared && !packAnimation && !readyPack.choose && cardRoom < Math.min(10, readyAvailable) ? `Kho cầu thủ còn ${cardRoom} chỗ · mở tối đa ${cardRoom} thẻ.` : readyPack.choose && draftIds && packPrepared && readyAvailable > 0 ? `Mỗi gói nhận ngẫu nhiên 1 trong ${draftIds.length} cầu thủ đã chọn${readyAvailable > 1 ? ` · mở tối đa ${draftBatch} gói cùng loại một lượt` : ''}.` : !packPrepared ? 'Đang chuẩn bị sân khấu…' : readyAvailable === 0 ? 'Đã hết gói. Quay lại để nhận thêm gói thử.' : readyAvailable === 1 ? 'Còn 1 gói. Nhấn Mở 1 vật phẩm để mở gói cuối cùng.' : inventoryBatch.current ? `Mỗi lượt tối đa ${MAX_INVENTORY_OPEN} thẻ · Mở bao nhiêu, trừ bấy nhiêu.` : 'Mỗi lượt tối đa 10 thẻ · Mở bao nhiêu, trừ bấy nhiêu.'}</p>
            <p className="ready-cost">Mở gói miễn phí</p>
          </div>
          </>}
        </div> : packAnimation && <PackOpening key={packAnimation.id} canSkip={packSkipReady} cards={packAnimation.cards} pack={packAnimation.pack} phase={phase} quick={packAnimation.quick} reduced={save.reduced} light={!!save.light} medium={!!save.open3d} sound={save.sound} sceneReady={sceneReady || packPrepared} onSound={() => { unlockCinemaAudio(!save.sound); updateSetting('sound', !save.sound); }} onMode={() => setOpenMode(nextOpenMode(openModeOf(save)))} onClose={closeAnimation} onAgain={() => { busy.current = false; setAnimation(null); prepareOpening(packAnimation.pack); againCount.current = 1; }} onAgainMany={() => { busy.current = false; setAnimation(null); prepareOpening(packAnimation.pack); againCount.current = 10; }} onSave={() => { closeAnimation(); switchView('collection'); }} onTrade={() => { closeAnimation(); switchView('market'); }} stock={getPackStock(save, packAnimation.pack)} room={cardRoom} renderCard={(card, compact) => <PlayerCard card={card} compact={compact}/>} renderFlag={(code, large) => <Flag code={code} large={large}/>} />}
      </Modal>}
      {animation?.kind === 'upgrade' && <Modal className={`cinema-modal ${finished ? 'is-finished' : ''} ${!animation.success && finished ? 'is-failure' : ''}`} label="Kết quả nâng cấp" onClose={closeAnimation} onSkip={!finished ? closeAnimation : undefined}><Stadium cinematic reduced={save.reduced}/><div className="cinema-top"><span><img src={asset('/assets/tfc-vip-logo.webp')} alt=""/>TFC VIP</span><button className="secondary-button" onClick={closeAnimation} aria-keyshortcuts={!finished ? "Space" : undefined} title={!finished ? "Bỏ qua (phím cách)" : undefined}>{finished ? 'Đóng' : 'Bỏ qua'}{finished ? <X size={16}/> : <ChevronRight size={16}/>}</button></div>
        <div className={`upgrade-cinema upgrade-phase-${phase} ${finished || showingDrop ? (animation.success ? 'success' : 'failed') : 'is-pending'}`}><div className="upgrade-energy-ring"/>{!finished && <div className="material-dissolve">{Array.from({ length: 20 }, (_, i) => <i key={i} style={{ '--angle': `${i * 18}deg`, '--delay': `${i % 7 * .13}s` } as CSSProperties}/>)}</div>}{finished && animation.success && <div className="reveal-burst"/>}<motion.div animate={!save.reduced && phase === 1 ? { x: [-3, 4, -6, 4, -3, 0] } : { x: 0 }} transition={{ repeat: phase === 1 ? Infinity : 0, duration: .18 }} className="upgrade-reveal-card"><PlayerCard card={finished ? animation.card : { ...animation.card, level: showingDrop ? animation.droppedLevel! : animation.before }}/></motion.div><div className="upgrade-result-copy" aria-live="polite">{showingDrop ? <><span className="result-season">ĐANG KHÔI PHỤC CẤP THẺ</span><h2>Thẻ rớt về +{animation.droppedLevel}</h2><p>Hiệu ứng khôi phục đưa thẻ về +{animation.restoredLevel}.</p></> : finished ? <><span className="result-season">{animation.success ? 'VƯỢT QUA GIỚI HẠN' : animation.shielded ? 'ĐÃ BẢO VỆ NÂNG CẤP' : hasRecovery ? 'ĐÃ KHÔI PHỤC CẤP THẺ' : 'CHƯA THỂ BỨT PHÁ'}</span><h2>{animation.success ? 'Nâng cấp thành công!' : 'Nâng cấp thất bại'}</h2><div className="result-level">+{animation.before}<ArrowRight size={22}/>{hasRecovery && <><span>+{animation.droppedLevel}</span><ArrowRight size={22}/></>}<b>+{animation.card.level}</b></div>{animation.success && <UpgradePriceChange key={animation.id} before={marketQuote({ ...animation.card, level: animation.before }).price} after={marketQuote(animation.card).price} reduced={save.reduced}/>}<p>{animation.success ? 'Cấp cộng mới đã được lưu. Ngôi sao của bạn vừa tỏa sáng hơn.' : ((animation.shielded ? `Bảo vệ nâng cấp đã giữ nguyên thẻ ở +${animation.card.level}. ` : hasRecovery ? `Thẻ rớt về +${animation.droppedLevel} và được khôi phục lên +${animation.restoredLevel}. ` : `Thẻ rớt về +${animation.card.level}. `) + (UNLIMITED_COINS ? 'Nguyên liệu đã tiêu hao; không trừ BP trong chế độ thử.' : 'Nguyên liệu đã tiêu hao.'))}</p><small>Kết quả đã được lưu vào lịch sử</small><button className="primary-button" onClick={closeAnimation}>Trở về lò luyện<ArrowRight size={17}/></button></> : <><h2>{phase === 0 ? 'Năng lượng đang hội tụ…' : phase === 1 ? 'Vượt qua giới hạn…' : 'Khoảnh khắc quyết định.'}</h2><p>{phase === 2 ? 'Hít thở. Và chờ điều kỳ diệu.' : 'Những ngôi sao đang tiếp thêm sức mạnh.'}</p></>}</div></div>
      </Modal>}
    </AnimatePresence>
  </div>;
}
