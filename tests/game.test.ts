import { test } from 'node:test';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { getTeamLogo } from '../src/teamLogos.ts';
import assert from 'node:assert/strict';
import { TIERS, capShares, shareCap, baseOvr, defaultPacks, ovr, MAX_INVENTORY_OPEN, MAX_LEVEL, PACK_LEVELS, PACK_ODDS, UPGRADE_LEVELS, isBilacPrizePack, levelDecayOf, priceAlphaOf, priceGroupOf, buyPacks, claimDaily, dayKey, draw, getPackStock, getPlayer, isPackAvailable, makeCard, materialGauge, openPacks, openSelectedPacks, packLevel, packOdds, packs, players, upgrade, upgradeInfo, validateSave, isRankPrizePack, fixedLevel } from '../src/game.ts';
import { isCustomCard } from '../src/custom-cards.ts';
import { initialSave } from './stocked-save.ts';
import priceData from '../src/player-prices.json';
import { rngFor, seeded } from './pack-rng.ts';
import { BRIDGE_CONFIG } from '../src/upgrade/config.ts';

// Gói đầu tiên mở ngẫu nhiên được: danh sách gói đổi theo trang quản trị, gói chỉ định (choose — phải chọn cầu thủ) và phiếu giảm thuế
// (voucher) không rút thẻ nên bỏ qua (2026-12-16: gói "MY tự chọn · Đồng hành 300" đứng đầu làm hỏng các test mở gói).
const firstPack = packs.find(p => isPackAvailable(p) && !p.choose && !p.voucher)!;


// Thẻ mẫu theo OVR: chọn cầu thủ có OVR tự tính ở cấp đó đúng bằng giá trị cần thử và không bị sửa tay trong Excel,
// để test công thức năng lượng không phụ thuộc dữ liệu cầu thủ người dùng chỉnh.
const cardWith = (rating: number, level = 1, skip: number[] = []) => {
  const player = players.find(p => !skip.includes(p.id) && baseOvr({ playerId: p.id, level }) === rating && ovr({ playerId: p.id, level }) === rating);
  if (!player) throw new Error(`Không có cầu thủ OVR ${rating} ở +${level}`);
  return { ...makeCard(player.id), level };
};
test('4826 cầu thủ (thêm thẻ riêng Nani + Bao Bao + Dieu Duong, 2 ICON TM Messi / C. Ronaldo, 49 DB, 100 MY, 1 ML, 23 26TY, 161 25TS, 35 DR, 5 TKL, 67 DCB, 41 NARUTO; 2026-11-30 bổ sung 6 thẻ thiếu so với fifaaddict): 126 ICON, 161 thẻ 26TS, 24 thẻ NO.7, 60 INFINITE PRIME, 40 VIETNAM, 20 PRIME, 40 MEDALIST, 9 FC AMBASSADOR, 112 UC, 155 WG, 134 UT, 167 CU, 176 GRU, 135 RTN, 135 DC, 111 CC, 88 BLD, 198 WB 118 SPT, 108 BDO, 195 23HW, 208 24EP, 166 PTG, 165 LE, 116 HG, 90 SPL, 95 LN, 90 FA, 90 LOL, 90 CAP, 90 BOE21, 100 BTB 100 EBS 14 JUVENTUS, 34 JNM, 20 25HR, 98 26UP, 33 LIVE, 14 24HR, 17 CA, 9 26HR, 16 LD, 98 WS, 92 EL, 18 TSUBASA và 151 CH; mọi gói đủ 100%', () => {
  assert.equal(players.length, 5701);   // + PXR Thy Bae 5796, MY Santiago Bernabéu 5795, PXR Ronaldo 5794, NARUTO G. Piqué 5793, DB Phúc 5709, PXR Nguyên 5708, PXR Shin 5707, MY Francisco Gento 5706, EL Khánh Duy 5705, PXR Minh Hà 5704, PXR Eren Yeager 5703, MY crazy 5702, NARUTO Văn Nghĩa 5701, PXR Saitakien 5700, PXR A kiên 5699, PXR Phan Nam 5698, PXR P. Evra 5697, PXR Cristiano Đức 5696, MY Lê Minh Quang 5695, MY Chipp Yeuu 5694, PXR R. James 5693, PXR Giang Cà Thọt 5692, PXR A Long 5691, PXR Chàng béo quê miền Tây 5690, MY X Đạo 5689, PXR Quốc Dịu 5688, PXR A. Lunin 5687, PXR Khai 5686, EL WXRDIE 5685, PXR Tlinh 5684, PXR Trúc Linh 5683, NARUTO A. Garnacho 5682, PXR Acheron 5681, TKL Gia Cát Lượng 5680, PXR E. Cambiasso 5679, PXR Cha Già 5678, PXR NOBITA 5677, DB P.Cam 5676, PXR Trần Hà Linh 5675, PXR Michu 5674, PXR G. Müller 5673, PXR sư tử nhà 5672, PXR Văn Trọng 5671, PXR Keria 5670, MY Phùng Khánh Linh 5669, Dyadia 5668, PXR Lelouch 5667, ITM MCK 5666, PXR Trần Bình Prime 5665, MY Đức Cris 5664, Lưu Quốc Anh 5663, EL Ahri 5662, EL Gwen 5661, PXR Mohamed ThanhKha 5660, PXR Patrick 5659, MY Hoàng Bảo 5658, R. Gullit 5657, PXR Bánh bao 5656,  Florentino Pérez 5655 (2026-12-26)   // + 102 thẻ mùa BLUE LOCK 5553–5654 (2026-12-23)   // + 77 thẻ mùa 26TY-N 5476–5552 (2026-12-22)   // + 191 thẻ mùa FAC 5285–5475 (2026-12-22)   // + 361 thẻ mùa 25UCL 4924–5284 (2026-12-22) + EL Nha Vy 4923, JUVENTUS Trường con 4922, EL Thànhh 4921, MY Chip 4920, DB N.Tungr 4919, MY Candy 4918, Phan Đình Tùng 4917, Doraemon 4916, EL Alessandro Costacurta 4915, MY Cu Emm 4914 (2026-12-20); + thẻ riêng ITM Khoi Nguyen 4900, IP Sully 4901, EL Triệu Vân 4902, MY Hndzai 4903, IP Miu 4904, EL Kem 4905, MY An 4906, MY Waguri 4907, MY Bao Bao CM 4908, 4909, CB 4910, CAM 4911, GK 4912, MY ATHU 4913 (2026-12-19); + 31 thẻ mùa PXR 4855–4885 (2026-12-15); + thẻ riêng Nani 4836, Bao Bao 4837, Dieu Duong 4838, Sữa 4839, Quỷ Vương Faker 4840, Cristiano Ronaldo IP 4841 (sự kiện Tạo thẻ, 2026-12-10), P. Evra 4842, Cristiano Ronaldo IP LB 4843, Tí 4844, Văn Nghĩa 4845, M. Özil 4846, Mai Chí Nguyên 4847, Bao Bao RW 4848 (2026-12-13), Dâu 4849, MinhLve 4850, I. Provedel IP 4851, Bao Bao LW 4852 (2026-12-14), Cristiano Ronalquang 4853, Camera EL 4854, Văn Trọng 4886, Dwang 4887, Wduck 4888, Nani LW 4889 (2026-12-15)
  assert.equal(players.filter(p => p.tier === 'my').length, 146);   /* + Santiago Bernabéu 5795 (2027-01-02) */   /* + Francisco Gento 5706 (2027-01-01) */   /* + crazy 5702 (2027-01-01) */   /* + Lê Minh Quang 5695, Chipp Yeuu 5694 (2026-12-30) */   /* + X Đạo 5689 (2026-12-29) */   /* + Phùng Khánh Linh 5669, Dyadia 5668, Đức Cris 5664, Lưu Quốc Anh 5663, Hoàng Bảo 5658, R. Gullit 5657 (2026-12-26) */   /* + Chip 4920 (2026-12-20) */   // 100 thẻ my.csv + thẻ riêng Candy 4918, Phan Đình Tùng 4917, Doraemon 4916, Cu Emm 4914, Hndzai 4903, An 4906, Waguri 4907, Bao Bao CM 4908, 4909, CB 4910, CAM 4911, GK 4912, ATHU 4913, Bao Bao 4837, Dieu Duong 4838, Sữa 4839, Tí 4844, Văn Nghĩa 4845, M. Özil 4846, Mai Chí Nguyên 4847, Bao Bao RW 4848, Dâu 4849, Bao Bao LW 4852, Cristiano Ronalquang 4853, Văn Trọng 4886, Dwang 4887, Wduck 4888
  assert.equal(players.filter(p => p.tier === 'db').length, 53);   /* + Phúc 5709 (2027-01-01) */   /* + P.Cam 5676 (2026-12-27) */   // 49 thẻ DB + thẻ riêng MinhLve 4850, N.Tungr 4919 (2026-12-20)
  assert.equal(players.filter(p => p.tier === 'ts25').length, 161);
  assert.equal(players.filter(p => p.tier === 'ty26').length, 23);
  assert.equal(players.filter(p => p.tier === 'ucl25').length, 361);
  assert.equal(players.filter(p => p.tier === 'fac').length, 191);
  assert.equal(players.filter(p => p.tier === 'ty26n').length, 77);
  assert.equal(players.filter(p => p.tier === 'bluelock').length, 102);
  assert.equal(players.filter(p => p.tier === 'ml').length, 1);
  assert.equal(players.filter(p => p.tier === 'dr').length, 35);
  assert.equal(players.filter(p => p.tier === 'tkl').length, 6);   /* + Gia Cát Lượng 5680 (2026-12-27) */
  assert.equal(players.filter(p => p.tier === 'dcb').length, 67);
  assert.equal(players.filter(p => p.tier === 'naruto').length, 45);   /* + G. Piqué 5793 (2027-01-02) */   /* + Văn Nghĩa 5701 (2027-01-01) */   /* + A. Garnacho 5682 (2026-12-29) */   // 41 thẻ naruto.csv + thẻ riêng Quỷ Vương Faker 4840
  assert.equal(players.filter(p => p.tier === 'ch').length, 152);
  assert.equal(players.filter(p => p.tier === 'live').length, 33);
  assert.equal(players.filter(p => p.tier === 'hw23').length, 195);
  assert.equal(players.filter(p => p.tier === 'ep24').length, 210);
  assert.equal(players.filter(p => p.tier === 'ptg').length, 166);
  assert.equal(players.filter(p => p.tier === 'le').length, 165);
  assert.equal(players.filter(p => p.tier === 'hg').length, 116);
  assert.equal(players.filter(p => p.tier === 'spl').length, 90);
  assert.equal(players.filter(p => p.tier === 'ln').length, 95);
  assert.equal(players.filter(p => p.tier === 'fa').length, 90);
  assert.equal(players.filter(p => p.tier === 'lol').length, 90);
  assert.equal(players.filter(p => p.tier === 'cap').length, 90);
  assert.equal(players.filter(p => p.tier === 'boe21').length, 90);
  assert.equal(players.filter(p => p.tier === 'btb').length, 100);
  assert.equal(players.filter(p => p.tier === 'ebs').length, 100);
  assert.equal(players.filter(p => p.tier === 'juventus').length, 15);   /* + Trường con 4922 (2026-12-20) */
  assert.equal(players.filter(p => p.tier === 'jnm').length, 34);
  assert.equal(players.filter(p => p.tier === 'hr25').length, 20);
  assert.equal(players.filter(p => p.tier === 'hr24').length, 14);
  assert.equal(players.filter(p => p.tier === 'chelsea').length, 17);
  assert.equal(players.filter(p => p.tier === 'hr26').length, 9);
  assert.equal(players.filter(p => p.tier === 'ld').length, 16);
  assert.equal(players.filter(p => p.tier === 'ws').length, 98);
  assert.equal(players.filter(p => p.tier === 'el').length, 109);   /* + Khánh Duy 5705 (2027-01-01) */   /* + WXRDIE 5685 (2026-12-29) */   /* + Ahri 5662, Gwen 5661 (2026-12-26) */   /* + Nha Vy 4923 (2026-12-20) */   /* + Thànhh 4921 (2026-12-20) */   // + Alessandro Costacurta 4915 (2026-12-20); + Triệu Vân 4902, Kem 4905 (2026-12-19); 93 thẻ EL + thẻ riêng Nani 4836, P. Evra 4842, Camera 4854, Nani LW 4889
  assert.equal(players.filter(p => p.tier === 'tsubasa').length, 18);
  assert.equal(players.filter(p => p.tier === 'up26').length, 98);
  assert.equal(players.filter(p => p.tier === 'bdo').length, 108);
  assert.equal(players.filter(p => p.tier === 'wg').length, 155);
  assert.equal(players.filter(p => p.tier === 'ut').length, 134);
  assert.equal(players.filter(p => p.tier === 'cu').length, 167);
  assert.equal(players.filter(p => p.tier === 'gru').length, 176);
  assert.equal(players.filter(p => p.tier === 'rtn').length, 135);
  assert.equal(players.filter(p => p.tier === 'dc').length, 135);
  assert.equal(players.filter(p => p.tier === 'cc').length, 111);
  assert.equal(players.filter(p => p.tier === 'bld').length, 88);
  assert.equal(players.filter(p => p.tier === 'wb').length, 198);
  assert.equal(players.filter(p => p.tier === 'spt').length, 118);
  assert.equal(players.filter(p => p.tier === 'uc').length, 112);
  assert.equal(players.filter(p => p.tier === 'amb').length, 10);
  assert.equal(players.filter(p => p.tier === 'mdl').length, 40);
  assert.equal(players.filter(p => p.tier === 'prm').length, 20);
  assert.equal(players.filter(p => p.tier === 'vietnam').length, 40);
  assert.equal(players.filter(p => p.tier === 'prime').length, 66);   // + Sully 4901, Miu 4904 (2026-12-19); 60 thẻ IP + thẻ riêng Cristiano Ronaldo IP 4841, 4843, I. Provedel 4851
  assert.equal(players.filter(p => p.tier === 'origin').length, 24);
  assert.equal(players.filter(p => p.tier === 'stellar').length, 161);
  assert.equal(players.filter(p => p.tier === 'eternal').length, 138);   // + thẻ riêng MCK 5666 (2026-12-26), Khoi Nguyen 4900 (không vào gói)
  // Gói hỗn hợp để weights toàn 0 (tỷ lệ mùa tính từ nhóm cầu thủ gộp), gói một mùa cộng đủ 100%.
  for (const p of packs) assert.equal(p.weights.reduce((a, b) => a + b, 0), p.seasons ? 0 : 100);
});
test('Cả bốn gói mở đúng mùa; toàn bộ 24 thẻ NO.7 có thể nhận và lưu lại', () => {
  assert.equal(isPackAvailable((packs.find(p => p.id === 'prime') ?? defaultPacks.find(p => p.id === 'prime')!)), players.some(p => p.tier === 'prime'));
  // Gói VIETNAM chưa có cầu thủ nên được kiểm tra riêng ở vietnam.test.ts.
  for (const pack of packs.filter(p => ['eternal', 'stellar', 'origin', 'prime'].includes(p.id))) {
    assert.equal(isPackAvailable(pack), true);
    for (const value of [0, .5, .999999]) assert.equal(getPlayer(draw(pack, () => value)).tier, pack.id);
  }
  const no7 = defaultPacks.find(p => p.id === 'origin')!, pool = players.filter(p => p.tier === 'origin');
  assert.equal(no7.name, 'NO.7 (ALL)');
  assert.equal(no7.range, '116–120');
  pool.forEach(player => {
    const card = draw(no7, rngFor(no7, player.id));
    assert.equal(card.playerId, player.id);
    assert.equal(card.level, 1);
    assert.ok(player.cardFace?.includes('/assets/no7-'));
    assert.ok(player.wage && player.wage >= 28 && player.wage <= 32);
  });
  const before = initialSave(), snapshot = structuredClone(before);
  const result = openPacks(before, no7, 10, () => .999999);
  assert.equal(result.cards.length, 10);
  assert.ok(result.cards.every(card => getPlayer(card).tier === 'origin'));
  assert.equal(result.state.unopened?.origin, 5);
  assert.equal(validateSave(JSON.parse(JSON.stringify(result.state))), true);
  assert.deepEqual(before, snapshot);
});


test('Danh sách quà Bi Lắc: trọng số theo nhóm giá làm cầu thủ nhóm 2 và 3 hiếm hơn', () => {
  assert.deepEqual(PACK_ODDS.prizeGroupWeights, [1, .5, .25]);
  const share = (pack: (typeof packs)[number]) => {
    const out = [0, 0, 0];
    for (const row of packOdds(pack).pool) out[priceGroupOf(row.player) - 1] += row.chance;
    return out;
  };
  const prize = packs.find(p => p.id === 'event-7-109')!;
  assert.ok(isBilacPrizePack(prize));
  // So với cùng gói khi bỏ trọng số nhóm (chia lại cho trọng số nhóm rồi chuẩn hoá).
  const a = share(prize), raw = [0, 0, 0];
  for (const row of packOdds(prize).pool) { const g = priceGroupOf(row.player) - 1; raw[g] += row.chance / PACK_ODDS.prizeGroupWeights[g]; }
  const sum = raw.reduce((s, x) => s + x, 0), b = raw.map(x => x / sum);
  assert.ok(a[0] > b[0], 'nhóm 1 tăng');
  assert.ok(a[1] < b[1] && a[2] < b[2], 'nhóm 2 và 3 giảm');
});

test('Tỷ lệ gói: OVR cao hơn sàn và giá +1 đắt hơn thì hiếm hơn; gói (ALL) chỉ ra +1, gói ghi khoảng cấp mỗi cấp hiếm hơn ~5 lần', () => {
  const prices: Record<string, (number | null)[]> = priceData.players;
  // Phiếu giảm thuế (không có cầu thủ) và gói chỉ định để trống số (mọi cầu thủ cùng tỷ lệ) kiểm riêng ở tests/custom-packs.test.ts.
  for (const pack of packs.filter(isPackAvailable).filter(p => !p.voucher && !p.uniform)) {
    const { pool, levels } = packOdds(pack);
    assert.ok(Math.abs(pool.reduce((sum, row) => sum + row.chance, 0) - 1) < 1e-9, pack.name);
    assert.ok(pool.every(row => row.chance > 0), `${pack.name}: mọi cầu thủ đều có thể ra`);
    // Đúng công thức: trọng số = ovrDecay^(OVR +1 − OVR sàn) ÷ max(1, giá +1 ÷ giá rẻ nhất)^priceAlpha, chuẩn hoá về tổng 1.
    // Gói quà BXH +8 (p8-*): so OVR theo cấp thật lúc nhận (EL +1, mùa khác +8), không phạt OVR (rankPrizeOvrDecay).
    const rank = isRankPrizePack(pack), lvOf = (player: typeof pool[number]['player']) => rank ? fixedLevel(pack, player) ?? (pack.levels ?? PACK_LEVELS)[1] : 1;
    const rows = pool.map(({ player }) => ({ value: ovr({ playerId: player.id, level: lvOf(player) }), price: prices[String(player.id)]?.[0] ?? 0 }));
    const floor = Math.min(...rows.map(r => r.value)), cheapest = Math.min(...rows.map(r => r.price).filter(p => p > 0));
    // Gói sự kiện / quà (eventOnly) phạt giá nặng hơn gói Shop; gói mốc (blm-*, ms-*, tcm-* Tuyển chọn siêu sao, tdm-* Thăng cấp đỉnh cao) nhẹ hơn, gói trong Danh sách quà Bi Lắc nặng nhất.
    const alpha = priceAlphaOf(pack);
    assert.equal(alpha, !pack.eventOnly ? PACK_ODDS.priceAlpha : rank ? PACK_ODDS.rankPrizePriceAlpha : /^goat-/.test(pack.id) ? PACK_ODDS.goatPriceAlpha : /^(vqm|ctpm|dcssm)-/.test(pack.id) ? PACK_ODDS.vqtgMilestonePriceAlpha : /^(blm|ms|tcm|tdm)-/.test(pack.id) ? PACK_ODDS.milestonePriceAlpha : isBilacPrizePack(pack) ? PACK_ODDS.prizePriceAlpha : PACK_ODDS.eventPriceAlpha, pack.id);
    // Gói trong Danh sách quà Bi Lắc nhân thêm trọng số theo nhóm giá (nhóm 1 ×1, nhóm 2 ×0,5, nhóm 3 ×0,25).
    // Gói quà Đập 8 (p8-*) nhân thêm hệ số theo mùa (rankPrizeTierWeights, TKL ×0,08).
    const group = (i: number) => (isBilacPrizePack(pack) ? PACK_ODDS.prizeGroupWeights[priceGroupOf(pool[i].player) - 1] : 1) * (rank ? PACK_ODDS.rankPrizeTierWeights[pool[i].player.tier] ?? 1 : 1);
    const weights = rows.map((r, i) => (rank ? PACK_ODDS.rankPrizeOvrDecay : /^goat-/.test(pack.id) ? PACK_ODDS.goatOvrDecay : /^(vqm|ctpm|dcssm)-/.test(pack.id) ? PACK_ODDS.vqtgMilestoneOvrDecay : PACK_ODDS.ovrDecay) ** (r.value - floor) / Math.max(1, r.price > 0 ? r.price / cheapest : 1) ** alpha * group(i));
    const total = weights.reduce((sum, w) => sum + w, 0);
    // Trần mỗi cầu thủ (capShares, kiểm riêng bên dưới). Gói gốc chia tỷ lệ theo weights chỉ có một mùa nên trần tính trên cả nhóm.
    const capped = capShares(weights.map(weight => ({ weight })));
    pool.forEach((row, i) => assert.ok(Math.abs(row.chance - capped[i].weight / total) < 1e-9, `${pack.name} · ${row.player.name}`));
    if (!pack.levels) assert.deepEqual(levels, [{ level: 1, chance: 1 }], `${pack.name}: gói (ALL) chỉ ra +1`);
  }
  assert.deepEqual(PACK_LEVELS, [1, 1]);
  const ip = defaultPacks.find(p => p.id === 'prime')!, first = packOdds(ip).pool[0].player.id;
  assert.equal(draw(ip, rngFor(ip, first, .999999)).level, 1);
  // Gói ghi khoảng cấp +1~+5: mỗi cấp hiếm hơn cấp trước levelDecay lần.
  const ranged: typeof ip = { ...ip, levels: [1, 5] }, { levels } = packOdds(ranged);
  assert.deepEqual(levels.map(l => l.level), [1, 2, 3, 4, 5]);
  assert.ok(Math.abs(levels.reduce((sum, l) => sum + l.chance, 0) - 1) < 1e-12);
  levels.slice(1).forEach((l, i) => assert.ok(Math.abs(l.chance / levels[i].chance - PACK_ODDS.levelDecay) < 1e-12));
  // Gói mốc (blm-*, ms-*) rút cấp theo milestoneLevelDecay.
  const ms = packOdds({ ...ranged, id: 'blm-test', eventOnly: true }).levels;
  ms.slice(1).forEach((l, i) => assert.ok(Math.abs(l.chance / ms[i].chance - PACK_ODDS.milestoneLevelDecay) < 1e-12));
  // Gói trong Danh sách quà Bi Lắc rút cấp theo prizeLevelDecay.
  const prize = packOdds({ ...ranged, id: 'bl-test', eventOnly: true }).levels;
  prize.slice(1).forEach((l, i) => assert.ok(Math.abs(l.chance / prize[i].chance - PACK_ODDS.prizeLevelDecay) < 1e-12));
  assert.equal(draw(ranged, rngFor(ranged, first, 0)).level, 1);
  assert.equal(draw(ranged, rngFor(ranged, first, levels[0].chance + 1e-9)).level, 2);
  assert.equal(draw(ranged, rngFor(ranged, first, .999999)).level, 5);
  // 20.000 lượt mở (rng có hạt giống) khớp bảng tỷ lệ công bố.
  const rng = seeded(7), counts = new Map<number, number>(), levelCounts = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 20000; i++) { const card = draw(ranged, rng); counts.set(card.playerId, (counts.get(card.playerId) ?? 0) + 1); levelCounts[card.level]++; }
  for (const { player, chance } of packOdds(ip).pool.filter(row => row.chance > .05)) assert.ok(Math.abs((counts.get(player.id) ?? 0) / 20000 - chance) < .015, player.name);
  levels.forEach(({ level, chance }) => assert.ok(Math.abs(levelCounts[level] / 20000 - chance) < .015, `+${level}`));
});

test('Gói 26TS (ALL) +5: cùng cầu thủ và tỷ lệ với 26TS, luôn ra thẻ +5; đã gỡ khỏi Shop nên không mua được', () => {
  // Định nghĩa gốc vẫn còn (trang quản trị khôi phục được), nhưng người dùng đã xoá gói khỏi src/packs.json nên Shop không bán.
  const ts = defaultPacks.find(p => p.id === 'stellar')!, ts5 = defaultPacks.find(p => p.id === 'stellar5')!;
  assert.equal(ts5.name, '26TOTS (ALL) +5');
  assert.equal(packLevel(ts5), 5);
  assert.equal(packLevel(ts), 1);
  assert.deepEqual(packOdds(ts5).pool, packOdds(ts).pool);
  assert.deepEqual(packOdds(ts5).levels, [{ level: 5, chance: 1 }]);
  const pool = players.filter(p => p.tier === 'stellar'), at5 = pool.map(p => ovr({ playerId: p.id, level: 5 }));
  assert.equal(ts5.range, `${Math.min(...at5)}–${Math.max(...at5)}`);
  const opened = openPacks({ ...initialSave(), unopened: { ...initialSave().unopened, stellar5: 15 } }, ts5, 15, seeded(3));
  assert.ok(opened.cards.every(card => card.level === 5 && getPlayer(card).tier === 'stellar'));
  assert.equal(opened.state.unopened?.stellar5, 0);
  assert.equal(validateSave(JSON.parse(JSON.stringify(opened.state))), true);
  assert.equal(packs.some(p => p.id === 'stellar5'), false);
  assert.throws(() => buyPacks(initialSave(), ts5, 2), /chưa có trong shop/);
});

// 2027-01-02: fac-5475-card.webp từng rỗng 0 byte mà không test nào bắt được.
test('Mọi ảnh mặt thẻ đều có file và không rỗng', () => {
  const bad = players.filter(p => p.cardFace).filter(p => {
    const file = new URL(`../public${p.cardFace}`, import.meta.url);
    return !existsSync(file) || statSync(file).size < 1000;
  }).map(p => `${p.id} ${p.name}`);
  assert.deepEqual(bad, []);
});

test('43 thẻ 26TS bổ sung mở được, lưu lại được và có đủ mặt thẻ/logo CLB', () => {
  const pack = defaultPacks.find(p => p.id === 'stellar')!;
  const pool = players.filter(p => p.tier === 'stellar');
  const added = pool.filter(p => p.id >= 262 && p.id <= 304);
  assert.equal(added.length, 43);
  assert.equal(new Set(players.map(p => p.id)).size, players.length);
  assert.equal(pack.range, `${Math.min(...pool.map(p => p.ovr))}–${Math.max(...pool.map(p => p.ovr))}`);
  const cards = added.map(player => {
    const card = draw(pack, rngFor(pack, player.id));
    assert.equal(card.playerId, player.id);
    assert.equal(baseOvr(card), player.ovr);
    assert.equal(baseOvr({ ...card, level: 2 }), player.ovr + 1);
    for (const asset of [player.cardFace, getTeamLogo(player)]) {
      assert.ok(asset?.startsWith('/assets/'));
      assert.ok(existsSync(new URL(`../public${asset}`, import.meta.url)), asset);
    }
    return card;
  });
  assert.equal(validateSave(JSON.parse(JSON.stringify({ ...initialSave(), cards }))), true);
});

test('Bản lưu cũ bỏ thẻ Khởi nguyên và giữ thẻ khác, BP, lịch sử, kho gói', () => {
  const kept = { ...makeCard(11), level: 7 };
  const saved = { ...initialSave(), balance: 123456, opened: 42, upgrades: 8, cards: [kept, ...Array.from({ length: 10 }, (_, i) => makeCard(21 + i))], history: [{ id: 'old', type: 'gift' as const, time: 1, title: 'Quà', detail: 'BP' }] };
  const before = structuredClone(saved);
  assert.equal(validateSave(saved), true);
  assert.deepEqual(saved, { ...before, cards: [kept] });
  assert.equal(validateSave(saved), true);
  assert.equal(validateSave({ ...saved, cards: [makeCard(9999)] }), false);
});
test('Mở 10 miễn phí, thêm đủ thẻ riêng biệt và không sửa trạng thái cũ', () => {
  const before = initialSave(); const result = openPacks(before, firstPack, 10, () => .99);
  assert.equal(result.state.balance, before.balance);
  assert.equal(result.state.cards.length, before.cards.length + 10);
  assert.equal(result.state.opened, 10); assert.equal(result.state.history.length, 1);
  assert.equal(new Set(result.cards.map(c => c.uid)).size, 10);
  assert.ok(result.cards.every(c => getPlayer(c).tier === 'eternal'));
  assert.throws(() => openPacks(result.state, firstPack, result.state.unopened![firstPack.id] + 1), /Chỉ còn/);
  assert.throws(() => openPacks(before, (packs.find(p => p.id === 'origin') ?? defaultPacks.find(p => p.id === 'origin')!), -1));
});
// Phôi rất mạnh (OVR cao nhất ở +13): 5 viên luôn đủ 5 vạch ở mọi cấp.
const strongMaterial = () => {
  const best = players.reduce((a, b) => ovr({ playerId: b.id, level: 13 }) > ovr({ playerId: a.id, level: 13 }) ? b : a);
  return { ...makeCard(best.id), level: 13 };
};
test('Tỷ lệ theo bảng, ranh giới thành công/thất bại ở đủ năng lượng cho cả 15 bước', () => {
  const rates = [100, 90, 70, 60, 30, 20, 10, 7, 6, 5, 4, 3, 2, 1.5, 1];
  const gains = [1, 1, 2, 2, 2, 3, 4, 2, 2, 2, 3, 3, 2, 2, 2];
  for (let level = 1; level < MAX_LEVEL; level++) {
    const target = { ...makeCard(11), level };
    const materials = Array.from({ length: 5 }, strongMaterial);
    const state = { ...initialSave(), cards: [target, ...materials] };
    const info = upgradeInfo(target, materials);
    assert.equal(info.energy, 100);
    assert.equal(info.chance, rates[level - 1], `+${level} → +${level + 1}`);
    const success = upgrade(state, target.uid, materials.map(c => c.uid), () => rates[level - 1] / 100 - 1e-9);
    assert.equal(success.success, true);
    assert.equal(ovr(success.result) - ovr(target), gains[level - 1]);
    assert.equal(success.state.cards.length, 1);
    assert.doesNotMatch(success.state.history[0].detail, /Tỷ lệ|%/);
    if (rates[level - 1] < 100) {
      const failure = upgrade(state, target.uid, materials.map(c => c.uid), () => rates[level - 1] / 100);
      assert.equal(failure.success, false);
      assert.ok(failure.result.level <= Math.max(1, level - 1));
      assert.equal(failure.state.cards.length, 1);
    }
    assert.equal(state.cards[0].level, level);
  }
  assert.equal(UPGRADE_LEVELS.length, 16);
});

test('OVR cộng dồn đúng đến cấp +16 (+14 … +16 mỗi cấp +2); giữ cấp thẻ trong bản lưu hiện có', () => {
  const bonuses = [0, 1, 2, 4, 6, 8, 11, 15, 17, 19, 21, 24, 27, 29, 31, 33];
  const original = makeCard(1);
  for (let level = 1; level <= MAX_LEVEL; level++) assert.equal(ovr({ ...original, level }), getPlayer(original).ovr + bonuses[level - 1]);
  const saved = JSON.parse(JSON.stringify({ ...initialSave(), cards: [{ ...original, level: 13 }] }));
  assert.ok(validateSave(saved));
  assert.equal(saved.cards[0].level, 13);
  assert.equal(ovr(saved.cards[0]), getPlayer(original).ovr + 27);
});

test('Tỷ lệ tăng theo năng lượng nguyên liệu; +1 lên +2 đủ năng lượng luôn thành công', () => {
  const target = makeCard(11), equal = makeCard(11);
  assert.equal(upgradeInfo(target, Array.from({ length: 5 }, () => equal)).chance, 100);
  const high = { ...target, level: 7 };
  // Phôi cùng cầu thủ ở +6 thấp hơn thẻ chính +7 ba OVR: chưa đủ 5 vạch, tỷ lệ = tối đa × vạch / 5.
  const weak = upgradeInfo(high, Array.from({ length: 5 }, () => ({ ...equal, level: 6 })));
  assert.ok(weak.energy < 100);
  assert.equal(weak.chance, Math.round(10 * weak.energy) / 100);
  assert.equal(upgradeInfo(high, Array.from({ length: 5 }, strongMaterial)).chance, 10);
  const materials = Array.from({ length: 5 }, () => makeCard(11));
  const result = upgrade({ ...initialSave(), cards: [target, ...materials] }, target.uid, materials.map(c => c.uid), () => .999999999);
  assert.equal(result.success, true);
});

test('Vạch phôi theo chênh OVR hiện tại: bằng nhau 1 vạch, cao hơn 15 đủ 5 vạch; thấp hơn tra bảng giảm dần', () => {
  assert.equal(materialGauge(130, 130), 1);
  assert.equal(materialGauge(130, 131), 1.15);
  assert.equal(materialGauge(130, 134), 1.6);
  assert.equal(materialGauge(130, 140), 2.5);
  assert.equal(materialGauge(130, 144), 4.5);
  assert.equal(materialGauge(130, 145), 5, 'Phôi cao hơn 15 OVR nạp đủ 5 vạch');
  assert.equal(materialGauge(130, 150), 5, 'Tối đa 5 vạch mỗi phôi');
  assert.deepEqual([129, 128, 127, 126, 125, 124, 123, 122, 121, 120, 110].map(rating => materialGauge(130, rating)), [.7, .45, .43, .41, .2, .02, .015, .01, .005, 0, 0]);
  for (let rating = 120; rating < 130; rating++) assert.ok(materialGauge(130, rating + 1) > materialGauge(130, rating), `Phôi càng thấp càng giảm tiếp: OVR ${rating}`);
  assert.equal(materialGauge(130.5, 128), .44, 'Chênh lẻ thì nội suy giữa hai mốc');
  for (let rating = 110; rating < 145; rating++) assert.ok(materialGauge(130, rating + 1) >= materialGauge(130, rating), `OVR ${rating}`);
});

test('Phôi 120 nạp đầy 5 vạch cho thẻ 105 như ảnh tham chiếu', () => {
  // Ở +5 dùng cặp 106 / 121 (cùng chênh 15 OVR): sau SEASON_OVR_BOOST không còn thẻ nào OVR 105 ở +5.
  for (const [rating, level] of [[105, 1], [106, 5]]) {
    const target = cardWith(rating, level), material = cardWith(rating + 15);
    const info = upgradeInfo(target, [material]);
    assert.equal(info.energy, 100, `Thẻ ${rating} +${level}: năng lượng đầy`);
    assert.equal(info.bars, 5);
    assert.equal(info.chance, UPGRADE_LEVELS[level].chance);
    assert.equal(upgradeInfo(target, [material, cardWith(rating + 15)]).energy, 100);
  }
  assert.ok(upgradeInfo(cardWith(106, 5), [cardWith(120)]).energy < 100);
});

test('Năng lượng: mỗi phôi = số vạch × 20% (làm tròn 0,1%), cộng dồn tối đa 5 vạch', () => {
  const t4 = cardWith(129, 4), same = { ...makeCard(t4.playerId), level: 4 }, above = cardWith(130, 4), lower = cardWith(128, 4);
  assert.equal(upgradeInfo(t4, [same]).energy, 20);
  assert.equal(upgradeInfo(t4, [above]).energy, 23);
  assert.equal(upgradeInfo(t4, [lower]).energy, 14);
  assert.equal(upgradeInfo(t4, [lower, lower, lower]).energy, 42, 'Cộng đúng phần 0,1% hiển thị ở từng phôi');
  assert.equal(upgradeInfo(t4, [same, same, same, above, above]).energy, 100);
  assert.equal(upgradeInfo(t4, [same, same, same, above, above]).chance, 60);
  // Không phụ thuộc trùng cầu thủ; phôi cao OVR hơn nạp nhiều hơn.
  const target = cardWith(125), other = cardWith(125, 1, [target.playerId]);
  assert.equal(upgradeInfo(target, [other]).energy, upgradeInfo(target, [makeCard(target.playerId)]).energy);
  assert.ok(upgradeInfo(t4, [cardWith(127)]).energy < upgradeInfo(t4, [lower]).energy && upgradeInfo(t4, [lower]).energy < upgradeInfo(t4, [same]).energy);
  assert.equal(upgradeInfo(target, []).chance, 0);
});

test('Đập +11 lên +12 (thẻ OVR 124): phôi OVR 120–122 ≈ 2,15 vạch; 5 phôi +9 OVR 125–126 luôn đủ 5/5 vạch; tỷ lệ = tối đa × vạch / 5', () => {
  const target = cardWith(124, 11), skip = [target.playerId];
  const low = [122, 122, 121, 120, 120].map(rating => cardWith(rating, 1, skip));
  const lowInfo = upgradeInfo(target, low);
  assert.ok(lowInfo.bars >= 2.1 && lowInfo.bars <= 2.2, `Case 1: ${lowInfo.bars} vạch`);
  assert.equal(lowInfo.chance, Math.round(UPGRADE_LEVELS[11].chance * lowInfo.energy) / 100);
  const high = [125, 125, 125, 126, 126].map(rating => cardWith(rating, 9, skip));
  const raw = high.reduce((sum, card) => sum + materialGauge(ovr(target), ovr(card)), 0);
  assert.ok(raw >= 5, `Tổng trước khi chặn ${raw} vạch`);
  const highInfo = upgradeInfo(target, high);
  assert.equal(highInfo.bars, 5);
  assert.equal(highInfo.energy, 100, 'Thanh xanh đầy 100%, không hụt ô thứ 5');
  assert.equal(highInfo.chance, UPGRADE_LEVELS[11].chance);
  // Phôi tính theo OVR hiện tại (đã cộng cấp), không phạt cấp cao: +9 OVR 125 nạp đúng bằng +1 OVR 125.
  assert.equal(upgradeInfo(target, [cardWith(125, 9, skip)]).energy, upgradeInfo(target, [cardWith(125, 1, skip)]).energy);
});

test('Mọi cấp từ +1 lên +2 đến +12 lên +13: 5 phôi có OVR ≥ thẻ chính luôn đủ 5 vạch', () => {
  for (let level = 1; level < MAX_LEVEL; level++) {
    const target = { ...makeCard(11), level };
    const equal = Array.from({ length: 5 }, () => ({ ...makeCard(11), level }));
    assert.equal(upgradeInfo(target, equal).energy, 100, `+${level} → +${level + 1}`);
    assert.equal(upgradeInfo(target, equal).chance, UPGRADE_LEVELS[level].chance);
  }
});
test('Thành công tăng +1; thất bại rớt cấp, cả hai tiêu hao nguyên liệu và phí', () => {
  const target = { ...makeCard(33), level: 2 };
  const materialCards = Array.from({ length: 5 }, () => ({ ...makeCard(33), level: 2 }));
  const before = { ...initialSave(), cards: [target, ...materialCards] };
  const materials = materialCards.map(c => c.uid);
  for (const success of [true, false]) {
    const result = upgrade(before, target.uid, materials, () => success ? 0 : .999999);
    assert.equal(result.success, success); assert.equal(result.result.level, success ? 3 : 1);
    assert.equal(result.state.cards.length, before.cards.length - 5);
    assert.equal(result.state.balance, before.balance);
    assert.equal(result.state.history[0].success, success);
    assert.equal(before.cards[0].level, 2);
  }
});
test('Thất bại rớt cấp theo bảng trọng số của từng cấp, không rớt quá +8, thấp nhất +1', () => {
  for (let level = 1; level < MAX_LEVEL; level++) {
    const target = { ...makeCard(33), level };
    const material = makeCard(34);
    const state = { ...initialSave(), cards: [target, material] };
    const snapshot = structuredClone(state);
    const weights = BRIDGE_CONFIG.dropWeights[level], total = weights.reduce((sum, [, weight]) => sum + weight, 0);
    assert.equal(total, 100);
    assert.ok(Math.max(...weights.map(([drop]) => drop)) <= Math.min(8, Math.max(1, level - 1)));
    let below = 0;
    for (const [expected, weight] of weights) {
      const rolls = [.999999, (below + weight / 2) / total]; below += weight;
      const result = upgrade(state, target.uid, [material.uid], () => rolls.shift()!);
      assert.equal(result.success, false);
      assert.equal(result.result.level, expected);
      assert.equal(result.droppedLevel, expected);
      assert.equal(result.restoredLevel, null);
      assert.equal(result.result.uid, target.uid);
      assert.equal(result.state.cards.length, 1);
      assert.equal(result.state.balance, state.balance);
      assert.equal(result.state.upgrades, state.upgrades + 1);
      assert.ok(validateSave(result.state));
    }
    assert.deepEqual(state, snapshot);
  }
});

test('Khôi phục (từ +2): trúng thì thẻ không rớt dưới mức giữ; chỉ roll một lần khi thất bại và có cơ hội', () => {
  const target = { ...makeCard(33), level: 8 }, material = makeCard(34);
  const state = { ...initialSave(), cards: [target, material] };
  const run = (card: typeof target, restore: { chance: number; floor: number }, ...values: number[]) => {
    let calls = 0;
    const result = upgrade({ ...state, cards: [card, material] }, card.uid, [material.uid], () => { calls++; if (!values.length) throw new Error('Hết RNG'); return values.shift()!; }, false, { restore });
    return { result, calls };
  };
  const kept = run(target, { chance: 50, floor: 8 }, .999999, 0, .3);
  assert.equal(kept.result.droppedLevel, 1); assert.equal(kept.result.restoredLevel, 8); assert.equal(kept.result.result.level, 8); assert.equal(kept.calls, 3);
  assert.ok(kept.result.state.history[0].detail.includes('+8 → +1 → +8 · Khôi phục cấp thẻ'));
  assert.ok(validateSave(JSON.parse(JSON.stringify(kept.result.state))));
  const floor = run(target, { chance: 50, floor: 5 }, .999999, 0, .3);
  assert.equal(floor.result.restoredLevel, 5); assert.equal(floor.result.result.level, 5);
  // Rớt về +6 cao hơn mức giữ +5: coi như rớt thường.
  const above = run(target, { chance: 50, floor: 5 }, .999999, .999, .3);
  assert.equal(above.result.droppedLevel, 6); assert.equal(above.result.restoredLevel, null); assert.equal(above.result.result.level, 6);
  const missed = run(target, { chance: 50, floor: 8 }, .999999, 0, .5);
  assert.equal(missed.result.restoredLevel, null); assert.equal(missed.result.result.level, 1); assert.equal(missed.calls, 3);
  assert.equal(run(target, { chance: 100, floor: 8 }, .999999, 0, .999999).result.result.level, 8, '100% vẫn roll một số');
  assert.equal(run(target, { chance: 0, floor: 8 }, .999999, 0).calls, 2, 'Không có cơ hội khôi phục: chỉ roll thành công + mức rớt');
  // Phôi ngang cấp: phôi +1 ở trên kém hơn 10 OVR nên tỷ lệ là 0%, không thể thành công.
  const near = { ...material, level: 8 }; let rolls = 0;
  const won = upgrade({ ...state, cards: [target, near] }, target.uid, [near.uid], () => { rolls++; return 0; }, false, { restore: { chance: 50, floor: 8 } });
  assert.equal(won.success, true); assert.equal(rolls, 1, 'Thành công không roll khôi phục');
  assert.equal(run(target, { chance: 100, floor: 8 }, 0, 0, 0).result.success, false, 'Phôi kém từ 10 OVR: tỷ lệ 0% nên roll nào cũng thất bại');
  const low = run({ ...target, level: 1 }, { chance: 50, floor: 1 }, .999999, 0);
  assert.equal(low.calls, 2, '+1 bỏ qua khôi phục (khôi phục từ +2, 2026-11-28)'); assert.equal(low.result.result.level, 1);
  for (const bad of [{ chance: 101, floor: 8 }, { chance: 50, floor: 9 }, { chance: 50, floor: 0 }, { chance: NaN, floor: 8 }])
    assert.throws(() => upgrade(state, target.uid, [material.uid], () => 0, false, { restore: bad }), /khôi phục/);
});

test('Nâng cấp thành công không rớt hoặc phục hồi và chỉ tăng đúng một cấp', () => {
  const target = { ...makeCard(33), level: 8 };
  const material = { ...makeCard(33), level: 12 };
  let calls = 0;
  const result = upgrade({ ...initialSave(), cards: [target, material] }, target.uid, [material.uid], () => { calls++; return 0; });
  assert.equal(result.success, true);
  assert.equal(result.result.level, 9);
  assert.equal(result.droppedLevel, null);
  assert.equal(result.restoredLevel, null);
  assert.equal(calls, 1);
});

test('Chặn nguyên liệu trùng, thẻ chính, thiếu tiền, thẻ không tồn tại và cấp tối đa', () => {
  const s = initialSave(); const target = s.cards[0]; const m = s.cards[1];
  assert.throws(() => upgrade(s, target.uid, [m.uid, m.uid]));
  assert.throws(() => upgrade(s, target.uid, [target.uid]));
  assert.throws(() => upgrade(s, target.uid, []));
  assert.throws(() => upgrade(s, target.uid, ['khong-ton-tai']));
  // Nâng cấp không tốn phí: 0 BP vẫn đập được, BP giữ nguyên, nguyên liệu vẫn mất, lịch sử không ghi BP.
  const noBp = upgrade({ ...s, balance: 0 }, target.uid, [m.uid]);
  assert.equal(noBp.state.balance, 0);
  assert.equal(noBp.state.cards.some(c => c.uid === m.uid), false);
  assert.doesNotMatch(noBp.state.history[0].detail, /BP/);
  assert.throws(() => upgrade({ ...s, cards: [{ ...target, level: MAX_LEVEL }, m] }, target.uid, [m.uid]));
});
test('Điểm danh chỉ một lần/ngày theo UTC+7', () => {
  assert.equal(dayKey(new Date('2026-10-20T16:59:59Z')), '2026-10-20');
  assert.equal(dayKey(new Date('2026-10-20T17:00:00Z')), '2026-10-21');
  const before = initialSave(); const after = claimDaily(before);
  assert.equal(after.balance, before.balance);
  assert.equal(after.fc, (before.fc ?? 0) + 500);
  assert.ok(validateSave(JSON.parse(JSON.stringify(after))));
  assert.throws(() => claimDaily(after));
});
test('Bản lưu hợp lệ; dữ liệu hỏng bị từ chối', () => {
  const s = initialSave(); assert.equal(validateSave(JSON.parse(JSON.stringify(s))), true);
  assert.equal(validateSave({ ...s, cards: [...s.cards, s.cards[0]] }), false);
  assert.equal(validateSave({ ...s, balance: -1 }), false);
  assert.equal(validateSave({ ...s, cards: [{ ...s.cards[0], playerId: 99999 }] }), false);
  assert.equal(validateSave({ ...s, history: [{}] }), false);
  assert.equal(validateSave(null), false);
});

test('Chế độ thử mở gói/nâng cấp với 0 BP và không thay đổi số dư gốc', () => {
  const before = { ...initialSave(), balance: 0 };
  const opened = openPacks(before, firstPack, 10, () => .99);
  assert.equal(opened.state.balance, 0);
  assert.equal(opened.cards.length, 10);
  assert.doesNotMatch(opened.state.history[0].detail, /BP/);
  assert.throws(() => openPacks(before, firstPack, -1, () => 0));
  for (const outcome of [0, .99999]) {
    const result = upgrade(before, before.cards[0].uid, [before.cards[1].uid], () => outcome, true);
    assert.equal(result.state.balance, 0);
    assert.equal(result.state.cards.length, before.cards.length - 1);
    assert.match(result.state.history[0].detail, /Không trừ BP/);
  }
});

test('Mốc mở thẻ có nhịp chuẩn 9–12 giây, nhanh 3–5 giây (gồm nhịp ánh sáng trắng); cờ/vị trí/logo dài bằng nhau rồi vào thẻ ngay', async () => {
  const { OPENING_CUES, openingPhase, OPENING_RESULT } = await import('../src/cinema/timeline.ts');
  assert.ok(OPENING_CUES.standard.at(-1)! >= 8500 && OPENING_CUES.standard.at(-1)! <= 12000);
  assert.ok(OPENING_CUES.quick.at(-1)! >= 3000 && OPENING_CUES.quick.at(-1)! <= 5000);
  assert.equal(OPENING_CUES.standard[4] - OPENING_CUES.standard[3], 2083, 'Mỗi mục hiện khoảng 1,67 giây rồi nghỉ 0,42 giây');
  for (const cues of [OPENING_CUES.standard, OPENING_CUES.quick]) {
    const [flag, position, team] = [cues[3] - cues[2], cues[4] - cues[3], cues[5] - cues[4]];
    assert.equal(flag, position); assert.equal(position, team);
    assert.ok(cues[8] - cues[5] <= 150, 'Hết logo là vào thẻ, không chờ');
  }
  assert.equal(openingPhase(0, false), 0);
  assert.equal(openingPhase(4000, false), 3);
  assert.equal(openingPhase(12000, false), OPENING_RESULT);
  assert.equal(openingPhase(5000, true), OPENING_RESULT);
});


test('Mở mọi số lượng 1–10 nhận đúng số thẻ và không trừ BP', () => {
  for (let count = 1; count <= 10; count++) {
    const before = initialSave();
    const result = openPacks(before, firstPack, count, () => .99);
    assert.equal(result.cards.length, count);
    assert.equal(result.state.cards.length, before.cards.length + count);
    assert.equal(result.state.opened, count);
    assert.equal(result.state.balance, before.balance);
    assert.equal(new Set(result.cards.map(c => c.uid)).size, count);
    assert.equal(before.cards.length, 2);
  }
  for (const count of [0, -1, 151, 2.5, NaN, Infinity]) {
    assert.throws(() => openPacks(initialSave(), firstPack, count, () => 0));
  }
});


test('Mở lựa chọn trong kho gộp mọi loại gói và giới hạn tổng MAX_INVENTORY_OPEN (500) thẻ', () => {
  const MAX = MAX_INVENTORY_OPEN;
  assert.equal(MAX, 500);
  const before = initialSave();
  // Mở hết 10 loại gói đầu (10 × 15 = 150 thẻ, dưới trần); danh sách gói đổi theo trang quản trị nên không ghim gói cụ thể.
  const openable = packs.filter(p => isPackAvailable(p) && !p.choose), builtIn = openable.slice(0, 10);
  const all = openSelectedPacks(before, builtIn, () => .99);
  assert.equal(all.cards.length, 15 * builtIn.length);
  assert.equal(all.state.cards.length, before.cards.length + 15 * builtIn.length);
  assert.ok(builtIn.every(pack => all.state.unopened?.[pack.id] === 0));
  assert.ok(all.cards.every(card => builtIn.some(pack => pack.seasons?.includes(getPlayer(card).tier))));
  assert.equal(before.opened, 0);
  assert.ok(openable.every(pack => before.unopened?.[pack.id] === 15));

  const stocked = { ...before, balance: 1_000_000_000_000_000, unopened: Object.fromEntries(packs.map(pack => [pack.id, 80])) };
  const capped = openSelectedPacks(stocked, packs);
  assert.equal(capped.cards.length, MAX);
  assert.equal(new Set(capped.cards.map(card => card.uid)).size, MAX);
  // Lấy lần lượt từng loại gói (80 gói / loại) tới khi đủ trần.
  const full = Math.floor(MAX / 80), rest = MAX % 80;
  assert.deepEqual(openable.map(pack => capped.state.unopened?.[pack.id]), [...Array(full).fill(0), 80 - rest, ...Array(openable.length - full - 1).fill(80)]);
  assert.equal(capped.state.balance, stocked.balance);
  assert.equal(capped.state.opened, MAX);
  assert.ok(validateSave(capped.state));
  assert.deepEqual(openable.map(pack => stocked.unopened[pack.id]), Array(openable.length).fill(80));

  const single = openSelectedPacks({ ...stocked, unopened: { [firstPack.id]: MAX + 1 } }, [firstPack, firstPack], () => 0);
  assert.equal(single.cards.length, MAX);
  assert.equal(single.state.unopened?.[firstPack.id], 1);
  const duplicate = openSelectedPacks(before, [firstPack, firstPack], () => 0);
  assert.equal(duplicate.cards.length, 15);
  assert.throws(() => openSelectedPacks(before, []));
  assert.throws(() => openSelectedPacks(all.state, builtIn, () => 0));
  // Mở gói miễn phí: không có BP vẫn mở được, BP không đổi và bản lưu gốc không bị sửa.
  const noBp = { ...stocked, balance: 0 };
  const openedFree = openSelectedPacks(noBp, packs);
  assert.equal(openedFree.cards.length, MAX);
  assert.equal(openedFree.state.balance, 0);
  assert.equal(noBp.opened, 0);
  assert.deepEqual(openable.map(pack => noBp.unopened[pack.id]), Array(openable.length).fill(80));
});

test('Kho gói trừ đúng lượng đã mở, chặn mở quá số còn lại và giữ bản cũ', () => {
  const start = initialSave();
  const first = openPacks(start, firstPack, 10, () => 0);
  assert.equal(first.state.unopened?.[firstPack.id], 5);
  assert.equal(start.unopened?.[firstPack.id], 15);
  assert.throws(() => openPacks(first.state, firstPack, 6, () => 0));
  const last = openPacks(first.state, firstPack, 5, () => 0);
  assert.equal(last.state.unopened?.[firstPack.id], 0);
  assert.equal(last.state.cards.length, start.cards.length + 15);
  assert.equal(last.state.unopened?.origin, 15);
  assert.throws(() => openPacks(last.state, firstPack, 1, () => 0));
  // Bản lưu chưa có kho (unopened) coi như kho trống.
  const legacy = { ...start }; delete legacy.unopened;
  assert.ok(validateSave(legacy));
  assert.equal(getPackStock(legacy, firstPack), 0);
  assert.throws(() => openPacks(legacy, firstPack, 1, () => 0));
  assert.equal(validateSave({ ...start, unopened: { eternal: -1, stellar: 15, origin: 15 } }), false);
});


test('Camera chạy liên tục qua các mốc hé lộ và dừng êm tại sân khấu', async () => {
  const timeline = await import('../src/cinema/timeline.ts');
  assert.equal(typeof timeline.cameraProgress, 'function');
  for (const quick of [false, true]) {
    const cues = timeline.OPENING_CUES[quick ? 'quick' : 'standard'];
    const end = timeline.cameraEnd(quick);
    const progress = (t: number) => timeline.cameraProgress(t, quick);
    assert.equal(progress(-100), 0); assert.equal(progress(end + 100), 1);
    let last = 0;
    for (let t = 0; t <= end; t += 4) {
      const p = progress(t); assert.ok(p >= last && p <= 1); last = p;
    }
    for (const t of cues.slice(0, -1)) {
      const step = .01;
      const left = (progress(t) - progress(t - step)) / step, right = (progress(t + step) - progress(t)) / step;
      assert.ok(left > 0 && right > 0, 'Không dừng giữa các nhịp hé lộ');
      assert.ok(Math.abs(right - left) < .0000001, 'Không đổi tốc độ đột ngột ở mốc hé lộ');
    }
    assert.ok(1 - progress(end - 1) < .000002, 'Hãm tốc trước khi dừng');
  }
});


test('Camera vào hầm êm: tốc độ tăng dần từ 0, không giật đầu và cuối đoạn tăng tốc', async () => {
  const { cameraPose, cameraProgress, CAMERA_HOLD, CAMERA_RAMP, GATE_CROSS, gateZ } = await import('../src/cinema/timeline.ts');
  for (const mode of ['standard', 'quick'] as const) {
    const quick = mode === 'quick', hold = CAMERA_HOLD[mode], ramp = CAMERA_RAMP[mode], step = 1000 / 60;
    const speed = (t: number) => (cameraProgress(t + step, quick) - cameraProgress(t, quick)) / step;
    const cruise = speed(hold + ramp + 50);
    assert.ok(speed(hold + step) / cruise < .02, 'Khung hình đầu gần như chưa chạy');
    for (let t = hold; t < hold + ramp + 100; t += step) assert.ok(Math.abs(speed(t + step) - speed(t)) / cruise < .08, `Tốc độ nhảy ở ${Math.round(t)}ms`);
    assert.ok(GATE_CROSS[mode] > hold + ramp, 'Xuyên cửa hầm sau khi đã tăng tốc xong');
    assert.ok(Math.abs(gateZ(quick) - 2.4) < .25, `Cửa hầm vẫn ở trước màn LED: z = ${gateZ(quick)}`);
    assert.ok(cameraPose(cameraProgress(GATE_CROSS[mode], quick)).z < 13);
  }
});


test('Camera luôn nhìn về phía sân khấu khi rời đường hầm', async () => {
  const { cameraPose, cameraProgress, OPENING_CUES, STAGE_Z, TUNNEL_EXTRA } = await import('../src/cinema/timeline.ts');
  // Camera còn ở trong hầm (trước cửa hầm z = -38 - TUNNEL_EXTRA) suốt cờ, vị trí, logo đội.
  for (const quick of [false, true]) {
    const cues = OPENING_CUES[quick ? 'quick' : 'standard'];
    for (let t = cues[2]; t < cues[5]; t += 50) assert.ok(cameraPose(cameraProgress(t, quick)).z > -38 - TUNNEL_EXTRA, `Đã ra khỏi hầm ở ${t}ms`);
  }
  assert.equal(typeof cameraPose, 'function');
  for (const quick of [false, true]) {
    const end = OPENING_CUES[quick ? 'quick' : 'standard'][8];
    let previousPitch = 0;
    for (let t = 0; t <= end + 100; t += 1000 / 60) {
      const pose = cameraPose(cameraProgress(t, quick));
      assert.ok(pose.lookZ < pose.z - 5, `Không quay ngược ở ${Math.round(t)}ms`);
      const pitch = Math.atan2(3.3 - pose.y, pose.z - pose.lookZ);
      if (t > 0) assert.ok(Math.abs(pitch - previousPitch) < .01, 'Không đổi góc nhìn đột ngột');
      previousPitch = pitch;
    }
    assert.equal(cameraPose(1).z, STAGE_Z + 9.5);
    assert.equal(cameraPose(1).lookZ, STAGE_Z);
  }
});

test('Mọi gói trong Danh sách quà Bi Lắc (migration) dùng tỷ lệ quà Bi Lắc, trừ gói mốc (blm-*, ms-*)', () => {
  const dir = new URL('../supabase/migrations/', import.meta.url);
  const ids = new Set<string>();
  for (const file of readdirSync(dir).filter(f => /_fco_bilac/.test(f))) {
    for (const line of readFileSync(new URL(file, dir), 'utf8').split('\n')) {
      if (!/update public\.fco_bilac_rows set .*rewards\s*=/.test(line)) continue;
      for (const m of line.matchAll(/"pack":"([^"]+)"/g)) ids.add(m[1]);
    }
  }
  assert.ok(ids.size >= 20, String(ids.size));
  assert.ok(ids.has('ms-100-1'));
  for (const id of ids) {
    const pack = packs.find(p => p.id === id);
    assert.ok(pack, id);
    const milestone = /^(blm|ms)-/.test(id);
    assert.equal(isBilacPrizePack(pack), !milestone, id);
    assert.equal(priceAlphaOf(pack), milestone ? PACK_ODDS.milestonePriceAlpha : PACK_ODDS.prizePriceAlpha, id);
    assert.equal(levelDecayOf(pack), milestone ? PACK_ODDS.milestoneLevelDecay : PACK_ODDS.prizeLevelDecay, id);
  }
  assert.equal(isBilacPrizePack({ id: 'blm-100-1' }), false);
});

test('Thẻ riêng cần ít nhất 1 vạch mới đập được; thẻ thường và mùa độc quyền không bị ràng buộc', () => {
  const card = (playerId: number, level: number, uid: string) => ({ uid, playerId, level, received: 1 });
  const custom = card(4917, 8, 'c'), rating = ovr(custom);
  const fodderAt = (diff: number) => { for (let level = 1; level <= 13; level++) for (const p of players) if (p.id < 4000 && ovr({ playerId: p.id, level }) === rating + diff) return card(p.id, level, `m${diff}`); throw new Error(`Không có phôi ${diff}`); };
  const same = fodderAt(0), weak = fodderAt(-1), rate = UPGRADE_LEVELS[8].chance;
  assert.deepEqual([upgradeInfo(custom, [weak]).energy, upgradeInfo(custom, [weak]).chance], [14, 0], 'dưới 1 vạch: vạch vẫn hiện đúng, tỷ lệ 0%');
  assert.deepEqual([upgradeInfo(custom, [same]).energy, upgradeInfo(custom, [same]).chance], [20, Math.round(rate * 20) / 100], 'đúng 1 vạch: tính như cũ');
  assert.equal(upgradeInfo(custom, [weak, { ...weak, uid: 'm2' }]).chance, Math.round(rate * 28) / 100);
  const state = { ...initialSave(), cards: [custom, weak, same] };
  assert.throws(() => upgrade(state, 'c', [weak.uid], () => 0), /ít nhất 1 vạch/);
  assert.equal(upgrade(state, 'c', [same.uid], () => 0).success, true);
  for (const tier of ['my', 'db', 'pxr', 'bluelock']) {
    const target = card(players.find(p => p.tier === tier && !isCustomCard(p.id))!.id, 8, 't'), info = upgradeInfo(target, [card(target.playerId, 7, 'f')]);
    assert.ok(info.energy < 20 && info.chance > 0, tier);
  }
});

test('Giảm trùng: không gói nào dồn quá trần vào một cầu thủ, thẻ đắt cuối bảng giữ nguyên tỷ lệ, thứ tự hiếm không đảo', () => {
  assert.deepEqual([shareCap(200), shareCap(50), shareCap(10), shareCap(2), shareCap(1)], [.05, .05, .25, 1, 1]);
  const raw = [96, 1, 1, .5, .5, .4, ...Array.from({ length: 194 }, () => .6 / 194)].map(weight => ({ weight })), out = capShares(raw).map(r => r.weight);
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum(out) - 100) < 1e-9 && out.every((w, i) => w <= 5 + 1e-9 && (i === 0 || w <= out[i - 1] + 1e-9)));
  assert.ok(Math.abs(out[1] - out[2]) < 1e-9 && Math.abs(out[6] - out[199]) < 1e-9, 'cùng trọng số thì nâng đều nhau');
  // Còn đủ thẻ rẻ để nhận phần dư thì thẻ đắt cuối bảng y nguyên.
  const tail = Array.from({ length: 60 }, (_, i) => ({ weight: i === 0 ? 40 : 1 / (i + 1) })), kept = capShares(tail);
  assert.ok(kept[59].weight === tail[59].weight && kept[0].weight < 40);
  const flat = [{ weight: 1 }, { weight: 1 }, { weight: 1 }]; assert.equal(capShares(flat), flat, 'không ai vượt trần thì giữ nguyên bảng');
  for (const pack of packs.filter(p => isPackAvailable(p) && !p.voucher && !p.choose)) {
    const { pool } = packOdds(pack), top = Math.max(...pool.map(r => r.chance)), cap = shareCap(pack.seasons ? pool.length : Math.min(...pack.weights.flatMap((w, i) => w > 0 ? [pool.filter(r => r.player.tier === TIERS[i]).length] : [])));
    assert.ok(top <= cap + 1e-9, `${pack.name}: ${top}`);
  }
});
