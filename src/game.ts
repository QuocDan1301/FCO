import { dropClosedGold } from './gold-traits';
import { leapGain } from './upgrade-leap';
import { dropClosedPicks } from './trait-picks';
import type { TraitPicks } from './trait-picks';
import { isCustomCard } from './custom-cards';
import { asset } from './asset';
import excelOverrides from './excel-overrides.json';
import priceData from './player-prices.json';
import priceGroupData from './player-groups.json';
import type { TaxVouchers } from './stp';
import packData from './packs.json';
import { primePlayers } from './primePlayers';
import { vietnamPlayers } from './vietnamPlayers';
import { prmPlayers } from './prmPlayers';
import { mdlPlayers } from './mdlPlayers';
import { ambPlayers } from './ambPlayers';
import { ucPlayers } from './ucPlayers';
import { wgPlayers } from './wgPlayers';
import { utPlayers } from './utPlayers';
import { cuPlayers } from './cuPlayers';
import { gruPlayers } from './gruPlayers';
import { rtnPlayers } from './rtnPlayers';
import { dcPlayers } from './dcPlayers';
import { ccPlayers } from './ccPlayers';
import { bldPlayers } from './bldPlayers';
import { wbPlayers } from './wbPlayers';
import { sptPlayers } from './sptPlayers';
import { bdoPlayers } from './bdoPlayers';
import { hw23Players } from './hw23Players';
import { ep24Players } from './ep24Players';
import { ptgPlayers } from './ptgPlayers';
import { lePlayers } from './lePlayers';
import { hgPlayers } from './hgPlayers';
import { splPlayers } from './splPlayers';
import { lnPlayers } from './lnPlayers';
import { faPlayers } from './faPlayers';
import { lolPlayers } from './lolPlayers';
import { capPlayers } from './capPlayers';
import { boe21Players } from './boe21Players';
import { btbPlayers } from './btbPlayers';
import { ebsPlayers } from './ebsPlayers';
import { juventusPlayers } from './juventusPlayers';
import { jnmPlayers } from './jnmPlayers';
import { hr25Players } from './hr25Players';
import { up26Players } from './up26Players';
import { livePlayers } from './livePlayers';
import { hr24Players } from './hr24Players';
import { chelseaPlayers } from './chelseaPlayers';
import { hr26Players } from './hr26Players';
import { ldPlayers } from './ldPlayers';
import { wsPlayers } from './wsPlayers';
import { elPlayers } from './elPlayers';
import { tsubasaPlayers } from './tsubasaPlayers';
import { narutoPlayers } from './narutoPlayers';
import { dcbPlayers } from './dcbPlayers';
import { tklPlayers } from './tklPlayers';
import { drPlayers } from './drPlayers';
import { ts25Players } from './ts25Players';
import { ty26Players } from './ty26Players';
import { mlPlayers } from './mlPlayers';
import { myPlayers } from './myPlayers';
import { customPlayers } from './customPlayers';
import { dbPlayers } from './dbPlayers';
import { pxrPlayers } from './pxrPlayers';
import { ucl25Players } from './ucl25Players';
import { facPlayers } from './facPlayers';
import { boostSeasonOvr } from './season-ovr';
import { ty26nPlayers } from './ty26nPlayers';
import { bluelockPlayers } from './bluelockPlayers';
import { chPlayers } from './chPlayers';
import { emptyBridge, isBridgeState, resolveUpgrade, type BridgeState, type UpgradeRole } from './upgrade/engine';
import type { Rng } from './upgrade/rng';
import type { Membership } from './membership';
import { upgradeRateFor } from './upgrade-rates';
export type Tier = 'origin' | 'stellar' | 'eternal' | 'prime' | 'vietnam' | 'prm' | 'mdl' | 'amb' | 'uc' | 'wg' | 'ut' | 'cu' | 'gru' | 'rtn' | 'dc' | 'cc' | 'bld' | 'wb' | 'spt' | 'bdo' | 'hw23' | 'ep24' | 'ptg' | 'le' | 'hg' | 'spl' | 'ln' | 'fa' | 'lol' | 'cap' | 'boe21' | 'btb' | 'ebs' | 'juventus' | 'jnm' | 'hr25' | 'up26' | 'live' | 'hr24' | 'chelsea' | 'hr26' | 'ld' | 'ws' | 'el' | 'tsubasa' | 'ch' | 'naruto' | 'dcb' | 'tkl' | 'dr' | 'ts25' | 'ty26' | 'ml' | 'my' | 'db' | 'pxr' | 'ucl25' | 'fac' | 'ty26n' | 'bluelock';
// Thứ tự mùa khớp với Pack.weights (tỷ lệ % ra từng mùa).
export const TIERS: readonly Tier[] = ['origin', 'stellar', 'eternal', 'prime', 'vietnam', 'prm', 'mdl', 'amb', 'uc', 'wg', 'ut', 'cu', 'gru', 'rtn', 'dc', 'cc', 'bld', 'wb', 'spt', 'bdo', 'hw23', 'ep24', 'ptg', 'le', 'hg', 'spl', 'ln', 'fa', 'lol', 'cap', 'boe21', 'btb', 'ebs', 'juventus', 'jnm', 'hr25', 'up26', 'live', 'hr24', 'chelsea', 'hr26', 'ld', 'ws', 'el', 'tsubasa', 'ch', 'naruto', 'dcb', 'tkl', 'dr', 'ts25', 'ty26', 'ml', 'my', 'db', 'pxr', 'ucl25', 'fac', 'ty26n', 'bluelock'];
export type Player = { id: number; name: string; ovr: number; pos: string; nation: string; flag: string; club: string; tier: Tier; image?: string; value?: number; wage?: number; cardFace?: string; teamLogo?: string };
// fromMarket: thẻ mua từ chợ (giữ nguyên khi nâng cấp). Hiện chỉ để đánh dấu, không ảnh hưởng thuế bán.
// gold: CSA vàng thêm người chơi chọn (ô "5" / "7" / "10" / "11" → mã CSA, src/gold-traits.ts); máy chủ giữ khi kho thẻ do máy chủ quản lý.
// serial: số thứ tự sở hữu thẻ mùa EL + MY (riêng từng cầu thủ, máy chủ cấp — 202611220010_fco_el_serial.sql, MY từ 202612070005_fco_my_serial.sql), hiện "#n" giữa mép trên thẻ.
export type Card = { uid: string; playerId: number; level: number; received: number; fromMarket?: boolean; gold?: Partial<Record<'5' | '7' | '10' | '11' | '14', string>>; pick?: TraitPicks; serial?: number };
export type Entry = { id: string; time: number; type: 'pack' | 'upgrade' | 'gift' | 'market' | 'shop' | 'event'; title: string; detail: string; success?: boolean };
// Tiến trình sự kiện Nâng Cấp Siêu Sao (src/event.ts): điểm tích lũy, tổng lượt đã chơi, số lần đã nhận từng mốc quà,
// lượt miễn phí còn lại; day = ngày của missions (nhiệm vụ đã nhận thưởng) và paid (lượt trả FC trong ngày).
// log = quà từng lượt chơi (mới nhất trước: cấp, hũ, điểm của hũ), gifts = quà mốc đã nhận; hiện ở popup Lịch sử nhận quà.
export type EventReward = { bp: number } | { fc: number } | { pack: string; count: number };
export type EventLogEntry = { time: number; level: number; jar: number; points: number; reward: EventReward };
export type EventGiftEntry = { time: number; milestone: number; rewards: EventReward[] };
export type EventState = { points: number; plays: number; claimed: number[]; free?: number; day?: string; missions?: string[]; paid?: number; log?: EventLogEntry[]; gifts?: EventGiftEntry[] };
const isEventReward = (r: unknown): r is EventReward => !!r && typeof r === 'object' && ((Number.isSafeInteger((r as { bp: number }).bp) && (r as { bp: number }).bp > 0) || (Number.isSafeInteger((r as { fc: number }).fc) && (r as { fc: number }).fc > 0) || (typeof (r as { pack: string }).pack === 'string' && Number.isSafeInteger((r as { count: number }).count) && (r as { count: number }).count > 0));
// Sơ đồ đội hình A/B/C (màn Đội hình): mỗi bộ gồm mã sơ đồ và 11 ô (uid thẻ trong đội hình riêng hoặc null); squad.ts chuẩn hoá khi đọc.
// custom: vị trí người chơi kéo tới của từng ô (cùng thứ tự slots), null = giữ vị trí theo sơ đồ.
export type LineupSpot = { label: string; x: number; y: number };
// reserve: uid các cầu thủ được xếp vào nhóm Dự bị (không ra sân; cầu thủ còn lại ngoài sân là Thay thế). Mỗi bộ A/B/C có danh sách riêng.
// Mỗi bộ A / B / C là một đội riêng (2026-11-23): slots = đội hình chính, subs = Thay thế, reserve = Dự bị (xem squad.ts membersOf).
// tactic: chiến thuật (0–9) đang dùng cho bộ này; mỗi chiến thuật có tên và sơ đồ riêng (Save.tactics).
// layouts: cách xếp đã chỉnh của từng chiến thuật trong bộ này (khoá = số chiến thuật "0"–"9"), lưu lúc rời chiến thuật để quay lại thì xếp y như cũ
// (người dùng 2026-12-20: "xếp xong 4-4-2, chuyển chiến thuật khác rồi quay lại thì vị trí cầu thủ bị xếp lại").
export type LineupLayout = { formation: string; slots: (string | null)[]; custom?: (LineupSpot | null)[] };
export type Lineup = { formation: string; slots: (string | null)[]; custom?: (LineupSpot | null)[]; subs?: string[]; reserve?: string[]; tactic?: number; layouts?: Record<string, LineupLayout> };
// 10 chiến thuật đội hình: người chơi đặt tên và sơ đồ cho từng chiến thuật (squad.ts getTactics).
export type Tactic = { name: string; formation: string };
export type Lineups = { active: number; sets: Lineup[] };
export type Save = { version: 1; squadRules?: number; tactics?: Tactic[]; balance: number; cards: Card[]; history: Entry[]; daily: string; opened: number; upgrades: number; sound: boolean; reduced: boolean; quick?: boolean; light?: boolean; open3d?: boolean; lightUpgrade?: boolean; pitchCards?: boolean; unopened?: Record<string, number>; bridge?: BridgeState; squad?: string[]; lineups?: Lineups; locked?: string[]; protection?: { pct: number; fixed: boolean }; fc?: number; membership?: Membership; event?: EventState; reset?: string; bpReset?: string; codes?: string[]; inv?: 1; profile?: Profile; stp?: number; tfc?: number; taxVouchers?: TaxVouchers; premiumUntil?: number | null; luxuryUntil?: number | null; royal?: boolean; supreme?: boolean; imperial?: boolean;
  // Miniface người chơi chọn (portraits.ts): 'tên|quốc tịch' → spid chân dung, hoặc 'card' = dùng ảnh thẻ.
  minifaces?: Record<string, string>;
  // Phòng thay đồ (src/LockerRoom.tsx, 2026-11-24): trang phục từng thẻ (theo uid) và thiết lập chung của đội; chỉ để hiển thị.
  outfits?: Record<string, Outfit>; teamKit?: TeamKit;
  // Nhà quản lý đã chọn (mã nhân sự trong src/managers.ts), chỉ để hiển thị ở khung HLV; bỏ trống = ảnh mặc định.
  manager?: string;
  // Cầu thủ yêu thích ở TTCN (mã cầu thủ, tối đa 300), chỉ để lọc danh sách.
  favorites?: number[] };
// Mỗi trường là vị trí lựa chọn trong danh sách ở src/locker.ts; number = số áo 1–99.
export type Outfit = { style?: number; fit?: number; sleeve?: number; gear?: number; shorts?: number; under?: number; underColor?: number; boot?: number; socks?: number; tape?: number; number?: number };
export type TeamKit = { kit?: number; gk?: number; captain?: string };
// Thông tin HLV người chơi tự chọn (src/ProfileCard.tsx): giới tính, sinh nhật 'DD-MM' (không lưu năm).
export type Profile = { gender?: 'male' | 'female' | 'other'; birthday?: string };
const PROFILE_MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const isProfileBirthday = (value: unknown) => typeof value === 'string' && /^\d{2}-\d{2}$/.test(value) && (([d, m]) => m >= 1 && m <= 12 && d >= 1 && d <= PROFILE_MONTH_DAYS[m - 1])(value.split('-').map(Number));
// back: ảnh mặt sau thẻ của gói (hiện ở danh sách gói và màn chuẩn bị mở); không có thì dùng hình gói mặc định.
// tunnel: ảnh nền chỉ hiện một lần trên cặp màn LED ở cửa hầm; các màn phía sau tắt.
// accent: màu đèn LED / khung của đường hầm khi mở gói; không có thì dùng màu vàng mặc định.
// stage: màu bục sân khấu (top) và vòng viền (ring) khi thẻ xuất hiện; led: màu khung LED đổi sang lúc đó (bỏ trống thì giữ accent).
// Gói hỗn hợp khai báo seasons (thứ tự = thứ tự huy hiệu trên ảnh gói, mùa đầu tiên làm khung) và minOvr (OVR +1 tối thiểu),
// để weights toàn 0: cầu thủ đủ OVR của các mùa được gộp chung một nhóm (xem seasonPools). Ảnh gói ghép bằng scripts/compose-pack.py.
// Gói top price (topPrice = N): nhóm chỉ còn N cầu thủ có giá +1 cao nhất trong các mùa đó; góc ảnh gói ghi N và chữ TOP PRICE.
// tone = id gói mùa có màu Shop dùng chung; draft = gói nháp của trang quản trị (chỉ hiện khi chạy npm run dev).
// eventOnly = gói chỉ nhận từ sự kiện: không bán trong Shop.
// choose = gói chỉ định: mở gói thì người chơi tự chọn 1 trong topPrice cầu thủ giá cao nhất (openChosen), không rút ngẫu nhiên.
// voucher = vật phẩm PHIẾU GIẢM THUẾ (người dùng 2026-12-01: "tạo như tạo gói"): mua / tặng / nhận như gói, "Dùng" thì cộng phiếu voucher % vào
// taxVouchers thay vì rút thẻ (không có cầu thủ, không có màn mở gói).
// uniform = gói chỉ định để trống số cầu thủ (người dùng 2026-12-01): mở như gói thường, rút ngẫu nhiên 1 trong TẤT CẢ cầu thủ của gói, mọi người cùng tỷ lệ.
// seasonLevels = cấp cố định theo mùa trong gói hỗn hợp (vd. { el: 1 }: thẻ EL luôn +1, mùa khác theo levels). Máy chủ nhận qua fixedLevels.
export type Pack = { id: string; name: string; short: string; price: number; weights: [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number]; levels?: [number, number]; seasons?: Tier[]; minOvr?: number; topPrice?: number; eventOnly?: boolean; choose?: boolean; uniform?: boolean; voucher?: number; seasonLevels?: Partial<Record<Tier, number>>; names?: string[]; description: string; range: string; color: string; back?: string; backAspect?: number; tunnel?: string; accent?: string; stage?: { top: string; ring: string; led?: string }; tone?: string; draft?: boolean };
const no7TeamLogo = asset('/assets/no7-team.webp');
export const seasons: Record<Tier, string> = { origin: 'NO.7', stellar: '26TS', eternal: 'ICON TM', prime: 'INFINITE PRIME', vietnam: 'VIETNAM', prm: 'PRIME', mdl: 'MEDALIST', amb: 'FC AMBASSADOR', uc: 'UC', wg: 'WG', ut: 'UT', cu: 'CU', gru: 'GRU', rtn: 'RTN', dc: 'DC', cc: 'CC', bld: 'BLD', wb: 'WB', spt: 'SPT', bdo: 'BDO', hw23: '23HW', ep24: '24EP', ptg: 'PTG', le: 'LE', hg: 'HG', spl: 'SPL', ln: 'LN', fa: 'FA', lol: 'LOL', cap: 'CAP', boe21: 'BOE21', btb: 'BTB', ebs: 'EBS', juventus: 'JUVENTUS', jnm: 'JNM', hr25: '25HR', up26: '26UP', live: 'LIVE', hr24: '24HR', chelsea: 'CHELSEA', hr26: '26HR', ld: 'LD', ws: 'WS', el: 'EL', tsubasa: 'TSUBASA', ch: 'CH', naruto: 'NARUTO', dcb: 'DCB', tkl: 'TKL', dr: 'DR', ts25: '25TS', ty26: '26TY', ml: 'ML', my: 'MY', db: 'DB', pxr: 'PXR', ucl25: '25UCL', fac: 'FAC', ty26n: '26TY-N', bluelock: 'BL' };
export const players: Player[] = boostSeasonOvr([
  { id: 1, name: 'Ronaldo', ovr: 126, pos: 'ST', nation: 'Brazil', flag: 'BR', club: 'Milano', tier: 'eternal', value: 1800000, wage: 34, cardFace: asset('/assets/itm-faces/1.webp') },
  { id: 31, name: 'Pelé', ovr: 127, pos: 'CF', nation: 'Brazil', flag: 'BR', club: 'Santos', tier: 'eternal', value: 1300000, wage: 34, cardFace: asset('/assets/itm-faces/31.webp') },
  { id: 32, name: 'J. Cruyff', ovr: 126, pos: 'CF', nation: 'Hà Lan', flag: 'NL', club: 'Ajax', tier: 'eternal', value: 1200000, wage: 33, cardFace: asset('/assets/itm-faces/32.webp') },
  { id: 33, name: 'R. Gullit', ovr: 125, pos: 'CF', nation: 'Hà Lan', flag: 'NL', club: 'Milano', tier: 'eternal', value: 2000000, wage: 34, cardFace: asset('/assets/itm-faces/33.webp') },
  { id: 5, name: 'T. Henry', ovr: 124, pos: 'ST', nation: 'Pháp', flag: 'FR', club: 'Arsenal', tier: 'eternal', value: 850000, wage: 32, cardFace: asset('/assets/itm-faces/5.webp') },
  { id: 34, name: 'Eusébio', ovr: 125, pos: 'ST', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Benfica', tier: 'eternal', value: 900000, wage: 33, cardFace: asset('/assets/itm-faces/34.webp') },
  { id: 35, name: 'W. Rooney', ovr: 124, pos: 'ST', nation: 'Anh', flag: 'EN', club: 'Manchester Đỏ', tier: 'eternal', value: 500000, wage: 32, cardFace: asset('/assets/itm-faces/35.webp') },
  { id: 36, name: 'D. Drogba', ovr: 124, pos: 'ST', nation: 'Bờ Biển Ngà', flag: 'CI', club: 'Chelsea', tier: 'eternal', value: 450000, wage: 33, cardFace: asset('/assets/itm-faces/36.webp') },
  { id: 37, name: 'Fernando Torres', ovr: 122, pos: 'ST', nation: 'Tây Ban Nha', flag: 'ES', club: 'Liverpool', tier: 'eternal', value: 350000, wage: 32, cardFace: asset('/assets/itm-faces/37.webp') },
  { id: 3, name: 'Z. Zidane', ovr: 126, pos: 'CAM', nation: 'Pháp', flag: 'FR', club: 'Madrid', tier: 'eternal', value: 1100000, wage: 34, cardFace: asset('/assets/itm-faces/3.webp') },
  { id: 4, name: 'Ronaldinho', ovr: 125, pos: 'LW', nation: 'Brazil', flag: 'BR', club: 'Barcelona', tier: 'eternal', value: 950000, wage: 32, cardFace: asset('/assets/itm-faces/4.webp') },
  { id: 8, name: 'D. Beckham', ovr: 124, pos: 'RM', nation: 'Anh', flag: 'EN', club: 'Manchester Đỏ', tier: 'eternal', value: 600000, wage: 32, cardFace: asset('/assets/itm-faces/8.webp') },
  { id: 38, name: 'Kaká', ovr: 124, pos: 'CAM', nation: 'Brazil', flag: 'BR', club: 'Milano', tier: 'eternal', value: 600000, wage: 33, cardFace: asset('/assets/itm-faces/38.webp') },
  { id: 39, name: 'P. Vieira', ovr: 123, pos: 'CDM', nation: 'Pháp', flag: 'FR', club: 'Arsenal', tier: 'eternal', value: 800000, wage: 32, cardFace: asset('/assets/itm-faces/39.webp') },
  { id: 40, name: 'M. Ballack', ovr: 123, pos: 'CAM', nation: 'Đức', flag: 'DE', club: 'Chelsea', tier: 'eternal', value: 500000, wage: 32, cardFace: asset('/assets/itm-faces/40.webp') },
  { id: 41, name: 'S. Gerrard', ovr: 123, pos: 'CAM', nation: 'Anh', flag: 'EN', club: 'Liverpool', tier: 'eternal', value: 400000, wage: 32, cardFace: asset('/assets/itm-faces/41.webp') },
  { id: 42, name: 'Park Ji Sung', ovr: 122, pos: 'CAM', nation: 'Hàn Quốc', flag: 'KR', club: 'Manchester Đỏ', tier: 'eternal', value: 300000, wage: 31, cardFace: asset('/assets/itm-faces/42.webp') },
  { id: 6, name: 'P. Maldini', ovr: 125, pos: 'LB', nation: 'Ý', flag: 'IT', club: 'Milano', tier: 'eternal', value: 700000, wage: 32, cardFace: asset('/assets/itm-faces/6.webp') },
  { id: 43, name: 'R. Ferdinand', ovr: 123, pos: 'CB', nation: 'Anh', flag: 'EN', club: 'Manchester Đỏ', tier: 'eternal', value: 480000, wage: 32, cardFace: asset('/assets/itm-faces/43.webp') },
  { id: 44, name: 'N. Vidić', ovr: 122, pos: 'CB', nation: 'Serbia', flag: 'RS', club: 'Manchester Đỏ', tier: 'eternal', value: 300000, wage: 31, cardFace: asset('/assets/itm-faces/44.webp') },
  { id: 45, name: 'Roberto Carlos', ovr: 124, pos: 'LB', nation: 'Brazil', flag: 'BR', club: 'Madrid', tier: 'eternal', value: 250000, wage: 32, cardFace: asset('/assets/itm-faces/45.webp') },
  { id: 46, name: 'L. Yashin', ovr: 126, pos: 'GK', nation: 'Nga', flag: 'RU', club: 'Dynamo', tier: 'eternal', value: 200000, wage: 29, cardFace: asset('/assets/itm-faces/46.webp') },
  { id: 47, name: 'E. van der Sar', ovr: 121, pos: 'GK', nation: 'Hà Lan', flag: 'NL', club: 'Manchester Đỏ', tier: 'eternal', value: 280000, wage: 27, cardFace: asset('/assets/itm-faces/47.webp') },
  { id: 48, name: 'P. Čech', ovr: 122, pos: 'GK', nation: 'Séc', flag: 'CZ', club: 'Chelsea', tier: 'eternal', value: 250000, wage: 27, cardFace: asset('/assets/itm-faces/48.webp') },
  { id: 49, name: 'D. Maradona', ovr: 127, pos: 'CAM', nation: 'Argentina', flag: 'AR', club: 'Napoli', tier: 'eternal', wage: 33, cardFace: asset('/assets/itm-faces/49.webp') },
  { id: 50, name: 'M. van Basten', ovr: 126, pos: 'ST', nation: 'Hà Lan', flag: 'NL', club: 'Milano', tier: 'eternal', wage: 34, cardFace: asset('/assets/itm-faces/50.webp') },
  { id: 51, name: 'G. Müller', ovr: 126, pos: 'ST', nation: 'Đức', flag: 'DE', club: 'Bayern', tier: 'eternal', wage: 34, cardFace: asset('/assets/itm-faces/51.webp') },
  { id: 52, name: 'F. Beckenbauer', ovr: 126, pos: 'CB', nation: 'Đức', flag: 'DE', club: 'Bayern', tier: 'eternal', wage: 33, cardFace: asset('/assets/itm-faces/52.webp') },
  { id: 53, name: 'Ferenc Puskás', ovr: 126, pos: 'CF', nation: 'Hungary', flag: 'HU', club: 'Madrid', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/53.webp') },
  { id: 54, name: 'G. Best', ovr: 125, pos: 'RW', nation: 'Bắc Ireland', flag: 'NI', club: 'Manchester Đỏ', tier: 'eternal', wage: 33, cardFace: asset('/assets/itm-faces/54.webp') },
  { id: 55, name: 'R. Baggio', ovr: 125, pos: 'CF', nation: 'Ý', flag: 'IT', club: 'Torino', tier: 'eternal', wage: 33, cardFace: asset('/assets/itm-faces/55.webp') },
  { id: 56, name: 'Jairzinho', ovr: 125, pos: 'RW', nation: 'Brazil', flag: 'BR', club: 'Botafogo', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/56.webp') },
  { id: 57, name: 'Garrincha', ovr: 125, pos: 'RW', nation: 'Brazil', flag: 'BR', club: 'Botafogo', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/57.webp') },
  { id: 58, name: 'B. Charlton', ovr: 125, pos: 'CAM', nation: 'Anh', flag: 'EN', club: 'Manchester Đỏ', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/58.webp') },
  { id: 59, name: 'F. Baresi', ovr: 125, pos: 'CB', nation: 'Ý', flag: 'IT', club: 'Milano', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/59.webp') },
  { id: 60, name: 'Zico', ovr: 125, pos: 'CAM', nation: 'Brazil', flag: 'BR', club: 'Flamengo', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/60.webp') },
  { id: 61, name: 'Iniesta', ovr: 125, pos: 'CM', nation: 'Tây Ban Nha', flag: 'ES', club: 'Barcelona', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/61.webp') },
  { id: 62, name: 'Xavi', ovr: 125, pos: 'CM', nation: 'Tây Ban Nha', flag: 'ES', club: 'Barcelona', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/62.webp') },
  { id: 63, name: 'G. Buffon', ovr: 125, pos: 'GK', nation: 'Ý', flag: 'IT', club: 'Torino', tier: 'eternal', wage: 29, cardFace: asset('/assets/itm-faces/63.webp') },
  { id: 64, name: 'E. Cantona', ovr: 124, pos: 'CF', nation: 'Pháp', flag: 'FR', club: 'Manchester Đỏ', tier: 'eternal', wage: 33, cardFace: asset('/assets/itm-faces/64.webp') },
  { id: 65, name: 'Z. Ibrahimović', ovr: 124, pos: 'ST', nation: 'Thụy Điển', flag: 'SE', club: 'Milano', tier: 'eternal', wage: 33, cardFace: asset('/assets/itm-faces/65.webp') },
  { id: 66, name: 'A. Shevchenko', ovr: 124, pos: 'ST', nation: 'Ukraine', flag: 'UA', club: 'Milano', tier: 'eternal', wage: 33, cardFace: asset('/assets/itm-faces/66.webp') },
  { id: 67, name: 'F. Totti', ovr: 124, pos: 'CF', nation: 'Ý', flag: 'IT', club: 'Roma', tier: 'eternal', wage: 33, cardFace: asset('/assets/itm-faces/67.webp') },
  { id: 68, name: 'Gabriel Batistuta', ovr: 124, pos: 'ST', nation: 'Argentina', flag: 'AR', club: 'Fiorentina', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/68.webp') },
  { id: 9, name: 'A. Pirlo', ovr: 124, pos: 'CM', nation: 'Ý', flag: 'IT', club: 'Milano', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/9.webp') },
  { id: 10, name: 'Casillas', ovr: 124, pos: 'GK', nation: 'Tây Ban Nha', flag: 'ES', club: 'Madrid', tier: 'eternal', wage: 27, cardFace: asset('/assets/itm-faces/10.webp') },
  { id: 69, name: 'F. Rijkaard', ovr: 124, pos: 'CDM', nation: 'Hà Lan', flag: 'NL', club: 'Milano', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/69.webp') },
  { id: 70, name: 'H. Sánchez', ovr: 124, pos: 'ST', nation: 'Mexico', flag: 'MX', club: 'Madrid', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/70.webp') },
  { id: 71, name: 'R. van Nistelrooy', ovr: 124, pos: 'ST', nation: 'Hà Lan', flag: 'NL', club: 'Manchester Đỏ', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/71.webp') },
  { id: 72, name: 'S. Eto\'o', ovr: 124, pos: 'ST', nation: 'Cameroon', flag: 'CM', club: 'Barcelona', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/72.webp') },
  { id: 73, name: 'Luís Figo', ovr: 124, pos: 'RW', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Madrid', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/73.webp') },
  { id: 74, name: 'Rivaldo', ovr: 124, pos: 'CAM', nation: 'Brazil', flag: 'BR', club: 'Barcelona', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/74.webp') },
  { id: 75, name: 'D. Bergkamp', ovr: 124, pos: 'CF', nation: 'Hà Lan', flag: 'NL', club: 'Arsenal', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/75.webp') },
  { id: 76, name: 'A. Nesta', ovr: 124, pos: 'CB', nation: 'Ý', flag: 'IT', club: 'Milano', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/76.webp') },
  { id: 77, name: 'A. Shearer', ovr: 124, pos: 'ST', nation: 'Anh', flag: 'EN', club: 'Newcastle', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/77.webp') },
  { id: 78, name: 'Cafu', ovr: 124, pos: 'RB', nation: 'Brazil', flag: 'BR', club: 'Milano', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/78.webp') },
  { id: 79, name: 'F. Cannavaro', ovr: 124, pos: 'CB', nation: 'Ý', flag: 'IT', club: 'Madrid', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/79.webp') },
  { id: 80, name: 'O. Kahn', ovr: 124, pos: 'GK', nation: 'Đức', flag: 'DE', club: 'Bayern', tier: 'eternal', wage: 28, cardFace: asset('/assets/itm-faces/80.webp') },
  { id: 81, name: 'K. Dalglish', ovr: 123, pos: 'CF', nation: 'Scotland', flag: 'SC', club: 'Liverpool', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/81.webp') },
  { id: 82, name: 'Dunga', ovr: 123, pos: 'CDM', nation: 'Brazil', flag: 'BR', club: 'Fiorentina', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/82.webp') },
  { id: 83, name: 'B. Cha', ovr: 123, pos: 'ST', nation: 'Hàn Quốc', flag: 'KR', club: 'Leverkusen', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/83.webp') },
  { id: 84, name: 'T. Kroos', ovr: 123, pos: 'CM', nation: 'Đức', flag: 'DE', club: 'Madrid', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/84.webp') },
  { id: 85, name: 'Marcelo', ovr: 123, pos: 'LB', nation: 'Brazil', flag: 'BR', club: 'Madrid', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/85.webp') },
  { id: 86, name: 'M. Klose', ovr: 123, pos: 'ST', nation: 'Đức', flag: 'DE', club: 'Bayern', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/86.webp') },
  { id: 87, name: 'R. van Persie', ovr: 123, pos: 'ST', nation: 'Hà Lan', flag: 'NL', club: 'Arsenal', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/87.webp') },
  { id: 88, name: 'P. Nedvěd', ovr: 123, pos: 'CAM', nation: 'Séc', flag: 'CZ', club: 'Torino', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/88.webp') },
  { id: 89, name: 'F. Lampard', ovr: 123, pos: 'CM', nation: 'Anh', flag: 'EN', club: 'Chelsea', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/89.webp') },
  { id: 90, name: 'A. Del Piero', ovr: 123, pos: 'CF', nation: 'Ý', flag: 'IT', club: 'Torino', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/90.webp') },
  { id: 91, name: 'I. Rush', ovr: 123, pos: 'ST', nation: 'Wales', flag: 'WL', club: 'Liverpool', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/91.webp') },
  { id: 92, name: 'B. Moore', ovr: 123, pos: 'CB', nation: 'Anh', flag: 'EN', club: 'West Ham', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/92.webp') },
  { id: 93, name: 'R. Koeman', ovr: 123, pos: 'CB', nation: 'Hà Lan', flag: 'NL', club: 'Barcelona', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/93.webp') },
  { id: 94, name: 'Carlos Alberto', ovr: 123, pos: 'RB', nation: 'Brazil', flag: 'BR', club: 'Santos', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/94.webp') },
  { id: 95, name: 'P. Lahm', ovr: 123, pos: 'RB', nation: 'Đức', flag: 'DE', club: 'Bayern', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/95.webp') },
  { id: 96, name: 'Raúl', ovr: 123, pos: 'CF', nation: 'Tây Ban Nha', flag: 'ES', club: 'Madrid', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/96.webp') },
  { id: 97, name: 'Xabi Alonso', ovr: 123, pos: 'CM', nation: 'Tây Ban Nha', flag: 'ES', club: 'Liverpool', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/97.webp') },
  { id: 98, name: 'C. Puyol', ovr: 123, pos: 'CB', nation: 'Tây Ban Nha', flag: 'ES', club: 'Barcelona', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/98.webp') },
  { id: 99, name: 'M. Owen', ovr: 123, pos: 'ST', nation: 'Anh', flag: 'EN', club: 'Liverpool', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/99.webp') },
  { id: 100, name: 'L. Thuram', ovr: 123, pos: 'RB', nation: 'Pháp', flag: 'FR', club: 'Torino', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/100.webp') },
  { id: 101, name: 'J. Zanetti', ovr: 123, pos: 'LB', nation: 'Argentina', flag: 'AR', club: 'Milano', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/101.webp') },
  { id: 102, name: 'P. Scholes', ovr: 123, pos: 'CM', nation: 'Anh', flag: 'EN', club: 'Manchester Đỏ', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/102.webp') },
  { id: 103, name: 'P. Schmeichel', ovr: 123, pos: 'GK', nation: 'Đan Mạch', flag: 'DK', club: 'Manchester Đỏ', tier: 'eternal', wage: 28, cardFace: asset('/assets/itm-faces/103.webp') },
  { id: 104, name: 'Y. Touré', ovr: 122, pos: 'CM', nation: 'Bờ Biển Ngà', flag: 'CI', club: 'Manchester Xanh', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/104.webp') },
  { id: 105, name: 'M. Laudrup', ovr: 122, pos: 'CF', nation: 'Đan Mạch', flag: 'DK', club: 'Barcelona', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/105.webp') },
  { id: 106, name: 'G. Lineker', ovr: 122, pos: 'ST', nation: 'Anh', flag: 'EN', club: 'Tottenham', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/106.webp') },
  { id: 107, name: 'Butragueño', ovr: 122, pos: 'ST', nation: 'Tây Ban Nha', flag: 'ES', club: 'Madrid', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/107.webp') },
  { id: 108, name: 'G. Bale', ovr: 122, pos: 'LM', nation: 'Wales', flag: 'WL', club: 'Madrid', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/108.webp') },
  { id: 109, name: 'G. Hagi', ovr: 122, pos: 'CAM', nation: 'Romania', flag: 'RO', club: 'Galatasaray', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/109.webp') },
  { id: 110, name: 'F. Ribéry', ovr: 122, pos: 'LW', nation: 'Pháp', flag: 'FR', club: 'Bayern', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/110.webp') },
  { id: 111, name: 'G. Chiellini', ovr: 122, pos: 'CB', nation: 'Ý', flag: 'IT', club: 'Torino', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/111.webp') },
  { id: 112, name: 'H. Crespo', ovr: 122, pos: 'ST', nation: 'Argentina', flag: 'AR', club: 'Milano', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/112.webp') },
  { id: 113, name: 'D. Trezeguet', ovr: 122, pos: 'ST', nation: 'Pháp', flag: 'FR', club: 'Torino', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/113.webp') },
  { id: 114, name: 'H. Stoichkov', ovr: 122, pos: 'RW', nation: 'Bulgaria', flag: 'BG', club: 'Barcelona', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/114.webp') },
  { id: 115, name: 'C. Seedorf', ovr: 122, pos: 'CAM', nation: 'Hà Lan', flag: 'NL', club: 'Milano', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/115.webp') },
  { id: 116, name: 'M. Desailly', ovr: 122, pos: 'CDM', nation: 'Pháp', flag: 'FR', club: 'Chelsea', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/116.webp') },
  { id: 117, name: 'L. Blanc', ovr: 122, pos: 'CB', nation: 'Pháp', flag: 'FR', club: 'Manchester Đỏ', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/117.webp') },
  { id: 118, name: 'Fernando Hierro', ovr: 122, pos: 'CB', nation: 'Tây Ban Nha', flag: 'ES', club: 'Madrid', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/118.webp') },
  { id: 119, name: 'B. Schweinsteiger', ovr: 122, pos: 'CM', nation: 'Đức', flag: 'DE', club: 'Bayern', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/119.webp') },
  { id: 120, name: 'C. Makélélé', ovr: 122, pos: 'CDM', nation: 'Pháp', flag: 'FR', club: 'Chelsea', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/120.webp') },
  { id: 121, name: 'R. Keane', ovr: 122, pos: 'CDM', nation: 'Ireland', flag: 'IE', club: 'Manchester Đỏ', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/121.webp') },
  { id: 122, name: 'Rui Costa', ovr: 121, pos: 'CAM', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Milano', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/122.webp') },
  { id: 236, name: 'L. Matthäus', ovr: 126, pos: 'CM', nation: 'Đức', flag: 'DE', club: 'Bayern', tier: 'eternal', wage: 33, cardFace: asset('/assets/itm-faces/236.webp') },
  { id: 237, name: 'A. Cole', ovr: 121, pos: 'LB', nation: 'Anh', flag: 'EN', club: 'Arsenal', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/237.webp') },
  { id: 238, name: 'E. Petit', ovr: 121, pos: 'CDM', nation: 'Pháp', flag: 'FR', club: 'Arsenal', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/238.webp') },
  { id: 239, name: 'G. Gattuso', ovr: 121, pos: 'CDM', nation: 'Ý', flag: 'IT', club: 'Milano', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/239.webp') },
  { id: 240, name: 'G. Zambrotta', ovr: 121, pos: 'RB', nation: 'Ý', flag: 'IT', club: 'Milano', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/240.webp') },
  { id: 241, name: 'Verón', ovr: 121, pos: 'CM', nation: 'Argentina', flag: 'AR', club: 'Lazio', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/241.webp') },
  { id: 242, name: 'M. Essien', ovr: 121, pos: 'CDM', nation: 'Ghana', flag: 'GH', club: 'Chelsea', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/242.webp') },
  { id: 243, name: 'H. Larsson', ovr: 121, pos: 'ST', nation: 'Thụy Điển', flag: 'SE', club: 'Barcelona', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/243.webp') },
  { id: 244, name: 'I. Wright', ovr: 121, pos: 'ST', nation: 'Anh', flag: 'EN', club: 'Arsenal', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/244.webp') },
  { id: 245, name: 'P. Kluivert', ovr: 121, pos: 'ST', nation: 'Hà Lan', flag: 'NL', club: 'Barcelona', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/245.webp') },
  { id: 246, name: 'Sócrates', ovr: 121, pos: 'CAM', nation: 'Brazil', flag: 'BR', club: 'Corinthians', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/246.webp') },
  { id: 247, name: 'H. Nakata', ovr: 117, pos: 'CAM', nation: 'Nhật Bản', flag: 'JP', club: 'Parma', tier: 'eternal', wage: 29, cardFace: asset('/assets/itm-faces/247.webp') },
  { id: 248, name: 'L. Hernández', ovr: 119, pos: 'ST', nation: 'Mexico', flag: 'MX', club: 'Necaxa', tier: 'eternal', wage: 29, cardFace: asset('/assets/itm-faces/248.webp') },
  { id: 249, name: 'O. Bierhoff', ovr: 119, pos: 'ST', nation: 'Đức', flag: 'DE', club: 'Milano', tier: 'eternal', wage: 29, cardFace: asset('/assets/itm-faces/249.webp') },
  { id: 250, name: 'O. Solskjaer', ovr: 119, pos: 'ST', nation: 'Na Uy', flag: 'NO', club: 'Manchester Đỏ', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/250.webp') },
  { id: 251, name: 'J. Carragher', ovr: 119, pos: 'CB', nation: 'Anh', flag: 'EN', club: 'Liverpool', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/251.webp') },
  { id: 252, name: 'D. Šuker', ovr: 119, pos: 'ST', nation: 'Croatia', flag: 'HR', club: 'Sevilla', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/252.webp') },
  { id: 253, name: 'J. Barnes', ovr: 119, pos: 'LW', nation: 'Anh', flag: 'EN', club: 'Liverpool', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/253.webp') },
  { id: 254, name: 'Riquelme', ovr: 120, pos: 'CAM', nation: 'Argentina', flag: 'AR', club: 'Boca Juniors', tier: 'eternal', wage: 29, cardFace: asset('/assets/itm-faces/254.webp') },
  { id: 255, name: 'G. Zola', ovr: 120, pos: 'CF', nation: 'Ý', flag: 'IT', club: 'Chelsea', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/255.webp') },
  { id: 256, name: 'R. Pirès', ovr: 120, pos: 'LM', nation: 'Pháp', flag: 'FR', club: 'Arsenal', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/256.webp') },
  { id: 257, name: 'J. Litmanen', ovr: 120, pos: 'CAM', nation: 'Phần Lan', flag: 'FI', club: 'Ajax', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/257.webp') },
  { id: 258, name: 'F. Ljungberg', ovr: 120, pos: 'RM', nation: 'Thụy Điển', flag: 'SE', club: 'Arsenal', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/258.webp') },
  { id: 259, name: 'Paulo Futre', ovr: 120, pos: 'CAM', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Atlético', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/259.webp') },
  { id: 260, name: 'S. Campbell', ovr: 120, pos: 'CB', nation: 'Anh', flag: 'EN', club: 'Arsenal', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/260.webp') },
  { id: 261, name: 'J. Okocha', ovr: 119, pos: 'CAM', nation: 'Nigeria', flag: 'NG', club: 'Paris', tier: 'eternal', wage: 29, cardFace: asset('/assets/itm-faces/261.webp') },
  { id: 3889, name: 'K. Rummenigge', ovr: 126, pos: 'RW', nation: 'Đức', flag: 'DE', club: 'Bayern', tier: 'eternal', wage: 33, cardFace: asset('/assets/itm-faces/3889.webp') },
  { id: 3890, name: 'S. Agüero', ovr: 124, pos: 'ST', nation: 'Argentina', flag: 'AR', club: 'Manchester Xanh', tier: 'eternal', wage: 32, cardFace: asset('/assets/itm-faces/3890.webp') },
  { id: 3891, name: 'R. Rivelino', ovr: 124, pos: 'CAM', nation: 'Brazil', flag: 'BR', club: 'Corinthians', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/3891.webp') },
  { id: 3892, name: 'P. Rossi', ovr: 123, pos: 'ST', nation: 'Ý', flag: 'IT', club: 'Torino', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/3892.webp') },
  { id: 3893, name: 'M. Kempes', ovr: 123, pos: 'CF', nation: 'Argentina', flag: 'AR', club: 'Valencia', tier: 'eternal', wage: 31, cardFace: asset('/assets/itm-faces/3893.webp') },
  { id: 3894, name: 'Pepe', ovr: 122, pos: 'CB', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Madrid', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/3894.webp') },
  { id: 3895, name: 'G. Hurst', ovr: 122, pos: 'ST', nation: 'Anh', flag: 'EN', club: 'West Ham', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/3895.webp') },
  { id: 3984, name: 'R. Varane', ovr: 122, pos: 'CB', nation: 'Pháp', flag: 'FR', club: 'Madrid', tier: 'eternal', wage: 30, cardFace: asset('/assets/itm-faces/3984.webp') },
  // ICON TM thêm 2026-12-09 (người dùng gửi ảnh chân dung): thẻ ghép bằng scripts/add-itm-cards.py; vị trí / lương / CLB mình tự chọn,
  // OVR +1 = 128 (người dùng 2026-12-09, trên Pelé / Maradona 127); Messi hai chân 5 – 5 (người dùng, sẵn từ hàng thẻ EL chép sang).
  { id: 4834, name: 'L. Messi', ovr: 128, pos: 'RW', nation: 'Argentina', flag: 'AR', club: 'Barcelona', tier: 'eternal', wage: 34, cardFace: asset('/assets/itm-faces/4834.webp') },
  { id: 4835, name: 'Cristiano Ronaldo', ovr: 128, pos: 'ST', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Madrid', tier: 'eternal', wage: 34, cardFace: asset('/assets/itm-faces/4835.webp') },
  { id: 13, name: 'H. Kane', ovr: 126, pos: 'ST', nation: 'Anh', flag: 'EN', club: 'Bayern', tier: 'stellar', wage: 34, cardFace: asset('/assets/ts-kane-card.webp') },
  { id: 11, name: 'K. Mbappé', ovr: 126, pos: 'ST', nation: 'Pháp', flag: 'FR', club: 'Madrid', tier: 'stellar', wage: 33, cardFace: asset('/assets/ts-mbappe-card.webp') },
  { id: 14, name: 'Lamine Yamal', ovr: 126, pos: 'RW', nation: 'Tây Ban Nha', flag: 'ES', club: 'Barcelona', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-yamal-card.webp') },
  { id: 15, name: 'M. Olise', ovr: 126, pos: 'RW', nation: 'Pháp', flag: 'FR', club: 'Bayern', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-olise-card.webp') },
  { id: 12, name: 'E. Haaland', ovr: 125, pos: 'ST', nation: 'Na Uy', flag: 'NO', club: 'Manchester Xanh', tier: 'stellar', wage: 33, cardFace: asset('/assets/ts-haaland-card.webp') },
  { id: 16, name: 'Bruno Fernandes', ovr: 125, pos: 'CAM', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Manchester Đỏ', tier: 'stellar', wage: 33, cardFace: asset('/assets/ts-bruno-card.webp') },
  { id: 17, name: 'Vitinha', ovr: 125, pos: 'CM', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Paris', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-vitinha-card.webp') },
  { id: 18, name: 'Pedri', ovr: 125, pos: 'CM', nation: 'Tây Ban Nha', flag: 'ES', club: 'Barcelona', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-pedri-card.webp') },
  { id: 123, name: 'L. Díaz', ovr: 125, pos: 'LW', nation: 'Colombia', flag: 'CO', club: 'Bayern', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-diaz-card.webp') },
  { id: 20, name: 'D. Rice', ovr: 125, pos: 'CM', nation: 'Anh', flag: 'EN', club: 'Arsenal', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-rice-card.webp') },
  { id: 124, name: 'Gabriel', ovr: 125, pos: 'CB', nation: 'Brazil', flag: 'BR', club: 'Arsenal', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-gabriel-card.webp') },
  { id: 19, name: 'L. Modrić', ovr: 124, pos: 'CM', nation: 'Croatia', flag: 'HR', club: 'Milano', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-modric-card.webp') },
  { id: 125, name: 'Nico Paz', ovr: 124, pos: 'CAM', nation: 'Argentina', flag: 'AR', club: 'Como', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-nicopaz-card.webp') },
  { id: 126, name: 'Igor Thiago', ovr: 124, pos: 'ST', nation: 'Brazil', flag: 'BR', club: 'Brentford', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-igorthiago-card.webp') },
  { id: 127, name: 'W. Saliba', ovr: 124, pos: 'CB', nation: 'Pháp', flag: 'FR', club: 'Arsenal', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-saliba-card.webp') },
  { id: 128, name: 'F. Dimarco', ovr: 124, pos: 'LWB', nation: 'Ý', flag: 'IT', club: 'Inter', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-dimarco-card.webp') },
  { id: 129, name: 'L. Messi', ovr: 123, pos: 'CF', nation: 'Argentina', flag: 'AR', club: 'Inter Miami', tier: 'stellar', wage: 33, cardFace: asset('/assets/ts-messi-card.webp') },
  { id: 130, name: 'Cristiano Ronaldo', ovr: 123, pos: 'ST', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Al Nassr', tier: 'stellar', wage: 33, cardFace: asset('/assets/ts-cr7-card.webp') },
  { id: 131, name: 'K. Yıldız', ovr: 123, pos: 'LW', nation: 'Thổ Nhĩ Kỳ', flag: 'TR', club: 'Torino', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-yildiz-card.webp') },
  { id: 132, name: 'L. Suárez', ovr: 123, pos: 'ST', nation: 'Colombia', flag: 'CO', club: 'Sporting', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-suarez-card.webp') },
  { id: 133, name: 'F. Valverde', ovr: 123, pos: 'RM', nation: 'Uruguay', flag: 'UY', club: 'Madrid', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-valverde-card.webp') },
  { id: 134, name: 'L. Martínez', ovr: 123, pos: 'ST', nation: 'Argentina', flag: 'AR', club: 'Inter', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-lautaro-card.webp') },
  { id: 135, name: 'Marcos Llorente', ovr: 123, pos: 'RB', nation: 'Tây Ban Nha', flag: 'ES', club: 'Atlético', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-llorente-card.webp') },
  { id: 136, name: 'V. Muriqi', ovr: 123, pos: 'ST', nation: 'Kosovo', flag: 'XK', club: 'Mallorca', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-muriqi-card.webp') },
  { id: 137, name: 'J. Kimmich', ovr: 123, pos: 'CDM', nation: 'Đức', flag: 'DE', club: 'Bayern', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-kimmich-card.webp') },
  { id: 138, name: 'V. van Dijk', ovr: 123, pos: 'CB', nation: 'Hà Lan', flag: 'NL', club: 'Liverpool', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-vandijk-card.webp') },
  { id: 139, name: 'J. Veerman', ovr: 123, pos: 'CM', nation: 'Hà Lan', flag: 'NL', club: 'PSV', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-veerman-card.webp') },
  { id: 140, name: 'Nuno Mendes', ovr: 123, pos: 'LB', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Paris', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-nunomendes-card.webp') },
  { id: 141, name: 'João Pedro', ovr: 123, pos: 'ST', nation: 'Brazil', flag: 'BR', club: 'Chelsea', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-joaopedro-card.webp') },
  { id: 142, name: 'Bruno Guimarães', ovr: 123, pos: 'CM', nation: 'Brazil', flag: 'BR', club: 'Newcastle', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-guimaraes-card.webp') },
  { id: 143, name: 'N. Schlotterbeck', ovr: 123, pos: 'CB', nation: 'Đức', flag: 'DE', club: 'Dortmund', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-schlotterbeck-card.webp') },
  { id: 144, name: 'K. Kvaratskhelia', ovr: 123, pos: 'LW', nation: 'Georgia', flag: 'GE', club: 'Paris', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-kvara-card.webp') },
  { id: 145, name: 'A. Semenyo', ovr: 123, pos: 'RW', nation: 'Ghana', flag: 'GH', club: 'Manchester Xanh', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-semenyo-card.webp') },
  { id: 146, name: 'D. Szoboszlai', ovr: 123, pos: 'CAM', nation: 'Hungary', flag: 'HU', club: 'Liverpool', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-szoboszlai-card.webp') },
  { id: 147, name: 'D. Raum', ovr: 123, pos: 'LB', nation: 'Đức', flag: 'DE', club: 'Leipzig', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-raum-card.webp') },
  { id: 148, name: 'O. Dembélé', ovr: 123, pos: 'ST', nation: 'Pháp', flag: 'FR', club: 'Paris', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-dembele-card.webp') },
  { id: 149, name: 'Jacobo Ramón', ovr: 123, pos: 'CB', nation: 'Tây Ban Nha', flag: 'ES', club: 'Como', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-jacoboramon-card.webp') },
  { id: 150, name: 'L. Vušković', ovr: 123, pos: 'CB', nation: 'Croatia', flag: 'HR', club: 'Hamburg', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-vuskovic-card.webp') },
  { id: 151, name: 'David Raya', ovr: 123, pos: 'GK', nation: 'Tây Ban Nha', flag: 'ES', club: 'Arsenal', tier: 'stellar', wage: 28, cardFace: asset('/assets/ts-raya-card.webp') },
  { id: 152, name: 'M. Godts', ovr: 122, pos: 'LW', nation: 'Bỉ', flag: 'BE', club: 'Ajax', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-godts-card.webp') },
  { id: 153, name: 'J. Alvarez', ovr: 122, pos: 'CF', nation: 'Argentina', flag: 'AR', club: 'Atlético', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-alvarez-card.webp') },
  { id: 154, name: 'D. Undav', ovr: 122, pos: 'ST', nation: 'Đức', flag: 'DE', club: 'Stuttgart', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-undav-card.webp') },
  { id: 155, name: 'S. Gnabry', ovr: 122, pos: 'CF', nation: 'Đức', flag: 'DE', club: 'Bayern', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-gnabry-card.webp') },
  { id: 156, name: 'G. Xhaka', ovr: 122, pos: 'CDM', nation: 'Thụy Sĩ', flag: 'CH', club: 'Sunderland', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-xhaka-card.webp') },
  { id: 157, name: 'Carlos Romero', ovr: 121, pos: 'LB', nation: 'Tây Ban Nha', flag: 'ES', club: 'Espanyol', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-carlosromero-card.webp') },
  { id: 158, name: 'I. Saibari', ovr: 122, pos: 'CAM', nation: 'Ma-rốc', flag: 'MA', club: 'PSV', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-saibari-card.webp') },
  { id: 159, name: 'J. Timber', ovr: 122, pos: 'RB', nation: 'Hà Lan', flag: 'NL', club: 'Arsenal', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-timber-card.webp') },
  { id: 160, name: 'R. Cherki', ovr: 122, pos: 'RW', nation: 'Pháp', flag: 'FR', club: 'Manchester Xanh', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-cherki-card.webp') },
  { id: 161, name: 'E. Fernández', ovr: 122, pos: 'CM', nation: 'Argentina', flag: 'AR', club: 'Chelsea', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-enzo-card.webp') },
  { id: 162, name: 'Eric García', ovr: 122, pos: 'CB', nation: 'Tây Ban Nha', flag: 'ES', club: 'Barcelona', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-ericgarcia-card.webp') },
  { id: 163, name: 'João Félix', ovr: 122, pos: 'CF', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Al Nassr', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-felix-card.webp') },
  { id: 164, name: 'A. Tchouaméni', ovr: 122, pos: 'CDM', nation: 'Pháp', flag: 'FR', club: 'Madrid', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-tchouameni-card.webp') },
  { id: 165, name: 'Bremer', ovr: 122, pos: 'CB', nation: 'Brazil', flag: 'BR', club: 'Torino', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-bremer-card.webp') },
  { id: 166, name: 'S. McTominay', ovr: 122, pos: 'CM', nation: 'Scotland', flag: 'SC', club: 'Napoli', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-mctominay-card.webp') },
  { id: 167, name: 'Oyarzabal', ovr: 122, pos: 'CF', nation: 'Tây Ban Nha', flag: 'ES', club: 'Real Sociedad', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-oyarzabal-card.webp') },
  { id: 168, name: 'M. Locatelli', ovr: 122, pos: 'CDM', nation: 'Ý', flag: 'IT', club: 'Torino', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-locatelli-card.webp') },
  { id: 169, name: 'J. Tah', ovr: 122, pos: 'CB', nation: 'Đức', flag: 'DE', club: 'Bayern', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-tah-card.webp') },
  { id: 170, name: 'A. Rabiot', ovr: 122, pos: 'CM', nation: 'Pháp', flag: 'FR', club: 'Milano', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-rabiot-card.webp') },
  { id: 171, name: 'Casemiro', ovr: 122, pos: 'CDM', nation: 'Brazil', flag: 'BR', club: 'Manchester Đỏ', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-casemiro-card.webp') },
  { id: 172, name: 'N. O\'Reilly', ovr: 122, pos: 'LB', nation: 'Anh', flag: 'EN', club: 'Manchester Xanh', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-oreilly-card.webp') },
  { id: 173, name: 'S. Mouriño', ovr: 122, pos: 'RB', nation: 'Uruguay', flag: 'UY', club: 'Villarreal', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-mourino-card.webp') },
  { id: 174, name: 'A. Pavlović', ovr: 122, pos: 'CDM', nation: 'Đức', flag: 'DE', club: 'Bayern', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-pavlovic-card.webp') },
  { id: 175, name: 'M. Sangaré', ovr: 122, pos: 'CM', nation: 'Mali', flag: 'ML', club: 'Lens', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-sangare-card.webp') },
  { id: 176, name: 'R. James', ovr: 122, pos: 'RB', nation: 'Anh', flag: 'EN', club: 'Chelsea', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-james-card.webp') },
  { id: 177, name: 'M. Sarr', ovr: 122, pos: 'CB', nation: 'Pháp', flag: 'FR', club: 'Lens', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-sarr-card.webp') },
  { id: 178, name: 'Raphinha', ovr: 122, pos: 'LW', nation: 'Brazil', flag: 'BR', club: 'Barcelona', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-raphinha-card.webp') },
  { id: 179, name: 'D. Upamecano', ovr: 122, pos: 'CB', nation: 'Pháp', flag: 'FR', club: 'Bayern', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-upamecano-card.webp') },
  { id: 180, name: 'Grimaldo', ovr: 122, pos: 'LM', nation: 'Tây Ban Nha', flag: 'ES', club: 'Leverkusen', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-grimaldo-card.webp') },
  { id: 181, name: 'F. Thauvin', ovr: 122, pos: 'RW', nation: 'Pháp', flag: 'FR', club: 'Lens', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-thauvin-card.webp') },
  { id: 182, name: 'Joan García', ovr: 122, pos: 'GK', nation: 'Tây Ban Nha', flag: 'ES', club: 'Barcelona', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-joangarcia-card.webp') },
  { id: 183, name: 'Mauro Júnior', ovr: 122, pos: 'LB', nation: 'Brazil', flag: 'BR', club: 'PSV', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-maurojunior-card.webp') },
  { id: 184, name: 'G. Donnarumma', ovr: 122, pos: 'GK', nation: 'Ý', flag: 'IT', club: 'Manchester Xanh', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-donnarumma-card.webp') },
  { id: 185, name: 'M. Udol', ovr: 122, pos: 'LWB', nation: 'Pháp', flag: 'FR', club: 'Lens', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-udol-card.webp') },
  { id: 186, name: 'T. Courtois', ovr: 122, pos: 'GK', nation: 'Bỉ', flag: 'BE', club: 'Madrid', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-courtois-card.webp') },
  { id: 187, name: 'I. Toney', ovr: 121, pos: 'ST', nation: 'Anh', flag: 'EN', club: 'Al Ahli', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-toney-card.webp') },
  { id: 188, name: 'H. Son', ovr: 121, pos: 'CF', nation: 'Hàn Quốc', flag: 'KR', club: 'LAFC', tier: 'stellar', wage: 32, cardFace: asset('/assets/ts-son-card.webp') },
  { id: 189, name: 'Luis Milla', ovr: 121, pos: 'CM', nation: 'Tây Ban Nha', flag: 'ES', club: 'Getafe', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-milla-card.webp') },
  { id: 190, name: 'W. McKennie', ovr: 121, pos: 'RM', nation: 'Mỹ', flag: 'US', club: 'Torino', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-mckennie-card.webp') },
  { id: 191, name: 'J. Quiñones', ovr: 121, pos: 'ST', nation: 'Mexico', flag: 'MX', club: 'Al Qadsiah', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-quinones-card.webp') },
  { id: 192, name: 'Aleix García', ovr: 121, pos: 'CM', nation: 'Tây Ban Nha', flag: 'ES', club: 'Leverkusen', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-aleixgarcia-card.webp') },
  { id: 193, name: 'D. Bouanga', ovr: 121, pos: 'LW', nation: 'Gabon', flag: 'GA', club: 'LAFC', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-bouanga-card.webp') },
  { id: 194, name: 'Rúben Neves', ovr: 121, pos: 'CDM', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Al Hilal', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-neves-card.webp') },
  { id: 195, name: 'J. Bednarek', ovr: 121, pos: 'CB', nation: 'Ba Lan', flag: 'PL', club: 'Porto', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-bednarek-card.webp') },
  { id: 196, name: 'S. Guirassy', ovr: 121, pos: 'ST', nation: 'Guinea', flag: 'GN', club: 'Dortmund', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-guirassy-card.webp') },
  { id: 197, name: 'P. Zieliński', ovr: 121, pos: 'CM', nation: 'Ba Lan', flag: 'PL', club: 'Inter', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-zielinski-card.webp') },
  { id: 198, name: 'Marc Cucurella', ovr: 121, pos: 'LB', nation: 'Tây Ban Nha', flag: 'ES', club: 'Chelsea', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-cucurella-card.webp') },
  { id: 199, name: 'E. Ndicka', ovr: 121, pos: 'CB', nation: 'Bờ Biển Ngà', flag: 'CI', club: 'Roma', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-ndicka-card.webp') },
  { id: 200, name: 'J. Ryerson', ovr: 121, pos: 'RWB', nation: 'Na Uy', flag: 'NO', club: 'Dortmund', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-ryerson-card.webp') },
  { id: 201, name: 'M. Akanji', ovr: 121, pos: 'CB', nation: 'Thụy Sĩ', flag: 'CH', club: 'Inter', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-akanji-card.webp') },
  { id: 202, name: 'Pablo Fornals', ovr: 121, pos: 'CAM', nation: 'Tây Ban Nha', flag: 'ES', club: 'Real Betis', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-fornals-card.webp') },
  { id: 203, name: 'V. Rongier', ovr: 121, pos: 'CM', nation: 'Pháp', flag: 'FR', club: 'Rennes', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-rongier-card.webp') },
  { id: 204, name: 'H. Wilson', ovr: 121, pos: 'RW', nation: 'Wales', flag: 'WL', club: 'Fulham', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-wilson-card.webp') },
  { id: 205, name: 'C. Tolisso', ovr: 121, pos: 'CAM', nation: 'Pháp', flag: 'FR', club: 'Lyon', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-tolisso-card.webp') },
  { id: 206, name: 'A. Thomasson', ovr: 121, pos: 'CM', nation: 'Pháp', flag: 'FR', club: 'Lens', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-thomasson-card.webp') },
  { id: 207, name: 'Wesley', ovr: 121, pos: 'LWB', nation: 'Brazil', flag: 'BR', club: 'Roma', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-wesley-card.webp') },
  { id: 208, name: 'L. Karl', ovr: 121, pos: 'CAM', nation: 'Đức', flag: 'DE', club: 'Bayern', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-karl-card.webp') },
  { id: 209, name: 'M. Maignan', ovr: 121, pos: 'GK', nation: 'Pháp', flag: 'FR', club: 'Milano', tier: 'stellar', wage: 28, cardFace: asset('/assets/ts-maignan-card.webp') },
  { id: 210, name: 'H. Koffi', ovr: 121, pos: 'GK', nation: 'Burkina Faso', flag: 'BF', club: 'Angers', tier: 'stellar', wage: 27, cardFace: asset('/assets/ts-koffi-card.webp') },
  { id: 211, name: 'M. Svilar', ovr: 121, pos: 'GK', nation: 'Serbia', flag: 'RS', club: 'Roma', tier: 'stellar', wage: 26, cardFace: asset('/assets/ts-svilar-card.webp') },
  { id: 262, name: 'Y. Begraoui', ovr: 119, pos: 'ST', nation: 'Ma-rốc', flag: 'MA', club: 'Estoril', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-begraoui-card.webp') },
  { id: 263, name: 'Borja Iglesias', ovr: 120, pos: 'ST', nation: 'Tây Ban Nha', flag: 'ES', club: 'Celta', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-borjaiglesias-card.webp') },
  { id: 264, name: 'E. Lepaul', ovr: 120, pos: 'ST', nation: 'Pháp', flag: 'FR', club: 'Rennes', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-lepaul-card.webp') },
  { id: 265, name: 'D. Welbeck', ovr: 120, pos: 'ST', nation: 'Anh', flag: 'EN', club: 'Brighton', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-welbeck-card.webp') },
  { id: 266, name: 'A. Dreyer', ovr: 120, pos: 'RW', nation: 'Đan Mạch', flag: 'DK', club: 'San Diego FC', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-dreyer-card.webp') },
  { id: 267, name: 'R. Højlund', ovr: 120, pos: 'ST', nation: 'Đan Mạch', flag: 'DK', club: 'Napoli', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-hojlund-card.webp') },
  { id: 268, name: 'T. Douvikas', ovr: 120, pos: 'ST', nation: 'Hy Lạp', flag: 'GR', club: 'Como', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-douvikas-card.webp') },
  { id: 269, name: 'Moleiro', ovr: 120, pos: 'LW', nation: 'Tây Ban Nha', flag: 'ES', club: 'Villarreal', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-moleiro-card.webp') },
  { id: 270, name: 'P. Aubameyang', ovr: 120, pos: 'ST', nation: 'Gabon', flag: 'GA', club: 'Marseille', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-aubameyang-card.webp') },
  { id: 271, name: 'Y. Carrasco', ovr: 120, pos: 'LW', nation: 'Bỉ', flag: 'BE', club: 'Al Shabab', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-carrasco-card.webp') },
  { id: 272, name: 'S. Al Dawsari', ovr: 120, pos: 'LW', nation: 'Ả Rập Xê Út', flag: 'SA', club: 'Al Hilal', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-aldawsari-card.webp') },
  { id: 273, name: 'V. Pavlidis', ovr: 120, pos: 'ST', nation: 'Hy Lạp', flag: 'GR', club: 'Benfica', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-pavlidis-card.webp') },
  { id: 274, name: 'S. Surridge', ovr: 120, pos: 'ST', nation: 'Anh', flag: 'EN', club: 'Nashville SC', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-surridge-card.webp') },
  { id: 275, name: 'A. Ueda', ovr: 120, pos: 'ST', nation: 'Nhật Bản', flag: 'JP', club: 'Feyenoord', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-ueda-card.webp') },
  { id: 276, name: 'A. Ezzalzouli', ovr: 121, pos: 'LW', nation: 'Ma-rốc', flag: 'MA', club: 'Real Betis', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-ezzalzouli-card.webp') },
  { id: 277, name: 'B. Barcola', ovr: 121, pos: 'LW', nation: 'Pháp', flag: 'FR', club: 'Paris', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-barcola-card.webp') },
  { id: 278, name: 'J. Panichelli', ovr: 121, pos: 'ST', nation: 'Argentina', flag: 'AR', club: 'Strasbourg', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-panichelli-card.webp') },
  { id: 279, name: 'C. Roldan', ovr: 118, pos: 'CM', nation: 'Mỹ', flag: 'US', club: 'Seattle Sounders', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-roldan-card.webp') },
  { id: 280, name: 'F. Aursnes', ovr: 119, pos: 'CM', nation: 'Na Uy', flag: 'NO', club: 'Benfica', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-aursnes-card.webp') },
  { id: 281, name: 'S. Berhalter', ovr: 119, pos: 'CM', nation: 'Mỹ', flag: 'US', club: 'Vancouver Whitecaps', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-berhalter-card.webp') },
  { id: 282, name: 'V. Froholdt', ovr: 119, pos: 'CM', nation: 'Đan Mạch', flag: 'DK', club: 'Porto', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-froholdt-card.webp') },
  { id: 283, name: 'Aleix Febas', ovr: 120, pos: 'CM', nation: 'Tây Ban Nha', flag: 'ES', club: 'Elche', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-febas-card.webp') },
  { id: 284, name: 'N. Vlašić', ovr: 120, pos: 'CM', nation: 'Croatia', flag: 'HR', club: 'Torino FC', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-vlasic-card.webp') },
  { id: 285, name: 'L. Camara', ovr: 120, pos: 'CM', nation: 'Senegal', flag: 'SN', club: 'Monaco', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-camara-card.webp') },
  { id: 286, name: 'K. Sano', ovr: 120, pos: 'CM', nation: 'Nhật Bản', flag: 'JP', club: 'NEC Nijmegen', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-sano-card.webp') },
  { id: 287, name: 'W. Zaïre-Emery', ovr: 121, pos: 'CM', nation: 'Pháp', flag: 'FR', club: 'Paris', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-zaireemery-card.webp') },
  { id: 288, name: 'K. Fortounis', ovr: 120, pos: 'CAM', nation: 'Hy Lạp', flag: 'GR', club: 'Al Khaleej', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-fortounis-card.webp') },
  { id: 289, name: 'A. Kramarić', ovr: 120, pos: 'CAM', nation: 'Croatia', flag: 'HR', club: 'Hoffenheim', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-kramaric-card.webp') },
  { id: 290, name: 'Evander', ovr: 120, pos: 'CAM', nation: 'Brazil', flag: 'BR', club: 'FC Cincinnati', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-evander-card.webp') },
  { id: 291, name: 'C. Baumgartner', ovr: 120, pos: 'CAM', nation: 'Áo', flag: 'AT', club: 'Leipzig', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-baumgartner-card.webp') },
  { id: 292, name: 'P. Šulc', ovr: 120, pos: 'CAM', nation: 'Séc', flag: 'CZ', club: 'Lyon', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-sulc-card.webp') },
  { id: 293, name: 'R. Zalazar', ovr: 120, pos: 'CAM', nation: 'Uruguay', flag: 'UY', club: 'Braga', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-zalazar-card.webp') },
  { id: 294, name: 'Trincão', ovr: 121, pos: 'CAM', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Sporting', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-trincao-card.webp') },
  { id: 295, name: 'Mailson', ovr: 118, pos: 'GK', nation: 'Brazil', flag: 'BR', club: 'Al Taawoun', tier: 'stellar', wage: 26, cardFace: asset('/assets/ts-mailson-card.webp') },
  { id: 296, name: 'D. St. Clair', ovr: 118, pos: 'GK', nation: 'Canada', flag: 'CA', club: 'Inter Miami', tier: 'stellar', wage: 26, cardFace: asset('/assets/ts-stclair-card.webp') },
  { id: 297, name: 'R. Koeman Jr.', ovr: 119, pos: 'GK', nation: 'Hà Lan', flag: 'NL', club: 'Telstar', tier: 'stellar', wage: 27, cardFace: asset('/assets/ts-koemanjr-card.webp') },
  { id: 298, name: 'O. Baumann', ovr: 119, pos: 'GK', nation: 'Đức', flag: 'DE', club: 'Hoffenheim', tier: 'stellar', wage: 27, cardFace: asset('/assets/ts-baumann-card.webp') },
  { id: 299, name: 'L. Carević', ovr: 119, pos: 'GK', nation: 'Montenegro', flag: 'ME', club: 'Famalicão', tier: 'stellar', wage: 27, cardFace: asset('/assets/ts-carevic-card.webp') },
  { id: 300, name: 'D. Nejašmić', ovr: 119, pos: 'CDM', nation: 'Croatia', flag: 'HR', club: 'NEC Nijmegen', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-nejasmic-card.webp') },
  { id: 301, name: 'A. Stiller', ovr: 121, pos: 'CDM', nation: 'Đức', flag: 'DE', club: 'Stuttgart', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-stiller-card.webp') },
  { id: 302, name: 'M. Akliouche', ovr: 120, pos: 'RM', nation: 'Pháp', flag: 'FR', club: 'Monaco', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-akliouche-card.webp') },
  { id: 303, name: 'B. André', ovr: 120, pos: 'CDM', nation: 'Pháp', flag: 'FR', club: 'Lille', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-andre-card.webp') },
  { id: 304, name: 'M. Perrone', ovr: 120, pos: 'CDM', nation: 'Argentina', flag: 'AR', club: 'Como', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-perrone-card.webp') },
  { id: 305, name: 'M. Palestra', ovr: 121, pos: 'RWB', nation: 'Ý', flag: 'IT', club: 'Cagliari', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-palestra-card.webp') },
  { id: 306, name: 'A. Saelemaekers', ovr: 121, pos: 'RWB', nation: 'Bỉ', flag: 'BE', club: 'Milano', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-saelemaekers-card.webp') },
  { id: 307, name: 'B. van Rooij', ovr: 119, pos: 'RB', nation: 'Hà Lan', flag: 'NL', club: 'Twente', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-vanrooij-card.webp') },
  { id: 308, name: 'A. Najar', ovr: 118, pos: 'RB', nation: 'Honduras', flag: 'HN', club: 'Nashville SC', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-najar-card.webp') },
  { id: 309, name: 'V. Coufal', ovr: 121, pos: 'RB', nation: 'Séc', flag: 'CZ', club: 'Hoffenheim', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-coufal-card.webp') },
  { id: 310, name: 'Pau Cubarsí', ovr: 121, pos: 'CB', nation: 'Tây Ban Nha', flag: 'ES', club: 'Barcelona', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-cubarsi-card.webp') },
  { id: 311, name: 'Pubill', ovr: 121, pos: 'CB', nation: 'Tây Ban Nha', flag: 'ES', club: 'Atlético', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-pubill-card.webp') },
  { id: 312, name: 'W. Pacho', ovr: 121, pos: 'CB', nation: 'Ecuador', flag: 'EC', club: 'Paris', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-pacho-card.webp') },
  { id: 313, name: 'J. Kiwior', ovr: 120, pos: 'CB', nation: 'Ba Lan', flag: 'PL', club: 'Porto', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-kiwior-card.webp') },
  { id: 314, name: 'Ibañez', ovr: 119, pos: 'CB', nation: 'Brazil', flag: 'BR', club: 'Al Ahli', tier: 'stellar', wage: 28, cardFace: asset('/assets/ts-ibanez-card.webp') },
  { id: 315, name: 'T. Watanabe', ovr: 119, pos: 'CB', nation: 'Nhật Bản', flag: 'JP', club: 'Feyenoord', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-watanabe-card.webp') },
  { id: 316, name: 'M. Simakan', ovr: 120, pos: 'CB', nation: 'Pháp', flag: 'FR', club: 'Al Nassr', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-simakan-card.webp') },
  { id: 317, name: 'T. Blackmon', ovr: 118, pos: 'CB', nation: 'Mỹ', flag: 'US', club: 'Vancouver Whitecaps', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-blackmon-card.webp') },
  { id: 318, name: 'J. Glesnes', ovr: 118, pos: 'CB', nation: 'Na Uy', flag: 'NO', club: 'LA Galaxy', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-glesnes-card.webp') },
  { id: 319, name: 'J. Schouten', ovr: 120, pos: 'CB', nation: 'Hà Lan', flag: 'NL', club: 'PSV', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-schouten-card.webp') },
  { id: 320, name: 'M. Niakhaté', ovr: 120, pos: 'CB', nation: 'Senegal', flag: 'SN', club: 'Lyon', tier: 'stellar', wage: 29, cardFace: asset('/assets/ts-niakhate-card.webp') },
  { id: 321, name: 'K. Koulibaly', ovr: 120, pos: 'CB', nation: 'Senegal', flag: 'SN', club: 'Al Hilal', tier: 'stellar', wage: 31, cardFace: asset('/assets/ts-koulibaly-card.webp') },
  { id: 322, name: 'G. Kobel', ovr: 122, pos: 'GK', nation: 'Thụy Sĩ', flag: 'CH', club: 'Dortmund', tier: 'stellar', wage: 28, cardFace: asset('/assets/ts-kobel-card.webp') },
  { id: 4459, name: 'M. Araújo', ovr: 119, pos: 'LB', nation: 'Uruguay', flag: 'UY', club: 'Sporting', tier: 'stellar', wage: 30, cardFace: asset('/assets/ts-m-araujo-card.webp') },
  { id: 212, name: 'Jairzinho', ovr: 117, pos: 'RW', nation: 'Brazil', flag: 'BR', club: 'Botafogo', tier: 'origin', wage: 30, cardFace: asset('/assets/no7-jairzinho-card.webp'), teamLogo: no7TeamLogo },
  { id: 213, name: 'H. Nakata', ovr: 115, pos: 'CAM', nation: 'Nhật Bản', flag: 'JP', club: 'Parma', tier: 'origin', wage: 28, cardFace: asset('/assets/no7-nakata-card.webp'), teamLogo: no7TeamLogo },
  { id: 214, name: 'R. Mahrez', ovr: 115, pos: 'RW', nation: 'Algeria', flag: 'DZ', club: 'Al Ahli', tier: 'origin', wage: 28, cardFace: asset('/assets/no7-mahrez-card.webp') },
  { id: 215, name: 'Pedro Neto', ovr: 115, pos: 'LW', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Chelsea', tier: 'origin', wage: 28, cardFace: asset('/assets/no7-neto-card.webp') },
  { id: 216, name: 'Ramires', ovr: 116, pos: 'CDM', nation: 'Brazil', flag: 'BR', club: 'Chelsea', tier: 'origin', wage: 28, cardFace: asset('/assets/no7-ramires-card.webp'), teamLogo: no7TeamLogo },
  { id: 217, name: 'L. Díaz', ovr: 116, pos: 'LW', nation: 'Colombia', flag: 'CO', club: 'Bayern', tier: 'origin', wage: 28, cardFace: asset('/assets/no7-diaz-card.webp') },
  { id: 218, name: 'T. Rosický', ovr: 116, pos: 'CAM', nation: 'Séc', flag: 'CZ', club: 'Arsenal', tier: 'origin', wage: 29, cardFace: asset('/assets/no7-rosicky-card.webp'), teamLogo: no7TeamLogo },
  { id: 219, name: 'H. Larsson', ovr: 116, pos: 'ST', nation: 'Thụy Điển', flag: 'SE', club: 'Celtic', tier: 'origin', wage: 29, cardFace: asset('/assets/no7-larsson-card.webp'), teamLogo: no7TeamLogo },
  { id: 220, name: 'N. Kanté', ovr: 117, pos: 'CDM', nation: 'Pháp', flag: 'FR', club: 'Al Ittihad', tier: 'origin', wage: 28, cardFace: asset('/assets/no7-kante-card.webp') },
  { id: 221, name: 'D. Beckham', ovr: 117, pos: 'RM', nation: 'Anh', flag: 'EN', club: 'Manchester Đỏ', tier: 'origin', wage: 29, cardFace: asset('/assets/no7-beckham-card.webp'), teamLogo: no7TeamLogo },
  { id: 222, name: 'Park Ji Sung', ovr: 117, pos: 'CAM', nation: 'Hàn Quốc', flag: 'KR', club: 'Manchester Đỏ', tier: 'origin', wage: 29, cardFace: asset('/assets/no7-park-card.webp'), teamLogo: no7TeamLogo },
  { id: 223, name: 'Raúl', ovr: 117, pos: 'ST', nation: 'Tây Ban Nha', flag: 'ES', club: 'Madrid', tier: 'origin', wage: 29, cardFace: asset('/assets/no7-raul-card.webp'), teamLogo: no7TeamLogo },
  { id: 224, name: 'B. Saka', ovr: 117, pos: 'RW', nation: 'Anh', flag: 'EN', club: 'Arsenal', tier: 'origin', wage: 29, cardFace: asset('/assets/no7-saka-card.webp') },
  { id: 225, name: 'K. Dalglish', ovr: 117, pos: 'CF', nation: 'Scotland', flag: 'SC', club: 'Liverpool', tier: 'origin', wage: 29, cardFace: asset('/assets/no7-dalglish-card.webp'), teamLogo: no7TeamLogo },
  { id: 226, name: 'R. Pirès', ovr: 117, pos: 'LM', nation: 'Pháp', flag: 'FR', club: 'Arsenal', tier: 'origin', wage: 30, cardFace: asset('/assets/no7-pires-card.webp'), teamLogo: no7TeamLogo },
  { id: 227, name: 'D. Forlán', ovr: 117, pos: 'ST', nation: 'Uruguay', flag: 'UY', club: 'Atlético', tier: 'origin', wage: 30, cardFace: asset('/assets/no7-forlan-card.webp'), teamLogo: no7TeamLogo },
  { id: 228, name: 'F. Ribéry', ovr: 117, pos: 'LW', nation: 'Pháp', flag: 'FR', club: 'Bayern', tier: 'origin', wage: 30, cardFace: asset('/assets/no7-ribery-card.webp'), teamLogo: no7TeamLogo },
  { id: 229, name: 'E. Cantona', ovr: 117, pos: 'CF', nation: 'Pháp', flag: 'FR', club: 'Manchester Đỏ', tier: 'origin', wage: 30, cardFace: asset('/assets/no7-cantona-card.webp'), teamLogo: no7TeamLogo },
  { id: 230, name: 'E. Butragueño', ovr: 117, pos: 'CF', nation: 'Tây Ban Nha', flag: 'ES', club: 'Madrid', tier: 'origin', wage: 30, cardFace: asset('/assets/no7-butragueno-card.webp'), teamLogo: no7TeamLogo },
  { id: 231, name: 'H. Son', ovr: 117, pos: 'LW', nation: 'Hàn Quốc', flag: 'KR', club: 'Los Angeles FC', tier: 'origin', wage: 30, cardFace: asset('/assets/no7-son-card.webp') },
  { id: 232, name: 'G. Best', ovr: 118, pos: 'RW', nation: 'Bắc Ireland', flag: 'NI', club: 'Manchester Đỏ', tier: 'origin', wage: 30, cardFace: asset('/assets/no7-best-card.webp'), teamLogo: no7TeamLogo },
  { id: 233, name: 'Luís Figo', ovr: 118, pos: 'RW', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Barcelona', tier: 'origin', wage: 31, cardFace: asset('/assets/no7-figo-card.webp'), teamLogo: no7TeamLogo },
  { id: 234, name: 'A. Shevchenko', ovr: 118, pos: 'ST', nation: 'Ukraine', flag: 'UA', club: 'Milano', tier: 'origin', wage: 31, cardFace: asset('/assets/no7-shevchenko-card.webp'), teamLogo: no7TeamLogo },
  { id: 235, name: 'Cristiano Ronaldo', ovr: 119, pos: 'RW', nation: 'Bồ Đào Nha', flag: 'PT', club: 'Al Nassr', tier: 'origin', wage: 32, cardFace: asset('/assets/no7-ronaldo-card.webp') },
  ...primePlayers,
  ...vietnamPlayers,
  ...prmPlayers,
  ...mdlPlayers,
  ...ambPlayers,
  ...ucPlayers,
  ...wgPlayers,
  ...utPlayers,
  ...cuPlayers,
  ...gruPlayers,
  ...rtnPlayers,
  ...dcPlayers,
  ...ccPlayers,
  ...bldPlayers,
  ...wbPlayers,
  ...sptPlayers,
  ...bdoPlayers,
  ...hw23Players,
  ...ep24Players,
  ...ptgPlayers,
  ...lePlayers,
  ...hgPlayers,
  ...splPlayers,
  ...lnPlayers,
  ...faPlayers,
  ...lolPlayers,
  ...capPlayers,
  ...boe21Players,
  ...btbPlayers,
  ...ebsPlayers,
  ...juventusPlayers,
  ...jnmPlayers,
  ...hr25Players,
  ...up26Players,
  ...livePlayers,
  ...hr24Players,
  ...chelseaPlayers,
  ...hr26Players,
  ...ldPlayers,
  ...wsPlayers,
  ...elPlayers,
  ...tsubasaPlayers,
  ...narutoPlayers,
  ...dcbPlayers,
  ...tklPlayers,
  ...drPlayers,
  ...ts25Players,
  ...ty26Players,
  ...mlPlayers,
  ...myPlayers,
  ...customPlayers,   // thẻ riêng sự kiện Tạo thẻ ở mùa có file sinh tự động (src/customPlayers.ts)
  ...dbPlayers,
  ...pxrPlayers,
  ...ucl25Players,
  ...facPlayers,
  ...ty26nPlayers,
  ...bluelockPlayers,
  ...chPlayers,
]);
// Ảnh gói / đường hầm 26TS dùng chung cho gói 26TS và 26TS +5 (mothe.html nhúng ảnh theo từng chỗ ghi đường dẫn).
const ts26Art = { back: asset('/assets/ts26-back.webp'), tunnel: asset('/assets/ts26-tunnel.webp') };
// Định nghĩa gốc của từng mùa: màu, ảnh gói, đường hầm, sân khấu (gói hỗn hợp lấy theo mùa đầu tiên), nhãn mùa, và mẫu để trang quản trị
// khôi phục gói mặc định đã xoá. Danh sách gói bán trong Shop lấy từ src/packs.json (sửa ở trang quản trị).
export const defaultPacks: Pack[] = [
  { id: 'eternal', name: 'ICONTM (ALL)', short: 'TM', price: 1500000, weights: [0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'Nơi những huyền thoại trở lại.', range: '117–128', color: 'gold', back: asset('/assets/icon-tm-back.webp'), tunnel: asset('/assets/itm-tunnel.webp'), accent: '#ffd23f', stage: { top: '#b8893a', ring: '#fff0c2' } },
  { id: 'stellar', name: '26TOTS (ALL)', short: '26TS', price: 500000, weights: [0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'Tỏa sáng cùng những ngôi sao.', range: '118–126', color: 'blue', ...ts26Art, accent: '#4f8dff', stage: { top: '#1f45c8', ring: '#8fb0ff' } },
  { id: 'stellar5', name: '26TOTS (ALL) +5', short: '26TS', price: 4800000, weights: [0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], levels: [5, 5], description: 'Ngôi sao 26TS ở sẵn cấp +5.', range: '124–132', color: 'blue', ...ts26Art, accent: '#4f8dff', stage: { top: '#1f45c8', ring: '#8fb0ff' } },
  { id: 'origin', name: 'NO.7 (ALL)', short: 'NO.7', price: 100000, weights: [100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: '24 ngôi sao mang dấu ấn số 7.', range: '116–120', color: 'silver', back: asset('/assets/no7-back.webp'), tunnel: asset('/assets/no7-tunnel.webp'), stage: { top: '#5b6b7d', ring: '#d5e1eb' } },
  { id: 'prime', name: 'INFINITE PRIME (ALL)', short: 'IP', price: 2000000, weights: [0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'Đỉnh cao không giới hạn.', range: '124–136', color: 'gold', back: asset('/assets/prime-back.webp'), tunnel: asset('/assets/prime-tunnel.webp'), accent: '#e0473f', stage: { top: '#8e1420', ring: '#ffd98a', led: '#ffcf6b' } },
  { id: 'vietnam', name: 'VIETNAM (ALL)', short: 'VN', price: 1000000, weights: [0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'Những ngôi sao mang màu cờ sắc áo Việt Nam.', range: '106–120', color: 'red', back: asset('/assets/vietnam-back.webp'), tunnel: asset('/assets/vietnam-tunnel.webp'), accent: '#e8453c', stage: { top: '#a3121c', ring: '#f2c75c', led: '#ffd66b' } },
  { id: 'prm', name: 'PRIME (ALL)', short: 'PRM', price: 1800000, weights: [0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'Những ngôi sao rực lửa của mùa PRIME.', range: '119–126', color: 'red', back: asset('/assets/prm-back.webp'), tunnel: asset('/assets/prm-tunnel.webp'), accent: '#f06a2a', stage: { top: '#7d1208', ring: '#f3c56b', led: '#ffb24a' } },
  { id: 'mdl', name: 'MEDALIST (ALL)', short: 'MDL', price: 800000, weights: [0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'Những nhà vô địch mang huy chương.', range: '105–120', color: 'gold', back: asset('/assets/mdl-back.webp'), tunnel: asset('/assets/mdl-tunnel.webp'), accent: '#d8b45a', stage: { top: '#1f2a5c', ring: '#f0d38a', led: '#f4dc9c' } },
  { id: 'amb', name: 'FC AMBASSADOR (ALL)', short: 'FCA', price: 900000, weights: [0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'Những đại sứ của FC.', range: '114–120', color: 'green', back: asset('/assets/amb-back.webp'), tunnel: asset('/assets/amb-tunnel.webp'), accent: '#2fd35a', stage: { top: '#0d5a22', ring: '#8dffa8', led: '#6dff8f' } },
  // Mùa UC (UNTOUCHABLE CHAMPIONS): 112 thẻ ở ucPlayers.ts.
  { id: 'uc', name: 'UC (ALL)', short: 'UC', price: 2000000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'UNTOUCHABLE CHAMPIONS · những nhà vô địch không thể chạm tới.', range: '117–126', color: 'purple', back: asset('/assets/uc-back.webp'), tunnel: asset('/assets/uc-tunnel.webp'), accent: '#a855f7', stage: { top: '#4c1d95', ring: '#e9d5ff', led: '#d8b4fe' } },
  // Mùa WG (WARRIORS OF GLORY): 155 thẻ ở wgPlayers.ts.
  { id: 'wg', name: 'WG (ALL)', short: 'WG', price: 92800, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'WARRIORS OF GLORY · những chiến binh vinh quang khoác áo đội tuyển.', range: '114–123', color: 'gold', back: asset('/assets/wg-back.webp'), tunnel: asset('/assets/wg-tunnel.webp'), accent: '#f59e2b', stage: { top: '#7a3a10', ring: '#ffe2a6', led: '#ffc670' } },
  // Mùa UT (UNEXPECTED TRANSFER): 134 thẻ ở utPlayers.ts.
  { id: 'ut', name: 'UT (ALL)', short: 'UT', price: 12700, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'UNEXPECTED TRANSFER · những vụ chuyển nhượng bất ngờ.', range: '111–120', color: 'purple', back: asset('/assets/ut-back.webp'), tunnel: asset('/assets/ut-tunnel.webp'), accent: '#8b5cf6', stage: { top: '#3b1a78', ring: '#ddd6fe', led: '#c4b5fd' } },
  // Mùa CU (CHAMPIONS OF EUROPE): 167 thẻ ở cuPlayers.ts.
  { id: 'cu', name: 'CU (ALL)', short: 'CU', price: 14900, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'CHAMPIONS OF EUROPE · những nhà vô địch châu Âu.', range: '111–120', color: 'purple', back: asset('/assets/cu-back.webp'), tunnel: asset('/assets/cu-tunnel.webp'), accent: '#6d5cf6', stage: { top: '#2e1f78', ring: '#fde68a', led: '#c7b8ff' } },
  // Mùa GRU (GREATEST RUNNER-UPS): 176 thẻ ở gruPlayers.ts.
  { id: 'gru', name: 'GRU (ALL)', short: 'GRU', price: 11200, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'GREATEST RUNNER-UPS · những á quân vĩ đại.', range: '108–120', color: 'green', back: asset('/assets/gru-back.webp'), tunnel: asset('/assets/gru-tunnel.webp'), accent: '#2bb5a4', stage: { top: '#0e3b39', ring: '#f3d9b8', led: '#7fe3d4' } },
  // Mùa RTN (RETURNEES): 135 thẻ ở rtnPlayers.ts.
  { id: 'rtn', name: 'RTN (ALL)', short: 'RTN', price: 1530, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'RETURNEES · những ngôi sao trở lại.', range: '109–120', color: 'gold', back: asset('/assets/rtn-back.webp'), tunnel: asset('/assets/rtn-tunnel.webp'), accent: '#e0b04f', stage: { top: '#1c2f5e', ring: '#f3d79a', led: '#ffd98a' } },
  // Mùa DC (DECADE): 135 thẻ ở dcPlayers.ts.
  { id: 'dc', name: 'DC (ALL)', short: 'DC', price: 2490, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'DECADE · những ngôi sao của một thập kỷ.', range: '106–120', color: 'gold', back: asset('/assets/dc-back.webp'), tunnel: asset('/assets/dc-tunnel.webp'), accent: '#d4ad6a', stage: { top: '#1d1a15', ring: '#ecd3a0', led: '#f5d996' } },
  // Mùa CC (CENTURY CLUB): 111 thẻ ở ccPlayers.ts.
  { id: 'cc', name: 'CC (ALL)', short: 'CC', price: 15900, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'CENTURY CLUB · câu lạc bộ những người trăm trận.', range: '107–120', color: 'purple', back: asset('/assets/cc-back.webp'), tunnel: asset('/assets/cc-tunnel.webp'), accent: '#d6b25e', stage: { top: '#2a1a5e', ring: '#ead08e', led: '#f4d88f' } },
  // Mùa BLD (BEST LEGENDS): 88 thẻ ở bldPlayers.ts.
  { id: 'bld', name: 'BLD (ALL)', short: 'BLD', price: 3070, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'BEST LEGENDS · những huyền thoại xuất sắc nhất.', range: '104–120', color: 'gold', back: asset('/assets/bld-back.webp'), tunnel: asset('/assets/bld-tunnel.webp'), accent: '#e6c27a', stage: { top: '#1c1914', ring: '#f2dcab', led: '#f7e0a6' } },
  // Mùa WB (WONDERBOYS): 198 thẻ ở wbPlayers.ts.
  { id: 'wb', name: 'WB (ALL)', short: 'WB', price: 29500, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'WONDERBOYS · những tài năng kiệt xuất.', range: '106–120', color: 'purple', back: asset('/assets/wb-back.webp'), tunnel: asset('/assets/wb-tunnel.webp'), accent: '#a07cff', stage: { top: '#2c1670', ring: '#e8cf86', led: '#c9b2ff' } },
  { id: 'hw23', name: '23HW (ALL)', short: '23HW', price: 1640, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: '23 HARD WORKER · những ngôi sao bền bỉ trên sân cỏ.', range: '111–120', color: 'purple', back: asset('/assets/hw23-back.png'), tunnel: asset('/assets/hw23-tunnel.png'), accent: '#deea49', stage: { top: '#29112c', ring: '#deea49', led: '#ee66ba' } },
  { id: 'bdo', name: 'BDO (ALL)', short: 'BDO', price: 14300, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'BALLON D’OR · những huyền thoại Quả bóng vàng.', range: '104–120', color: 'gold', back: asset('/assets/bdo-back.png'), tunnel: asset('/assets/bdo-tunnel.png'), accent: '#d6b253', stage: { top: '#292319', ring: '#f1dca0', led: '#edc967' } },
  // Mùa SPT (SPARTAN): 118 thẻ ở sptPlayers.ts.
  { id: 'spt', name: 'SPT (ALL)', short: 'SPT', price: 110000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'SPARTAN · những chiến binh Sparta.', range: '115–125', color: 'red', back: asset('/assets/spt-back.webp'), tunnel: asset('/assets/spt-tunnel.webp'), accent: '#d8452c', stage: { top: '#3a120c', ring: '#f0c27a', led: '#ff9a5c' } },
  // Mùa 24EP (24 ENERGETIC PLAYER): 208 thẻ ở ep24Players.ts.
  { id: 'ep24', name: '24EP (ALL)', short: '24EP', price: 9130, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: '24 ENERGETIC PLAYER · những cầu thủ tràn năng lượng.', range: '111–120', color: 'gold', back: asset('/assets/ep24-back.webp'), tunnel: asset('/assets/ep24-tunnel.webp'), accent: '#f2e21c', stage: { top: '#1c1a06', ring: '#f5e03a', led: '#fff36a' } },
  // Mùa PTG (PATH TO GLORY): 165 thẻ ở ptgPlayers.ts.
  { id: 'ptg', name: 'PTG (ALL)', short: 'PTG', price: 51500, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'PATH TO GLORY · con đường đến vinh quang.', range: '111–123', color: 'purple', back: asset('/assets/ptg-back.webp'), tunnel: asset('/assets/ptg-tunnel.webp'), accent: '#9b5cff', stage: { top: '#2a1066', ring: '#3df2a0', led: '#c7a6ff' } },
  { id: 'le', name: 'LE (ALL)', short: 'LE', price: 51500, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'LEGEND OF EUROPA · những huyền thoại châu Âu.', range: '112–120', color: 'gold', back: asset('/assets/le-back.webp'), tunnel: asset('/assets/le-tunnel.webp'), accent: '#e7c874', stage: { top: '#006c70', ring: '#e7c874', led: '#12a59b' } },
  { id: 'hg', name: 'HG (ALL)', short: 'HG', price: 15000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'HOME GROWN · những ngôi sao trưởng thành từ lò đào tạo.', range: '112–120', color: 'purple', back: asset('/assets/hg-back.webp'), tunnel: asset('/assets/hg-tunnel.webp'), accent: '#b454ed', stage: { top: '#62216e', ring: '#ffd14a', led: '#efff36' } },
  { id: 'spl', name: 'SPL (ALL)', short: 'SPL', price: 2050, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'SPOTLIGHT · những ngôi sao dưới ánh đèn sân khấu.', range: '113–120', color: 'purple', back: asset('/assets/spl-back.webp'), tunnel: asset('/assets/spl-tunnel.webp'), accent: '#6ff7cd', stage: { top: '#34327b', ring: '#b78cff', led: '#6ff7cd' } },
  { id: 'ln', name: 'LN (ALL)', short: 'LN', price: 5950, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'LEGENDARY NUMBERS · những số áo huyền thoại.', range: '113–120', color: 'blue', back: asset('/assets/ln-back.webp'), tunnel: asset('/assets/ln-tunnel.webp'), accent: '#d9ff3c', stage: { top: '#172bb8', ring: '#d0daff', led: '#d9ff3c' } },
  { id: 'fa', name: 'FA (ALL)', short: 'FA', price: 2400, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'FREE AGENT · những ngôi sao tự do.', range: '113–120', color: 'blue', back: asset('/assets/fa-back.webp'), tunnel: asset('/assets/fa-tunnel.webp'), accent: '#cad8ff', stage: { top: '#1637b0', ring: '#f7fbff', led: '#cad8ff' } },
  { id: 'lol', name: 'LOL (ALL)', short: 'LOL', price: 2370, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'LEGEND OF THE LOAN · những dấu ấn từ bản hợp đồng cho mượn.', range: '112–120', color: 'purple', back: asset('/assets/lol-back.webp'), tunnel: asset('/assets/lol-tunnel.webp'), accent: '#e22b97', stage: { top: '#5a1c82', ring: '#ff9cdb', led: '#b96afa' } },
  { id: 'cap', name: 'CAP (ALL)', short: 'CAP', price: 8170, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'CAPTAIN CLASS · dấu ấn của những người thủ lĩnh.', range: '117–120', color: 'blue', back: asset('/assets/cap-back.webp'), tunnel: asset('/assets/cap-tunnel.webp'), accent: '#62e8ff', stage: { top: '#123cc9', ring: '#ff7b32', led: '#62e8ff' } },
  { id: 'boe21', name: 'BOE21 (ALL)', short: 'E21', price: 4430, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'BEST OF EUROPE 21 · những ngôi sao châu Âu năm 2021.', range: '115–120', color: 'gold', back: asset('/assets/boe21-back.webp'), tunnel: asset('/assets/boe21-tunnel.webp'), accent: '#ff981e', stage: { top: '#bd2909', ring: '#ffd053', led: '#ffb936' } },
  { id: 'btb', name: 'BTB (ALL)', short: 'BTB', price: 7280, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'BACK TO BACK · những chiến thắng nối tiếp.', range: '118–120', color: 'green', back: asset('/assets/btb-back.webp'), tunnel: asset('/assets/btb-tunnel.webp'), accent: '#00b5b8', stage: { top: '#075659', ring: '#ff386b', led: '#f8ff38' } },
  { id: 'ebs', name: 'EBS (ALL)', short: 'EBS', price: 5640, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'EUROPEAN BEST STARS · những ngôi sao hàng đầu châu Âu.', range: '115–120', color: 'blue', back: asset('/assets/ebs-back.webp'), tunnel: asset('/assets/ebs-tunnel.webp'), accent: '#3294ce', stage: { top: '#175694', ring: '#e8e3af', led: '#aadfff' } },
  { id: 'juventus', name: 'JVA (ALL)', short: 'JUVENTUS', price: 5200, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'AMBASSADOR JUVENTUS · những dấu ấn của Bà đầm già.', range: '114–120', color: 'silver', back: asset('/assets/juventus-back.webp'), tunnel: asset('/assets/juventus-tunnel.webp'), accent: '#c9c8c1', stage: { top: '#343434', ring: '#f0eee2', led: '#bfc0bd' } },
  { id: 'jnm', name: 'JNM (ALL)', short: 'JNM', price: 4330, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'JOURNEYMAN · những hành trình làm nên huyền thoại.', range: '113–120', color: 'gold', back: asset('/assets/jnm-back.webp'), tunnel: asset('/assets/jnm-tunnel.webp'), accent: '#d4b25d', stage: { top: '#425d1f', ring: '#ffd48a', led: '#b84ca0' } },
  // Mùa 25HR (25 HEROES): 20 thẻ ở hr25Players.ts.
  { id: 'hr25', name: '25HR (ALL)', short: '25HR', price: 115000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: '25 HEROES · những người hùng làm nên lịch sử.', range: '114–120', color: 'red', back: asset('/assets/hr25-back.webp'), tunnel: asset('/assets/hr25-tunnel.webp'), accent: '#ff4fa3', stage: { top: '#5a0a2e', ring: '#ff9ad5', led: '#ff4fa3' } },
  // Mùa 26UP: 98 thẻ ở up26Players.ts.
  { id: 'up26', name: '26UP (ALL)', short: '26UP', price: 1660000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: '26UP · những ngôi sao bứt phá mùa giải.', range: '120–125', color: 'gold', back: asset('/assets/up26-back.webp'), tunnel: asset('/assets/up26-tunnel.webp'), accent: '#e3c27f', stage: { top: '#3a2414', ring: '#f3e2bd', led: '#f0cf8a' } },
  // Mùa LIVE: 32 thẻ ở livePlayers.ts, giá theo công thức riêng (livePrice ở group-price.ts).
  { id: 'live', name: 'LIVE (ALL)', short: 'LIVE', price: 1000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'LIVE · chỉ số theo phong độ thật của mùa giải.', range: '65–84', color: 'green', back: asset('/assets/live-back.webp'), tunnel: asset('/assets/live-tunnel.webp'), accent: '#1fe36b', stage: { top: '#0d1a13', ring: '#1fe36b', led: '#1fe36b' } },
  // Mùa 24HR (24 HEROES): 14 thẻ ở hr24Players.ts.
  { id: 'hr24', name: '24HR (ALL)', short: '24HR', price: 39300, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: '24 HEROES · những người hùng làm nên lịch sử.', range: '114–120', color: 'gold', back: asset('/assets/hr24-back.webp'), tunnel: asset('/assets/hr24-tunnel.webp'), accent: '#ff9a3d', stage: { top: '#3d1a05', ring: '#ffd27a', led: '#ff9a3d' } },
  // Mùa CA (AMBASSADOR CHELSEA FC): 17 thẻ ở chelseaPlayers.ts.
  { id: 'chelsea', name: 'CA (ALL)', short: 'CHELSEA', price: 7130, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'AMBASSADOR CHELSEA FC · những huyền thoại của The Blues.', range: '114–120', color: 'blue', back: asset('/assets/chelsea-back.webp'), tunnel: asset('/assets/chelsea-tunnel.webp'), accent: '#6f8dff', stage: { top: '#0a1440', ring: '#dfe6ff', led: '#6f8dff' } },
  // Mùa 26HR (26 HEROES): 9 thẻ ở hr26Players.ts.
  { id: 'hr26', name: '26HR (ALL)', short: '26HR', price: 1590000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: '26 HEROES · những người hùng làm nên lịch sử.', range: '118–122', color: 'purple', back: asset('/assets/hr26-back.webp'), tunnel: asset('/assets/hr26-tunnel.webp'), accent: '#c79bff', stage: { top: '#1a0a3a', ring: '#f3d9ff', led: '#c79bff' } },
  // Mùa LD (LAST DANCE): 16 thẻ ở ldPlayers.ts. Ảnh gói ld-back tạm do scripts/make-ld-art.py vẽ, chờ ảnh thật của người dùng.
  { id: 'ld', name: 'LD (ALL)', short: 'LD', price: 62900, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'LAST DANCE · điệu nhảy cuối cùng của những huyền thoại.', range: '115–120', color: 'red', back: asset('/assets/ld-back.webp'), tunnel: asset('/assets/ld-tunnel.webp'), accent: '#e0505a', stage: { top: '#2a0a0c', ring: '#f1dfc4', led: '#e0505a' } },
  // Mùa WS (WINNING STREAK): 98 thẻ ở wsPlayers.ts (scripts/import-ws.py).
  { id: 'ws', name: 'WS (ALL)', short: 'WS', price: 961000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'WINNING STREAK · chuỗi trận thắng của những ngôi sao.', range: '118–122', color: 'blue', back: asset('/assets/ws-back.webp'), tunnel: asset('/assets/ws-tunnel.webp'), accent: '#e8c06a', stage: { top: '#0b1a3d', ring: '#e8c06a', led: '#3a6fd8' } },
  // Mùa EL (ETERNAL LEGENDS): 92 thẻ ở elPlayers.ts (scripts/import-el.py).
  { id: 'el', name: 'EL (ALL)', short: 'EL', price: 394000000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'ETERNAL LEGENDS · những huyền thoại bất tử của bóng đá.', range: '127–137', color: 'gold', back: asset('/assets/el-back.webp'), tunnel: asset('/assets/el-tunnel.webp'), accent: '#e8cf8a', stage: { top: '#16110a', ring: '#e8cf8a', led: '#f3ead4' } },
  // Mùa TSUBASA (CAPTAIN TSUBASA): 18 thẻ ở tsubasaPlayers.ts (scripts/import-tsubasa.py).
  { id: 'tsubasa', name: 'TSUBASA (ALL)', short: 'TSUBASA', price: 28300000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'CAPTAIN TSUBASA · huyền thoại sánh bước cùng các nhân vật Tsubasa.', range: '124–130', color: 'blue', back: asset('/assets/tsubasa-back.webp'), tunnel: asset('/assets/tsubasa-tunnel.webp'), accent: '#7fb2ff', stage: { top: '#0b1430', ring: '#7fb2ff', led: '#e8f0ff' } },
  // Mùa CH (CONTINENTAL HEROES, mã FC Online 845): 151 thẻ ở chPlayers.ts (scripts/import-ch.py), thẻ dựng từ khung trống + chân dung.
  { id: 'ch', name: 'CH (ALL)', short: 'CH', price: 416000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'CONTINENTAL HEROES · người hùng các giải châu lục.', range: '111–121', color: 'red', back: asset('/assets/ch-back.webp'), tunnel: asset('/assets/ch-tunnel.webp'), accent: '#ff3d7f', stage: { top: '#1a0b3a', ring: '#ff3d7f', led: '#5fd4ff' } },
  // Mùa NARUTO (NARUTO SHIPPUDEN, 2026-11-25): thẻ ở narutoPlayers.ts (scripts/import-naruto.py). Giá gói ≈ 4,45% giá +1 trung bình như các mùa khác — thêm cầu thủ thì tính lại.
  { id: 'naruto', name: 'NARUTO (ALL)', short: 'NARUTO', price: 3380000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'NARUTO SHIPPUDEN · mùa thẻ chủ đề Naruto.', range: '132–136', color: 'gold', back: asset('/assets/naruto-back.webp'), tunnel: asset('/assets/naruto-tunnel.webp'), accent: '#ff8a1f', stage: { top: '#1c0f06', ring: '#ff8a1f', led: '#4fd2ff' } },
  // Mùa DCB (DRAMATIC COMEBACKS, mã FC Online 846, 2026-11-25): 67 thẻ ở dcbPlayers.ts (scripts/import-dcb.py, dữ liệu fifaaddict + Garena).
  { id: 'dcb', name: 'DCB (ALL)', short: 'DCB', price: 221000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'DRAMATIC COMEBACKS · những màn lội ngược dòng kinh điển.', range: '110–120', color: 'gold', back: asset('/assets/dcb-back.webp'), tunnel: asset('/assets/dcb-tunnel.webp'), accent: '#c9a24a', stage: { top: '#5a0e14', ring: '#e6c172', led: '#ffd98a' } },
  // Mùa TKL (THREE KINGDOMS LEGEND, 2026-11-25): 5 thẻ ở tklPlayers.ts (scripts/import-tkl.py, ảnh thẻ người dùng gửi). Giá gói ≈ 4,45% giá +1 trung bình.
  { id: 'tkl', name: 'TKL (ALL)', short: 'TKL', price: 8580, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'THREE KINGDOMS LEGEND · huyền thoại Tam Quốc.', range: '118–120', color: 'gold', back: asset('/assets/tkl-back.webp'), tunnel: asset('/assets/tkl-tunnel.webp'), accent: '#d8452a', stage: { top: '#6a1a10', ring: '#f4c060', led: '#f4c060' } },
  // Mùa DR (DERBY RIVALS, mã FC Online 881, 2026-11-30): 35 thẻ ở drPlayers.ts (scripts/import-dr.py, dữ liệu fifaaddict.com). Giá gói ≈ 4,43% giá +1 trung bình.
  { id: 'dr', name: 'DR (ALL)', short: 'DR', price: 4980000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: 'DERBY RIVALS · huyền thoại của những trận derby rực lửa.', range: '120–126', color: 'gold', back: asset('/assets/dr-back.webp'), tunnel: asset('/assets/dr-tunnel.webp'), accent: '#d9b878', stage: { top: '#2a2016', ring: '#ecd6a0', led: '#ffe2a8' } },
  // Mùa 25TS (25 TEAM OF THE SEASON, mã FC Online 844, 2026-11-30): 161 thẻ ở ts25Players.ts (scripts/import-ts25.py, dữ liệu fifaaddict.com). Giá gói ≈ 4,48% giá +1 trung bình.
  { id: 'ts25', name: '25TOTS (ALL)', short: '25TS', price: 649000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0], description: '25 TEAM OF THE SEASON · đội hình tiêu biểu mùa giải 2024/25.', range: '115–122', color: 'blue', back: asset('/assets/ts25-back.webp'), tunnel: asset('/assets/ts25-tunnel.webp'), accent: '#5cc4ff', stage: { top: '#0b2350', ring: '#e6c77a', led: '#8fe3ff' } },
  // Mùa 26TY (26 TEAM OF THE YEAR, mã FC Online 854, 2026-12-03): 23 thẻ ở ty26Players.ts (scripts/import-ty26.py, dữ liệu fifaaddict.com). Giá gói ≈ 4,48% giá +1 trung bình.
  { id: 'ty26', name: '26TOTY (ALL)', short: '26TY', price: 7620000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0], description: '26 TEAM OF THE YEAR · đội hình tiêu biểu năm 2026.', range: '121–126', color: 'blue', back: asset('/assets/ty26-back.webp'), tunnel: asset('/assets/ty26-tunnel.webp'), accent: '#6f9bff', stage: { top: '#0a1650', ring: '#e6cf8a', led: '#8fb4ff' } },
  // Mùa ML (MYTHICAL LEGEND, 2026-12-04): 1 thẻ G. Bale ở mlPlayers.ts (scripts/import-ml.py, ảnh thẻ người dùng gửi). Giá gói ≈ 4,45% giá +1 — thêm cầu thủ thì tính lại.
  { id: 'ml', name: 'ML (ALL)', short: 'ML', price: 133000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0], description: 'MYTHICAL LEGEND · huyền thoại thần thoại.', range: '120–120', color: 'gold', back: asset('/assets/ml-back.webp'), tunnel: asset('/assets/ml-tunnel.webp'), accent: '#e2531c', stage: { top: '#6a1a0c', ring: '#f6c25a', led: '#f6c25a' } },
  // Mùa MY (MYTHIC, 2026-12-06): 100 thẻ (50 + đợt 2 thêm 50) ở myPlayers.ts (scripts/import-my.py; người dùng gửi danh sách + ảnh gói / hầm / logo / khung động). Giá gói ≈ 4,45% giá +1 trung bình như ML.
  { id: 'my', name: 'MY (ALL)', short: 'MY', price: 8560000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0, 0], description: 'MYTHIC · thần thoại vượt trên Eternal Legends.', range: '130–138', color: 'gold', back: asset('/assets/my-back.webp'), tunnel: asset('/assets/my-tunnel.webp'), accent: '#2bb7c4', stage: { top: '#3a1a26', ring: '#7fe6ef', led: '#e8b9a8' } },
  // Mùa DB (DRAGON BALL, độc quyền TFC VIP, 2026-12-09): người dùng gửi ảnh gói / hầm / logo / huy hiệu / khung thẻ trống (scripts/import-db.py), cầu thủ thêm sau.
  // Giá gói TẠM 1.000.000 tới khi có cầu thủ (tính lại ≈ 4,45% giá +1 trung bình như MY).
  { id: 'db', name: 'DB (ALL)', short: 'DB', price: 9850000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0, 0], description: 'DRAGON BALL · mùa độc quyền TFC VIP.', range: '131–138', color: 'gold', back: asset('/assets/db-back.webp'), tunnel: asset('/assets/db-tunnel.webp'), accent: '#ff8a1f', stage: { top: '#123a7a', ring: '#ffc63a', led: '#ff8a1f' } },
  // Mùa PXR (PHOENIX RISING, độc quyền TFC VIP, 2026-12-15): người dùng gửi ảnh gói / hầm / logo phượng hoàng, khung mùa động (outputs/Phoenix.webp)
  // và khung thẻ trống động (C:\workspace\phoenix) — scripts/import-pxr.py; 31 cầu thủ người dùng gửi cùng ngày (id 4855–4885, scripts/import-pxr-cards.py). Giá gói ≈ 4,45% giá +1 trung bình như MY / DB.
  { id: 'pxr', name: 'PXR (ALL)', short: 'PXR', price: 13000000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0], description: 'PHOENIX RISING · mùa độc quyền TFC VIP.', range: '133–139', color: 'gold', back: asset('/assets/pxr-back.webp'), tunnel: asset('/assets/pxr-tunnel.webp'), accent: '#e8452a', stage: { top: '#3a0c08', ring: '#ffc24a', led: '#ff6a2a' } },
  // Mùa 25UCL (25 UEFA CHAMPIONS LEAGUE, mã FC Online 856, 2026-12-22): 361 thẻ ở ucl25Players.ts (scripts/import-ucl25.py, dữ liệu fifaaddict.com). Giá gói ≈ 4,45% giá +1 trung bình.
  { id: 'ucl25', name: '25UCL (ALL)', short: '25UCL', price: 2630, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0, 0], description: '25 UEFA CHAMPIONS LEAGUE · những ngôi sao Champions League mùa 2025.', range: '100–124', color: 'blue', back: asset('/assets/ucl25-back.webp'), tunnel: asset('/assets/ucl25-tunnel.webp'), accent: '#3f7dff', stage: { top: '#071660', ring: '#7fe0ff', led: '#8fb4ff' } },
  // Mùa FAC (FOOTBALL ASSOCIATION CHAMPIONS, mã FC Online 852, 2026-12-22): 191 thẻ ở facPlayers.ts (scripts/import-fac.py, dữ liệu fifaaddict.com). Giá gói ≈ 4,45% giá +1 trung bình.
  { id: 'fac', name: 'FAC (ALL)', short: 'FAC', price: 3440, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0, 0], description: 'FOOTBALL ASSOCIATION CHAMPIONS · những nhà vô địch cúp quốc gia.', range: '111–122', color: 'orange', back: asset('/assets/fac-back.webp'), tunnel: asset('/assets/fac-tunnel-v2.webp'), accent: '#e08a4a', stage: { top: '#06222b', ring: '#e8a066', led: '#8fe0e6' } },
  // Mùa 26TY-N (26 TOTY NOMINEE, mã FC Online 855, 2026-12-22): 77 thẻ ở ty26nPlayers.ts (scripts/import-ty26n.py, dữ liệu fifaaddict.com). Giá gói ≈ 4,45% giá +1 trung bình.
  { id: 'ty26n', name: '26TY-N (ALL)', short: '26TY-N', price: 10900, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100, 0], description: '26 TOTY NOMINEE · những ứng viên Đội hình xuất sắc nhất năm 2026.', range: '115–123', color: 'blue', back: asset('/assets/ty26n-back.webp'), tunnel: asset('/assets/ty26n-tunnel.webp'), accent: '#2f62e0', stage: { top: '#0a1440', ring: '#d8dee8', led: '#a9c4ff' } },
  // Mùa BLUE LOCK (độc quyền TFC VIP, người dùng 2026-12-23: ảnh gói + danh sách 102 cầu thủ, "chỉ tối đa mức +1 là 139"): thẻ dựng từ khung thẻ 3D Break Limit
  // (scripts/import-bluelock.py + import-bluelock-cards.py, id 5553–5654); nền mùa (bluelock-tunnel.webp) người dùng gửi 2026-12-23. Giá gói ≈ 4,45% giá +1 trung bình như MY / DB / PXR.
  { id: 'bluelock', name: 'BL (ALL)', short: 'BL', price: 13100000, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 100], description: 'BLUE LOCK · mùa độc quyền TFC VIP.', range: '129–139', color: 'blue', back: asset('/assets/bluelock-back.webp'), backAspect: .802, tunnel: asset('/assets/bluelock-tunnel.webp'), accent: '#2f8cff', stage: { top: '#06143a', ring: '#6fb8ff', led: '#2f8cff' } },
];
// Mỗi gói trong src/packs.json: màu, đường hầm, sân khấu và màu Shop lấy theo gói gốc của mùa đầu tiên;
// back = ảnh ghép ở trang quản trị (/assets/custom/…), null = ảnh gói gốc của mùa đầu tiên. title = chữ in khi ghép ảnh.
export type CustomPackData = { id: string; name: string; short: string; title: string; seasons: Tier[]; minOvr: number | null; topPrice?: number | null; levels: [number, number]; price: number; description: string; range: string; back: string | null; published: boolean; eventOnly?: boolean; choose?: boolean; voucher?: number; seasonLevels?: Partial<Record<Tier, number>>; names?: string[] };
// names = gói một / vài cầu thủ qua các mùa (vd. "Gói E. Hazard các mùa", quà Thẻ nhiệm vụ Đường chuyền siêu sao 2026-12-04): chỉ giữ cầu thủ trùng đúng tên trong các mùa của gói.
export function customPack(data: CustomPackData): Pack {
  const theme = defaultPacks.find(p => p.weights[TIERS.indexOf(data.seasons[0])] === 100 && !p.levels) ?? defaultPacks[0];
  return { id: data.id, name: data.name, short: data.short, price: data.price, weights: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], levels: data.levels, seasons: data.seasons, minOvr: data.minOvr ?? undefined, topPrice: data.topPrice ?? undefined, description: data.description, range: data.range, color: theme.color, back: data.back ? asset(data.back) : data.voucher ? asset('/assets/coupon-tax.webp') : theme.back, tunnel: theme.tunnel ?? theme.back, accent: theme.accent, stage: theme.stage, tone: theme.tone ?? theme.id, draft: !data.published, ...(theme.backAspect && !data.voucher ? { backAspect: theme.backAspect } : {}), ...(data.eventOnly ? { eventOnly: true } : {}), ...(data.choose ? (data.topPrice == null ? { uniform: true } : { choose: true }) : {}), ...(data.voucher ? { voucher: data.voucher } : {}), ...(data.seasonLevels ? { seasonLevels: data.seasonLevels } : {}), ...(data.names?.length ? { names: data.names } : {}) };
}
// Gói nháp chỉ hiện khi chạy npm run dev; bản build còn bỏ hẳn gói nháp khỏi JSON (publishedPacksOnly trong scripts/pack-admin.ts).
const showDrafts = (import.meta as { env?: { DEV?: boolean } }).env?.DEV === true;
// allPacks = mọi gói trong src/packs.json kể cả nháp (trang quản trị); packs = gói hiện trong Shop / kho.
export const allPacks: Pack[] = (packData.packs as CustomPackData[]).map(customPack);
export const packs: Pack[] = allPacks.filter(pack => !pack.draft || showDrafts);
export const shopPacks: Pack[] = packs.filter(pack => !pack.eventOnly);

export function isPackAvailable(pack: Pack): boolean {
  if (pack.voucher) return true;
  if (pack.seasons) return mixedPool(pack).length > 0;
  return TIERS.every((tier, i) => pack.weights[i] === 0 || players.some(player => player.tier === tier));
}
// Cấp cộng tối đa của thẻ; mỗi cấp có một huy hiệu riêng (+1 → +16; +14 … +16 thêm 2026-12-22, ảnh levels-v2/lv-14…16).
// Mỗi dòng là cấp thẻ sau khi nâng cấp; tỷ lệ (%) áp dụng khi đủ 5 vạch năng lượng.
// Tỷ lệ đập thẻ (người dùng 2026-11-23, công khai: màn đập hiện đúng các số này): +1→+2 100%, +2→+3 90%, +3→+4 70%, +4→+5 60%, +5→+6 30%, +6→+7 20%, +7→+8 10%,
// +8→+9 7%, +9→+10 6%, +10→+11 5%, +11→+12 4%, +12→+13 3%; +13→+14 2%, +14→+15 1,5%, +15→+16 1% (người dùng 2026-12-22, mỗi cấp +2 OVR). Máy chủ đọc từ bộ dữ liệu (chances) → admin Đồng bộ dữ liệu sau khi đưa bản mới lên.
export const UPGRADE_LEVELS = [
  { ovrGain: 0, chance: 0 },   // +1
  { ovrGain: 1, chance: 100 }, // +2
  { ovrGain: 1, chance: 90 },  // +3
  { ovrGain: 2, chance: 70 },  // +4
  { ovrGain: 2, chance: 60 },  // +5
  { ovrGain: 2, chance: 30 },  // +6
  { ovrGain: 3, chance: 20 },  // +7
  { ovrGain: 4, chance: 10 },  // +8
  { ovrGain: 2, chance: 7 },   // +9
  { ovrGain: 2, chance: 6 },   // +10
  { ovrGain: 2, chance: 5 },   // +11
  { ovrGain: 3, chance: 4 },   // +12
  { ovrGain: 3, chance: 3 },   // +13
  { ovrGain: 2, chance: 2 },   // +14
  { ovrGain: 2, chance: 1.5 }, // +15
  { ovrGain: 2, chance: 1 },   // +16
] as const;
const levelOvrBonuses = UPGRADE_LEVELS.map((_, index) => UPGRADE_LEVELS.slice(0, index + 1).reduce((total, row) => total + row.ovrGain, 0));
export const MAX_LEVEL = UPGRADE_LEVELS.length;
// Tra cầu thủ theo id bằng Map (players.find mỗi lần gọi rất chậm khi sắp xếp/lọc hàng trăm thẻ).
const playerIndex = new Map(players.map(p => [p.id, p]));
export const getPlayer = (card: Pick<Card, 'playerId'>) => playerIndex.get(card.playerId)!;
// OVR game tự tính: OVR gốc + phần tăng theo cấp. OVR sửa tay trong gia-cau-thu-bp.xlsx (npm run prices:import) được ưu tiên.
export const baseOvr = (card: Pick<Card, 'playerId' | 'level'>) => playerIndex.get(card.playerId)!.ovr + (levelOvrBonuses[card.level - 1] ?? 0);
const manualOvrs: Record<string, Record<string, number>> = excelOverrides.ovrs;
// OVR chỉ phụ thuộc cầu thủ + cấp (dữ liệu tĩnh) nên nhớ lại theo khoá số: sắp xếp 3.883 cầu thủ gọi ovr hàng chục nghìn lần.
const ovrCache = new Map<number, number>();
export const ovr = (card: Pick<Card, 'playerId' | 'level'> & Partial<Card>) => {
  const key = card.playerId * 64 + card.level;
  let value = ovrCache.get(key);
  if (value === undefined) { value = manualOvrs[String(card.playerId)]?.[String(card.level)] ?? baseOvr(card); ovrCache.set(key, value); }
  return value;
};
// Bộ định dạng số tạo một lần: new Intl.NumberFormat mỗi lần gọi rất chậm (money chạy cho mọi dòng giá trên màn hình).
const wholeFormat = new Intl.NumberFormat('vi-VN'), shortFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, useGrouping: false });
export const money = (n: number) => {
  const magnitude = Math.abs(n);
  const divisor = magnitude >= 1e9 ? 1e9 : magnitude >= 1e6 ? 1e6 : 1;
  if (divisor === 1) return wholeFormat.format(n);
  return `${shortFormat.format(n / divisor)}${divisor === 1e9 ? 'B' : 'M'}`;
};
export const uid = () => crypto.randomUUID();
export function random() { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; }
export function makeCard(playerId: number): Card { return { uid: uid(), playerId, level: 1, received: Date.now() }; }
// Kho vật phẩm của tài khoản mới trống: mọi gói 0 (người dùng bỏ 15 gói tặng sẵn ngày 2026-10-29).
export const defaultUnopened = (): Record<string, number> => Object.fromEntries(packs.map(pack => [pack.id, 0]));
// Đặt lại một lần cho mọi bản lưu cũ: bản lưu chưa mang mã SAVE_RESET thì kho vật phẩm (gói chưa mở, gói đã trả trước)
// về trống, xoá tiến trình sự kiện Nâng Cấp Siêu Sao, số dư về mức khởi đầu (START_BP BP, 0 FC); thẻ và lịch sử giữ nguyên.
// Đổi mã để đặt lại lần nữa.
export const SAVE_RESET = '2026-10-29-empty-items-balance';
export const START_BP = 0;
export const BP_RESET = '2026-10-29-zero-bp';
export function initialSave(): Save {
  return { version: 1, reset: SAVE_RESET, bpReset: BP_RESET, unopened: defaultUnopened(), balance: START_BP, cards: [], history: [], daily: '', opened: 0, upgrades: 0, sound: false, reduced: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches };
}
// Tỷ lệ trong gói: cầu thủ nặng ovrDecay^(OVR +1 − OVR +1 thấp nhất của mùa) × (giá +1 ÷ giá +1 rẻ nhất mùa)^−priceAlpha,
// nên thẻ OVR cao và thẻ đắt (hàng quốc dân) hiếm hơn; chưa có giá thì tính như thẻ rẻ nhất. Cấp cộng rút riêng trong
// khoảng cấp của gói, mỗi cấp nặng levelDecay^(cấp − cấp thấp nhất), tức hiếm hơn cấp trước 5 lần.
// Gói (ALL) không ghi khoảng cấp chỉ ra +1; gói có ghi khoảng cấp (vd. +1~+5) khai báo levels: [1, 5].
// eventPriceAlpha: gói sự kiện / quà (eventOnly) phạt giá nặng hơn gói Shop (2026-11-09: người dùng giảm tỷ lệ thẻ đắt ở gói sự kiện).
// priceAlpha (gói Shop): 0,6 → 0,5 ngày 2026-11-09, người dùng tăng nhẹ tỷ lệ thẻ đắt ở 3 gói Shop.
// eventPriceAlpha: 0,8 → 1,0 ngày 2026-11-09, người dùng giảm tiếp tỷ lệ thẻ đắt ở mọi gói ngoài Shop.
// eventPriceAlpha: 1,0 → 1,3 ngày 2026-11-10, người dùng giảm tiếp tỷ lệ cầu thủ giá đắt ở mọi gói ngoài Shop (nhóm 10 % đắt nhất ≈ ×0,5).
// eventPriceAlpha: 1,3 → 1,6 ngày 2026-11-10 (cùng ngày), người dùng muốn giảm nữa (nhóm 10 % đắt nhất ≈ ×0,5 so với 1,3).
// eventPriceAlpha 1,6 → 2,0 và levelDecay 0,31 → 0,2 ngày 2026-11-10: người dùng vẫn thấy ra cầu thủ đắt nhiều. Chỉ gói ngoài Shop có khoảng cấp nên levelDecay không ảnh hưởng Shop.
// Gói mốc (quà tích lũy: blm-* của Bi Lắc, ms-* gói mốc) ngày 2026-11-10: người dùng tăng tỷ lệ cầu thủ đắt → milestonePriceAlpha 1,3
// và milestoneLevelDecay 0,31 (như gói sự kiện trước khi giảm), các gói sự kiện khác giữ 2,0 / 0,2.
// Gói trong Danh sách quà Bi Lắc (bl-* và các gói dùng chung ở bảng quà) ngày 2026-11-10: người dùng giảm tỷ lệ cầu thủ đắt
// → prizePriceAlpha 2,5 + prizeLevelDecay 0,15 (giá trị TB mỗi gói giảm ~3–31 %). Gói mốc (blm-*, ms-*) không thuộc danh sách quà,
// kể cả ms-100-1 nằm trong hàng Khác nhau: vẫn theo luật gói mốc.
// Đổi quà trong bảng (migration Bi Lắc) thì cập nhật BILAC_PRIZE_PACKS; tests/game.test.ts đối chiếu với migration.
// Gói quà BXH "Đập 8 liền tay" (p8-*) ngày 2026-11-14: người dùng tăng tỷ lệ ra cầu thủ OVR cao → luật riêng rankPrize (phạt giá nhẹ như
// Shop, gần như không phạt OVR) thay cho eventPriceAlpha 2,0 + ovrDecay 0,82 của gói sự kiện.
export const PACK_ODDS = { ovrDecay: .82, priceAlpha: .5, eventPriceAlpha: 2, levelDecay: .2, milestonePriceAlpha: 1.3, milestoneLevelDecay: .31, prizePriceAlpha: 2.5, prizeLevelDecay: .15, prizeGroupWeights: [1, .5, .25], rankPrizePriceAlpha: .5, rankPrizeOvrDecay: 1, vqtgMilestoneOvrDecay: .9, vqtgMilestonePriceAlpha: .9, goatOvrDecay: .84, goatPriceAlpha: 1.7, goatLevelDecay: .22, rankPrizeTierWeights: { tkl: .08 } as Readonly<Record<string, number>> } as const;
export const BILAC_PRIZE_PACKS: ReadonlySet<string> = new Set(['eternal', 'event-4-top150', 'event-6-wb', 'event-7-109']);
// vqm-* = quà mốc Shop Đổi Vé của Vòng Quanh Thế Giới, cùng luật gói mốc.
// tcm-* = quà mốc + Shop Tuyển chọn siêu sao (2026-12-18, scripts/tcss-packs.mts). tdm-* / td-* = như vậy cho Thăng cấp đỉnh cao (2026-12-24, scripts/tcdc-packs.mts).
export const isMilestonePack = (pack: Pick<Pack, 'id'>) => /^(blm|ms|vqm|ctpm|dcssm|tcm|tdm)-/.test(pack.id);
// Gói quà ô của Vòng Quanh Thế Giới (vq-*), quà trên kệ Cờ tỷ phú (ctp-*) và quà trên bảng Đường chuyền siêu sao (dcss-*) cũng là danh sách quà sự kiện → cùng luật với bl-*.
// tc-* = quà 6 bậc trên sân khấu + hộp quà Tuyển chọn siêu sao (2026-12-18).
export const isBilacPrizePack = (pack: Pick<Pack, 'id'>) => !isMilestonePack(pack) && (/^(bl|vq|ctp|dcss|tc|td)-/.test(pack.id) || BILAC_PRIZE_PACKS.has(pack.id));
export const isRankPrizePack = (pack: Pick<Pack, 'id'>) => /^p8-/.test(pack.id);
// Hệ số theo mùa của gói quà Đập 8 (p8-*). Người dùng 2026-12-17 "giảm tỉ lệ ra thẻ TKL trong gói đập 8": TKL (5 thẻ, rẻ nhất gói nên chiếm 40,3 %)
// ×0,08 → còn ≈ 5 % (mức Claude tự chọn, mỗi thẻ TKL ≈ 1 % như TSUBASA). Đổi tỷ lệ → admin Đồng bộ dữ liệu.
export const tierWeightsOf = (pack: Pick<Pack, 'id'>): Readonly<Record<string, number>> | null => isRankPrizePack(pack) ? PACK_ODDS.rankPrizeTierWeights : null;
// Gói mốc Shop Đổi Vé VQTG (vqm-*), 2026-11-18 người dùng "tăng tỉ lệ mở cầu thủ OVR cao các gói mốc trong sự kiện VQTG": phạt OVR nhẹ hơn
// (vqtgMilestoneOvrDecay) và phạt giá nhẹ hơn (vqtgMilestonePriceAlpha) so với gói mốc chung (0,82 / 1,3); cấp vẫn milestoneLevelDecay.
// ctpm-* = quà mốc Cờ tỷ phú, cùng luật quà mốc VQTG.
// dcssm-* = quà mốc Đường chuyền siêu sao (quamocdcss.xlsx, 2026-12-04), cũng theo luật quà mốc VQTG như Cờ tỷ phú.
export const isVqtgMilestonePack = (pack: Pick<Pack, 'id'>) => /^(vqm|ctpm|dcssm)-/.test(pack.id);
// Gói quà ô G.O.A.T (goat-*), người dùng 2026-12-10: "Tăng cả 3 gói mức vừa" (tăng tỉ lệ mở thẻ OVR cao ở PRIME All +8, ITM All +7~+8, DB All)
// → cùng mức 'vừa' của quà mốc VQTG: phạt OVR vqtgMilestoneOvrDecay 0,9, phạt giá vqtgMilestonePriceAlpha 0,9, cấp milestoneLevelDecay 0,31
// (trước: luật gói sự kiện chung 0,82 / 2,0 / 0,2). Gói 1 cầu thủ (goat-itm-ronaldo / goat-itm-messi) không đổi. Đổi tỷ lệ → admin Đồng bộ dữ liệu.
// Cùng ngày người dùng "Giảm tỉ lệ mở thẻ ovr cao xuống" → luật riêng goatOvrDecay 0,86 / goatPriceAlpha 1,45 / goatLevelDecay 0,25,
// mức 'nhẹ' do Claude tự chọn = giữa luật gói sự kiện chung và mức 'vừa' (DB All OVR ≥ 135 ≈ 13,9 %, PRIME All +8 OVR ≥ 138 ≈ 12,2 %, ITM All ra +8 = 20 %).
// Rồi "giảm nhẹ xuống nữa" → 0,84 / 1,7 / 0,22 (Claude tự chọn): DB All ≈ 8,8 %, PRIME All ≈ 7,5 %, ITM All ra +8 = 18 % (gốc 5 / 4,2 / 16,7 %).
export const isGoatPrizePack = (pack: Pick<Pack, 'id'>) => /^goat-/.test(pack.id);
export const ovrDecayOf = (pack: Pick<Pack, 'id'>) => isRankPrizePack(pack) ? PACK_ODDS.rankPrizeOvrDecay : isGoatPrizePack(pack) ? PACK_ODDS.goatOvrDecay : isVqtgMilestonePack(pack) ? PACK_ODDS.vqtgMilestoneOvrDecay : PACK_ODDS.ovrDecay;
export const priceAlphaOf = (pack: Pack) => !pack.eventOnly ? PACK_ODDS.priceAlpha : isRankPrizePack(pack) ? PACK_ODDS.rankPrizePriceAlpha : isGoatPrizePack(pack) ? PACK_ODDS.goatPriceAlpha : isVqtgMilestonePack(pack) ? PACK_ODDS.vqtgMilestonePriceAlpha : isMilestonePack(pack) ? PACK_ODDS.milestonePriceAlpha : isBilacPrizePack(pack) ? PACK_ODDS.prizePriceAlpha : PACK_ODDS.eventPriceAlpha;
// Nhóm giá của cầu thủ (1 / 2 / 3, theo tên như bảng giá); thiếu thì coi là nhóm 2.
// Gói trong Danh sách quà Bi Lắc nhân thêm prizeGroupWeights theo nhóm (2026-11-11: giảm tỷ lệ ra cầu thủ nhóm 2 và 3).
const priceGroups = priceGroupData.groups as Record<string, number>;
export const priceGroupOf = (player: Pick<Player, 'name'>) => priceGroups[player.name] ?? 2;
export const groupWeightsOf = (pack: Pick<Pack, 'id'>): readonly number[] | null => isBilacPrizePack(pack) ? PACK_ODDS.prizeGroupWeights : null;
export const levelDecayOf = (pack: Pick<Pack, 'id'>) => isGoatPrizePack(pack) ? PACK_ODDS.goatLevelDecay : isMilestonePack(pack) ? PACK_ODDS.milestoneLevelDecay : isBilacPrizePack(pack) ? PACK_ODDS.prizeLevelDecay : PACK_ODDS.levelDecay;
export const PACK_LEVELS: [number, number] = [1, 1];
// Cấp cố định của gói (gói 26TS +5 → 5), hoặc null nếu gói rút cấp trong một khoảng.
export const packLevel = (pack: Pack) => { const [min, max] = pack.levels ?? PACK_LEVELS; return min === max ? min : null; };
const basePrices: Record<string, (number | null)[]> = priceData.players;
type PoolEntry = { player: Player; weight: number };
// Trần tỷ lệ một cầu thủ trong nhóm rút (người dùng 2026-12-24: "tỉ lệ ra cầu thủ trùng còn lớn"). Phạt giá so với thẻ rẻ nhất từng dồn tới 96 %
// vào một thẻ. Phần vượt trần chia cho các thẻ trọng số cao kế tiếp (rẻ kế tiếp, tới trần thì sang thẻ sau) nên thẻ đắt ở cuối bảng không đổi.
// Gói ít cầu thủ: trần = SHARE_SPREAD lần mức chia đều. Đổi số → admin Đồng bộ dữ liệu.
export const SHARE_CAP = .05, SHARE_SPREAD = 2.5;
export const shareCap = (size: number) => Math.min(1, Math.max(SHARE_CAP, SHARE_SPREAD / size));
export function capShares<T extends { weight: number }>(pool: T[]): T[] {
  const total = pool.reduce((sum, item) => sum + item.weight, 0), cap = total * shareCap(pool.length);
  if (!pool.some(item => item.weight > cap)) return pool;
  const order = [...pool].sort((a, b) => b.weight - a.weight), next = new Map<T, number>();
  let spare = 0, i = 0;
  for (; i < order.length && order[i].weight >= cap; i++) { spare += order[i].weight - cap; next.set(order[i], cap); }
  while (i < order.length && spare > total * 1e-12) {
    // Các thẻ cùng trọng số (cùng OVR, cùng giá) được nâng đều nhau.
    const { weight } = order[i]; let end = i + 1;
    while (end < order.length && order[end].weight >= weight * (1 - 1e-9)) end++;
    const add = Math.min(cap - weight, spare / (end - i));
    for (; i < end; i++) { next.set(order[i], weight + add); spare -= add; }
  }
  return pool.map(item => next.has(item) ? { ...item, weight: next.get(item)! } : item);
}
// levelOf: cấp dùng để so OVR (mặc định +1). Gói quà BXH +8 so theo cấp thật lúc nhận (EL +1, mùa khác +8) để "ưu tiên OVR cao" công bằng giữa các mùa.
function weightedPool(list: Player[], alpha: number = PACK_ODDS.priceAlpha, groupWeights: readonly number[] | null = null, decay: number = PACK_ODDS.ovrDecay, levelOf: (player: Player) => number = () => 1, tierWeights: Readonly<Record<string, number>> | null = null): PoolEntry[] {
  const members = list.map(player => ({ player, value: ovr({ playerId: player.id, level: levelOf(player) }), price: basePrices[String(player.id)]?.[0] ?? 0 }));
  const floor = Math.min(...members.map(m => m.value)), cheapest = Math.min(...members.map(m => m.price).filter(price => price > 0));
  return capShares(members.map(({ player, value, price }) => ({ player, weight: Math.pow(decay, value - floor) / Math.pow(price > 0 ? Math.max(1, price / cheapest) : 1, alpha) * (groupWeights ? groupWeights[priceGroupOf(player) - 1] ?? 1 : 1) * (tierWeights?.[player.tier] ?? 1) })));
}
const pools = new Map<string, PoolEntry[]>();
function cachedPool(key: string, build: () => PoolEntry[]) {
  let pool = pools.get(key);
  if (!pool) { pool = build(); pools.set(key, pool); }
  return pool;
}
const tierPool = (tier: Tier, alpha: number = PACK_ODDS.priceAlpha, groupWeights: readonly number[] | null = null, decay: number = PACK_ODDS.ovrDecay) => cachedPool(`${tier}|a${alpha}|g${groupWeights ?? ''}|d${decay}`, () => weightedPool(players.filter(p => p.tier === tier && !isCustomCard(p.id)), alpha, groupWeights, decay));
// Gói hỗn hợp: gộp cầu thủ các mùa có OVR +1 ≥ minOvr rồi tính trọng số như một mùa (sàn OVR, giá rẻ nhất lấy trên cả nhóm gộp).
// Gói top price: sau khi lọc mùa / OVR chỉ giữ topPrice cầu thủ giá +1 cao nhất (bằng giá thì OVR cao hơn trước; chưa có giá xếp cuối).
const mixedPool = (pack: Pack) => cachedPool(`${pack.seasons}|${pack.minOvr ?? 0}|${pack.topPrice ?? ''}|u${pack.uniform ? 1 : 0}|a${priceAlphaOf(pack)}|g${groupWeightsOf(pack) ?? ''}|d${ovrDecayOf(pack)}|n${pack.names ?? ''}|l${isRankPrizePack(pack) ? `${JSON.stringify(pack.seasonLevels ?? {})}${(pack.levels ?? PACK_LEVELS)[1]}` : ''}|t${pack.uniform ? '' : JSON.stringify(tierWeightsOf(pack) ?? {})}`, () => {
  // Thẻ riêng (custom-cards.ts) không bao giờ ra từ gói.
  const eligible = players.filter(p => !isCustomCard(p.id) && pack.seasons!.includes(p.tier) && (!pack.names || pack.names.includes(p.name)) && ovr({ playerId: p.id, level: 1 }) >= (pack.minOvr ?? 0));
  const price = (p: Player) => basePrices[String(p.id)]?.[0] ?? 0;
  return weightedPool(pack.topPrice ? [...eligible].sort((a, b) => price(b) - price(a) || ovr({ playerId: b.id, level: 1 }) - ovr({ playerId: a.id, level: 1 }) || a.id - b.id).slice(0, pack.topPrice) : eligible, pack.uniform ? 0 : priceAlphaOf(pack), pack.uniform ? null : groupWeightsOf(pack), pack.uniform ? 1 : ovrDecayOf(pack), isRankPrizePack(pack) ? player => fixedLevel(pack, player) ?? (pack.levels ?? PACK_LEVELS)[1] : undefined, pack.uniform ? null : tierWeightsOf(pack));
});
// Các mùa của gói kèm tỷ lệ mùa (0–1) và trọng số từng cầu thủ trong mùa. Gói một mùa lấy tỷ lệ mùa từ weights;
// gói hỗn hợp lấy theo phần trọng số của mùa trong nhóm gộp (mùa không có ai đủ OVR thì bỏ), giữ thứ tự seasons.
function seasonPools(pack: Pack) {
  if (!pack.seasons) return TIERS.flatMap((tier, i) => pack.weights[i] > 0 ? [{ tier, weight: pack.weights[i] / 100, members: tierPool(tier, priceAlphaOf(pack), groupWeightsOf(pack), ovrDecayOf(pack)) }] : []);
  const pool = mixedPool(pack), total = pool.reduce((sum, item) => sum + item.weight, 0);
  return pack.seasons.map(tier => {
    const members = pool.filter(item => item.player.tier === tier);
    return { tier, weight: members.reduce((sum, item) => sum + item.weight, 0) / total, members };
  }).filter(season => season.members.length);
}
function levelOdds(pack: Pack) {
  const [min, max] = pack.levels ?? PACK_LEVELS;
  const levels = Array.from({ length: max - min + 1 }, (_, i) => ({ level: min + i, weight: Math.pow(levelDecayOf(pack), i) }));
  const total = levels.reduce((sum, item) => sum + item.weight, 0);
  return levels.map(item => ({ ...item, chance: item.weight / total }));
}
// Chọn theo trọng số với value ∈ [0, 1); làm tròn số thực vượt tổng thì lấy mục cuối.
function pick<T extends { weight: number }>(items: T[], value: number) {
  let left = value * items.reduce((sum, item) => sum + item.weight, 0);
  for (const item of items) { if (left < item.weight) return item; left -= item.weight; }
  return items[items.length - 1];
}
// Cấp cố định của cầu thủ trong gói (seasonLevels theo mùa), null = theo bảng cấp của gói.
export const fixedLevel = (pack: Pack, player: Pick<Player, 'tier'>): number | null => pack.seasonLevels?.[player.tier] ?? null;
// Bảng tỷ lệ công bố của gói (0–1): từng cầu thủ (đã nhân tỷ lệ mùa) và từng cấp cộng.
export function packOdds(pack: Pack) {
  const pool = seasonPools(pack).flatMap(({ weight: share, members }) => {
    const total = members.reduce((sum, item) => sum + item.weight, 0);
    return members.map(({ player, weight }) => ({ player, chance: share * weight / total }));
  });
  return { pool, levels: levelOdds(pack).map(({ level, chance }) => ({ level, chance })) };
}
export function draw(pack: Pack, rng = random): Card {
  if (pack.voucher) throw new Error(`${pack.name} là phiếu giảm thuế, không có cầu thủ.`);
  if (!isPackAvailable(pack)) throw new Error(`${pack.name} chưa có cầu thủ. Vui lòng chờ cập nhật.`);
  // Lượt 1 chọn mùa theo tỷ lệ mùa, lượt 2 chọn cầu thủ trong mùa, lượt 3 chọn cấp.
  const player = pick(pick(seasonPools(pack), rng()).members, rng()).player;
  const rolled = pick(levelOdds(pack), rng()).level;
  return { ...makeCard(player.id), level: fixedLevel(pack, player) ?? rolled };
}
export const getPackStock = (state: Save, pack: Pack): number => state.unopened?.[pack.id] ?? 0;

// Mở / mua tối đa mỗi lượt (2026-11-18: 150 → 500 theo người dùng). Máy chủ đọc từ bộ dữ liệu (rules.maxOpen) → admin phải Đồng bộ dữ liệu.
export const MAX_INVENTORY_OPEN = 500;
// Kho tối đa 500 thẻ (2026-11-25: 200 → 500; máy chủ chặn bằng trigger, migration 202611230002 → 202611250012; tài khoản >200 thẻ lúc áp dụng giới hạn cũ và acc phụ được miễn).
// Từ 202612050002: không tính bộ đội hình đang dùng (tối đa SQUAD_LIMIT = 50 từ 202612060007) — đếm bằng inventoryCount ở squad.ts.
export const INVENTORY_CARD_CAP = 500;

// Gói trong Shop mua bằng FC (giá gói = số FC). Mở gói luôn miễn phí, dù gói mua ở Shop hay nhận làm quà. catalog = danh sách gói được bán (test truyền gói mẫu).
export function buyPacks(state: Save, requested: Pack, count: number, free = false, catalog: Pack[] = shopPacks): Save {
  const pack = catalog.find(item => item.id === requested.id);
  if (!pack || pack.eventOnly || !isPackAvailable(pack)) throw new Error('Gói này hiện chưa có trong shop.');
  if (!Number.isInteger(count) || count < 1 || count > MAX_INVENTORY_OPEN) throw new Error(`Hãy chọn từ 1 đến ${MAX_INVENTORY_OPEN} gói.`);
  const cost = pack.price * count;
  const stock = getPackStock(state, pack) + count;
  if (![cost, stock].every(Number.isSafeInteger)) throw new Error('Số lượng gói vượt giới hạn lưu trữ.');
  if (!free && (state.fc ?? 0) < cost) throw new Error('Không đủ FC để mua số gói này.');
  const entry: Entry = { id: uid(), time: Date.now(), type: 'shop', title: `Mua ${count} ${pack.name}`, detail: `Đã thêm vào kho vật phẩm · ${free ? 'Thử nghiệm · Không trừ FC' : `−${money(cost)} FC`} · Không thu thêm phí khi mở` };
  return {
    ...state,
    ...(free ? {} : { fc: (state.fc ?? 0) - cost }),
    unopened: { ...defaultUnopened(), ...state.unopened, [pack.id]: stock },
    history: [entry, ...state.history].slice(0, 200),
  };
}

export function openSelectedPacks(state: Save, selected: Pack[], rng = random, room = Infinity): { state: Save; cards: Card[]; pack: Pack } {
  let next = state;
  const cards: Card[] = [];
  const seen = new Set<string>();
  let openingPack: Pack | undefined;
  for (const pack of selected) {
    if (seen.has(pack.id) || pack.choose || !isPackAvailable(pack)) continue;
    seen.add(pack.id);
    const count = Math.min(getPackStock(next, pack), MAX_INVENTORY_OPEN - cards.length, pack.voucher ? Infinity : room - cards.length);
    if (count < 1) continue;
    const result = openPacks(next, pack, count, rng);
    next = result.state;
    cards.push(...result.cards);
    if (!pack.voucher || !openingPack) openingPack = !openingPack || openingPack.voucher ? pack : openingPack;
    if (cards.length === MAX_INVENTORY_OPEN) break;
  }
  if (!openingPack) throw new Error('Hãy chọn vật phẩm còn trong kho để mở.');
  return { state: next, cards, pack: openingPack };
}

export function openPacks(state: Save, pack: Pack, count: number, rng = random): { state: Save; cards: Card[] } {
  if (pack.choose) throw new Error(`${pack.name} là gói chỉ định: hãy chọn cầu thủ muốn nhận.`);
  if (!Number.isInteger(count) || count < 1 || count > MAX_INVENTORY_OPEN) throw new Error(`Hãy chọn từ 1 đến ${MAX_INVENTORY_OPEN} thẻ.`);
  const available = getPackStock(state, pack);
  if (count > available) throw new Error(`Chỉ còn ${available} gói chưa mở. Hãy nhận thêm gói trước khi mở tiếp.`);
  // Phiếu giảm thuế: cộng count phiếu vào taxVouchers, không có thẻ (máy chủ: fco_inv_open, 202612010001_fco_voucher_packs.sql).
  if (pack.voucher) {
    const key = `${pack.voucher}`, entry: Entry = { id: uid(), time: Date.now(), type: 'pack', title: `Dùng ${count} ${pack.name.toLowerCase()}`, detail: `+${count} phiếu giảm giá thuế ${pack.voucher}%` };
    return { state: { ...state, unopened: { ...defaultUnopened(), ...state.unopened, [pack.id]: available - count }, taxVouchers: { ...state.taxVouchers, [key]: (state.taxVouchers?.[key] ?? 0) + count }, history: [entry, ...state.history].slice(0, 200) }, cards: [] };
  }
  const cards = Array.from({ length: count }, () => draw(pack, rng));
  const best = [...cards].sort((a, b) => ovr(b) - ovr(a))[0];
  const entry: Entry = { id: uid(), time: Date.now(), type: 'pack', title: `Mở ${count} ${pack.name.toLowerCase()}`, detail: `${getPlayer(best).name} +${best.level} · OVR ${ovr(best)}` };
  return { state: { ...state, unopened: { ...defaultUnopened(), ...state.unopened, [pack.id]: available - count }, cards: [...cards, ...state.cards], history: [entry, ...state.history].slice(0, 200), opened: state.opened + count }, cards };
}
// Gói chỉ định: danh sách cầu thủ được chọn (giá +1 cao nhất trước) và mở 1 gói nhận đúng cầu thủ đã chọn ở cấp của gói.
export const choosePool = (pack: Pack): Player[] => packOdds(pack).pool.map(row => row.player).sort((a, b) => (basePrices[String(b.id)]?.[0] ?? 0) - (basePrices[String(a.id)]?.[0] ?? 0) || b.ovr - a.ovr || a.id - b.id);
export function openChosen(state: Save, pack: Pack, playerId: number): { state: Save; card: Card } {
  if (!pack.choose) throw new Error('Gói này không phải gói chỉ định.');
  const available = getPackStock(state, pack);
  if (available < 1) throw new Error('Bạn không còn gói này trong kho.');
  if (!choosePool(pack).some(player => player.id === playerId)) throw new Error('Cầu thủ này không có trong danh sách của gói.');
  const card = { ...makeCard(playerId), level: (pack.levels ?? PACK_LEVELS)[1] };
  const entry: Entry = { id: uid(), time: Date.now(), type: 'pack', title: `Mở ${pack.name}`, detail: `Chọn ${getPlayer(card).name} +${card.level} · OVR ${ovr(card)}` };
  return { state: { ...state, unopened: { ...defaultUnopened(), ...state.unopened, [pack.id]: available - 1 }, cards: [card, ...state.cards], history: [entry, ...state.history].slice(0, 200), opened: state.opened + 1 }, card };
}
// Gói chỉ định (draft): người chơi lập danh sách đúng draftSize cầu thủ từ mọi cầu thủ hợp lệ của gói (mùa + OVR tối thiểu, không giới hạn
// top price), mặc định là N người giá +1 cao nhất (đúng nhóm choosePool); mở gói nhận ngẫu nhiên 1 người trong danh sách ở cấp của gói.
const draftCache = new Map<string, Player[]>();
export function draftCandidates(pack: Pack): Player[] {
  const key = `${pack.id}|${pack.seasons ?? pack.weights}|${pack.minOvr ?? 0}`;
  const hit = draftCache.get(key);
  if (hit) return hit;
  const price = (p: Player) => basePrices[String(p.id)]?.[0] ?? 0;
  const list = players.filter(p => !isCustomCard(p.id) && (pack.seasons ? pack.seasons.includes(p.tier) : pack.weights[TIERS.indexOf(p.tier)] > 0) && (!pack.names || pack.names.includes(p.name)) && ovr({ playerId: p.id, level: 1 }) >= (pack.minOvr ?? 0))
    .sort((a, b) => price(b) - price(a) || ovr({ playerId: b.id, level: 1 }) - ovr({ playerId: a.id, level: 1 }) || a.id - b.id);
  draftCache.set(key, list);
  return list;
}
export const draftSize = (pack: Pack) => Math.min(pack.topPrice ?? 1, draftCandidates(pack).length);
export const defaultDraft = (pack: Pack) => draftCandidates(pack).slice(0, draftSize(pack)).map(p => p.id);
// count gói một lượt (tối đa MAX_INVENTORY_OPEN): mỗi gói rút độc lập ngẫu nhiên 1 trong N cầu thủ đã chọn, cùng cấp của gói.
export function openDraft(state: Save, pack: Pack, playerIds: number[], rng = random, count = 1): { state: Save; cards: Card[] } {
  if (!pack.choose) throw new Error('Gói này không phải gói chỉ định.');
  if (!Number.isInteger(count) || count < 1 || count > MAX_INVENTORY_OPEN) throw new Error(`Hãy chọn từ 1 đến ${MAX_INVENTORY_OPEN} gói.`);
  const available = getPackStock(state, pack);
  if (available < 1) throw new Error('Bạn không còn gói này trong kho.');
  if (count > available) throw new Error(`Chỉ còn ${available} gói chưa mở.`);
  const size = draftSize(pack), allowed = new Set(draftCandidates(pack).map(p => p.id));
  if (playerIds.length !== size || new Set(playerIds).size !== size || !playerIds.every(id => allowed.has(id))) throw new Error(`Hãy chọn đúng ${size} cầu thủ thuộc ${pack.name}.`);
  const level = (pack.levels ?? PACK_LEVELS)[1];
  const cards = Array.from({ length: count }, () => ({ ...makeCard(playerIds[Math.min(size - 1, Math.floor(rng() * size))]), level }));
  const best = [...cards].sort((a, b) => ovr(b) - ovr(a))[0];
  const entry: Entry = { id: uid(), time: Date.now(), type: 'pack', title: count > 1 ? `Mở ${count} ${pack.name.toLowerCase()}` : `Mở ${pack.name}`, detail: `${count > 1 ? 'Tốt nhất: ' : ''}${getPlayer(best).name} +${best.level} · OVR ${ovr(best)} · Ngẫu nhiên 1 trong ${size} cầu thủ đã chọn${count > 1 ? ' mỗi gói' : ''}` };
  return { state: { ...state, unopened: { ...defaultUnopened(), ...state.unopened, [pack.id]: available - count }, cards: [...cards, ...state.cards], history: [entry, ...state.history].slice(0, 200), opened: state.opened + count }, cards };
}
// Số vạch một phôi theo chênh OVR = OVR hiện tại của phôi − OVR hiện tại của thẻ chính (cả hai đã cộng cấp thẻ; phôi +9 OVR 125 nạp như
// phôi +1 OVR 125). Như nhau ở mọi cấp đang đập, không có hệ số phạt theo cấp:
// - phôi từ OVR thẻ chính đến cao hơn 10: 1 vạch + 0,15 vạch mỗi OVR; từ +10 đến +15 nội suy 2,5 → 5 vạch, tối đa 5;
//   một phôi cao hơn 15 OVR đủ đầy thanh; 5 phôi OVR bằng thẻ chính luôn đủ 5 vạch, kể cả +11 → +12;
// - phôi thấp hơn: tra GAUGE_BELOW theo số OVR thấp hơn (nội suy nếu lẻ); thấp hơn 2–4 OVR ≈ 0,41–0,45 vạch nên thẻ 124 + 5 phôi
//   120–122 ≈ 2,15 vạch; thấp hơn 6 OVR chỉ còn 0,02 vạch, rồi giảm tiếp 0,015 / 0,01 / 0,005, từ 10 OVR trở lên là 0 (người dùng 2026-12-24:
//   "Phôi càng thấp thì tỷ lệ càng giảm tiếp"; trước đó dừng ở 0,02 với mọi phôi thấp hơn 6 OVR). Máy chủ đọc rules.gaugeBelow → admin Đồng bộ dữ liệu.
export const GAUGE_ABOVE_STEP = .15;
export const GAUGE_BELOW = [1, .7, .45, .43, .41, .2, .02, .015, .01, .005, 0] as const;
export function materialGauge(targetOvr: number, materialOvr: number) {
  const diff = materialOvr - targetOvr;
  // Giữ các mốc cũ đến +10 OVR; nội suy lên 5 vạch ở +15 OVR theo ảnh tham chiếu 105 / 120.
  if (diff >= 0) return Math.min(5, Number((diff <= 10 ? 1 + diff * GAUGE_ABOVE_STEP : 2.5 + (diff - 10) * .5).toFixed(3)));
  const below = Math.min(-diff, GAUGE_BELOW.length - 1), i = Math.floor(below);
  const gauge = i === below ? GAUGE_BELOW[i] : GAUGE_BELOW[i] + (GAUGE_BELOW[i + 1] - GAUGE_BELOW[i]) * (below - i);
  return Number(gauge.toFixed(3));
}
// Thẻ riêng (sự kiện Tạo thẻ) phải nạp ít nhất 1 vạch = 20% năng lượng mới đập được (người dùng 2026-12-24). Luật công khai: dưới mức này
// màn đập ghi 0% và khóa nút, máy chủ báo FCO_MIN_BARS (202612240021_fco_custom_min_bar.sql). Đổi số thì đổi cả hai nơi.
export const CUSTOM_MIN_ENERGY = 20;
// Bảo vệ nâng cấp cho thẻ riêng cần ít nhất 2 vạch = 40% (người dùng 2026-12-27); dưới mức này vẫn đập được nhưng không có bảo vệ.
// Máy chủ báo FCO_PROTECT_BARS (202612270009_fco_custom_protect_2bars.sql). Đổi số thì đổi cả hai nơi.
export const CUSTOM_PROTECT_MIN_ENERGY = 40;
export const protectionBlocked = (target: Pick<Card, 'playerId'>, energy: number) => isCustomCard(target.playerId) && energy < CUSTOM_PROTECT_MIN_ENERGY;
export const minUpgradeEnergy = (target: Pick<Card, 'playerId'>) => isCustomCard(target.playerId) ? CUSTOM_MIN_ENERGY : 0;
export function upgradeInfo(target: Card, materials: Card[]) {
  const targetOvr = ovr(target);
  // Một vạch = 20% năng lượng; cộng đúng phần năng lượng 0,1% hiển thị ở từng phôi, tối đa 5 vạch.
  const total = materials.reduce((sum, material) => sum + Math.round(materialGauge(targetOvr, ovr(material)) * 200) / 10, 0);
  const energy = Math.round(Math.min(100, total) * 10) / 10;
  // Từ +14 admin chỉnh được tỷ lệ trên máy chủ (upgrade-rates.ts).
  const base = upgradeRateFor(target.level + 1, UPGRADE_LEVELS[target.level]?.chance ?? 0);
  // Hai đại lượng tách riêng: bars (0–5 vạch, thanh xanh vẽ theo energy = bars / 5 × 100%) và chance = tỷ lệ tối đa của cấp × bars / 5,
  // làm tròn 0,01% (các cấp cao chỉ còn dưới 1%).
  return { energy, bars: energy / 20, chance: energy < minUpgradeEnergy(target) ? 0 : Math.round(base * energy) / 100 };
}
// rng quyết định thành công / mức rớt; patternRng chọn cầu ngầm. Tách hai luồng để chuỗi roll kết quả giữ nguyên khi thêm bắt cầu.
// protection: bảo vệ nâng cấp (thẻ từ PROTECT_MIN_LEVEL = +6) — pct% cơ hội giữ nguyên cấp khi thất bại, cost BP trả trước dù kết quả thế nào; tính phí ở insurance.ts.
// restore: khôi phục khi thất bại (thẻ từ +2 — người dùng 2026-11-28, trước là +5; tính theo bậc phôi ở restore.ts) — chance% cơ hội; trúng thì thẻ không rớt dưới +floor.
// Bảo vệ nâng cấp bằng BP áp dụng cho thẻ từ +6 (người dùng 2026-12-27; +5 từ 2026-12-01, trước nữa +8). Máy chủ đọc rules.protectMin từ bộ dữ liệu → đồng bộ dữ liệu.
export const PROTECT_MIN_LEVEL = 6;
export const RESTORE_MIN_LEVEL = 2;
export function upgrade(state: Save, targetId: string, materialIds: string[], rng: Rng = random, free = false, options: { role?: UpgradeRole; patternRng?: Rng; leapRng?: Rng; protection?: { pct: number; cost: number }; restore?: { chance: number; floor: number } } = {}) {
  const target = state.cards.find(c => c.uid === targetId);
  if (!target || target.level >= MAX_LEVEL) throw new Error(`Chọn thẻ chính có cấp cộng dưới +${MAX_LEVEL}.`);
  if (materialIds.length < 1 || materialIds.length > 5 || new Set(materialIds).size !== materialIds.length || materialIds.includes(targetId)) throw new Error('Cần chọn từ 1 đến 5 thẻ nguyên liệu khác nhau.');
  const materials = materialIds.map(id => state.cards.find(c => c.uid === id));
  if (materials.some(c => !c)) throw new Error('Nguyên liệu không còn trong kho.');
  const selected = materials as Card[];
  const lockedMaterial = selected.find(c => state.locked?.includes(c.uid));
  if (lockedMaterial) throw new Error(`${getPlayer(lockedMaterial).name} đang bị khóa, không dùng làm nguyên liệu được.`);
  const info = upgradeInfo(target, selected);
  if (info.energy < minUpgradeEnergy(target)) throw new Error('Thẻ riêng cần ít nhất 1 vạch năng lượng mới đập được.');
  const protection = options.protection && options.protection.pct > 0 ? options.protection : null;
  if (protection && (!Number.isInteger(protection.pct) || protection.pct > 100 || !Number.isSafeInteger(protection.cost) || protection.cost < 0)) throw new Error('Mức bảo vệ nâng cấp không hợp lệ.');
  if (protection && target.level < PROTECT_MIN_LEVEL) throw new Error(`Bảo vệ nâng cấp chỉ áp dụng cho thẻ từ +${PROTECT_MIN_LEVEL}.`);
  if (protection && protectionBlocked(target, info.energy)) throw new Error('Thẻ đặc biệt cần ít nhất 2 vạch năng lượng mới được bảo vệ.');
  const protectCost = protection?.cost ?? 0;
  const restore = target.level >= RESTORE_MIN_LEVEL && options.restore ? options.restore : { chance: 0, floor: 1 };
  if (!Number.isFinite(restore.chance) || restore.chance < 0 || restore.chance > 100 || !Number.isInteger(restore.floor) || restore.floor < 1 || restore.floor > target.level) throw new Error('Tỷ lệ khôi phục không hợp lệ.');
  // Nâng cấp không tốn phí; chỉ bảo vệ nâng cấp (tự chọn) mới trừ BP.
  if (!free && state.balance < protectCost) throw new Error('Bạn không đủ BP cho phí bảo vệ.');
  // Tỷ lệ gốc = bảng UPGRADE_LEVELS theo năng lượng nguyên liệu; engine bắt cầu cộng thưởng rồi roll.
  const turn = resolveUpgrade(state.bridge ?? emptyBridge(), { currentLevel: target.level, baseRate: info.chance, role: options.role ?? 'main' }, { outcome: rng, pattern: options.patternRng ?? random });
  const { success, drop: droppedLevel } = turn;
  // Roll bảo vệ chỉ xảy ra khi thất bại và có bảo vệ, nên chuỗi RNG của các lượt không bảo vệ giữ nguyên.
  const shielded = !success && !!protection && rng() * 100 < protection.pct;
  // Khôi phục: chỉ roll khi thất bại, không được bảo vệ và có cơ hội (100% vẫn roll để chuỗi RNG không lệch); trúng thì thẻ về mức giữ.
  // Engine vẫn ghi mức rớt gốc vào dây cầu; mức giữ không cao hơn mức rớt thì coi như rớt thường.
  const restoreTo = !success && !shielded && restore.chance > 0 && rng() * 100 < restore.chance ? restore.floor : null;
  const restoredLevel = restoreTo !== null && droppedLevel !== null && restoreTo > droppedLevel ? restoreTo : null;
  // Tụt dưới mốc CSA vàng thêm (+7 / +11) thì mất CSA của ô đó (máy chủ làm cùng việc này, migration 202611160006).
  // Chỉ số ẩn tự chọn xám (+5) / bạc (+8) cũng mất khi tụt dưới mốc (src/trait-picks.ts, máy chủ 202612210001).
  // Nhảy bậc (upgrade-leap.ts): cần ít nhất 1 phôi cùng mã cầu thủ; chỉ roll khi đã thành công và có leapRng (luồng riêng, không làm lệch
  // chuỗi rng của kết quả); không vượt MAX_LEVEL.
  const gain = success && options.leapRng ? Math.min(MAX_LEVEL - target.level, leapGain(target.level, options.leapRng(), selected.some(c => c.playerId === target.playerId))) : 1;
  const result = dropClosedPicks(dropClosedGold({ ...target, level: success ? target.level + gain : shielded ? target.level : restoredLevel ?? droppedLevel! }, getPlayer(target).tier));
  const transition = shielded ? `+${target.level} → giữ nguyên +${target.level} · Bảo vệ nâng cấp` : restoredLevel !== null ? `+${target.level} → +${droppedLevel} → +${result.level} · Khôi phục cấp thẻ` : `+${target.level} → +${result.level}`;
  const entry: Entry = { id: uid(), time: Date.now(), type: 'upgrade', success, title: `${success ? 'Thành công' : 'Thất bại'} · ${getPlayer(target).name}`, detail: `${transition} · ${materials.length} nguyên liệu${protection ? ` · Bảo vệ ${protection.pct}%` : ''}${free ? ' · Thử nghiệm · Không trừ BP' : protectCost ? ` · −${money(protectCost)} BP` : ''}` };
  return { state: { ...state, balance: free ? state.balance : state.balance - protectCost, cards: state.cards.filter(c => !materialIds.includes(c.uid)).map(c => c.uid === targetId ? result : c), history: [entry, ...state.history].slice(0, 200), upgrades: state.upgrades + 1, bridge: turn.bridge }, result, success, info, droppedLevel, restoredLevel, shielded, protectCost, turn: turn.turn };
}
export function dayKey(date = new Date()) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date); }
// Quà điểm danh mỗi ngày: DAILY_FC FC (dùng để chơi sự kiện Nâng Cấp Siêu Sao); người dùng bỏ phần BP.
export const DAILY_FC = 500;
export function claimDaily(state: Save): Save {
  const today = dayKey();
  if (state.daily === today) throw new Error('Bạn đã nhận quà hôm nay. Hẹn gặp lại vào ngày mai!');
  return { ...state, daily: today, fc: (state.fc ?? 0) + DAILY_FC, history: [{ id: uid(), time: Date.now(), type: 'gift' as const, title: 'Quà điểm danh mỗi ngày', detail: `+${money(DAILY_FC)} FC vào tài khoản` }, ...state.history].slice(0, 200) };
}
export const STORAGE_KEY = 'arena-huyen-thoai-v1';
// Thẻ ICON cũ đã rút khỏi danh sách được đổi sang ICON mới để bản lưu cũ vẫn mở được.
const retiredIcons: Record<number, number> = { 2: 31, 7: 1 };
export function validateSave(data: unknown): data is Save {
  if (!data || typeof data !== 'object') return false;
  const s = data as Save;
  if (Array.isArray(s.cards)) {
    // Loại thẻ Khởi nguyên đã ngừng dùng, giữ lại tiến trình và thẻ của các mùa khác.
    s.cards = s.cards.filter(c => !c || !Number.isInteger(c.playerId) || c.playerId < 21 || c.playerId > 30);
    for (const c of s.cards) if (c && retiredIcons[c.playerId]) c.playerId = retiredIcons[c.playerId];
  }
  // Trạng thái cầu hỏng thì bỏ, engine bắt đầu lại; không làm mất cả bản lưu.
  if (s.bridge !== undefined && !isBridgeState(s.bridge)) delete s.bridge;
  // Đội hình riêng (Quản lí CT): bỏ dữ liệu sai kiểu, thẻ không còn trong kho và uid trùng.
  if (s.squad !== undefined) {
    const owned = new Set(Array.isArray(s.cards) ? s.cards.map(c => c?.uid) : []);
    if (Array.isArray(s.squad)) s.squad = [...new Set(s.squad.filter(uid => typeof uid === 'string' && owned.has(uid)))]; else delete s.squad;
  }
  // Sơ đồ đội hình sai cấu trúc thì bỏ (về sơ đồ mặc định); uid lạ trong ô được squad.ts lọc khi đọc.
  if (s.lineups !== undefined) {
    const l = s.lineups;
    const valid = !!l && Number.isInteger(l.active) && l.active >= 0 && l.active < 3 && Array.isArray(l.sets) && l.sets.length === 3 && l.sets.every(set => !!set && typeof set.formation === 'string' && Array.isArray(set.slots) && set.slots.length === 11 && set.slots.every(uid => uid === null || typeof uid === 'string'));
    if (!valid) delete s.lineups;
    else for (const set of l.sets) if (set.tactic !== undefined && !(Number.isInteger(set.tactic) && set.tactic >= 0 && set.tactic < 10)) delete set.tactic;
  if (s.lineups) for (const set of s.lineups.sets) for (const key of ['reserve', 'subs'] as const) if (set[key] !== undefined && !(Array.isArray(set[key]) && set[key]!.every(uid => typeof uid === 'string'))) delete set[key];
  }
  // Chiến thuật: mảng tối đa 10 { name, formation } dạng chữ; sai kiểu thì bỏ (squad.ts getTactics điền mặc định).
  if (s.tactics !== undefined) { if (Array.isArray(s.tactics) && s.tactics.length <= 10 && s.tactics.every(x => !!x && typeof x.name === 'string' && typeof x.formation === 'string')) s.tactics = s.tactics.map(x => ({ name: x.name.slice(0, 24), formation: x.formation })); else delete s.tactics; }
  // Phòng thay đồ: chỉ giữ trường số nguyên trong khoảng cho phép, thẻ còn trong kho, tối đa 500 thẻ.
  if (s.outfits !== undefined) {
    const owned = new Set(Array.isArray(s.cards) ? s.cards.map(c => c?.uid) : []), out: Record<string, Outfit> = {};
    if (s.outfits && typeof s.outfits === 'object' && !Array.isArray(s.outfits)) for (const [uid, raw] of Object.entries(s.outfits).slice(0, 500)) {
      if (!owned.has(uid) || !raw || typeof raw !== 'object') continue;
      const o: Outfit = {}, rec = raw as Record<string, unknown>;
      for (const key of ['style', 'fit', 'sleeve', 'gear', 'shorts', 'under', 'underColor', 'boot', 'socks', 'tape'] as const) { const v = rec[key]; if (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 20) o[key] = v as number; }
      if (Number.isInteger(rec.number) && (rec.number as number) >= 1 && (rec.number as number) <= 99) o.number = rec.number as number;
      if (Object.keys(o).length) out[uid] = o;
    }
    if (Object.keys(out).length) s.outfits = out; else delete s.outfits;
  }
  if (s.teamKit !== undefined) {
    const raw = s.teamKit as unknown, k: TeamKit = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const rec = raw as Record<string, unknown>;
      for (const key of ['kit', 'gk'] as const) { const v = rec[key]; if (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 10) k[key] = v as number; }
      if (typeof rec.captain === 'string' && Array.isArray(s.cards) && s.cards.some(c => c?.uid === rec.captain)) k.captain = rec.captain;
    }
    if (Object.keys(k).length) s.teamKit = k; else delete s.teamKit;
  }
  // Nhà quản lý: chỉ giữ mã số 7 chữ số (src/managers.ts kiểm tra mã có trong danh sách khi hiển thị).
  if (s.manager !== undefined && !(typeof s.manager === 'string' && /^\d{7}$/.test(s.manager))) delete s.manager;
  // Cầu thủ yêu thích: chỉ giữ mã số nguyên không trùng, tối đa 300.
  if (s.favorites !== undefined) { if (Array.isArray(s.favorites)) s.favorites = [...new Set(s.favorites.filter(x => Number.isInteger(x) && x > 0))].slice(0, 300); else delete s.favorites; }
  // Mức bảo vệ nâng cấp đã lưu: sai kiểu thì bỏ.
  if (s.protection !== undefined && !(s.protection && Number.isInteger(s.protection.pct) && s.protection.pct >= 0 && s.protection.pct <= 100 && s.protection.pct % 10 === 0 && typeof s.protection.fixed === 'boolean')) delete s.protection;
  if (s.locked !== undefined) {
    const owned = new Set(Array.isArray(s.cards) ? s.cards.map(c => c?.uid) : []);
    if (Array.isArray(s.locked)) s.locked = [...new Set(s.locked.filter(uid => typeof uid === 'string' && owned.has(uid)))]; else delete s.locked;
  }
  if (s && typeof s === 'object' && s.reset !== SAVE_RESET) { s.unopened = defaultUnopened(); delete s.event; s.balance = START_BP; delete s.fc; s.reset = SAVE_RESET; }
  // FC và tiến trình sự kiện sai kiểu thì bỏ, không làm hỏng cả bản lưu.
  if (s.fc !== undefined && !(Number.isSafeInteger(s.fc) && s.fc >= 0)) delete s.fc;
  if (s.stp !== undefined && !(Number.isSafeInteger(s.stp) && s.stp >= 0)) delete s.stp;
  if (s.tfc !== undefined && !(Number.isSafeInteger(s.tfc) && s.tfc >= 0)) delete s.tfc;
  // Miniface: chỉ giữ khoá chuỗi ngắn → spid 9 số, mã ảnh riêng (chữ thường / số nối bằng '-') hoặc 'card', tối đa 1.000 mục.
  if (s.minifaces !== undefined) {
    const m = s.minifaces;
    if (m && typeof m === 'object' && !Array.isArray(m)) s.minifaces = Object.fromEntries(Object.entries(m).filter(([k, v]) => typeof k === 'string' && k.length <= 80 && typeof v === 'string' && (v === 'card' || /^\d{9}$/.test(v) || (v.length <= 40 && /^[a-z0-9]+(-[a-z0-9]+)+$/.test(v)))).slice(0, 1000));
    else delete s.minifaces;
  }
  // Hạn Premium (ms) chỉ để hiển thị / tính trước thuế; máy chủ tự kiểm tra khi bán.
  if (s.premiumUntil !== undefined && s.premiumUntil !== null && !Number.isSafeInteger(s.premiumUntil)) delete s.premiumUntil;
  if (s.luxuryUntil !== undefined && s.luxuryUntil !== null && !Number.isSafeInteger(s.luxuryUntil)) delete s.luxuryUntil;
  if (s.royal !== undefined && typeof s.royal !== 'boolean') delete s.royal;
  if (s.supreme !== undefined && typeof s.supreme !== 'boolean') delete s.supreme;
  if (s.imperial !== undefined && typeof s.imperial !== 'boolean') delete s.imperial;
  // Phiếu giảm thuế (src/stp.ts cleanVouchers): giữ mọi mức nguyên 1–100 % với số lượng nguyên dương. Trước 2026-11-30 chỉ giữ 10 / 20 / 30 nên
  // phiếu 35 / 40 % của Cờ tỷ phú bị bỏ khỏi bản lưu trên máy; từ 2026-12-01 admin tạo được phiếu mức bất kỳ (gói loại phiếu).
  // (Cùng luật với cleanVouchers ở src/stp.ts; viết lại ở đây để game.ts không nhập stp.ts — stp.ts đã nhập game.ts.)
  if (s.taxVouchers !== undefined) {
    const raw = s.taxVouchers as unknown, out: TaxVouchers = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) for (const [key, n] of Object.entries(raw)) { const pct = Number(key); if (/^\d{1,3}$/.test(key) && Number.isInteger(pct) && pct >= 1 && pct <= 100 && Number.isSafeInteger(n) && (n as number) > 0) out[`${pct}`] = n as number; }
    s.taxVouchers = out;
  }
  if (s.membership !== undefined && !(s.membership && typeof s.membership === 'object' && Object.values(s.membership).every(until => until === null || Number.isSafeInteger(until)))) delete s.membership;
  // Gift code đã dùng (mã băm SHA-256, src/gift-codes.ts): dòng sai kiểu thì bỏ, không trùng.
  // Thông tin HLV: bỏ phần sai kiểu, giữ phần đúng.
  if (s.profile !== undefined) {
    if (!s.profile || typeof s.profile !== 'object' || Array.isArray(s.profile)) delete s.profile;
    else {
      const profile: Profile = {};
      if (['male', 'female', 'other'].includes(s.profile.gender as string)) profile.gender = s.profile.gender;
      if (isProfileBirthday(s.profile.birthday)) profile.birthday = s.profile.birthday;
      s.profile = profile;
    }
  }
  if (s.codes !== undefined) { if (Array.isArray(s.codes)) s.codes = [...new Set(s.codes.filter(h => typeof h === 'string' && /^[0-9a-f]{64}$/.test(h)))]; else delete s.codes; }
  if (s.event !== undefined && !(s.event && Number.isSafeInteger(s.event.points) && s.event.points >= 0 && Number.isSafeInteger(s.event.plays) && s.event.plays >= 0 && Array.isArray(s.event.claimed) && s.event.claimed.every(n => Number.isSafeInteger(n) && n >= 0) && [s.event.free, s.event.paid].every(n => n === undefined || (Number.isSafeInteger(n) && n >= 0)) && (s.event.day === undefined || typeof s.event.day === 'string') && (s.event.missions === undefined || (Array.isArray(s.event.missions) && s.event.missions.every(id => typeof id === 'string'))))) delete s.event;
  // Nhật ký quà sự kiện chỉ để xem lại: dòng hỏng thì bỏ dòng đó.
  if (s.event) {
    if (s.event.log !== undefined) s.event.log = Array.isArray(s.event.log) ? s.event.log.filter(e => e && Number.isFinite(e.time) && Number.isInteger(e.level) && Number.isInteger(e.jar) && Number.isInteger(e.points) && isEventReward(e.reward)) : [];
    // Bản lưu cũ ghi 1 quà mỗi lần nhận mốc (reward): đổi sang bộ quà rewards.
    if (s.event.gifts !== undefined) s.event.gifts = Array.isArray(s.event.gifts) ? s.event.gifts.map(e => e && !Array.isArray(e.rewards) && isEventReward((e as { reward?: unknown }).reward) ? { time: e.time, milestone: e.milestone, rewards: [(e as unknown as { reward: EventReward }).reward] } : e).filter(e => e && Number.isFinite(e.time) && Number.isInteger(e.milestone) && Array.isArray(e.rewards) && e.rewards.every(isEventReward)) : [];
  }
  // Bỏ phí mở gói (2026-11-08): số gói trả trước không còn dùng. Phải xoá khỏi bản lưu cũ, không được để lại rồi kiểm tra.
  delete (s as { prepaid?: unknown }).prepaid;
  const valid = s.version === 1 && Number.isSafeInteger(s.balance) && s.balance >= 0 && Array.isArray(s.cards) && s.cards.every(c => c && typeof c.uid === 'string' && playerIndex.has(c.playerId) && Number.isInteger(c.level) && c.level >= 1 && c.level <= MAX_LEVEL && Number.isFinite(c.received)) && new Set(s.cards.map(c => c.uid)).size === s.cards.length && Array.isArray(s.history) && s.history.every(e => e && typeof e.id === 'string' && Number.isFinite(e.time) && ['pack', 'upgrade', 'gift', 'market', 'shop', 'event'].includes(e.type) && typeof e.title === 'string' && typeof e.detail === 'string') && typeof s.daily === 'string' && Number.isSafeInteger(s.opened) && s.opened >= 0 && Number.isSafeInteger(s.upgrades) && s.upgrades >= 0 && typeof s.sound === 'boolean' && typeof s.reduced === 'boolean' && (s.quick === undefined || typeof s.quick === 'boolean') && (s.light === undefined || typeof s.light === 'boolean') && (s.lightUpgrade === undefined || typeof s.lightUpgrade === 'boolean') && (s.open3d === undefined || typeof s.open3d === 'boolean') && (s.pitchCards === undefined || typeof s.pitchCards === 'boolean') && (s.unopened === undefined || (!!s.unopened && typeof s.unopened === 'object' && !Array.isArray(s.unopened) && packs.every(p => s.unopened![p.id] === undefined || (Number.isSafeInteger(s.unopened![p.id]) && s.unopened![p.id] >= 0))));
  // Chỉ đặt BP về 0 một lần; giữ nguyên FC, kho thẻ và tiến trình hiện có.
  if (valid && s.bpReset !== BP_RESET) { s.balance = START_BP; s.bpReset = BP_RESET; }
  return valid;
}
