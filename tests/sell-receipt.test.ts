import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { receiptFromQuote, receiptTotals, sellReceipt, shortBp, voucherOptions, VOUCHER_SELL_CAP } from '../src/sell-receipt.ts';
import type { MarketTakeQuote, MyOrder, TakeQuoteRow } from '../src/inventory-server.ts';

// Người dùng 2026-12-09 (2 ảnh mẫu FC Online): "Sau khi nhấn nhận bp khi bán cầu thủ thì sẽ hiện ra giao diện như thế này" (1 cầu thủ),
// "đây là khi nhấn nhận nhiều cầu thủ" (bảng Cầu thủ bán có ô tick), và "Khi nhấn bán cầu thủ thì sẽ không hiện thuế, khi vào nhận rồi mới áp dụng thuế".
const fee = (price: number, pct: number) => Math.floor(price * pct / 100);
const qrow = (id: number, playerId: number, level: number, gross: number, pct = 40, extra: Partial<TakeQuoteRow> = {}): TakeQuoteRow =>
  ({ id, playerId, level, gross, fee: fee(gross, pct), full: fee(gross, 40), due: true, vouchered: false, ...extra });
const quote = (rows: TakeQuoteRow[], extra: Partial<MarketTakeQuote> = {}): MarketTakeQuote => {
  const sum = (k: 'gross' | 'fee' | 'full') => rows.reduce((s, r) => s + r[k], 0);
  return { sells: rows.length, due: rows.filter(r => r.due).length, gross: sum('gross'), fee: sum('fee'), net: sum('gross') - sum('fee'), full: sum('full'), vouchered: rows.filter(r => r.vouchered).length,
    players: new Set(rows.map(r => r.playerId)).size, top: rows[0] ? { playerId: rows[0].playerId!, level: rows[0].level! } : null, rows, base: 40, voucherTax: null, marketFee: 40, cap: 500, ...extra };
};

test('1 lần bán khớp ảnh mẫu: 8.64M − 3.456M + 0 = 5,184,000', () => {
  const r = receiptFromQuote(quote([qrow(7, 694, 3, 8_640_000)]))!;
  const t = receiptTotals(r);
  assert.deepEqual({ gross: t.gross, full: t.full, saving: t.saving, net: t.net, count: t.count, ids: t.ids }, { gross: 8_640_000, full: 3_456_000, saving: 0, net: 5_184_000, count: 1, ids: null });
  assert.deepEqual([shortBp(t.gross), shortBp(t.full), shortBp(t.net)], ['8.64M', '3.456M', '5.184M']);
  assert.equal(r.legacy, false);
  assert.equal(receiptFromQuote(quote([])), null, 'không còn gì chờ nhận thì không dựng bảng');
});

test('nhiều lần bán khớp ảnh mẫu: Rivaldo 5.184M + Casemiro 3.486M = 8,670,000', () => {
  const r = receiptFromQuote(quote([qrow(1, 694, 3, 8_640_000), qrow(2, 300, 2, 5_810_000)]))!;
  assert.deepEqual(r.rows.map(x => shortBp(x.gross - x.fee)), ['5.184M', '3.486M']);
  assert.equal(receiptTotals(r).net, 8_670_000);
});

test('ưu đãi VIP / phiếu: Giá − Phí (thuế gốc) + Giảm = thực nhận', () => {
  const r = receiptFromQuote(quote([qrow(1, 694, 3, 8_640_000, 24, { vouchered: true }), qrow(2, 300, 2, 5_810_000, 24, { vouchered: true })], { base: 28, voucherTax: 24 }))!;
  const t = receiptTotals(r);
  assert.equal(t.saving, fee(8_640_000, 40) + fee(5_810_000, 40) - fee(8_640_000, 24) - fee(5_810_000, 24));
  assert.equal(t.gross - t.full + t.saving, t.net);
});

test('bỏ tick bớt: chỉ nhận dòng còn tick (gửi mã dòng); tick hết = nhận tất cả, kể cả lần bán chưa hiện', () => {
  const rows = [qrow(1, 694, 3, 8_640_000), qrow(2, 300, 2, 5_810_000), qrow(3, 300, 1, 1_000_000, 40, { due: false })];
  const r = receiptFromQuote(quote(rows, { sells: 250, gross: 999_000_000, fee: 399_600_000, net: 599_400_000, full: 399_600_000, due: 249 }))!;
  const all = receiptTotals(r);
  assert.deepEqual([all.ids, all.count, all.net, all.due], [null, 250, 599_400_000, 249]);
  const part = receiptTotals(r, new Set([2]));
  assert.deepEqual([part.ids, part.count, part.gross, part.net, part.due], [[1, 3], 2, 9_640_000, 5_184_000 + 600_000, 1]);
  const none = receiptTotals(r, new Set([1, 2, 3]));
  assert.deepEqual([none.count, none.net, none.ids], [0, 0, []]);
  assert.equal(receiptTotals(r, new Set([1, 2])).due, 0, 'chỉ còn dòng đã trừ thuế lúc bán: không có gì để dùng phiếu');
});

test('dòng mất lệnh gốc (không rõ cầu thủ) không hiện nhưng vẫn nằm trong tổng', () => {
  const r = receiptFromQuote(quote([qrow(1, 694, 3, 8_640_000), { ...qrow(2, 300, 2, 100_000), playerId: null, level: null }]))!;
  assert.equal(r.rows.length, 1); assert.equal(r.sells, 2); assert.equal(receiptTotals(r).net, 5_184_000 + 60_000);
});

test('phiếu chọn được: chỉ phiếu làm thuế thấp hơn thuế đang có', () => {
  const save = { taxVouchers: { '10': 2, '30': 4, '50': 0 } };
  assert.deepEqual(voucherOptions(save).sort((a, b) => b.pct - a.pct), [{ pct: 30, count: 4, tax: 28 }, { pct: 10, count: 2, tax: 36 }]);
  assert.deepEqual(voucherOptions({ taxVouchers: { '10': 2 }, royal: true }).map(o => o.pct), [], 'hạng Royal thuế thấp hơn phiếu 10%: không hiện');
  assert.equal(VOUCHER_SELL_CAP, 500);
  assert.match(readFileSync('supabase/migrations/202612090005_fco_market_tax_at_claim.sql', 'utf8'), /function public\.fco_mkt_voucher_cap\(\) returns integer language sql immutable set search_path = '' as \$\$ select 500 \$\$/);
});

// ===== Máy chủ chưa chạy 202612090005: bảng dựng từ danh sách lệnh, thuế đã trừ lúc bán =====
const sold = (id: number, playerId: number, level: number, price: number, tax: number | null = 40, extra: Partial<MyOrder> = {}): MyOrder =>
  ({ id, side: 'sell', playerId, level, price, tax, status: 'system', fillPrice: price, createdAt: 0, closedAt: 0, pending: true, claimBp: price - Math.floor(price * (tax ?? 40) / 100), ...extra });

test('bản cũ: cộng dồn, giá cao nhất đứng đầu, phần giảm tính so với thuế gốc 40%, không chọn dòng được', () => {
  const orders = [sold(1, 694, 3, 8_640_000, 28), sold(2, 694, 3, 8_640_000, 28), sold(3, 4817, 1, 1_000_000_000, 20)];
  const r = sellReceipt(orders, { cards: 0, bp: orders.reduce((s, o) => s + o.claimBp!, 0), sells: 3 })!;
  const t = receiptTotals(r, new Set([1]));
  assert.equal(r.legacy, true); assert.equal(r.exact, true);
  assert.deepEqual([r.rows[0].playerId, r.players, r.sells], [4817, 2, 3]);
  assert.deepEqual([t.ids, t.count, t.gross], [null, 3, 1_017_280_000], 'bản cũ chỉ nhận được tất cả');
  assert.equal(t.saving, fee(8_640_000, 40) * 2 + 400_000_000 - t.fee);
  assert.equal(t.gross - t.full + t.saving, t.net);
});

test('bản cũ: chỉ tính lệnh bán còn chờ nhận; thiếu danh sách thì BP thực nhận theo tổng máy chủ', () => {
  const mix = [sold(1, 694, 3, 8_640_000), sold(2, 694, 1, 500_000, 40, { pending: false, claimBp: 0 }), sold(3, 694, 2, 900_000, 40, { side: 'buy', claimBp: null }), sold(4, 694, 2, 900_000, 40, { status: 'open', pending: false, claimBp: null })];
  assert.equal(sellReceipt(mix)!.gross, 8_640_000);
  assert.equal(sellReceipt(mix.slice(1)), null);
  assert.equal(sellReceipt([]), null);
  const r = sellReceipt([sold(1, 694, 3, 8_640_000)], { cards: 0, bp: 5_184_000 * 300, sells: 300 })!;
  assert.equal(r.exact, false);
  assert.deepEqual([r.net, r.gross, r.fee, r.sells], [5_184_000 * 300, 8_640_000 * 300, 3_456_000 * 300, 300]);
});

test('Lịch sử chuyển nhượng: bấm nhận BP mở bảng, Xác nhận mới gọi máy chủ (kèm phiếu + dòng đã tick), Hủy không nhận', () => {
  const mo = readFileSync('src/MarketOrders.tsx', 'utf8'), dlg = readFileSync('src/SellReceiptDialog.tsx', 'utf8'), tm = readFileSync('src/TransferMarket.tsx', 'utf8'), app = readFileSync('src/App.tsx', 'utf8'), inv = readFileSync('src/inventory-server.ts', 'utf8');
  assert.match(mo, /const takeSell = \(\) => \{ if \(renderCard\) setReceiptOpen\(true\); else void take\('sell'\); \};/);
  assert.match(mo, /onClick=\{takeSell\}/);
  assert.ok(!/onClick=\{\(\) => void take\('sell'\)\}/.test(mo), 'nút nhận BP không còn nhận thẳng');
  assert.match(mo, /<SellReceiptDialog loadQuote=\{loadQuote\} fallback=\{fallback\} options=\{voucherOptions\} vouchers=\{vouchers\} renderCard=\{renderCard\} levelBadge=\{levelBadge\} onConfirm=\{\(voucher, ids\) => take\('sell', voucher, ids\)\} onClose=\{\(\) => setReceiptOpen\(false\)\}\/>/);
  assert.match(mo, /\$\{g\.taxDue \? ' \(chưa trừ thuế\)' : ''\}/);
  assert.match(tm, /loadQuote=\{loadTakeQuote\} voucherOptions=\{takeVouchers\} vouchers=\{voucherTotal\(save\)\}/);
  assert.match(app, /onTake=\{takeMarket\} loadTakeQuote=\{serverMode \? fetchMarketTakeQuote : undefined\}/);
  assert.match(app, /await serverMarketTake\(kind, voucher, ids\)/);
  assert.match(inv, /'fco_mkt_take', \{ p_kind: kind, \.\.\.\(voucher \? \{ p_voucher: voucher \} : \{\}\), \.\.\.\(ids \? \{ p_ids: ids \} : \{\}\) \}/, 'không dùng phiếu / không chọn dòng thì không gửi tham số mới (máy chủ cũ vẫn nhận được)');
  assert.match(inv, /if \(e\.message === MISSING_FUNCTION\) return null;/);
  for (const text of ['Bán cầu thủ', 'Giảm giá coupon', 'Ưu đãi VIP', 'Chưa áp dụng', 'Coupon giảm giá', 'Xác nhận', 'Hủy', 'Bạn đã bán được cầu thủ', 'Cầu thủ bán', 'Tên cầu thủ', 'Lương', 'OVR', 'Giá bán', 'Phí']) assert.ok(dlg.includes(text), text);
  assert.match(dlg, /<button className="sr-cancel" disabled=\{busy\} onClick=\{onClose\}>Hủy<\/button>/);
  assert.match(dlg, /await onConfirm\(sendVoucher, totals\.ids\)/);
  // Người dùng 2026-12-09 (ảnh dòng "Coupon giảm giá · 2Cái"): "khi không dùng thì ẩn đi" — không còn nhãn đếm phiếu; mục Coupon chỉ hiện khi có phiếu dùng được.
  assert.ok(!/Cái</.test(dlg), 'không còn nhãn "…Cái"');
  assert.match(dlg, /\{picker && <div className="is-sub"><dt>Coupon giảm giá<\/dt><dd>\{picker\}<\/dd><\/div>\}/);
  assert.match(dlg, /\{row\.vouchered && voucher !== null && <b className="sr-chip"/);
  assert.match(dlg, /const sendVoucher = voucher !== null && totals\.due > 0 \? voucher : null;/);
});

test('cửa sổ Bán trên chợ máy chủ không hiện thuế, không chọn phiếu; danh sách bán ở TTCN hiện giá bán', () => {
  const sd = readFileSync('src/SellDialog.tsx', 'utf8'), tm = readFileSync('src/TransferMarket.tsx', 'utf8');
  assert.match(sd, /const usable = listing \? \[\] : voucherLevels\(save\)/);
  assert.match(sd, /\{!listing && <span className="sd-fee">Chi phí bán/);
  assert.match(sd, /: listing \? \(sysPrice < price \? `\$\{money\(price\)\} · có người đặt mua giá này thì bán được/);
  const listingNote = sd.slice(sd.indexOf(': listing ? (sysPrice < price'), sd.indexOf(' : toSystem ?'));
  assert.ok(listingNote.length > 50 && !/phí|thuế|taxPercent|sellingFees/i.test(listingNote), 'dòng giá khi bán trên chợ không nhắc phí / thuế');
  assert.match(tm, /shown = buying \|\| taxAtClaim \? rowQuote\.price : rowQuote\.proceeds;/);
  assert.match(tm, /buying \? 'Giá cầu thủ' : taxAtClaim \? 'Giá bán' : 'Nhận sau phí'/);
});

test('migration 202612090005: bán giữ giá gốc, nhận mới trừ thuế, nhận theo dòng, BP chờ cũ không trừ lần hai', () => {
  const sql = readFileSync('supabase/migrations/202612090005_fco_market_tax_at_claim.sql', 'utf8');
  assert.match(sql, /add column if not exists tax_due boolean not null default false/);
  assert.match(sql, /tax := null; p_voucher := null;/);
  assert.match(sql, /function public\.fco_mkt_take\(p_kind text, p_voucher integer default null, p_ids bigint\[\] default null\)/);
  assert.match(sql, /function public\.fco_mkt_take_quote\(p_voucher integer default null\)/);
  assert.match(sql, /and x\.kind = any\(p_kinds\) and not x\.tax_due/);
  assert.match(sql, /grant execute on function public\.fco_mkt_take_quote\(integer\) to authenticated;/);
  assert.match(sql, /revoke all on function public\.fco_mkt_apply_kinds\(uuid, jsonb, text\[\], bigint\[\]\) from public, anon, authenticated;/);
});

// Người dùng 2026-12-09: "khi có giao dịch thì TTCN sẽ có chấm xanh".
test('nút TTCN ở thanh menu có chấm xanh khi còn thẻ mua được / BP bán được chờ nhận', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /const marketTodo = serverMode && \(marketPending\.cards > 0 \|\| marketPending\.sells > 0\);/);
  assert.match(app, /\{ label: 'TTCN', view: 'market', hint: marketTodo \? .*, dot: marketTodo, onClick: \(\) => switchView\('market'\) \},/);
  assert.match(app, /if \(result\.placed > 0\) setMarketPending\(p => \(\{ \.\.\.p, sells: p\.sells \+ result\.placed \}\)\);/, 'bán xong bật chấm ngay');
  assert.match(app, /\{item\.dot && <i className="app-dock-dot" aria-hidden="true"\/>\}/);
  // "Thêm chấm xanh ở đây nữa" (ảnh tab DS của bạn).
  const tm = readFileSync('src/TransferMarket.tsx', 'utf8');
  assert.ok(tm.includes("const ordersTodo = !!pending && (pending.cards > 0 || pending.sells > 0);"));
  assert.ok(tm.includes('{ordersTodo && <i className="mk-tab-dot" aria-hidden="true"/>}DS của bạn</button>'));
  assert.ok(readFileSync('src/market-home.css', 'utf8').includes('.mk-tab-dot{'));
});
