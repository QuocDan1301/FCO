import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_LEVEL, makeCard, ovr, players } from '../src/game.ts';
import { EXTRA_LEVEL_STEP, FLAT_PRICE, LEVEL_PRICE_FACTOR, LEVEL_PRICE_GAP, OVR_PRICED_LEVELS, PRICE_CAP, SEASON_PRICE_FACTOR, groupPrice, seasonPrice } from '../src/group-price.ts';
import type { PriceGroup } from '../src/group-price.ts';
import { MARKET_FEE_PERCENT, PRICE_SWING_MIN_PERCENT, PRICE_SWING_PERCENT, buyPlayer, fixedPricePlayers, nextPriceChange, marketQuote, priceAt, pricePeriod, saleFee, sellCards, sellRange, setMarketClock } from '../src/market.ts';
import { initialSave } from './stocked-save.ts';
import { isCustomCard } from '../src/custom-cards.ts';

const { groups } = JSON.parse(readFileSync('src/player-groups.json', 'utf8')) as { groups: Record<string, PriceGroup> };
const table: Record<string, number[]> = JSON.parse(readFileSync('src/player-prices.json', 'utf8')).players;
const HOUR = 3_600_000, START = Date.UTC(2026, 10, 9);

test('Giá chuẩn theo Giacauthu.xlsx, giảm 100 lần (2026-12-24): gốc OVR 99 là 20 / 40 / 60, mỗi OVR nhân 1,5 tới 124', () => {
  assert.deepEqual([groupPrice(1, 99), groupPrice(2, 99), groupPrice(3, 99)], [20, 40, 60]);
  // Ô C4 (nhóm 3) file ghi ×1,3, người dùng chốt ×1,5.
  assert.deepEqual([groupPrice(1, 100), groupPrice(2, 100), groupPrice(3, 100)], [30, 60, 90]);
  // Cùng hệ số từng bước với file, gốc 63 / 125 / 187 của file thay bằng 20 / 40 / 60 (người dùng 2026-12-24: "giảm 32 lần lên giảm 100 lần").
  assert.deepEqual([124, 125, 126, 127, 170].map(o => groupPrice(1, o)), [505023, 616129, 874902, 1242362, 4391842933733]);
  assert.deepEqual([124, 125, 126, 127, 170].map(o => groupPrice(2, o)), [1010047, 1302960, 1954440, 2931661, 109405167537241]);
  assert.equal(groupPrice(3, 124), 1515070);
  // Dưới OVR 99 đồng giá với OVR 99 của nhóm (2026-12-22), dao động như thẻ thường.
  assert.deepEqual([groupPrice(1, 98), groupPrice(2, 98), groupPrice(3, 65)], [20, 40, 60]);
  assert.equal(FLAT_PRICE, 0);
  assert.throws(() => groupPrice(1, 0), /ngoài bảng giá/);
});

test('Mọi thẻ đều có nhóm và giá chuẩn đúng công thức', () => {
  for (const p of players) {
    // Thẻ riêng sự kiện Tạo thẻ: BP = 0 (custom-cards.test.ts), không cần nhóm giá (vd. Bao Bao — tên không có trong phanloai.xlsx).
    if (isCustomCard(p.id)) continue;
    assert.ok(groups[p.name], `${p.name} chưa có nhóm`);
    // Mùa LIVE có công thức riêng, kiểm tra ở live.test.ts.
    if (p.tier === 'live') continue;
    const factor = SEASON_PRICE_FACTOR[p.tier] ?? 1;
    for (let level = 1; level <= OVR_PRICED_LEVELS; level++) {
      const base = groupPrice(groups[p.name], ovr({ playerId: p.id, level })), season = Math.round(base * factor);
      assert.equal(table[p.id][level - 1], level === 8 ? Math.round(season * 1.5) : season, `${p.name} +${level}`);
    }
  }
  assert.equal(marketQuote({ playerId: players.find(p => groups[p.name] === 3)!.id, level: 1 }).group, 3);
});

test('Mọi thẻ +8 giá ×1,5 (2026-12-08), +9 trở lên giữ nguyên; cấp cao luôn đắt hơn cấp thấp ít nhất 3% từ +8', () => {
  assert.deepEqual(LEVEL_PRICE_FACTOR, { 8: 1.5 });
  assert.equal(LEVEL_PRICE_GAP, 0.03);
  for (const p of players.filter(q => !isCustomCard(q.id))) {
    const row = table[p.id];
    for (let level = 1; level <= MAX_LEVEL; level++) {
      const season = seasonPrice(p.tier, groups[p.name], ovr({ playerId: p.id, level }), level);
      // +14 … +16 (2026-12-22): cấp dưới × 1,5, chặn ở PRICE_CAP (chạm trần thì các cấp trên bằng nhau).
      if (level > OVR_PRICED_LEVELS) assert.equal(row[level - 1], Math.min(PRICE_CAP, Math.round(row[level - 2] * EXTRA_LEVEL_STEP)), `${p.name} +${level}`);
      else assert.equal(row[level - 1], level === 8 ? Math.round(season * 1.5) : season, `${p.name} +${level}`);
      assert.ok(Number.isSafeInteger(row[level - 1]) && row[level - 1] <= PRICE_CAP, `${p.name} +${level} vượt trần`);
      if (level > 1) assert.ok(row[level - 1] >= row[level - 2], `${p.name} +${level} rẻ hơn +${level - 1}`);
      if (level > 8 && row[level - 1] < PRICE_CAP) assert.ok(row[level - 1] >= row[level - 2] * (1 + LEVEL_PRICE_GAP), `${p.name} +${level} sát giá +${level - 1}`);
    }
  }
});

test('INFINITE PRIME, PRIME và ETERNAL LEGENDS giá ×1,5, ICON TM (ITM) giá ×2 so với giá theo nhóm', () => {
  assert.deepEqual(SEASON_PRICE_FACTOR, { prime: 1.5, prm: 1.5, eternal: 2, el: 1.5, ml: 10, my: 1.5, db: 1.5, pxr: 1.5, bluelock: 1.5 });
  for (const [tier, factor] of [['prime', 1.5], ['prm', 1.5], ['eternal', 2], ['el', 1.5], ['ml', 10]] as const) {
    const p = players.find(x => x.tier === tier)!;
    const base = groupPrice(groups[p.name], ovr({ playerId: p.id, level: 5 }));
    assert.equal(table[p.id][4], Math.round(base * factor), `${tier} ${p.name}`);
  }
});

test('Giá dao động 0–1% (2026-12-02): mỗi kỳ lệch tối đa 1% lên hoặc xuống, số nguyên, có tăng có giảm', () => {
  assert.equal(PRICE_SWING_PERCENT, 1);
  assert.equal(PRICE_SWING_MIN_PERCENT, 0);
  for (const period of [0, 1, 7, 50, 1000]) {
    const at = START + period * 5 * HOUR;
    let up = 0, down = 0;
    for (const p of players) for (let level = 1; level <= MAX_LEVEL; level++) {
      const base = table[p.id][level - 1], price = priceAt({ playerId: p.id, level }, at);
      if (base === null || base === undefined || base === 0 || base === FLAT_PRICE || fixedPricePlayers.has(p.id)) { assert.equal(price, base ?? null); continue; }
      assert.ok(Number.isSafeInteger(price), `${p.name} +${level}`);
      const d = Math.abs(price! / base - 1) * 100;
      assert.ok(d <= 1 + 1e-9, `${p.name} +${level} kỳ ${period}: ${price} so với ${base} (${d.toFixed(2)}%)`);
      if (price! > base) up++; else if (price! < base) down++;
    }
    assert.ok(up / (up + down) > .45 && up / (up + down) < .55, `kỳ ${period}: ${up} tăng / ${down} giảm`);
  }
});

test('Giá đứng yên trong một kỳ 2 giờ và đổi sang kỳ sau', () => {
  const card = { playerId: players[100].id, level: 3 };
  const start = nextPriceChange(START), end = nextPriceChange(start);
  assert.equal(end - start, 2 * HOUR);
  assert.equal(priceAt(card, start), priceAt(card, end - 1));
  const rows = players.filter(p => !fixedPricePlayers.has(p.id)).map(p => ({ playerId: p.id, level: 1 }));
  const changed = rows.filter(c => priceAt(c, start) !== priceAt(c, end)).length;
  // Biên độ 1% + làm tròn 3 chữ số: khoảng 1/5 thẻ trùng giá với kỳ trước.
  assert.ok(changed / rows.length > .75, `chỉ ${changed}/${rows.length} thẻ đổi giá`);
});

test('Mua lúc thấp nhất, bán lúc cao nhất vẫn lỗ với thuế bán thấp nhất (Royal 6%)', () => {
  const low = 1 - PRICE_SWING_PERCENT / 100, high = 1 + PRICE_SWING_PERCENT / 100;
  assert.ok(high * (1 - 0.06) < low);
});

test('Giá dùng đồng hồ máy chủ: đổi giờ trên máy không đổi kỳ giá', () => {
  const realNow = Date.now();
  try {
    setMarketClock(realNow + 10 * 2 * HOUR, realNow);
    assert.equal(pricePeriod(), pricePeriod(realNow) + 10);
  } finally { setMarketClock(realNow, realNow); }
});

test('Mọi thẻ chịu cùng thuế bán 40%, dù mua từ chợ hay mở từ gói', () => {
  assert.equal(MARKET_FEE_PERCENT, 40);
  const base = initialSave();
  const bought = buyPlayer({ ...base, balance: Number.MAX_SAFE_INTEGER }, 47, 3);
  assert.equal(bought.card.fromMarket, true);
  const quote = marketQuote(bought.card);
  assert.equal(quote.feePercent, 40);
  assert.equal(quote.fee, Math.floor(quote.price! * 40 / 100));
  assert.equal(marketQuote(makeCard(47)).feePercent, 40);
  assert.ok(JSON.parse(JSON.stringify(bought.card)).fromMarket, 'dấu phải còn sau khi lưu');
});

test('Vòng mua đáy, bán đỉnh với giá tự đặt tối đa không còn lãi', () => {
  // Trường hợp xấu nhất: mua ở −10%, kỳ sau giá +10% và tự đặt thêm +10%.
  for (const standard of [3000, 115_330, 1_000_000_000, 1_000_000_000_000]) {
    const paid = Math.ceil(standard * .9), sale = Math.floor(Math.floor(standard * 1.1) * 1.1);
    assert.ok(sale - saleFee(sale) <= paid, `giá ${standard}`);
  }
});

test('Bán hàng loạt tính phí riêng từng thẻ và lịch sử ghi đúng mức thuế', () => {
  const pack = makeCard(47), market = { ...makeCard(47), fromMarket: true };
  const state = { ...initialSave(), balance: 0, cards: [pack, market] };
  const price = sellRange(pack)!.price;
  const result = sellCards(state, [{ uid: pack.uid, price }, { uid: market.uid, price }]);
  assert.equal(result.fees, saleFee(price) * 2);
  assert.match(result.state.history[0].detail, /Phí 40%/);
  assert.match(sellCards(state, [{ uid: market.uid, price }]).state.history[0].detail, /Phí 40%/);
});
