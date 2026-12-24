import type { Card } from './game';
import type { SellItem } from './market';
import { MISSING_FUNCTION, walletMessage, type Wallet } from './wallet-state';
import { rpcCall } from './wallet';
import { buildCatalog, catalogVersion } from './inventory-catalog';
import type { InventoryState, ServerRecord } from './inventory-sync';
export * from './inventory-sync';

// Thao tác kho thẻ trên máy chủ (supabase/migrations/202611100013_fco_inventory_server.sql). Mỗi lệnh gửi kèm mã bộ dữ liệu;
// kết quả có save = bản lưu mới của máy chủ để game nhận (CloudSaveStore.adopt).
type WithSave = { save: ServerRecord };
/** Một cấp trong sổ lệnh: giá mua cao nhất / số lệnh mua, giá bán thấp nhất / số lệnh bán (null = không có lệnh). */
// sysPrice / sysLeft: hệ thống đang bán (giá tham chiếu; sysLeft = còn trong phút này, null = không giới hạn) — migration 202611170004.
export type BookLevel = { level: number; bid: number | null; bids: number; ask: number | null; asks: number; sysPrice?: number | null; sysLeft?: number | null };
export type MarketDepth = { bids: { price: number; count: number }[]; asks: { price: number; count: number }[]; volume: number; sys?: { price: number; left: number | null } | null };
export type MyOrder = { id: number; side: 'buy' | 'sell'; playerId: number; level: number; price: number; tax: number | null; status: 'open' | 'filled' | 'system' | 'cancelled' | 'expired'; fillPrice: number | null; createdAt: number; closedAt: number | null; pending?: boolean; claimBp?: number | null;
  // taxDue (202612090005): claimBp là GIÁ GỐC, thuế trừ khi nhận BP.
  taxDue?: boolean };
// Phần chờ nhận ở chợ (migration 202611170011): cards = số thẻ mua được, bp = tổng BP bán được, sells = số lần bán.
// due (202612090005): số lần bán chưa trừ thuế; bp của các lần đó là giá gốc.
export type MarketPending = { cards: number; bp: number; sells: number; due?: number };
const withVersion = async <T>(fn: string, args: Record<string, unknown>) => rpcCall<T>(fn, { p_catalog: await catalogVersion(), ...args });

export const fetchInventoryState = () => rpcCall<InventoryState>('fco_inventory_state');
type Opened = { cards: Card[]; pack: string; replay?: boolean } & WithSave;
const NETWORK_ERROR = walletMessage('network');
// Mở gói kèm mã yêu cầu (202612240009_fco_pack_odds.sql): mất mạng giữa chừng thì gửi lại CÙNG mã — máy chủ đã mở rồi thì trả đúng kết quả cũ,
// không mở thêm. Máy chủ chưa có hàm mới thì dùng hàm cũ (không gửi lại).
export async function serverOpen(packIds: string[], count: number | null, call: typeof withVersion = withVersion, wait = (ms: number) => new Promise<void>(done => setTimeout(done, ms))): Promise<Opened> {
  const args = { p_packs: packIds, p_count: count }, request = crypto.randomUUID();
  for (let attempt = 0; ; attempt++) {
    try { return await call<Opened>('fco_inv_open_tx', { ...args, p_request: request }); }
    catch (e) {
      const text = (e as Error).message;
      if (text === MISSING_FUNCTION) return call<Opened>('fco_inv_open', args);
      if (text !== NETWORK_ERROR || attempt >= 2) throw e;
      await wait(800 * (attempt + 1));
    }
  }
}
export const serverOpenDraft = (packId: string, playerIds: number[], count: number) => withVersion<{ cards: Card[]; pack: string } & WithSave>('fco_inv_open_draft', { p_pack: packId, p_players: playerIds, p_count: count });
export type ServerUpgrade = { success: boolean; card: Card; before: number; drop: number | null; restored: number | null; shielded: boolean; cost: number; rate: number; energy: number; restoreChance: number; keep: number } & WithSave;
export const serverUpgrade = (targetId: string, materialIds: string[], protect: number) => withVersion<ServerUpgrade>('fco_inv_upgrade', { p_target: targetId, p_materials: materialIds, p_protect: protect });

// bonus: số lượt cộng thêm của hạng Imperial đã nằm trong limit (202612230004_fco_imperial.sql); máy chủ cũ không gửi → 0.
export type ProtectionDaily = { used: number; limit: number | null; bonus?: number };
export const fetchProtectionDaily = async (): Promise<ProtectionDaily> => {
  const result = await rpcCall<ProtectionDaily>('fco_protect_today');
  const bonus = Number.isInteger(result.bonus) && result.bonus! > 0 ? result.bonus! : 0;
  if (!Number.isInteger(result.used) || result.used < 0 || (result.limit != null && (!Number.isInteger(result.limit) || result.limit < 0))) throw new Error('Invalid protection daily counter');
  return { used: result.used, limit: result.limit ?? null, bonus };
};

// voucher: phiếu giảm thuế 10 / 20 / 30 (migration 202611110007); không dùng phiếu thì không gửi để chạy được cả khi chưa có migration.
export const serverSell = (items: SellItem[], voucher: number | null = null) => withVersion<{ sold: number; total: number; fees: number; proceeds: number; tax: number } & WithSave>('fco_inv_sell', { p_items: items, ...(voucher ? { p_voucher: voucher } : {}) });
export const serverBuy = (playerId: number, level: number, count: number) => withVersion<{ cards: Card[]; price: number } & WithSave>('fco_inv_buy', { p_player: playerId, p_level: level, p_count: count });
export const serverShop = (packId: string, count: number) => withVersion<{ wallet: Wallet } & WithSave>('fco_inv_shop', { p_pack: packId, p_count: count });
// CSA vàng thêm của thẻ (migration 202611160006): đặt / đổi / bỏ (trait null) CSA ô "7" / "11".
export const serverGold = (uid: string, slot: '5' | '7' | '10' | '11' | '14', trait: string | null) => rpcCall<{ card: Card } & WithSave>('fco_inv_gold', { p_uid: uid, p_slot: slot, p_trait: trait });
// Chỉ số ẩn tự chọn của thẻ (migration 202612210001_fco_trait_picks.sql): ô 'n' (thường, từ +5) / 's' (bạc, từ +8); trait null = bỏ.
export const serverPick = (uid: string, slot: 'n' | 's', trait: number | null) => rpcCall<{ card: Card } & WithSave>('fco_inv_pick', { p_uid: uid, p_slot: slot, p_trait: trait });
export const serverRelease = (uids: string[]) => rpcCall<WithSave>('fco_inv_release', { p_uids: uids });
// ===== Chợ giữa người chơi (migration 202611170002_fco_player_market.sql) =====
// Bán: khớp ngay với lệnh mua giá ≥ giá bán; còn lại hệ thống mua ngay đúng giá bán (202611180010). BP chờ nhận ở Lịch sử chuyển nhượng.
export const serverMarketSell = (items: SellItem[], voucher: number | null = null) => withVersion<{ placed: number; matched: number; tax: number; texts: string[] } & WithSave>('fco_mkt_sell', { p_items: items, ...(voucher ? { p_voucher: voucher } : {}) });
// Đặt mua 1 thẻ giá tối đa price: có lệnh bán rẻ hơn thì mua ngay theo giá đó, không thì giữ BP và treo lệnh tới khi khớp (không hết hạn).
// direct = true (mua ở màn đập thẻ, migration 202611170015): thẻ mua được ngay vào thẳng kho, không chờ nhận ở TTCN.
export const serverMarketBuy = (playerId: number, level: number, price: number, direct = false) => withVersion<{ matched: boolean; system?: boolean; price: number; order: number | null; texts: string[] } & WithSave>('fco_mkt_buy', { p_player: playerId, p_level: level, p_price: price, ...(direct ? { p_direct: true } : {}) });
// Mua hàng loạt qua chợ (migration 202611170008): tối đa count thẻ, mỗi thẻ nguồn rẻ nhất (người chơi / hệ thống) không vượt maxPrice.
export const serverMarketBulkBuy = (playerId: number, level: number, count: number, maxPrice: number, direct = false) => withVersion<{ bought: number; spent: number; texts: string[] } & WithSave>('fco_mkt_bulk_buy', { p_player: playerId, p_level: level, p_count: count, p_max: maxPrice, ...(direct ? { p_direct: true } : {}) });
// Mốc nâng OVR 34 mùa (migration 202612230003): thẻ nhận trước mốc chỉ bán cho hệ thống theo giá cũ.
export const fetchOldCardCut = () => rpcCall<number>('fco_mkt_old_cut');
export const serverMarketCancel = (orderId: number) => rpcCall<WithSave>('fco_mkt_cancel', { p_order: orderId });
export const serverMarketClaim = () => rpcCall<{ texts: string[]; save: ServerRecord | null; pending?: MarketPending }>('fco_mkt_claim');
// gotBp / gotCards / count: từ migration 202611180020_fco_market_take_batch.sql (máy chủ cũ không có).
// Thuế bán thẻ tính lúc nhận BP (202612090005_fco_market_tax_at_claim.sql): voucher = phiếu giảm thuế dùng cho lượt nhận, ids = chỉ nhận các lần bán đã tick
// (mã dòng của fetchMarketTakeQuote). Không dùng thì không gửi tham số, để máy chủ chưa chạy migration vẫn nhận được như cũ.
export const serverMarketTake = (kind: 'buy' | 'sell', voucher: number | null = null, ids: number[] | null = null) => rpcCall<{ texts: string[]; save: ServerRecord | null; pending?: MarketPending; gotBp?: number; gotCards?: number; count?: number }>('fco_mkt_take', { p_kind: kind, ...(voucher ? { p_voucher: voucher } : {}), ...(ids ? { p_ids: ids } : {}) });
// Xem trước lượt nhận BP bán thẻ: giá, thuế gốc (full), phí thực trừ (fee), từng dòng (tối đa 200 lần bán giá cao nhất). null = máy chủ chưa có hàm này.
export type TakeQuoteRow = { id: number; playerId: number | null; level: number | null; gross: number; fee: number; full: number; due: boolean; vouchered: boolean };
export type MarketTakeQuote = { sells: number; due: number; gross: number; fee: number; net: number; full: number; vouchered: number; players: number;
  top: { playerId: number; level: number } | null; rows: TakeQuoteRow[]; base: number | null; voucherTax: number | null; marketFee: number | null; cap: number };
export const fetchMarketTakeQuote = (voucher: number | null = null) => rpcCall<MarketTakeQuote>('fco_mkt_take_quote', { p_voucher: voucher })
  .catch((e: Error) => { if (e.message === MISSING_FUNCTION) return null; throw e; });
export const fetchMarketBook = (playerId: number) => rpcCall<BookLevel[]>('fco_mkt_book', { p_player: playerId });
export const fetchMarketDepth = (playerId: number, level: number) => rpcCall<MarketDepth>('fco_mkt_depth', { p_player: playerId, p_level: level });
// Giá chợ của nhiều thẻ một lượt (Bán hàng loạt): bid = đặt mua cao nhất, ask = bán thấp nhất (gồm hệ thống), migration 202611170009.
export type MarketQuote = { p: number; l: number; bid: number | null; ask: number | null };
export const fetchMarketQuotes = (keys: [number, number][]) => rpcCall<MarketQuote[]>('fco_mkt_quotes', { p_keys: keys });
export const fetchMyOrders = () => rpcCall<MyOrder[]>('fco_mkt_mine');
export const serverClaimGifts = () => rpcCall<{ texts: string[]; fc: boolean; save: ServerRecord | null }>('fco_inv_claim_gifts');

// ===== Admin =====
export const adminInventoryEnforce = (enabled: boolean) => rpcCall<InventoryState>('fco_admin_inventory_enforce', { p_enabled: enabled });
// Gửi bộ dữ liệu của bản game đang chạy lên máy chủ: begin → cầu thủ / gói từng phần → commit (một giao dịch thay bản cũ).
// Đồng bộ chậm hơn lệnh thường (ghi lại toàn bộ danh mục): mỗi bước chờ tới 120 giây, gói nhỏ hơn (400 cầu thủ / 10 gói một lần);
// lỗi thì báo kèm bước đang làm để biết hỏng ở đâu (2026-11-25: đồng bộ 4.441 cầu thủ quá 20 giây bị báo nhầm "Không kết nối được máy chủ").
const SYNC_TIMEOUT = 120_000, PLAYER_CHUNK = 400, PACK_CHUNK = 10;
// Một tab chỉ chạy một lượt đồng bộ: bấm tay khi lượt tự đồng bộ (App.tsx) đang chạy thì dùng chung lượt đó
// (2026-11-25: hai lượt cùng lúc ghi trùng cầu thủ vào bảng tạm → duplicate key; máy chủ nay cũng ghi đè khi trùng, 202611250013).
let syncing: Promise<InventoryState> | null = null;
export function adminSyncCatalog(progress: (done: number, total: number) => void = () => {}) {
  syncing ??= syncCatalogOnce(progress).finally(() => { syncing = null; });
  return syncing;
}
async function syncCatalogOnce(progress: (done: number, total: number) => void) {
  const catalog = buildCatalog(), version = await catalogVersion();
  const playerChunks = Math.ceil(catalog.players.length / PLAYER_CHUNK), packChunks = Math.ceil(catalog.packs.length / PACK_CHUNK), total = playerChunks + packChunks + 2;
  let done = 0;
  const step = () => progress(++done, total);
  const run = async <T>(label: string, fn: string, args: Record<string, unknown>) => {
    try { return await rpcCall<T>(fn, args, SYNC_TIMEOUT); }
    catch (e) { throw new Error(`Đồng bộ lỗi ở bước ${done + 1}/${total} (${label}): ${(e as Error).message}`); }
  };
  await run('bắt đầu', 'fco_admin_catalog_begin', { p_version: version }); step();
  for (let i = 0; i < catalog.players.length; i += PLAYER_CHUNK) { await run(`cầu thủ ${i + 1}–${Math.min(i + PLAYER_CHUNK, catalog.players.length)}`, 'fco_admin_catalog_players', { p_version: version, p_rows: catalog.players.slice(i, i + PLAYER_CHUNK) }); step(); }
  for (let i = 0; i < catalog.packs.length; i += PACK_CHUNK) { await run(`gói ${i + 1}–${Math.min(i + PACK_CHUNK, catalog.packs.length)}`, 'fco_admin_catalog_packs', { p_version: version, p_rows: catalog.packs.slice(i, i + PACK_CHUNK) }); step(); }
  const state = await run<InventoryState>('chốt dữ liệu', 'fco_admin_catalog_commit', { p_version: version, p_rules: catalog.rules, p_players: catalog.players.length, p_packs: catalog.packs.length }); step();
  return state;
}
