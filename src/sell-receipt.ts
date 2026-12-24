import { MARKET_FEE_PERCENT, saleFee, taxFor, voucherHelps } from './market';
import { voucherCount, voucherLevels } from './stp';
import type { Save } from './game';
import type { MarketPending, MarketTakeQuote, MyOrder } from './inventory-server';

// Bảng nhận BP bán thẻ ở Lịch sử chuyển nhượng (người dùng 2026-12-09, 2 ảnh mẫu FC Online): 1 lần bán → bảng "Bán cầu thủ" (thẻ + bảng giá),
// nhiều lần bán → bảng "Cầu thủ bán" (mỗi lần bán một dòng, tick để chọn nhận).
// Thuế tính LÚC NHẬN (202612090005_fco_market_tax_at_claim.sql): lúc bán máy chủ giữ giá gốc; số trong bảng lấy từ fco_mkt_take_quote.
// Cách cộng như ảnh mẫu: Giá bán − Phí (thuế gốc) + Giảm (ưu đãi VIP / phiếu) = Giá thực nhận.
export type ReceiptRow = {
  id: number;                    // mã dòng chờ nhận trên máy chủ (gửi lại khi chỉ nhận dòng đã tick)
  playerId: number; level: number;
  gross: number;                 // giá bán
  full: number;                  // phí theo thuế gốc (MARKET_FEE_PERCENT)
  fee: number;                   // phí thực trừ (sau ưu đãi VIP / phiếu)
  due: boolean;                  // true = chưa trừ thuế (bán sau 202612090005); false = đã trừ lúc bán theo cách cũ
  vouchered: boolean;            // phiếu giảm thuế đang chọn áp cho dòng này
};
export type SellReceipt = {
  rows: ReceiptRow[];            // giá cao nhất trước, tối đa 200 dòng
  sells: number;                 // tổng số lần bán chờ nhận (có thể nhiều hơn rows)
  players: number;               // số cầu thủ khác nhau
  gross: number; full: number; fee: number; net: number;   // tổng của TẤT CẢ lần bán chờ nhận
  base: number | null;           // thuế lúc này theo hạng HLV / gói thành viên (%); null = không rõ (bản cũ)
  voucherTax: number | null;     // thuế khi dùng phiếu đang chọn (%)
  marketFee: number;             // thuế gốc (%)
  cap: number;                   // một phiếu áp cho tối đa cap lần bán giá cao nhất
  due: number;                   // số lần bán chưa trừ thuế
  legacy: boolean;               // máy chủ chưa chạy 202612090005: thuế đã trừ lúc bán, không chọn dòng / phiếu được
  exact: boolean;                // false = (bản cũ) danh sách tải về không phủ hết phần chờ → giá / phí là ước tính theo tỉ lệ
};
// Giới hạn của máy chủ (fco_mkt_voucher_cap): phải khớp.
export const VOUCHER_SELL_CAP = 500;

export function receiptFromQuote(q: MarketTakeQuote): SellReceipt | null {
  if (!q.sells) return null;
  const rows = (q.rows ?? []).flatMap(r => r.playerId === null || r.level === null ? [] : [{ id: r.id, playerId: r.playerId, level: r.level, gross: r.gross, full: r.full, fee: r.fee, due: r.due, vouchered: r.vouchered }]);
  return { rows, sells: q.sells, players: q.players, gross: q.gross, full: q.full, fee: q.fee, net: q.net, base: q.base, voucherTax: q.voucherTax,
    marketFee: q.marketFee ?? MARKET_FEE_PERCENT, cap: q.cap ?? VOUCHER_SELL_CAP, due: q.due, legacy: false, exact: true };
}

// Máy chủ chưa có fco_mkt_take_quote (chưa chạy migration): dựng từ danh sách lệnh, thuế đã trừ lúc bán.
export function sellReceipt(orders: readonly MyOrder[], pending?: MarketPending): SellReceipt | null {
  const list = orders.filter(o => o.side === 'sell' && o.pending && (o.claimBp ?? 0) > 0);
  if (!list.length) return null;
  const price = (o: MyOrder) => Math.max(o.fillPrice ?? o.price, o.claimBp ?? 0);
  const rows = list.map(o => ({ id: o.id, playerId: o.playerId, level: o.level, gross: price(o), full: saleFee(price(o), MARKET_FEE_PERCENT), fee: price(o) - (o.claimBp ?? 0), due: false, vouchered: false }))
    .sort((a, b) => b.gross - a.gross || a.id - b.id);
  const sum = (key: 'gross' | 'full' | 'fee') => rows.reduce((s, r) => s + r[key], 0);
  const loadedNet = sum('gross') - sum('fee');
  const exact = !pending || (pending.sells === rows.length && pending.bp === loadedNet);
  // BP thực nhận luôn lấy tổng của máy chủ; giá và thuế gốc của phần chưa tải được ước theo tỉ lệ của phần đã tải.
  const net = pending?.bp ?? loadedNet;
  const scale = exact || !loadedNet ? 1 : net / loadedNet;
  const gross = Math.max(net, Math.round(sum('gross') * scale));
  return { rows, sells: pending?.sells ?? rows.length, players: new Set(rows.map(r => r.playerId)).size, gross, full: Math.max(gross - net, Math.round(sum('full') * scale)), fee: gross - net, net,
    base: null, voucherTax: null, marketFee: MARKET_FEE_PERCENT, cap: VOUCHER_SELL_CAP, due: 0, legacy: true, exact };
}

// Tổng của các dòng đang tick. Tick hết mọi dòng đang hiện = nhận TẤT CẢ (kể cả lần bán chưa hiện vì quá 200 dòng): ids null, số lấy từ tổng máy chủ.
// Bỏ tick bớt = chỉ nhận các dòng còn tick (ids), cộng từ số từng dòng máy chủ đã tính (≤ 200 dòng < cap nên dòng nào dùng phiếu vẫn dùng phiếu).
export type ReceiptTotals = { count: number; gross: number; full: number; fee: number; saving: number; net: number; due: number; ids: number[] | null };
export function receiptTotals(r: SellReceipt, off: ReadonlySet<number> = new Set()): ReceiptTotals {
  const on = r.rows.filter(row => !off.has(row.id));
  if (r.legacy || on.length === r.rows.length) return { count: r.sells, gross: r.gross, full: r.full, fee: r.fee, saving: Math.max(0, r.full - r.fee), net: r.net, due: r.due, ids: null };
  const sum = (key: 'gross' | 'full' | 'fee') => on.reduce((s, row) => s + row[key], 0);
  const gross = sum('gross'), full = sum('full'), fee = sum('fee');
  return { count: on.length, gross, full, fee, saving: Math.max(0, full - fee), net: gross - fee, due: on.filter(row => row.due).length, ids: on.map(row => row.id) };
}

// Phiếu giảm thuế chọn được trong bảng nhận BP: chỉ phiếu cho thuế thấp hơn thuế đang có (phiếu không cộng dồn với hạng HLV / gói thành viên).
export type VoucherOption = { pct: number; count: number; tax: number };
export const voucherOptions = (save: Pick<Save, 'taxVouchers' | 'membership' | 'premiumUntil' | 'luxuryUntil' | 'royal' | 'supreme' | 'imperial'>): VoucherOption[] =>
  voucherLevels(save).filter(pct => voucherHelps(save, pct, undefined, MARKET_FEE_PERCENT)).map(pct => ({ pct, count: voucherCount(save, pct), tax: taxFor(save, pct, undefined, MARKET_FEE_PERCENT) }));

// Số gọn như ảnh mẫu (8.64M, -3.456M, 5.184M): tới 3 chữ số thập phân, không làm tròn mất phần nghìn như money().
const shortFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 });
export const shortBp = (n: number) => { const a = Math.abs(n), d = a >= 1e9 ? 1e9 : a >= 1e6 ? 1e6 : a >= 1e3 ? 1e3 : 1; return `${shortFormat.format(n / d)}${d === 1e9 ? 'B' : d === 1e6 ? 'M' : d === 1e3 ? 'K' : ''}`; };
export const pctText = (n: number) => (Math.round(n * 100) / 100).toLocaleString('vi-VN');
