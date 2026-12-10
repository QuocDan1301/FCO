import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { DCSS_PRIZES, DCSS_PRIZE_POINTS } from '../src/dcss-prizes';
import { DCSS_END_RANDOM, DCSS_MID_PICK, DCSS_MID_RANDOM, DCSS_MS_PICK_REWARDS, DCSS_MS_QUICK_REWARDS, DCSS_SHOP_REWARDS, type DcssReward } from '../src/dcss-milestones';
import { DCSS_ALL_TOP_PRIZES, DCSS_DAY_TOP_PRIZES } from '../src/dcss-rank-prizes';
import { DCSS_TACTIC_TIERS, dcssTacticImage } from '../src/dcss-tactics';
import { DCSS_DISC_MAN, DCSS_DRAFT, DCSS_JP, DCSS_MAX_PASSES, DCSS_MS, DCSS_RULES, DCSS_TACTIC_RULES, dcssDiscounted, dcssDraftSize, dcssMove, dcssMsChance, dcssMsHits, dcssPrice, dcssTacticProgress } from '../src/dcss-play';
import { CTP_DRAFT } from '../src/ctp';
import { readFileSync, readdirSync } from 'node:fs';
import { findPack } from '../src/event';
import { isCustomCard } from '../src/custom-cards';
import { allPacks, getPlayer, players, isBilacPrizePack, isMilestonePack, isVqtgMilestonePack, packOdds } from '../src/game';
import { DCSS_WHEEL, DCSS_WHEEL_RULES, dcssWheelTickets } from '../src/dcss-wheel';

// Bảng quà Đường chuyền siêu sao (Tài liệu/quaracdcss.xlsx → scripts/build-dcss-prizes.py → src/dcss-prizes.ts).
test('Đường chuyền siêu sao: bảng quà 8 xu × 6 mức điểm, gói có thật, chỉ nhận từ sự kiện, có ảnh', () => {
  assert.deepEqual(Object.keys(DCSS_PRIZES), ['cyan', 'red', 'yellow', 'violet', 'orange', 'pink', 'green', 'blue']);
  assert.deepEqual([...DCSS_PRIZE_POINTS], [1, 2, 3, 5, 10, 20]);
  for (const [disc, prizes] of Object.entries(DCSS_PRIZES)) {
    assert.equal(prizes.length, 6, disc);
    // Như Excel: 1 và 3 điểm là BP (3 điểm nhiều hơn), 10 điểm là FC, 2 / 5 / 20 điểm là gói.
    const [p1, p2, p3, p5, p10, p20] = prizes;
    assert.ok('bp' in p1 && 'bp' in p3 && p3.bp > p1.bp && p1.bp > 0, `${disc}: BP`);
    assert.ok('fc' in p10 && p10.fc > 0, `${disc}: FC`);
    for (const p of [p2, p5, p20]) {
      assert.ok('pack' in p, disc);
      const pack = findPack(p.pack);
      assert.ok(pack?.eventOnly, `${disc}: ${p.pack}`);
      assert.ok(pack.back && existsSync(`public${pack.back}`), `ảnh ${pack.back}`);
      if (p.pack.startsWith('dcss-')) assert.ok(isBilacPrizePack(pack) && !isMilestonePack(pack), `${p.pack} theo luật tỷ lệ danh sách quà`);
    }
  }
});

// Từ 2026-12-04 (người dùng): mọi gói +2 cấp thẻ so với Excel (trần +13), BP × 2 rồi × 4,5 (= × 9), FC giữ nguyên.
test('Đường chuyền siêu sao: vài ô đối chiếu với Excel (gói +2 cấp, BP × 9)', () => {
  const at = (disc: keyof typeof DCSS_PRIZES, points: number) => DCSS_PRIZES[disc][DCSS_PRIZE_POINTS.indexOf(points as 1)];
  assert.deepEqual(at('cyan', 1), { bp: 1_800_000_000 });
  assert.deepEqual(at('blue', 3), { bp: 270_000_000 });
  assert.deepEqual(Object.values(DCSS_PRIZES).map(r => (r[4] as { fc: number }).fc), [1500, 1300, 1100, 900, 700, 500, 300, 100]);
  assert.deepEqual(at('violet', 20), { pack: 'dcss-112-bgc-9' });
  assert.deepEqual(at('blue', 20), { pack: 'dcss-icontm-all' });
  const tm0 = findPack('dcss-icontm-all')!; assert.deepEqual([tm0.name, tm0.seasons, tm0.levels], ['ICON TM All (+3)', ['eternal'], [3, 3]]);
  // Gói chung của sự kiện khác không bị đụng tới.
  assert.deepEqual(findPack('event-4-112')!.levels, [9, 9]);
  const pack = (disc: keyof typeof DCSS_PRIZES, points: number) => { const p = at(disc, points); return findPack('pack' in p ? p.pack : '')!; };
  assert.equal(pack('cyan', 2).name, 'LE, WB, BDO Top Price 80 (+10)');
  assert.equal(pack('red', 2).name, 'CC, HG, RTN Top Price 200 (+13)');
  assert.equal(pack('violet', 20).name, 'BLD, GRU, CU 112+ (+11)');
  const y = pack('yellow', 2); assert.deepEqual([y.seasons, y.minOvr, y.levels], [['uc', 'spt', 'ptg'], 122, [7, 8]]);
  const pk = pack('pink', 5); assert.deepEqual([pk.seasons, pk.minOvr, pk.levels], [['origin', 'wb', 'bld', 'bdo', 'hr25', 'gru'], 107, [9, 10]]);
  const le = pack('red', 20); assert.deepEqual([le.seasons, le.topPrice, le.levels, le.choose], [['le'], 50, [10, 10], true]);
  const n7 = pack('cyan', 20); assert.deepEqual([n7.seasons, n7.minOvr, n7.topPrice, n7.levels], [['origin'], undefined, undefined, [10, 10]]);
});

// Quà mốc (Tài liệu/quamocdcss.xlsx → scripts/build-dcss-milestones.py → src/dcss-milestones.ts; gói dcssm-* do scripts/dcss-milestone-packs.mts tạo).
test('Đường chuyền siêu sao · quà mốc: đủ 5 mốc nhanh, 18 mốc chọn 1 trong 3, mốc 750 / 1.500 và 16 ô Shop; gói có thật, có ảnh, theo luật gói mốc', () => {
  assert.deepEqual(Object.keys(DCSS_MS_QUICK_REWARDS).map(Number), [1, 10, 25, 50, 75]);
  assert.deepEqual(Object.keys(DCSS_MS_PICK_REWARDS).map(Number), [100, 150, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 850, 900, 950, 1000, 1100, 1350]);
  assert.deepEqual(DCSS_SHOP_REWARDS.map(s => s.goal), [1500, 1500, 1500, 1500, 7500, 10500, 10500, 15000, 15000, 22500, 30000, 37500, 45000, 45000, 52500, 52500]);
  const lists: (readonly DcssReward[])[] = [...Object.values(DCSS_MS_QUICK_REWARDS), ...Object.values(DCSS_MS_PICK_REWARDS).flat(), ...DCSS_MID_PICK, DCSS_MID_RANDOM, DCSS_END_RANDOM, ...DCSS_SHOP_REWARDS.map(s => s.rewards)];
  const ids = new Set<string>();
  for (const r of lists.flat()) {
    if ('pack' in r) {
      assert.ok(!ids.has(r.pack), `${r.pack} chỉ dùng ở một mốc`); ids.add(r.pack);
      const pack = findPack(r.pack);
      assert.ok(pack?.eventOnly && r.pack.startsWith('dcssm-'), r.pack);
      assert.ok(isMilestonePack(pack) && isVqtgMilestonePack(pack) && !isBilacPrizePack(pack), `${r.pack} theo luật gói mốc`);
      assert.ok(pack.back && existsSync(`public${pack.back}`), `ảnh ${pack.back}`);
      assert.ok(packOdds(pack).pool.length > 0, `${r.pack} có cầu thủ`);
    } else if ('player' in r) {
      const p = getPlayer({ playerId: r.player });
      const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      assert.equal(p?.tier, 'el', r.name);
      assert.ok(plain(p.name).endsWith(plain(r.name).split(' ').pop()!), `${r.name} ↔ ${p.name}`);
      assert.ok(p.cardFace, r.name);
      assert.equal(r.level, 1, `${r.name}: gói 1 cầu thủ EL giữ +1, không cộng cấp (người dùng 2026-12-04)`);
    } else if ('bp' in r) assert.ok(Number.isSafeInteger(r.bp) && r.bp > 0);
    else if ('voucher' in r) assert.ok([30, 35, 40].includes(r.voucher));
  }
  assert.equal(ids.size, 77);
  assert.equal(allPacks.filter(p => p.id.startsWith('dcssm-')).length, 77, 'không có gói dcssm-* thừa');
  // Mỗi lựa chọn của mốc chọn 1 trong 3: gói đứng đầu, BP đứng cuối, 3 lựa chọn cùng số BP.
  for (const [pts, opts] of Object.entries(DCSS_MS_PICK_REWARDS)) {
    assert.equal(opts.length, 3, pts);
    for (const o of opts) assert.ok('pack' in o[0] && 'bp' in o[o.length - 1], pts);
    assert.equal(new Set(opts.map(o => (o[o.length - 1] as { bp: number }).bp)).size, 1, pts);
  }
});

test('Đường chuyền siêu sao · quà mốc: vài mốc đối chiếu với Excel (gói +2 cấp, BP × 2)', () => {
  const pack = (r: DcssReward) => findPack('pack' in r ? r.pack : '')!;
  assert.deepEqual(DCSS_MS_QUICK_REWARDS[1], [{ pack: 'dcssm-1' }, { voucher: 30 }]);
  const p1 = pack(DCSS_MS_QUICK_REWARDS[1][0]); assert.deepEqual([p1.name, p1.seasons, p1.minOvr, p1.levels], ['DR, 26UP, UC 118+ (+4~+6)', ['dr', 'up26', 'uc'], 118, [4, 6]]);
  assert.deepEqual(DCSS_MS_QUICK_REWARDS[10][1], { bp: 1_600_000 });
  // Excel ghi +12: trần là +13 nên chỉ lên được 1 cấp.
  assert.equal(pack(DCSS_MS_QUICK_REWARDS[75][0]).name, 'LOL All (+13)');
  // Mốc 100: mỗi lựa chọn kèm 8 triệu BP ("Gói HLV kỹ năng khéo léo" trong Excel đã bỏ theo người dùng); mốc 200 kèm Thẻ Cơ Hội, mốc 500 kèm Thẻ Khí Vận (cùng phiếu 30 %).
  assert.deepEqual(DCSS_MS_PICK_REWARDS[100].map(o => o.slice(1)), Array(3).fill([{ bp: 8_000_000 }]));
  assert.deepEqual(DCSS_MS_PICK_REWARDS[200].map(o => o.slice(1)), Array(3).fill([{ card: 'chance' }, { voucher: 30 }, { bp: 12_000_000 }]));
  assert.deepEqual(DCSS_MS_PICK_REWARDS[500].map(o => o.slice(1)), Array(3).fill([{ card: 'luck' }, { voucher: 30 }, { bp: 40_000_000 }]));
  const le = pack(DCSS_MS_PICK_REWARDS[200][2][0]); assert.deepEqual([le.seasons, le.topPrice, le.levels, le.choose], [['le'], 100, [10, 10], true]);
  const hw = pack(DCSS_MS_PICK_REWARDS[850][1][0]); assert.deepEqual([hw.name, hw.seasons, hw.topPrice, hw.choose], ['23HW chỉ định 60 (+13)', ['hw23'], 60, true]);
  assert.equal(pack(DCSS_MS_PICK_REWARDS[1350][2][0]).name, 'DCB, No.7, LE, WB 112+ (+10)');
  assert.deepEqual(DCSS_MS_PICK_REWARDS[1350][0][1], { bp: 320_000_000 });
  // Mốc 750 và 1.500: gói 1 cầu thủ EL.
  assert.deepEqual(DCSS_MID_RANDOM.map(r => 'player' in r && r.player), [4107, 4095, 4093]);
  assert.deepEqual(DCSS_END_RANDOM.map(r => 'player' in r && r.player), [4085, 4086, 4127, 4139]);
  assert.deepEqual(DCSS_MID_PICK.map(o => [pack(o[0]).name, o[1]]), [['UC 123+ (+8)', { bp: 100_000_000 }], ['CC 106+ (+13)', { bp: 100_000_000 }], ['BLD, GRU, CU, 24EP Top Price 80 (+11)', { bp: 100_000_000 }]]);
  // Shop: 4 ô đầu kèm phiếu 30 % + 360 triệu BP ("TC x 10000" trong Excel đã bỏ theo người dùng); ô 10.500 thứ hai là Huy Hiệu.
  for (const s of DCSS_SHOP_REWARDS.slice(0, 4)) assert.deepEqual(s.rewards.slice(1), [{ voucher: 30 }, { bp: 360_000_000 }]);
  const tm = pack(DCSS_SHOP_REWARDS[4].rewards[0]); assert.deepEqual([tm.seasons, tm.minOvr, tm.levels], [['eternal'], 122, [3, 3]]);
  assert.deepEqual(DCSS_SHOP_REWARDS[6].rewards, [{ item: 'badge', count: 1 }, { voucher: 35 }, { bp: 440_000_000 }]);
  const last = DCSS_SHOP_REWARDS[15].rewards; assert.deepEqual([pack(last[0]).name, last[1], last[2]], ['DCB chỉ định 30 (+10)', { voucher: 40 }, { bp: 700_000_000 }]);
});
// Quà BXH ngày (bảng người dùng gửi 2026-12-04, mỗi hạng 4 quà → scripts/dcss-rank-packs.mts → gói dcsst-*, src/dcss-rank-prizes.ts).
test('Đường chuyền siêu sao: quà BXH ngày top 1 – 10 đúng bảng, gói có thật, chỉ nhận từ sự kiện, có ảnh', () => {
  assert.equal(DCSS_DAY_TOP_PRIZES.length, 10);
  const real = (r: DcssReward | null) => {
    assert.ok(r && 'pack' in r && r.pack.startsWith('dcsst-'));
    const p = findPack(r.pack); assert.ok(p, r.pack);
    assert.equal(p.eventOnly, true);
    assert.ok(!isMilestonePack(p) && !isBilacPrizePack(p), `${p.id} theo luật gói sự kiện chung`);
    assert.ok(packOdds(p).pool.length > 0, `${p.id} có thẻ`);
    assert.ok(p.price > 0);
    assert.ok(existsSync(`public${p.back}`), `${p.id} có ảnh`);
    return p;
  };
  for (const list of DCSS_DAY_TOP_PRIZES) assert.equal(list.length, 4);
  // Quà 1: gói EL / IP.
  const first = DCSS_DAY_TOP_PRIZES.map(list => real(list[0]));
  assert.deepEqual(first.map(p => p.name), ['EL 135+', 'EL 134+', 'EL 133+', 'EL 132+', 'EL 131+', 'EL 130+', 'EL All', 'IP 135+ (+7)', 'IP 134+ (+7)', 'IP 134+ (+7)']);
  assert.deepEqual(first.map(p => [p.seasons.join(), p.minOvr ?? 0, p.levels.join()]), [
    ...[135, 134, 133, 132, 131, 130].map(m => ['el', m, '1,1']), ['el', 0, '1,1'], ['prime', 135, '7,7'], ['prime', 134, '7,7'], ['prime', 134, '7,7']]);
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [7, 8]]) assert.ok(first[a].price > first[b].price, `${first[a].id} > ${first[b].id}`);
  // Quà 2: gói TKL +13 — chỉ định 1 / 2 / 3 / 4 / 5 cho top 1 – 5 (top 5 đổi từ Chỉ định 1 sang Chỉ định 5, người dùng 2026-12-04), All cho top 6 – 10. TKL có 5 thẻ.
  const tkl = DCSS_DAY_TOP_PRIZES.map(list => real(list[1]));
  assert.deepEqual(tkl.map(p => p.name), [...[1, 2, 3, 4, 5].map(n => `TKL chỉ định ${n} (+13)`), ...Array(5).fill('TKL All (+13)')]);
  assert.deepEqual(tkl.map(p => [p.seasons.join(), p.topPrice ?? 0, p.levels.join(), !!p.choose, packOdds(p).pool.length]), [
    ...[1, 2, 3, 4, 5].map(n => ['tkl', n, '13,13', true, n]), ...Array(5).fill(['tkl', 0, '13,13', false, 5])]);
  // Quà 3: gói 26TY — chỉ định 5 / 10 / 15 / 20 (+12) cho top 1 – 4, top 5 26TY All (+12), top 6 chỉ định 4 (+11) (người dùng 2026-12-04), top 7 – 10 chỉ định 5 / 10 / 15 / 20 (+11).
  const draft = DCSS_DAY_TOP_PRIZES.map(list => real(list[2]));
  assert.deepEqual(draft.map(p => p.name), [...[5, 10, 15, 20].map(n => `26TY chỉ định ${n} (+12)`), '26TY All (+12)', '26TY chỉ định 4 (+11)', ...[5, 10, 15, 20].map(n => `26TY chỉ định ${n} (+11)`)]);
  assert.deepEqual(draft.map(p => [p.seasons.join(), p.topPrice ?? 0, p.levels.join(), !!p.choose]), [
    ...[5, 10, 15, 20].map(n => ['ty26', n, '12,12', true]), ['ty26', 0, '12,12', false], ['ty26', 4, '11,11', true], ...[5, 10, 15, 20].map(n => ['ty26', n, '11,11', true])]);
  // 26TY có 23 thẻ: gói All mở ngẫu nhiên cả 23.
  assert.deepEqual(draft.map(p => packOdds(p).pool.length), [5, 10, 15, 20, 23, 4, 5, 10, 15, 20]);
  // Gói Chỉ định 25 / 30 (+12) không còn là quà nhưng phải còn trong packs.json (bước chặn của 202612040019 đếm cả hai).
  for (const id of ['dcsst-ty26-c25-12', 'dcsst-ty26-c30-12']) assert.ok(findPack(id), id);
  // Quà 4: BP 1.000 tỷ giảm dần 100 tỷ mỗi hạng.
  assert.deepEqual(DCSS_DAY_TOP_PRIZES.map(list => list[3]), [1000, 900, 800, 700, 600, 500, 400, 300, 200, 100].map(n => ({ bp: n * 1e9 })));
});

// Quà BXH tổng (bảng người dùng gửi 2026-12-04): top n nhận EL chỉ định n, NARUTO chỉ định n (+8), TSUBASA chỉ định n (+11) và BP.
test('Đường chuyền siêu sao: quà BXH tổng top 1 – 10 đúng bảng, gói chỉ định đủ n cầu thủ, có ảnh', () => {
  assert.equal(DCSS_ALL_TOP_PRIZES.length, 10);
  DCSS_ALL_TOP_PRIZES.forEach((list, i) => {
    const n = i + 1;
    assert.equal(list.length, 4);
    const packs = list.slice(0, 3).map(r => {
      assert.ok(r && 'pack' in r && r.pack.startsWith('dcsst-'));
      const p = findPack(r.pack); assert.ok(p, r.pack);
      assert.equal(p.eventOnly, true);
      assert.ok(!isMilestonePack(p) && !isBilacPrizePack(p), `${p.id} theo luật gói sự kiện chung`);
      assert.ok(p.price > 0);
      assert.ok(p.back && existsSync(`public${p.back}`), `${p.id} có ảnh`);
      return p;
    });
    assert.deepEqual(packs.map(p => p.name), [`EL chỉ định ${n}`, `NARUTO chỉ định ${n} (+8)`, `TSUBASA chỉ định ${n} (+11)`]);
    assert.deepEqual(packs.map(p => [p.seasons.join(), p.topPrice, p.levels.join(), p.choose, packOdds(p).pool.length]), [
      ['el', n, '1,1', true, n], ['naruto', n, '8,8', true, n], ['tsubasa', n, '11,11', true, n]]);
    assert.deepEqual(list[3], { bp: (11 - n) * 1000 * 1e9 });
  });
});

// Danh sách chiến thuật (ảnh bảng + 18 ảnh thẻ người dùng gửi 2026-12-04): 3 mức × 6 loại, chữ chép từ ảnh thẻ.
test('Danh sách chiến thuật: 3 mức × 6 thẻ đúng thứ tự ảnh mẫu, đủ ảnh thẻ, số lượt / phần trăm / màu bảng quà theo từng mức', () => {
  assert.deepEqual(DCSS_TACTIC_TIERS.map(t => [t.id, t.name]), [['legend', 'Mức Huyền Thoại'], ['world', 'Mức Thế Giới'], ['pro', 'Mức Chuyên Nghiệp']]);
  for (const tier of DCSS_TACTIC_TIERS) {
    assert.deepEqual(tier.cards.map(c => c.kind), ['item', 'turns', 'coupon', 'x2', 'gift', 'mission'], tier.id);
    for (const card of tier.cards) assert.ok(existsSync(`public${dcssTacticImage(tier.id, card.kind)}`), `${tier.id} ${card.kind}`);
  }
  const text = (tier: number, card: number) => DCSS_TACTIC_TIERS[tier].cards[card].text;
  assert.deepEqual(DCSS_TACTIC_TIERS.map(t => t.cards[0].name), ['Khí vận + Cơ hội', 'Thẻ Khí vận', 'Thẻ Cơ hội']);
  assert.deepEqual([0, 1, 2].map(i => /ngay (\d+) lượt/.exec(text(i, 1))![1]), ['15', '8', '3']);
  assert.deepEqual(DCSS_TACTIC_TIERS.map(t => t.cards[2].name), ['Thẻ giảm giá 35%', 'Thẻ giảm giá 25%', 'Thẻ giảm giá 15%']);
  assert.deepEqual([0, 1, 2].map(i => /trong (\d+) lượt/.exec(text(i, 3))![1]), ['15', '7', '3']);
  assert.deepEqual([0, 1, 2].map(i => /màu (.+)\.$/.exec(text(i, 4))![1]), ['vàng và tím', 'cam và hồng', 'xanh lá']);
  assert.deepEqual([0, 1, 2].map(i => /thêm (\d+) lượt để nhận (.+?)\. Vui lòng/.exec(text(i, 5))!.slice(1, 3)), [['30', 'Gói E. Hazard các mùa & Gói S. Gerrard các mùa'], ['25', 'Gói CU, UT 109+ (+10)'], ['15', 'Gói CU, UT All (+10)']]);
});

// Tự chọn siêu sao = cơ chế Tuyển chọn Cờ tỷ phú (người dùng 2026-12-04), số người / trần theo bảng hướng dẫn DCSS.
test('Đường chuyền siêu sao · Tự chọn siêu sao (202612040010_fco_dcss_draft.sql): cùng danh sách mùa / cấp với Cờ tỷ phú, 10 / 8 / 7 / 5 người, trần 10.000M (202612040012)', () => {
  const sql = readFileSync('supabase/migrations/202612040010_fco_dcss_draft.sql', 'utf8');
  assert.deepEqual(JSON.parse(sql.match(/fco_dcss_draft_rules\(\)[\s\S]*?select '([^']+)'::jsonb/)![1]), { cap: 7_000_000_000, sizes: [...DCSS_DRAFT.sizes] }); // bản đầu 7.000M
  assert.deepEqual([...DCSS_DRAFT.sizes], [10, 8, 7, 5]);
  assert.equal(DCSS_DRAFT.cap, 10_000_000_000);
  assert.deepEqual(JSON.parse(readFileSync('supabase/migrations/202612040012_fco_dcss_draft_cap_10b.sql', 'utf8').match(/fco_dcss_draft_rules\(\)[\s\S]*?select '([^']+)'::jsonb/)![1]), { cap: DCSS_DRAFT.cap, sizes: [...DCSS_DRAFT.sizes] });
  // Ô giữa G. Bale ML 10 % (202612040014_fco_dcss_draft_bale_ml.sql): bản luật mới nhất = DCSS_DRAFT, thẻ 4684 có thật (mùa ML).
  assert.deepEqual(JSON.parse(readFileSync('supabase/migrations/202612040014_fco_dcss_draft_bale_ml.sql', 'utf8').match(/fco_dcss_draft_rules\(\)[\s\S]*?select '([^']+)'::jsonb/)![1]), { cap: DCSS_DRAFT.cap, sizes: [...DCSS_DRAFT.sizes], featured: { ...DCSS_DRAFT.featured } });
  assert.equal(getPlayer({ playerId: DCSS_DRAFT.featured.playerId }).tier, 'ml');
  assert.deepEqual(DCSS_DRAFT.levels, { ...CTP_DRAFT.levels, naruto: 1, tsubasa: 1 });
  // NARUTO + TSUBASA (202612040011_fco_dcss_draft_naruto_tsubasa.sql): đúng mọi id của hai mùa, cấp +1.
  const ns = readFileSync('supabase/migrations/202612040011_fco_dcss_draft_naruto_tsubasa.sql', 'utf8');
  const ranges = [...ns.matchAll(/generate_series\((\d+), (\d+)\)/g)].map(m => [+m[1], +m[2]]);
  const ids = new Set(ranges.slice(-2).flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)));
  assert.deepEqual([...ids].sort((a, b) => a - b), players.filter(p => (p.tier === 'naruto' || p.tier === 'tsubasa') && !isCustomCard(p.id)).map(p => p.id).sort((a, b) => a - b));
  assert.match(ns, /select id, 1 from/);
  assert.match(sql, /insert into public\.fco_dcss_draft_pool \(player_id, level\) select player_id, level from public\.fco_ctp_draft_pool;/);
  assert.deepEqual([0, 1, 2, 3, 4, 9].map(dcssDraftSize), [10, 8, 7, 5, 5, 5]);
  assert.match(sql, /'badges', coalesce\(s\.badges, 0\),\n    'draftOpened', coalesce\(s\.draft_count, 0\)\)/);
  assert.match(sql, /grant execute on function public\.fco_dcss_draft\(integer\[\]\) to authenticated;/);
});

// Mốc nhanh tự nhận (người dùng 2026-12-04: "các mốc từ 75 điểm trở xuống thì mốc tự động nhận"): quà máy chủ = DCSS_MS_QUICK_REWARDS.
test('Đường chuyền siêu sao · mốc ≤ 75 điểm tự nhận (202612040009_fco_dcss_quick_ms_auto.sql): quà khớp bảng mốc, mốc 1 nhận 1 lần, vòng 1.500', () => {
  const sql = readFileSync('supabase/migrations/202612040009_fco_dcss_quick_ms_auto.sql', 'utf8');
  const rules = JSON.parse(sql.match(/fco_dcss_ms_quick_rules\(\)[\s\S]*?select '([\s\S]*?)'::jsonb/)![1]);
  assert.equal(rules.round, 1500);
  assert.deepEqual(rules.goals.map((g: { points: number }) => g.points), Object.keys(DCSS_MS_QUICK_REWARDS).map(Number));
  assert.deepEqual(rules.goals.map((g: { points: number; once: boolean }) => g.once), [true, false, false, false, false]);
  for (const g of rules.goals) assert.deepEqual(g.rewards, DCSS_MS_QUICK_REWARDS[g.points].map(r => 'pack' in r || 'voucher' in r ? { ...r, count: 1 } : r), `mốc ${g.points}`);
  const guard = sql.match(/fco_cat_packs where id in \(([^)]+)\)\) < (\d+)/)!;
  assert.deepEqual(guard[1].match(/'[\w-]+'/g)!.map(s => s.slice(1, -1)), rules.goals.flatMap((g: { rewards: { pack?: string }[] }) => g.rewards.flatMap(r => r.pack ? [r.pack] : [])));
  for (const id of guard[1].match(/'[\w-]+'/g)!.map(s => s.slice(1, -1))) assert.ok(findPack(id), id);
});

// BP quà ô × 4,5 (người dùng 2026-12-04: ~300 tỷ BP / vòng): máy chủ = src/dcss-prizes.ts, chỉ đổi BP, giữ gói / FC / trọng số.
test('Đường chuyền siêu sao · BP quà ô × 4,5 (202612040008_fco_dcss_bp_x45.sql): máy chủ khớp bảng, chỉ đổi BP', () => {
  const sql = readFileSync('supabase/migrations/202612040008_fco_dcss_bp_x45.sql', 'utf8');
  const rows = [...sql.matchAll(/\((\d), '(\w+)', '(\[.+?\])'::jsonb\)/g)];
  assert.deepEqual(rows.map(r => r[2]), Object.keys(DCSS_PRIZES));
  for (const [, , id, rewards] of rows) assert.deepEqual(JSON.parse(rewards), DCSS_PRIZES[id as keyof typeof DCSS_PRIZES].map(p => 'pack' in p ? { pack: p.pack, count: 1 } : p), id);
  const bps = Object.values(DCSS_PRIZES).flat().flatMap(p => 'bp' in p ? [p.bp] : []);
  assert.equal(bps.length, 16);
  assert.ok(bps.every(b => b % 4.5 === 0 && Number.isSafeInteger(b)), 'BP chia hết cho 4,5 (từ số cũ)');
  assert.deepEqual([Math.min(...bps), Math.max(...bps)], [225_000_000, 2_700_000_000]);
});

// Lượt chơi (202612040002_fco_dcss.sql): bảng quà trên máy chủ = src/dcss-prizes.ts (xếp theo 1, 2, 3, 5, 10, 20 điểm), luật = DCSS_RULES, điểm càng cao càng khó.
test('Đường chuyền siêu sao · lượt chơi (202612040002_fco_dcss.sql): quà máy chủ khớp bảng, giá khớp, điểm càng cao càng khó trúng', () => {
  const sql = readFileSync('supabase/migrations/202612040002_fco_dcss.sql', 'utf8');
  const rows = [...sql.matchAll(/\((\d), '(\w+)', '(\[.+?\])', '\{([\d,]+)\}', (\d+)\)/g)];
  assert.equal(rows.length, 8);
  assert.deepEqual(rows.map(r => r[2]), Object.keys(DCSS_PRIZES));
  let discTotal = 0;
  for (const [, , id, rewards, weights, disc] of rows) {
    // BP ở 0002 là số cũ; 202612040008_fco_dcss_bp_x45.sql nhân 4,5 (kiểm ở test riêng bên dưới).
    const want = DCSS_PRIZES[id as keyof typeof DCSS_PRIZES].map(p => 'pack' in p ? { pack: p.pack, count: 1 } : 'bp' in p ? { bp: p.bp / 4.5 } : p);
    assert.deepEqual(JSON.parse(rewards), want, id);
    const w = weights.split(',').map(Number);
    assert.equal(w.reduce((s, x) => s + x, 0), 1_000_000, id);
    assert.ok(w.every((x, i) => x > 0 && (i === 0 || x < w[i - 1])), `${id}: trọng số phải giảm dần theo điểm ${w}`);
    discTotal += Number(disc);
  }
  assert.equal(discTotal, 100);
  // Gói nào trên bảng cũng phải nằm trong bước chặn 'chưa đồng bộ gói'.
  const packs = new Set(Object.values(DCSS_PRIZES).flat().flatMap(p => 'pack' in p ? [p.pack] : []));
  const guard = sql.match(/fco_cat_packs where id in \(([^)]+)\)\) < (\d+)/)!;
  assert.deepEqual(new Set(guard[1].match(/'[\w-]+'/g)!.map(s => s.slice(1, -1))), packs);
  assert.equal(Number(guard[2]), packs.size);
  const rules = sql.match(/fco_dcss_rules\(\)[\s\S]*?\$\$([\s\S]*?)\$\$/)![1];
  assert.match(rules, new RegExp(`'prices', '${JSON.stringify(DCSS_RULES.prices).replace(/[[\]{}]/g, '\\$&')}'`));
  assert.match(rules, new RegExp(`'firstPrice', ${DCSS_RULES.firstPrice}\\b`));
  assert.match(rules, new RegExp(`'points', '${JSON.stringify(DCSS_RULES.points).replace(/[[\]]/g, '\\$&')}'`));
  assert.deepEqual([...DCSS_RULES.points], [...DCSS_PRIZE_POINTS]);
  assert.deepEqual([dcssPrice(1, false), dcssPrice(1, true), dcssPrice(10, false), dcssPrice(10, true), dcssPrice(50, true), dcssPrice(100, false), dcssPrice(5, true)], [10, 20, 190, 190, 900, 1800, null]);
  assert.match(sql, /grant execute on function public\.fco_dcss_config\(\), public\.fco_dcss_play\(integer\) to authenticated;/);
  assert.match(sql, /uid uuid := public\.fco_require_user\(\)/, 'chặn tài khoản khoá / máy khác như các hàm khác');
});

test('Đường chuyền siêu sao · pha bóng: thủ môn cùng đội chuyền lên, 1–3 đường chuyền trong đội, người sút đứng trên xu trúng, sút sang khung đối phương', () => {
  // DCSS_DISC_MAN phải trùng xu dưới chân từng cầu thủ trong DCSS_SQUAD (src/DcssPage.tsx).
  const page = readFileSync('src/DcssPage.tsx', 'utf8');
  const squad = Object.fromEntries([...page.matchAll(/\{ id: '(\w\d)', file: 'man-\w\d\.webp',[^}]*disc: '(\w+)'/g)].map(m => [m[2], m[1]]));
  assert.deepEqual(squad, DCSS_DISC_MAN);
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const seen = new Set<number>();
  for (let n = 0; n < 4000; n++) {
    const disc = Object.keys(DCSS_DISC_MAN)[n % 8] as keyof typeof DCSS_DISC_MAN;
    const m = dcssMove(disc, rand), team = DCSS_DISC_MAN[disc][0];
    const passes = m.chain.length - 1;
    seen.add(passes);
    assert.ok(passes >= 1 && passes <= DCSS_MAX_PASSES, `${passes} đường chuyền`);
    assert.equal(m.chain.at(-1), DCSS_DISC_MAN[disc], 'người sút = cầu thủ đứng trên xu trúng');
    assert.ok(m.chain.every(x => x[0] === team) && m.chain.every((x, i) => i === 0 || x !== m.chain[i - 1]), 'chuyền trong đội, không tự chuyền cho mình');
    assert.equal(m.keeper, `${team}0`);
    assert.equal(m.goal, team === 'p' ? 'right' : 'left');
  }
  assert.deepEqual([...seen].sort(), [1, 2, 3]);
  assert.equal(dcssMove('red', rand, 0).chain.length, 1, 'ép 0 đường chuyền: thủ môn chuyền thẳng cho người sút');
  assert.equal(dcssMove('red', rand, 9).chain.length, DCSS_MAX_PASSES + 1, 'tối đa 3 đường chuyền');
});

test('Đường chuyền siêu sao · Bảng Chiến Thuật theo bảng luật 2026-12-04: Bảng đầu ở 30 điểm, sau đó mỗi 100 điểm thêm 1 Bảng', () => {
  const at = (n: number) => { const p = dcssTacticProgress(n); return [p.boards, p.from, p.goal]; };
  assert.deepEqual([at(0), at(29), at(30), at(129), at(130), at(229), at(230), at(1030), at(1050)],
    [[0, 0, 30], [0, 0, 30], [1, 30, 130], [1, 30, 130], [2, 130, 230], [2, 130, 230], [3, 230, 330], [11, 1030, 1130], [11, 1030, 1130]]);
  assert.deepEqual([dcssDiscounted(1800, 35), dcssDiscounted(190, 15), dcssDiscounted(900, 25), dcssDiscounted(10, 35), dcssDiscounted(20, null)], [1170, 162, 675, 7, 20]);
});

test('Đường chuyền siêu sao · 202612040004_fco_dcss_tactics.sql: luật Bảng chiến thuật trên máy chủ khớp DCSS_TACTIC_RULES, thẻ khớp ảnh / chữ trên thẻ', () => {
  const sql = readFileSync('supabase/migrations/202612040004_fco_dcss_tactics.sql', 'utf8');
  const rules = JSON.parse(sql.match(/fco_dcss_tactic_rules\(\) returns jsonb[\s\S]*?select '(\{[\s\S]*?\})'::jsonb/)![1]);
  assert.deepEqual(rules, JSON.parse(JSON.stringify(DCSS_TACTIC_RULES)));
  // Số trên thẻ (src/dcss-tactics.ts chép từ ảnh thẻ) trùng hiệu ứng máy chủ.
  for (const tier of DCSS_TACTIC_TIERS) {
    const r = DCSS_TACTIC_RULES.cards[tier.id], card = (k: string) => tier.cards.find(c => c.kind === k)!;
    assert.match(card('coupon').name, new RegExp(`${r.coupon}%`));
    assert.match(card('turns').text, new RegExp(`Nhận ngay ${r.turns} lượt`));
    assert.match(card('x2').text, new RegExp(`trong ${r.x2} lượt`));
    assert.match(card('mission').text, new RegExp(`Chơi thêm ${r.mission.need} lượt`));
  }
  for (const id of ['dcssq-cuut-all-10', 'dcssq-cuut-109-10', 'dcssq-hazard-10', 'dcssq-gerrard-10']) assert.match(sql, new RegExp(`'${id}'`));
});

test('Đường chuyền siêu sao · gói Thẻ nhiệm vụ dcssq-*: đúng tên, +10, gói Hazard / Gerrard chỉ ra đúng cầu thủ đó', () => {
  const want: Record<string, string> = { 'dcssq-cuut-all-10': 'CU, UT All (+10)', 'dcssq-cuut-109-10': 'CU, UT 109+ (+10)', 'dcssq-hazard-10': 'E. Hazard các mùa (+10)', 'dcssq-gerrard-10': 'S. Gerrard các mùa (+10)' };
  for (const [id, name] of Object.entries(want)) {
    const pack = findPack(id);
    assert.ok(pack, id);
    assert.equal(pack!.name, name);
    assert.deepEqual(pack!.levels, [10, 10]);
    assert.ok(pack!.eventOnly && !isBilacPrizePack(pack!) && !isMilestonePack(pack!), id);
    const { pool } = packOdds(pack!);
    assert.ok(pool.length > 0, id);
    if (id === 'dcssq-hazard-10') assert.ok(pool.length >= 10 && pool.every(r => r.player.name === 'E. Hazard'));
    if (id === 'dcssq-gerrard-10') assert.ok(pool.length >= 10 && pool.every(r => r.player.name === 'S. Gerrard'));
    if (id.startsWith('dcssq-cuut')) assert.ok(pool.every(r => r.player.tier === 'cu' || r.player.tier === 'ut'));
  }
  const all = Object.values(DCSS_TACTIC_RULES.cards).flatMap(c => c.mission.packs);
  assert.deepEqual([...all].sort(), Object.keys(want).sort());
});

test('Đường chuyền siêu sao · 202612040003_fco_dcss_more_counts.sql: máy chủ có đủ giá 1 / 10 / 50 / 100 lượt như DCSS_RULES', () => {
  const sql = readFileSync('supabase/migrations/202612040003_fco_dcss_more_counts.sql', 'utf8');
  const prices = JSON.parse(sql.match(/'prices', '(\[.+?\])'::jsonb/)![1]);
  assert.deepEqual(prices, DCSS_RULES.prices.map(p => ({ ...p })));
  assert.match(sql, new RegExp(`'firstPrice', ${DCSS_RULES.firstPrice}\\b`));
  assert.match(sql, /'points', '\[1,2,3,5,10,20\]'/);
});

// Vòng Quay Đặc Biệt (2 bảng người dùng gửi 2026-12-04): 10 ô quà đúng bảng, tỷ lệ máy chủ khớp src/dcss-wheel.ts, mốc 5 … 50 (mốc 50 = 2 lượt, tổng 11).
test('Đường chuyền siêu sao · Vòng Quay Đặc Biệt (202612040006_fco_dcss_wheel.sql): 10 ô đúng bảng quà, máy chủ khớp tỷ lệ, tối đa 11 lượt quay', () => {
  const want = ['LE, WB, BDO, BLD 114+ (+8)', 'CC All (+11)', 'GRU, CU, 24EP 111+ (+9)', 'UC, SPT, PTG 122+ (+5)', '26UP, UC 117+ (+6)', '20 FC',
    'BDO, BLD, GRU, CU 110+ (+8)', 'WB, BLD, BDO, 25HR, GRU 109+ (7~8)', 'BDO, BLD, GRU, CU 107+ (+8)', '26UP, UC 118+ (+5)'];
  assert.deepEqual(DCSS_WHEEL.map(s => 'fc' in s.reward ? `${s.reward.fc} FC` : findPack(s.reward.pack)?.name), want);
  for (const s of DCSS_WHEEL) {
    assert.ok(s.weight > 0);
    if (!('pack' in s.reward)) continue;
    const pack = findPack(s.reward.pack)!;
    assert.ok(pack.eventOnly && !isBilacPrizePack(pack) && !isMilestonePack(pack), pack.id);
    const { pool } = packOdds(pack);
    assert.ok(pool.length > 0 && pool.every(r => pack.seasons.includes(r.player.tier)), pack.id);
  }
  assert.equal(DCSS_WHEEL.reduce((a, s) => a + s.weight, 0), 10000);
  const sql = readFileSync('supabase/migrations/202612040006_fco_dcss_wheel.sql', 'utf8');
  const rows = [...sql.matchAll(/^  \((\d+), '(\{[^']+\})', (\d+)\)/gm)].map(m => ({ idx: +m[1], reward: JSON.parse(m[2]), weight: +m[3] }));
  assert.deepEqual(rows, DCSS_WHEEL.map((s, i) => ({ idx: i + 1, reward: { ...s.reward }, weight: s.weight })));
  assert.deepEqual(JSON.parse(sql.match(/select '(\{"step"[^']+\})'::jsonb/)![1]), { ...DCSS_WHEEL_RULES, goals: [...DCSS_WHEEL_RULES.goals], counts: [...DCSS_WHEEL_RULES.counts] });
  assert.equal(DCSS_WHEEL_RULES.goals.reduce((a, g) => a + dcssWheelTickets(g), 0), 11);
  for (const id of DCSS_WHEEL.flatMap(s => 'pack' in s.reward ? [s.reward.pack] : [])) assert.ok(sql.includes(`'${id}'`), `chặn đồng bộ thiếu ${id}`);
});

// Quà mốc từ 100 điểm (người dùng 2026-12-04: "các mốc từ 100 điểm thì không bấm nhận được") — 202612040016_fco_dcss_milestones.sql.
test('Quà mốc từ 100 điểm (202612040016): luật máy chủ khớp quà mốc của game, tỷ lệ mở thưởng 1% +1% / lần trượt, tối đa 10%', () => {
  const sql = readFileSync('supabase/migrations/202612040016_fco_dcss_milestones.sql', 'utf8');
  const m = sql.match(/fco_dcss_ms_rules\(\) returns jsonb language sql immutable set search_path = '' as \$\$\s*select '([^']+)'::jsonb/);
  assert.ok(m, 'không thấy fco_dcss_ms_rules');
  const rules = JSON.parse(m![1]);
  assert.ok(sql.includes(`declare rules jsonb := '${m![1]}'::jsonb;`), 'bước chặn dùng đúng bảng luật');
  const conv = (r: DcssReward) => 'pack' in r ? { pack: r.pack, count: 1 } : 'bp' in r ? { bp: r.bp } : 'voucher' in r ? { voucher: r.voucher, count: 1 }
    : 'card' in r ? { card: r.card, count: 1 } : 'player' in r ? { player: r.player, level: r.level } : { badge: r.count };
  assert.deepEqual(rules.picks, Object.fromEntries(Object.entries(DCSS_MS_PICK_REWARDS).map(([p, opts]) => [p, opts.map(o => o.map(conv))])));
  assert.deepEqual(rules.mid, { points: DCSS_MS.mid, random: DCSS_MID_RANDOM.map(conv), pick: DCSS_MID_PICK.map(o => o.map(conv)) });
  assert.deepEqual(rules.end, { points: DCSS_MS.end, random: DCSS_END_RANDOM.map(conv) });
  assert.deepEqual(rules.shop, DCSS_SHOP_REWARDS.map(s => ({ goal: s.goal, rewards: s.rewards.map(conv) })));
  assert.equal(rules.round, DCSS_MS.round);
  assert.deepEqual(rules.pity, DCSS_MS.pity);
  // Mọi gói quà mốc có trong game; Huy Hiệu Nâng Cấp ở ô Shop 10.500 thứ hai.
  for (const id of new Set(JSON.stringify(rules).match(/dcssm-[\w-]+/g))) assert.ok(findPack(id), id);
  assert.deepEqual(rules.shop[6].rewards[0], { badge: 1 });
  assert.equal(rules.shop[6].goal, 10_500);
  assert.deepEqual([dcssMsHits(100, 99), dcssMsHits(100, 100), dcssMsHits(100, 1599), dcssMsHits(100, 1600), dcssMsHits(750, 3000)], [0, 1, 1, 2, 2]);
  assert.deepEqual([0, 1, 4, 9, 50].map(k => Math.round(dcssMsChance(k) * 100)), [1, 2, 5, 10, 10]);
});

// Giải đặc biệt / Giải mini đặc biệt như Cờ tỷ phú (người dùng 2026-12-04: "Gắn cơ chế jp và mini jp giống với sk cờ tỷ phú") — 202612040017_fco_dcss_jackpot.sql.
test('Jackpot DCSS (202612040017): luật máy chủ khớp game, tỷ lệ mỗi lượt = ô Ultimate / Mini Cờ tỷ phú ÷ 28, giới hạn ngày như Cờ tỷ phú', () => {
  const sql = readFileSync('supabase/migrations/202612040017_fco_dcss_jackpot.sql', 'utf8');
  const m = sql.match(/'potPerPlay', (\d+), 'jackpotMin', (\d+), 'reset', (\d+), 'specialChance', ([\d.]+), 'miniChance', ([\d.]+)/);
  assert.ok(m, 'có fco_dcss_jp_rules');
  assert.deepEqual(m!.slice(1).map(Number), [DCSS_JP.potPerPlay, DCSS_JP.jackpotMin, DCSS_JP.reset, DCSS_JP.specialChance, DCSS_JP.miniChance]);
  const ctp = readFileSync('supabase/migrations/202611220007_fco_ctp_roll_points.sql', 'utf8');
  const u = Number(ctp.match(/'ultimateChance', ([\d.]+)/)![1]), mi = Number(ctp.match(/'miniChance', ([\d.]+)/)![1]);
  assert.ok(Math.abs(DCSS_JP.specialChance - u / 28) < 0.00003 && Math.abs(DCSS_JP.miniChance - mi / 28) < 0.0002, 'tỷ lệ ≈ Cờ tỷ phú ÷ 28');
  assert.match(sql, /\(jp_at at time zone 'Asia\/Ho_Chi_Minh'\)::date < public\.fco_today\(\)/, 'Giải đặc biệt 1 lần / ngày giờ Việt Nam');
  assert.match(sql, /mini_prev is null or mini_prev <= now\(\) - interval '24 hours'/, 'Giải mini 2 lần / 24 giờ');
  assert.match(sql, /j := public\.fco_jackpot_tick\(\);\n  set1 := public\.fco_dcss_roll/, 'bù nhịp bot + khoá quỹ trước khi quay');
});

test('BXH ngày + BXH tổng (202612040019_fco_dcss_rank.sql): quà máy chủ khớp dcss-rank-prizes.ts, có chặn khi thiếu gói, giao diện lấy fco_dcss_top', () => {
  const sql = readFileSync('supabase/migrations/202612040019_fco_dcss_rank.sql', 'utf8');
  const toServer = (g: DcssReward | null) => g && 'pack' in g ? { pack: g.pack, count: 1 } : g;
  // Quà trên máy chủ = 0019 rồi các migration sau ghi đè từng hạng (vd. 202612040021_fco_dcss_rank_tkl_c5.sql đổi Top 5 ngày sang TKL Chỉ định 5).
  const server = new Map<string, unknown>();
  for (const f of readdirSync('supabase/migrations').filter(f => f.endsWith('.sql') && f >= '202612040019').sort())
    for (const m of readFileSync(`supabase/migrations/${f}`, 'utf8').matchAll(/\('(day|all)', (\d+), '(\[[^']+\])'\)/g)) server.set(`${m[1]} ${m[2]}`, JSON.parse(m[3]));
  for (const [board, prizes] of [['day', DCSS_DAY_TOP_PRIZES], ['all', DCSS_ALL_TOP_PRIZES]] as const) {
    prizes.forEach((gifts, i) => {
      assert.ok(server.has(`${board} ${i + 1}`), `${board} hạng ${i + 1}`);
      assert.deepEqual(server.get(`${board} ${i + 1}`), gifts.filter(Boolean).map(toServer), `${board} hạng ${i + 1}`);
    });
  }
  assert.deepEqual(DCSS_DAY_TOP_PRIZES[4][1], { pack: 'dcsst-tkl-c5-13' }, 'Top 5 ngày: TKL Chỉ định 5 (+13)');
  assert.match(readFileSync('supabase/migrations/202612040021_fco_dcss_rank_tkl_c5.sql', 'utf8'), /dcsst-tkl-c5-13'\) then|id = 'dcsst-tkl-c5-13'/);
  const packs = new Set([...DCSS_DAY_TOP_PRIZES, ...DCSS_ALL_TOP_PRIZES].flat().flatMap(g => g && 'pack' in g ? [g.pack] : []));
  // Gói nào cũng phải có bước chặn khi máy chủ thiếu (0019, hoặc migration sau thêm gói đó: 0021 / 0022).
  const later = readdirSync('supabase/migrations').filter(f => f > '202612040019' && f.endsWith('.sql')).map(f => readFileSync(`supabase/migrations/${f}`, 'utf8')).join('\n');
  for (const id of packs) assert.ok(sql.includes(`'${id}'`) || /fco_cat_packs/.test(later) && later.includes(`'${id}'`), `chặn khi máy chủ thiếu gói ${id}`);
  assert.match(sql, /if have < need then\s+raise exception/);
  assert.match(sql, /2026-12-11 00:00\+07/, 'BXH tổng kết thúc 0h 11/12/2026 giờ Việt Nam');
  const page = readFileSync('src/DcssPage.tsx', 'utf8');
  assert.equal((page.match(/DCSS_RANK_SAMPLE\[/g) ?? []).length, 1, 'BXH mẫu chỉ còn dùng khi không có máy chủ (rankRows)');
  assert.match(readFileSync('src/App.tsx', 'utf8'), /loadTop=\{fetchDcssTop\}/);
});

test('Lịch sử nhận quà (202612040020_fco_dcss_history.sql): hàm trao quà DCSS đều ghi lịch sử, migration sau sửa bản _core chứ không ghi đè hàm bọc; giao diện 4 tab', () => {
  const dir = 'supabase/migrations';
  const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
  for (const name of ['fco_dcss_play_cards', 'fco_dcss_choose', 'fco_dcss_wheel_spin', 'fco_dcss_tactic_pick', 'fco_dcss_tactic_quick', 'fco_dcss_ms_give', 'fco_dcss_ms_quick_trigger']) {
    const last = files.filter(f => readFileSync(`${dir}/${f}`, 'utf8').includes(`create or replace function public.${name}(`)).at(-1)!;
    const sql = readFileSync(`${dir}/${last}`, 'utf8');
    const body = sql.slice(sql.lastIndexOf(`create or replace function public.${name}(`)).split('\n$$;')[0];
    assert.match(body, /fco_dcss_log_(add|play)/, `${name} (định nghĩa cuối ở ${last}) phải ghi lịch sử`);
  }
  const page = readFileSync('src/DcssPage.tsx', 'utf8');
  for (const t of ['Quà nhận được', 'Quà tích luỹ', 'Quà vòng quay đặc biệt', 'Góc chiến thuật']) assert.ok(page.includes(`'${t}'`), t);
  assert.ok(page.includes(`onClick={() => setPanel('history')}`) && !page.includes('onHistory'), 'nút Lịch sử mở bảng Lịch sử nhận quà của sự kiện');
  assert.match(readFileSync('src/App.tsx', 'utf8'), /loadHistory=\{fetchDcssHistory\}/);
});

test('Quà mốc: Chọn nhanh nhiều lượt như Cờ tỷ phú (202612050006_fco_dcss_ms_quick.sql)', () => {
  const sql = readFileSync('supabase/migrations/202612050006_fco_dcss_ms_quick.sql', 'utf8');
  assert.match(sql, /create or replace function public\.fco_dcss_ms_pick_many\(p_points integer, p_options integer\[\]\)/);
  assert.match(sql, /n < 1 or n > 100/, 'tối đa 100 lượt mỗi lần như fco_ctp_claim');
  assert.match(sql, /mid_tokens < n/); assert.match(sql, /avail < n/);
  assert.match(sql, /grant execute on function public\.fco_dcss_ms_pick_many\(integer, integer\[\]\) to authenticated;/);
  assert.match(readFileSync('src/wallet.ts', 'utf8'), /'picks' in act \? call<DcssMsResult>\('fco_dcss_ms_pick_many', \{ p_points: act\.picks\[0\], p_options: act\.picks\[1\] \}\)/);
  const page = readFileSync('src/DcssPage.tsx', 'utf8');
  assert.match(page, /export const DCSS_MS_QUICK_MIN = 2, DCSS_MS_QUICK_MAX = 100;/);
  assert.match(page, /const quickMode = left >= DCSS_MS_QUICK_MIN, cap = Math\.min\(left, DCSS_MS_QUICK_MAX\);/, 'còn từ 2 lượt thì Chọn nhanh');
  assert.ok(page.includes('>Tất cả</button>') && page.includes('Nhận nhanh {total || \'\'} lượt'));
  assert.match(page, /runMs\(\{ picks: \[msPickAt, choices\] \}\)/);
});

test('Hết hạn 23h59 10/12 (202612100026_fco_dcss_deadline.sql): máy chủ chặn chơi ở hàm bọc, quà chưa nhận vẫn nhận; trang khoá nút chơi', () => {
  const sql = readFileSync('supabase/migrations/202612100026_fco_dcss_deadline.sql', 'utf8');
  assert.ok(sql.includes("update public.fco_dcss_rank_cfg set ends_at = '2026-12-11 00:00:00+07' where id = 1 and all_settled_at is null;"));
  const body = sql.slice(sql.lastIndexOf('create or replace function public.fco_dcss_play_cards(')).split('\n$$;')[0];
  assert.ok(body.includes("if public.fco_dcss_ended() then raise exception 'FCO_EVENT_ENDED'") && body.includes('fco_dcss_play_cards_core(') && body.includes('fco_dcss_log_play(o)'), 'chặn trước khi chơi, vẫn ghi lịch sử');
  for (const fn of ['fco_dcss_choose', 'fco_dcss_ms_pick', 'fco_dcss_wheel_spin', 'fco_dcss_draft', 'fco_dcss_tactic_pick'])
    assert.ok(!sql.includes(`function public.${fn}(`), `${fn} (nhận quà) không bị chặn`);
  const page = readFileSync('src/DcssPage.tsx', 'utf8');
  assert.ok(page.includes("export const DCSS_ENDS_AT = Date.parse('2026-12-11T00:00:00+07:00');"));
  assert.ok(page.includes('const endsAt = top?.all.endsAt ?? DCSS_ENDS_AT;'), 'mốc thật theo BXH tổng của máy chủ');
  assert.ok(page.includes("if (ended) { setPanel('ended'); return; }"));
  assert.equal((page.match(/disabled=\{busy \|\| ended/g) ?? []).length, 4, 'khoá cả 4 loại nút chơi');
  assert.ok(page.includes('className="dcss-ended"'));
  assert.ok(readFileSync('src/wallet-state.ts', 'utf8').includes('FCO_EVENT_ENDED:'));
});
