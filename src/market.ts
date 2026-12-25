import { taxWithVoucher, spendVoucher, voucherCount, voucherName } from './stp';
import type { TaxVoucher } from './stp';
import { getPlayer, makeCard, money, ovr, players, MAX_LEVEL, PROTECT_MIN_LEVEL, uid } from './game';
import { isCustomCard } from './custom-cards';
import type { Card, Entry, Save } from './game';
import priceData from './player-prices.json';
import { calculatePrice, insuranceRate, playerPricingOptions, playerClassification } from './pricing';
import { bestMembership } from './membership';
import { FLAT_PRICE, seasonPriceTable } from './group-price';
import type { PriceGroup } from './group-price';
import { ovrBoost } from './season-ovr';
import { customProtectPrice } from './protect-price';

// player-prices.json giữ giá chuẩn theo nhóm và OVR (group-price.ts). Giá thật dao động quanh giá chuẩn và đổi mỗi 2 giờ (5 giờ tới 2026-12-21).
// 2026-11-27 tắt dao động (±10% đủ để mua thấp bán cao có lãi với tài khoản thuế thấp); 2026-11-30 người dùng bật lại 1–3%:
// mỗi kỳ giá lệch 1–3% lên hoặc xuống. 2026-12-02 người dùng: "chỉ giao động 0-1%" → lệch 0–1%, không còn mức lệch tối thiểu.
// Chênh tối đa 1% + 1% thấp hơn thuế bán thấp nhất (Imperial 2%: mua 0,99P, bán 1,01P × 0,98 = 0,9898P) nên không lãi được.
export const PRICE_AS_OF = priceData.updatedAt;
const recordedPrices: Record<string, (number | null)[]> = priceData.players;
export const formatMarketPrice = (price: number | null) => price === null ? 'Chưa có giá' : `${money(price)} BP`;

// 2026-12-21 người dùng: "Giá cầu thủ reset mỗi 2h" (trước 5 giờ). Máy chủ đọc pricePeriodMs trong bộ dữ liệu → admin Đồng bộ dữ liệu.
export const PRICE_PERIOD_HOURS = 2;
export const PRICE_SWING_PERCENT = 1;
// Lệch tối thiểu mỗi kỳ (%), 0 = được đứng sát giá chuẩn. Máy chủ đọc priceSwingMin trong bộ dữ liệu (migration 202611300003):
// 0 thì dùng fco_inv_swung như swungPrice khi bỏ qua bước đẩy giá ra ngoài.
export const PRICE_SWING_MIN_PERCENT: number = 0;
export const PRICE_PERIOD_MS = PRICE_PERIOD_HOURS * 3_600_000;
// Mốc tính kỳ giá: 00:00 ngày 9/11/2026 giờ Việt Nam. Máy chủ dùng cùng mốc (src/inventory-catalog.ts gửi lên).
export const PRICE_EPOCH = Date.UTC(2026, 10, 8, 17);

// Đồng hồ máy chủ để đổi giờ trên máy không xem hoặc bán được theo giá của kỳ khác. Chưa lấy được thì dùng giờ máy.
let clockOffset = 0;
export const setMarketClock = (serverNow: number, localNow = Date.now()) => { clockOffset = serverNow - localNow; };
export const marketNow = () => Date.now() + clockOffset;
export const pricePeriod = (at = marketNow()) => Math.floor((at - PRICE_EPOCH) / PRICE_PERIOD_MS);
export const nextPriceChange = (at = marketNow()) => PRICE_EPOCH + (pricePeriod(at) + 1) * PRICE_PERIOD_MS;

// Mọi máy cùng kỳ tính ra cùng một giá. Mỗi thẻ ở mỗi mức cộng có độ lệch riêng trong khoảng −1…1.
function priceSwing(playerId: number, level: number, period: number) {
  let hash = 0x811c9dc5;
  for (const value of [playerId, level, period]) {
    hash = Math.imul(hash ^ value, 0x5bd1e995);
    hash ^= hash >>> 15;
  }
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 0x7fffffff - 1;
}
// Dời độ lệch −1…1 ra khỏi vùng quanh 0: |lệch| từ MIN / SWING tới 1, tức giá lệch MIN–SWING %. Đúng fco_inv_spread trên máy chủ.
export const spreadSwing = (swing: number) => Math.sign(swing) * (PRICE_SWING_MIN_PERCENT + (PRICE_SWING_PERCENT - PRICE_SWING_MIN_PERCENT) * Math.abs(swing)) / PRICE_SWING_PERCENT;
// Giữ 3 chữ số có nghĩa cho dễ đọc nhưng không để làm tròn đẩy giá ra ngoài biên độ.
export function swungPrice(base: number, swing: number) {
  const min = Math.ceil(base * (100 - PRICE_SWING_PERCENT) / 100), max = Math.floor(base * (100 + PRICE_SWING_PERCENT) / 100);
  const raw = base * (1 + swing * PRICE_SWING_PERCENT / 100);
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(raw)) - 2);
  let price = Math.round(raw / unit) * unit;
  // Làm tròn không được kéo giá về sát giá chuẩn hơn mức lệch tối thiểu (1%): đẩy ra ngoài theo bước làm tròn.
  if (PRICE_SWING_MIN_PERCENT <= 0) { /* máy chủ: fco_inv_swung, không đẩy */ }
  else if (swing > 0) price = Math.max(price, Math.ceil(base * (100 + PRICE_SWING_MIN_PERCENT) / 100 / unit) * unit);
  else if (swing < 0) price = Math.min(price, Math.floor(base * (100 - PRICE_SWING_MIN_PERCENT) / 100 / unit) * unit);
  return Math.min(max, Math.max(min, price));
}
// Mùa LIVE giữ đúng giá theo công thức riêng, không dao động theo kỳ. Tra Set vì hàm này chạy cho cả danh sách cầu thủ mỗi lần sắp xếp.
export const fixedPricePlayers: ReadonlySet<number> = new Set(players.filter(p => p.tier === 'live').map(p => p.id));
// Giá thẻ tại một thời điểm (mặc định là bây giờ). Dùng trực tiếp để sắp xếp 3.883 cầu thủ khỏi phải dựng cả báo giá cho mỗi lần so sánh.
export function priceAt(card: Pick<Card, 'playerId' | 'level'>, at = marketNow()) {
  const base = recordedPrices[String(card.playerId)]?.[card.level - 1] ?? null;
  return base === null || base === 0 || base === FLAT_PRICE || !PRICE_SWING_PERCENT || fixedPricePlayers.has(card.playerId) ? base : swungPrice(base, spreadSwing(priceSwing(card.playerId, card.level, pricePeriod(at))));
}
export function compareMarketPrices(a: Pick<Card, 'playerId' | 'level'>, b: Pick<Card, 'playerId' | 'level'>, descending = false) {
  const first = priceAt(a), second = priceAt(b);
  if (first === null) return second === null ? 0 : 1;
  if (second === null) return -1;
  return descending ? second - first : first - second;
}

export type MarketTrade = { kind: 'buy' | 'sell'; card: Card };
// Thuế bán chung cho mọi thẻ. Mua lúc −10% rồi bán ở +10% và tự đặt thêm +10% được 1,21 / 0,9 lần, thấp hơn nhiều so với mức thuế này nên không có lãi.
export const MARKET_FEE_PERCENT = 40;
// Bán cho hệ thống (nhận ngay, migration 202611170013): thuế gốc 50% trước khi giảm (hạng tài khoản / gói thành viên / phiếu giảm thuế).
export const SYSTEM_SALE_FEE_PERCENT = 50;
// Tài khoản Premium (admin đặt, migration 202611110013; từ 202612100028_fco_premium_luxury_topup.sql cũng TỰ LÊN khi tổng nạp ≥ PREMIUM_TOPUP_FC, vĩnh viễn):
// giảm 65% thuế bán, KHÔNG cộng dồn với giảm giá khác.
export const PREMIUM_TAX_DISCOUNT = 65;
export const PREMIUM_TOPUP_FC = 10_000;
// Tài khoản Luxury (admin đặt, migration 202611120011; từ 202612100028_fco_premium_luxury_topup.sql cũng TỰ LÊN khi tổng nạp ≥ LUXURY_TOPUP_FC, vĩnh viễn):
// giảm 75% thuế bán, cũng KHÔNG cộng dồn.
export const LUXURY_TAX_DISCOUNT = 75;
export const LUXURY_TOPUP_FC = 50_000;
// Hạng Royal (tự lên khi tổng FC đã nạp đạt ROYAL_TOPUP_FC, vĩnh viễn; migration 202611240003_fco_royal.sql): giảm 85% thuế bán, KHÔNG cộng dồn.
export const ROYAL_TAX_DISCOUNT = 85;
export const ROYAL_TOPUP_FC = 100_000;
// Hạng Supreme (tự lên khi tổng FC đã nạp đạt SUPREME_TOPUP_FC, vĩnh viễn, đứng trên Royal; migration 202612100017_fco_supreme.sql):
// người dùng 2026-12-10 "hưởng 90% thuế" → giảm 90% thuế bán (40% → 4%, bán hệ thống 50% → 5%), KHÔNG cộng dồn.
export const SUPREME_TAX_DISCOUNT = 90;
export const SUPREME_TOPUP_FC = 200_000;   // 2026-12-10 hạ từ 500.000 (202612100024_fco_supreme_200k.sql)
// Hạng Imperial (tự lên khi tổng FC đã nạp đạt IMPERIAL_TOPUP_FC, vĩnh viễn, cao nhất; migration 202612230004_fco_imperial.sql):
// người dùng 2026-12-23 "được hưởng 95% thuế bán cầu thủ" → giảm 95% thuế bán (40% → 2%, bán hệ thống 50% → 2,5%), KHÔNG cộng dồn.
export const IMPERIAL_TAX_DISCOUNT = 95;
export const IMPERIAL_TOPUP_FC = 500_000;
// Lượt bảo vệ nâng cấp bằng BP mỗi ngày: mọi tài khoản PROTECT_DAILY_LIMIT + phần thêm của hạng đang có PROTECT_TIER_BONUS (không cộng dồn hạng dưới);
// khớp fco_protect_limit (202612250005_fco_protect_limit_20.sql) / fco_protect_tier_bonus (202612230006_fco_protect_tier_bonus.sql).
// Mức gốc 10 lượt (người dùng 2026-12-23: "Mỗi ngày người chơi chỉ có 10 lượt bảo vệ bằng bp gốc mỗi ngày"; 202612230005_fco_protect_limit_10.sql); 2026-12-25 thêm 10 → 20.
export const PROTECT_DAILY_LIMIT = 20;
// Người dùng 2026-12-23: "Đạt hạng premium thêm 10 lượt mỗi ngày, đạt hạng luxury thêm 20 lượt mỗi ngày, đạt hạng Royal thêm 30 lượt mỗi ngày,
// đạt hạng Supreme thêm 40 lượt mỗi ngày, đạt hạng Imperial thêm 60 lượt mỗi ngày" → tổng 20 / 30 / 40 / 50 / 60 / 80 lượt.
export const PROTECT_TIER_BONUS = { classic: 0, premium: 10, luxury: 20, royal: 30, supreme: 40, imperial: 60 } as const;
export const IMPERIAL_PROTECT_BONUS = PROTECT_TIER_BONUS.imperial;
type TaxState = Pick<Save, 'membership' | 'premiumUntil' | 'luxuryUntil' | 'royal' | 'supreme' | 'imperial'>;
export const premiumActive = (state: Pick<Save, 'premiumUntil'>, at = marketNow()) => (state.premiumUntil ?? 0) > at;
export const luxuryActive = (state: Pick<Save, 'luxuryUntil'>, at = marketNow()) => (state.luxuryUntil ?? 0) > at;
// Phần giảm thuế của hạng tài khoản đang có hiệu lực (Luxury 75 / Premium 65), không có thì null.
const tierDiscount = (state: TaxState, at: number) => state.imperial ? IMPERIAL_TAX_DISCOUNT : state.supreme ? SUPREME_TAX_DISCOUNT : state.royal ? ROYAL_TAX_DISCOUNT : luxuryActive(state, at) ? LUXURY_TAX_DISCOUNT : premiumActive(state, at) ? PREMIUM_TAX_DISCOUNT : null;
// Thuế người chơi này phải trả: Luxury 10%, Premium 14% (bỏ qua gói thành viên); ngược lại trừ phần giảm của gói thành viên còn hạn (SVIP Class 28%, Premium 20%).
// base: thuế gốc (MARKET_FEE_PERCENT bán cho người chơi, SYSTEM_SALE_FEE_PERCENT bán cho hệ thống).
export const saleTaxPercent = (state: TaxState, at = marketNow(), base = MARKET_FEE_PERCENT) => {
  const tier = tierDiscount(state, at);
  return tier !== null ? base * (100 - tier) / 100 : base * (100 - (bestMembership(state.membership, at)?.discount ?? 0)) / 100;
};
// Thuế khi dùng phiếu giảm thuế (giảm theo % của thuế). Phiếu KHÔNG cộng dồn với hạng tài khoản (Premium / Luxury / Royal) lẫn gói thành viên
// (SVIP Class / Premium, người dùng 2026-11-27; máy chủ 202611270002_fco_voucher_no_stack_membership.sql): lấy mức thấp hơn giữa thuế đang có
// và thuế gốc × (100 − phiếu)%. Không có gì giảm thì thuế đang có = thuế gốc nên phiếu giảm đủ.
export const taxFor = (state: TaxState, voucher: TaxVoucher | null | undefined, at = marketNow(), base = MARKET_FEE_PERCENT) => !voucher
  ? saleTaxPercent(state, at, base)
  : Math.min(saleTaxPercent(state, at, base), taxWithVoucher(base, voucher));
// Phiếu có giảm thêm thuế không (Premium chỉ phiếu 30% mới thấp hơn 14%; Luxury 10% thì không phiếu nào thấp hơn).
export const voucherHelps = (state: TaxState, voucher: TaxVoucher, at = marketNow(), base = MARKET_FEE_PERCENT) => taxFor(state, voucher, at, base) < saleTaxPercent(state, at, base);
const USELESS_VOUCHER = 'Phiếu này không giảm thêm thuế: phiếu không cộng dồn với hạng tài khoản hay gói thành viên.';
export const saleFee = (price: number, taxPercent = MARKET_FEE_PERCENT) => Math.floor(price * taxPercent / 100);

// Phần không đổi của báo giá (phân loại, nhóm giá, tỷ lệ bảo hiểm) chỉ phụ thuộc cầu thủ + cấp nên tính một lần;
// giá vẫn đọc trực tiếp từ bảng mỗi lần gọi.
const quoteBases = new Map<string, { player: typeof players[number]; calculated: ReturnType<typeof calculatePrice>; rate: number; classification: ReturnType<typeof playerClassification>; groupNote: string }>();
function quoteBase(card: Pick<Card, 'playerId' | 'level'>) {
  const key = `${card.playerId}:${card.level}`;
  let base = quoteBases.get(key);
  if (base) return base;
  const player = getPlayer(card);
  if (!player || !Number.isInteger(card.level) || card.level < 1 || card.level > MAX_LEVEL) throw new Error('Cầu thủ hoặc cấp thẻ không hợp lệ.');
  const calculated = calculatePrice(null, card.level, playerPricingOptions(player.id, player));
  const classification = playerClassification(player);
  const groupNote = `Nhóm ${calculated.group}${classification.provisional && calculated.group === classification.group ? ' · Tạm tính, thiếu dữ liệu tiêu chí' : ''}`;
  base = { player, calculated, rate: insuranceRate(player.ovr), classification, groupNote };
  quoteBases.set(key, base);
  return base;
}

// Không có giá +1 thì không suy đoán giá các cấp sau. Bảo hiểm chỉ là báo phí, không cộng vào giá thẻ.
export function marketQuote(card: Pick<Card, 'playerId' | 'level'>, taxPercent = MARKET_FEE_PERCENT) {
  const { player, calculated, rate, classification, groupNote } = quoteBase(card);
  const price = priceAt(card);
  // Thẻ riêng giá 0 BP: phí bảo vệ tính theo giá tham chiếu (protect-price.ts), giá thẻ vẫn là 0.
  const insuranceBase = customProtectPrice(card.playerId, card.level) ?? price;
  const metadata = { insuranceBase, groupNote, classification, asOfDate: PRICE_AS_OF, group: calculated.group, liquidityNote: calculated.liquidityNote, insuranceRate: rate, insuranceFee: insuranceBase !== null && card.level >= PROTECT_MIN_LEVEL && card.level < MAX_LEVEL ? Math.round(insuranceBase * rate) : null, feePercent: taxPercent };
  if (price === null) return { ...metadata, available: false as const, price: null, fee: null, proceeds: null, reason: `Chưa có giá ${player.name} +${card.level} trong bảng giá.` };
  const fee = saleFee(price, taxPercent);
  return { ...metadata, available: true as const, price, fee, proceeds: price - fee, reason: null };
}

// Mùa khóa giao dịch: không mua / bán trên TTCN; vẫn nhận từ gói / sự kiện, đá, đập thẻ bình thường. Máy chủ chặn cùng mùa (fco_trade_locks).
// 2026-11-17: EL và TSUBASA đã mở giao dịch (migration 202611170010) — hiện không mùa nào bị khóa.
export const TRADE_LOCKED_TIERS: ReadonlySet<string> = new Set<string>();
export const TRADE_LOCKED = 'Thẻ này bị khóa giao dịch: không mua / bán được trên TTCN.';
// Thẻ riêng sự kiện Tạo thẻ (custom-cards.ts) luôn khóa giao dịch (máy chủ: fco_trade_locked xét fco_custom_cards, migration 202612100023_fco_custom_card_nani.sql).
export const isTradeLocked = (card: Pick<Card, 'playerId'>) => isCustomCard(card.playerId) || TRADE_LOCKED_TIERS.has(getPlayer(card).tier);
// Mùa hệ thống không bán ở cấp nào (không +1, không hàng phôi): chỉ mua được từ người chơi khác. Máy chủ: fco_mkt_no_system (202611170010).
// 2026-11-25: NARUTO cũng không có hệ thống bán (migration 202611250003_fco_naruto_no_system_sale.sql).
// 2026-11-26: TKL cũng không có hệ thống bán (migration 202611260002_fco_tkl_no_system_sale.sql).
// 2026-12-04: ML (G. Bale) cũng không có hệ thống bán (migration 202612040015_fco_ml_no_system_sale.sql).
// 2026-12-12: MỞ LẠI hệ thống bán mùa NARUTO (migration 202612120003_fco_naruto_system_sale.sql xoá dòng chặn 'NARUTO').
export const NO_SYSTEM_SALE_TIERS: ReadonlySet<string> = new Set(['el', 'tsubasa', 'tkl', 'ml', 'my', 'db', 'pxr', 'bluelock']);
// 2026-12-09: riêng 2 thẻ ICON TM L. Messi (4834) / Cristiano Ronaldo (4835) cũng không có hệ thống bán, các thẻ ITM khác vẫn bán (migration 202612090004_fco_itm_messi_ronaldo_no_system_sale.sql).
export const NO_SYSTEM_SALE_IDS: ReadonlySet<number> = new Set([4834, 4835]);
export const NO_SYSTEM_SALE = 'Hệ thống không bán thẻ này: chỉ mua được từ người chơi khác (đặt mua trên TTCN).';
export const hasSystemSale = (card: Pick<Card, 'playerId'>) => !isTradeLocked(card) && !NO_SYSTEM_SALE_TIERS.has(getPlayer(card).tier) && !NO_SYSTEM_SALE_IDS.has(card.playerId);
// 2026-12-22: cầu thủ nhóm giá 2 và 3 hệ thống chỉ bán tới +4 ở mọi mùa, từ +5 trở lên chỉ mua được từ người chơi khác
// (người dùng: "Hệ thống không bán các cầu thủ ở nhóm 3 và nhóm 2 từ mức thẻ +5 trở lên ở tất cả mùa thẻ").
// Máy chủ: fco_mkt_sys_offer trả null (migration 202612220003_fco_mkt_no_system_high_group.sql). Nhóm 1 giữ nguyên.
// Cùng ngày: +14…+16 hệ thống không bán ở mọi cầu thủ (người dùng: "mức thẻ từ +14 đến +16 ở tất cả các cầu thủ đều không bán").
// Sau đó người dùng "Mở bán nhóm 2": nhóm 2 bán lại tới +13, chỉ nhóm 3 dừng ở +4.
// Ngoại lệ ("Mùa Naruto ovr +1 từ 133 sẽ mở bán từ +1 đến +13"): thẻ NARUTO có OVR +1 ≥ 133 bán tới +13 dù nhóm 3.
export const NARUTO_FULL_SALE_OVR = 133;
const fullSaleException = (playerId: number) => getPlayer({ playerId }).tier === 'naruto' && ovr({ playerId, level: 1 }) >= NARUTO_FULL_SALE_OVR;
export const HIGH_GROUP_SYSTEM_MAX_LEVEL = 4;
export const SYSTEM_SALE_MAX_LEVEL = 13;
export const systemSaleMaxLevel = (playerId: number) => !hasSystemSale({ playerId }) ? 0
  : marketQuote({ playerId, level: 1 }).group === 3 && !fullSaleException(playerId) ? HIGH_GROUP_SYSTEM_MAX_LEVEL : SYSTEM_SALE_MAX_LEVEL;
export const hasSystemSaleAt = (card: Pick<Card, 'playerId' | 'level'>) => card.level <= systemSaleMaxLevel(card.playerId);

export function buyPlayer(state: Save, playerId: number, level: number, free = false) {
  if (isTradeLocked({ playerId })) throw new Error(TRADE_LOCKED);
  if (!hasSystemSale({ playerId })) throw new Error(NO_SYSTEM_SALE);
  const quote = marketQuote({ playerId, level });
  if (!quote.available) throw new Error(quote.reason);
  if (!free && state.balance < quote.price) throw new Error('Không đủ BP để mua thẻ này. Hãy bán thẻ khác hoặc nhận quà điểm danh.');
  const card: Card = { ...makeCard(playerId), level, fromMarket: true };
  const entry: Entry = { id: uid(), time: Date.now(), type: 'market', title: `Mua · ${getPlayer(card).name} +${level}`, detail: `OVR ${ovr(card)} · Giá ${money(quote.price)} BP · ${free ? 'Thử nghiệm · Không trừ BP' : `−${money(quote.price)} BP`}` };
  return { state: { ...state, balance: free ? state.balance : state.balance - quote.price, cards: [card, ...state.cards], history: [entry, ...state.history].slice(0, 200) }, card, quote };
}

export function sellPlayer(state: Save, cardId: string, free = false, voucher: TaxVoucher | null = null) {
  const card = state.cards.find(c => c.uid === cardId);
  if (!card) throw new Error('Thẻ này không còn trong kho. Hãy chọn lại cầu thủ.');
  if (isTradeLocked(card)) throw new Error(TRADE_LOCKED);
  if (state.locked?.includes(cardId)) throw new Error('Thẻ đang bị khóa. Mở khóa trước khi bán.');
  if (voucher && !voucherHelps(state, voucher)) throw new Error(USELESS_VOUCHER);
  const quote = marketQuote(card, taxFor(state, voucher));
  if (!quote.available) throw new Error(quote.reason);
  const paid = voucher ? spendVoucher(state, voucher) : state;
  const balance = free ? state.balance : state.balance + quote.proceeds;
  if (!Number.isSafeInteger(balance)) throw new Error('Số dư đã đạt giới hạn. Không thể bán thêm thẻ.');
  const entry: Entry = { id: uid(), time: Date.now(), type: 'market', title: `Bán · ${getPlayer(card).name} +${card.level}`, detail: `OVR ${ovr(card)} · Giá ${money(quote.price)} BP · Phí ${quote.feePercent}%${voucher ? ` (phiếu giảm ${voucher}% thuế)` : ''}: ${money(quote.fee)} BP · ${free ? 'Thử nghiệm · Không cộng BP' : `+${money(quote.proceeds)} BP`}` };
  return { state: { ...paid, balance, cards: state.cards.filter(c => c.uid !== cardId), history: [entry, ...state.history].slice(0, 200) }, card, quote };
}

// Bán theo giá tự đặt (cửa sổ Bán): giá phải nằm trong ±SELL_BAND_PERCENT% quanh giá thị trường, bán ngay theo giá đã đặt, trừ phí của từng thẻ.
// Bán hàng loạt tối đa MAX_BULK_SELL thẻ mỗi lần, mỗi thẻ một giá riêng.
export const SELL_BAND_PERCENT = 10;
// Chợ giữa người chơi (2026-11-17, migration 202611170002_fco_player_market.sql): hệ thống chỉ bán thẻ +1 (SYSTEM_BUY_LEVEL);
// bán = khớp lệnh mua của người chơi hoặc hệ thống mua ngay (202611180010); lệnh mua giữ BP, chưa khớp thì tự hoàn khi giá đổi kỳ (migration 202612240025), huỷ cũng trả BP.
export const SYSTEM_BUY_LEVEL = 1;
// Bán là xong ngay (migration 202611180010_fco_market_sell_instant.sql, người dùng 2026-11-18 "bán cầu thủ liền, không cần phải treo"):
// có lệnh đặt mua của người chơi giá ≥ giá bán thì khớp với người đó, không thì hệ thống mua ngay đúng giá bán; BP chờ nhận ở Lịch sử chuyển nhượng.
// SYSTEM_TAKEOVER_MIN = fco_mkt_rules.systemAfterSec / 60 (trước đây 3 phút, 202611180004).
export const SYSTEM_TAKEOVER_MIN = 0;
// 2026-11-18 người dùng: mỗi lần bán tối đa 500 cầu thủ (trước 150; bộ dữ liệu maxBulkSell → admin Đồng bộ dữ liệu;
// máy chủ maxOpenSell 600, migration 202611180011_fco_market_sell_500.sql).
export const MAX_BULK_SELL = 500;
export function sellRange(card: Pick<Card, 'playerId' | 'level'>) {
  const quote = marketQuote(card);
  if (!quote.available) return null;
  return { price: quote.price, min: Math.ceil(quote.price * (100 - SELL_BAND_PERCENT) / 100), max: Math.floor(quote.price * (100 + SELL_BAND_PERCENT) / 100) };
}
// Mùa được nâng OVR (src/season-ovr.ts, người dùng 2026-12-23: "hoàn lại bằng giá cũ"): hệ thống chỉ mua theo giá TRƯỚC KHI NÂNG, để bản cập nhật
// không bơm BP — áp cho thẻ có từ trước khi nâng (isOldCard). Trả null = mùa không nâng, mua theo giá tham chiếu như thường.
// Máy chủ: bảng fco_mkt_sys_buy (scripts/build-sys-buy-sql.mts), test so hai bên.
const oldPrices = new Map<number, readonly number[]>();
export function systemBuyBase(card: Pick<Card, 'playerId' | 'level'>): number | null {
  const player = getPlayer(card), boost = player ? ovrBoost(player) : 0;
  if (!boost) return null;
  let table = oldPrices.get(player.id);
  if (!table) oldPrices.set(player.id, table = seasonPriceTable(player.tier, quoteBase({ playerId: player.id, level: 1 }).calculated.group as PriceGroup, level => ovr({ playerId: player.id, level }) - boost, MAX_LEVEL));
  return table[card.level - 1] ?? null;
}
// Mốc nâng OVR lấy từ máy chủ (fco_mkt_old_cut, migration 202612230003); chưa tải được thì coi mọi thẻ là thẻ cũ để không báo giá cao hơn thực nhận.
let oldCut = Infinity;
export const setOldCardCut = (ms: number | null) => { oldCut = ms ?? Infinity; };
/** Thẻ mùa vừa nâng OVR nhận từ trước khi nâng: chỉ bán cho hệ thống theo giá cũ, không giao dịch với người chơi (người dùng 2026-12-23). */
export const isOldCard = (card: Pick<Card, 'playerId' | 'level' | 'received'>) => (card.received ?? 0) < oldCut && systemBuyBase(card) !== null;
/** Giá hệ thống trả: tối đa giá tham chiếu; thẻ cũ của mùa vừa nâng OVR thì tối đa giá trước khi nâng. */
export const systemPays = (card: Pick<Card, 'playerId' | 'level' | 'received'>, asked: number) => Math.min(asked, priceAt(card) ?? asked, isOldCard(card) ? systemBuyBase(card)! : asked);
export type SellItem = { uid: string; price: number };
// voucher: phiếu giảm thuế dùng cho cả lượt bán này (giảm theo % của thuế, src/stp.ts), bớt 1 phiếu.
export function sellCards(state: Save, items: SellItem[], free = false, voucher: TaxVoucher | null = null) {
  if (!items.length) throw new Error('Hãy chọn cầu thủ để bán.');
  if (items.length > MAX_BULK_SELL) throw new Error(`Mỗi lần bán tối đa ${MAX_BULK_SELL} cầu thủ.`);
  if (new Set(items.map(item => item.uid)).size !== items.length) throw new Error('Danh sách bán có thẻ bị trùng.');
  const byUid = new Map(state.cards.map(card => [card.uid, card]));
  const sold: Card[] = [];
  if (voucher && voucherCount(state, voucher) > 0 && !voucherHelps(state, voucher)) throw new Error(USELESS_VOUCHER);
  const taxPercent = taxFor(state, voucher);
  if (voucher && voucherCount(state, voucher) < 1) throw new Error(`Bạn không còn ${voucherName(voucher)}.`);
  let total = 0, fees = 0;
  for (const item of items) {
    const card = byUid.get(item.uid);
    if (!card) throw new Error('Thẻ này không còn trong kho. Hãy chọn lại cầu thủ.');
    const name = `${getPlayer(card).name} +${card.level}`;
    if (isTradeLocked(card)) throw new Error(`${name}: ${TRADE_LOCKED}`);
    if (state.locked?.includes(item.uid)) throw new Error(`${name} đang bị khóa. Mở khóa trước khi bán.`);
    const range = sellRange(card);
    if (!range) throw new Error(marketQuote(card).reason ?? `Chưa có giá ${name}.`);
    if (!Number.isInteger(item.price) || item.price < range.min || item.price > range.max) throw new Error(`Giá bán ${name} phải từ ${money(range.min)} đến ${money(range.max)} BP.`);
    total += item.price;
    fees += saleFee(item.price, taxPercent);
    sold.push(card);
  }
  const proceeds = total - fees, balance = free ? state.balance : state.balance + proceeds;
  if (!Number.isSafeInteger(balance)) throw new Error('Số dư đã đạt giới hạn. Không thể bán thêm thẻ.');
  const tail = `Phí ${taxPercent}%${voucher ? ` (phiếu giảm ${voucher}% thuế)` : ''}: ${money(fees)} BP · ${free ? 'Thử nghiệm · Không cộng BP' : `+${money(proceeds)} BP`}`;
  const entry: Entry = sold.length === 1
    ? { id: uid(), time: Date.now(), type: 'market', title: `Bán · ${getPlayer(sold[0]).name} +${sold[0].level}`, detail: `OVR ${ovr(sold[0])} · Giá ${money(total)} BP · ${tail}` }
    : { id: uid(), time: Date.now(), type: 'market', title: `Bán hàng loạt · ${sold.length} cầu thủ`, detail: `Tổng giá ${money(total)} BP · ${tail}` };
  const soldIds = new Set(items.map(item => item.uid));
  const paid = voucher ? spendVoucher(state, voucher) : state;
  return { state: { ...paid, balance, cards: state.cards.filter(card => !soldIds.has(card.uid)), history: [entry, ...state.history].slice(0, 200) }, sold, total, fees, proceeds };
}
// Thẻ giá trị nhất đứng đầu (thẻ chưa có giá xếp sau); bằng giá thì OVR cao hơn đứng trước.
export function byMarketValue<T extends Pick<Card, 'playerId' | 'level'>>(cards: readonly T[]): T[] {
  const value = (card: T) => marketQuote(card).price ?? -1;
  return [...cards].sort((a, b) => value(b) - value(a) || ovr(b) - ovr(a));
}
