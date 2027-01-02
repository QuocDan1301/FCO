import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { defaultPacks, draftCandidates, ovr, packOdds, packs, players } from '../src/game.ts';
import { CUSTOM_CARD_IDS, isCustomCard } from '../src/custom-cards.ts';
import { cardSwapOf, customDefaultOf, faceOf, minifaceOptions, portraitOf, setMinifaces } from '../src/portraits.ts';
import { goldTraitOf } from '../src/gold-traits.ts';
import { extraOf } from '../src/player-extra.ts';
import { physicalOf } from '../src/physical.ts';
import { statDeltas, allStats, statGroups } from '../src/player-stats.ts';
import { buyPlayer, hasSystemSale, isTradeLocked, marketQuote } from '../src/market.ts';
import { giftRewardText } from '../src/gift-codes.ts';
import prices from '../src/player-prices.json';
import { playerClubs, playerPenalty, playerPositions } from '../src/squad.ts';

// Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn" (người dùng 2026-12-10: Nani mùa EL, RW, OVR 133, "cầu thủ riêng dùng vé tạo").
// Luật trang sự kiện: không giao dịch, không ra từ gói, không lên BXH, BP = 0 ở mọi cấp, vẫn đá GLXH.
const MIGRATION = 'supabase/migrations/202612100023_fco_custom_card_nani.sql';

test('thẻ riêng Nani 4836: mùa EL, RW, OVR 133, CSA vàng Siêu Bứt Tốc, ảnh thẻ + khung động + miniface riêng', () => {
  assert.deepEqual([...CUSTOM_CARD_IDS], [4836, 4837, 4838, 4839, 4840, 4841, 4842, 4843, 4844, 4845, 4846, 4847, 4848, 4849, 4850, 4851, 4852, 4853, 4854, 4886, 4887, 4888, 4889, 4890, 4891, 4892, 4893, 4894, 4895, 4896, 4897, 4898, 4899, 4900, 4901, 4902, 4903, 4904, 4905, 4906, 4907, 4908, 4909, 4910, 4911, 4912, 4913, 4914, 4915, 4916, 4917, 4918, 4919, 4920, 4921, 4922, 4923, 5655, 5656, 5657, 5658, 5659, 5660, 5661, 5662, 5663, 5664, 5665, 5666, 5667, 5668, 5669, 5670, 5671, 5672, 5673, 5674, 5675, 5676, 5677, 5678, 5679, 5680, 5681, 5682, 5683, 5684, 5685, 5686, 5687, 5688, 5689, 5690, 5691, 5692, 5693, 5694, 5695, 5696, 5697, 5698, 5699, 5700, 5701, 5702, 5703, 5704, 5705, 5706, 5707, 5708, 5709, 5793, 5794, 5795, 5796]);
  const p = players.find(x => x.id === 4836)!;
  assert.equal(p.name, 'Nani'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'RW'); assert.equal(p.nation, 'Bồ Đào Nha');
  assert.equal(ovr({ playerId: 4836, level: 1 }), 133);
  assert.equal(goldTraitOf(4836)?.id, '63');
  assert.equal(goldTraitOf(4836)?.name, 'Siêu Bứt Tốc');
  assert.ok(extraOf(4836)?.birth && physicalOf(4836)?.height);
  for (const f of ['el-4836-card.webp', 'el-4836-fx.webp', 'el-over/4836.webp', 'portraits/custom/mycard-nani.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4836), 'mycard-nani');
  assert.match(portraitOf(4836)!, /portraits\/custom\/mycard-nani\.webp$/);
});

test('miniface riêng chỉ thuộc thẻ 4836: thẻ Nani khác không thấy, không đổi người trên ảnh thẻ', () => {
  const mine = players.find(x => x.id === 4836)!, others = players.filter(x => x.name === 'Nani' && x.id !== 4836);
  assert.ok(others.length > 0);
  assert.equal(minifaceOptions(mine)[0].value, 'mycard-nani');
  for (const o of others) {
    assert.ok(!minifaceOptions(o).some(m => m.value === 'mycard-nani'), String(o.id));
    assert.notEqual(customDefaultOf(o.id), 'mycard-nani');
  }
  setMinifaces({ 'Nani|Bồ Đào Nha': 'mycard-nani' });
  try {
    assert.match(faceOf(mine).src, /mycard-nani\.webp$/);
    for (const o of others) assert.doesNotMatch(faceOf(o).src, /mycard-nani\.webp/, String(o.id));   // 4889 Nani LW có miniface riêng mycard-nani-lw
    assert.equal(cardSwapOf(mine), null);
  } finally { setMinifaces({}); }
});

test('thẻ riêng không ra từ gói nào (kể cả gói chỉ định)', () => {
  for (const pack of packs) {
    assert.ok(!packOdds(pack).pool.some(row => isCustomCard(row.player.id)), pack.id);
    if (pack.choose) assert.ok(!draftCandidates(pack).some(q => isCustomCard(q.id)), pack.id);
  }
});

test('thẻ riêng: khóa giao dịch, hệ thống không bán, BP = 0 ở mọi cấp', () => {
  assert.equal(isTradeLocked({ playerId: 4836 }), true);
  assert.equal(hasSystemSale({ playerId: 4836 }), false);
  assert.throws(() => buyPlayer({} as never, 4836, 1), /khóa giao dịch/);
  const row = (prices as { players: Record<string, number[]> }).players['4836'];
  assert.equal(row.length, 16); assert.ok(row.every(v => v === 0));
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 4836, level }).price, 0);
  // Thẻ EL khác vẫn giao dịch được.
  assert.equal(isTradeLocked({ playerId: 4139 }), false);
});

test('máy chủ: migration thẻ riêng (bảng, khoá giao dịch, BXH / +8 / LIVE, quà thẻ) khớp danh sách game', () => {
  const sql = readFileSync(MIGRATION, 'utf8');
  // Mỗi thẻ riêng có migration ghi bảng thẻ riêng + khoá giao dịch + mùa (Nani ở 0023, Bao Bao + Dieu Duong ở 202612100029_fco_custom_cards_my.sql).
  const all = readdirSync('supabase/migrations').filter(f => f.endsWith('.sql')).map(f => readFileSync(`supabase/migrations/${f}`, 'utf8')).join(String.fromCharCode(10));
  for (const id of CUSTOM_CARD_IDS) {
    const tier = players.find(p => p.id === id)!.tier;
    const head = 'insert into public.fco_custom_cards (player_id, label) values ';
    assert.ok(all.split(head).slice(1).some(part => part.split(';')[0].includes(`(${id}, '`)), String(id));
    assert.ok(all.includes(`('MYCARD-${id}', ${id}, ${id})`), String(id));
    assert.ok(all.includes(`(${id},'${tier}')`), String(id));
  }
  assert.ok(!sql.includes("insert into public.fco_ctp_draft_pool"));
  assert.match(sql, /create trigger fco_ranks_skip_custom before insert or update on public\.fco_ranks/);
  assert.match(sql, /create trigger fco_plus8_skip_custom before insert on public\.fco_plus8/);
  assert.match(sql, /ovr > public\.fco_live_min_ovr\(\) and not public\.fco_is_custom_card\(p_player\)/);
  assert.match(sql, /create or replace function public\.fco_admin_mycard_grant\(p_user uuid, p_player integer, p_level integer default 1, p_note text default ''\)/);
  assert.equal(giftRewardText({ card: 4836, level: 1 }), 'Thẻ Nani +1');
});

test('thẻ riêng Bao Bao 4837: mùa MY, CF, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm; ảnh thẻ MY + lớp khung động + miniface riêng; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4837)!;
  assert.equal(p.name, 'Bao Bao'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CF'); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN');
  assert.equal(ovr({ playerId: 4837, level: 1 }), 136);
  assert.equal(goldTraitOf(4837)?.id, '66');
  assert.equal(goldTraitOf(4837)?.name, 'Dứt điểm 1 chạm');
  assert.ok(extraOf(4837) && physicalOf(4837)?.height, 'có thông tin cầu thủ (không báo thiếu)');
  assert.equal(extraOf(4837)!.birth, null, 'ngày sinh chưa có → hiện "—"');
  for (const f of ['my-4837-card.webp', 'my-over/4837.webp', 'portraits/custom/mycard-bao-bao.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4837), 'mycard-bao-bao');
  assert.match(portraitOf(4837)!, /portraits\/custom\/mycard-bao-bao\.webp$/);
  assert.ok(isTradeLocked({ playerId: 4837 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4837, level }).price, 0);
  assert.equal(giftRewardText({ card: 4837, level: 1 }), 'Thẻ Bao Bao +1');
  const sql = readFileSync('supabase/migrations/202612100029_fco_custom_cards_my.sql', 'utf8');
  assert.ok(sql.includes("(4837,'my')") && !sql.includes('insert into public.fco_serial_players'), 'mùa MY, không đánh số #n');
});

test('thẻ riêng Dieu Duong 4838: mùa MY, ST, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm; ảnh 2 người tách nền; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4838)!;
  assert.equal(p.name, 'Dieu Duong'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN');
  assert.equal(ovr({ playerId: 4838, level: 1 }), 136);
  assert.equal(goldTraitOf(4838)?.name, 'Dứt điểm 1 chạm');
  assert.ok(extraOf(4838) && physicalOf(4838)?.height);
  for (const f of ['my-4838-card.webp', 'my-over/4838.webp', 'portraits/custom/mycard-dieu-duong.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4838), 'mycard-dieu-duong');
  assert.ok(isTradeLocked({ playerId: 4838 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4838, level }).price, 0);
  assert.equal(giftRewardText({ card: 4838, level: 1 }), 'Thẻ Dieu Duong +1');
  const sql = readFileSync('supabase/migrations/202612100029_fco_custom_cards_my.sql', 'utf8');
  assert.ok(sql.includes("(4838, 'Dieu Duong · MY')") && sql.includes("(4838,'my')") && sql.includes("('MYCARD-4838', 4838, 4838)"));
});

test('thẻ riêng Sữa 4839: mùa MY, CB, OVR 134 (2026-12-11 giảm từ 135), lương 30, Việt Nam, CSA vàng Siêu đánh chặn, hai chân 5/5; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4839)!;
  assert.equal(p.name, 'Sữa'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CB'); assert.equal(p.wage, 30); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN');
  assert.equal(ovr({ playerId: 4839, level: 1 }), 134);
  assert.equal(goldTraitOf(4839)?.name, 'Siêu đánh chặn');
  const ph = physicalOf(4839)!;
  assert.equal(ph.left, 5); assert.equal(ph.right, 5);
  for (const f of ['my-4839-card.webp', 'my-over/4839.webp', 'portraits/custom/mycard-sua.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4839), 'mycard-sua');
  assert.equal(p.club, 'Tự do');   // trên thẻ vẫn "Tự do"; team color Juventus (người dùng 2026-12-10) qua player-club-history.json
  assert.deepEqual(playerClubs(p), ['Juventus', 'Torino']);
  // Bao Bao 4837, Dieu Duong 4838: team color Real Madrid (người dùng 2026-12-10), tên CLB trong game là "Madrid".
  for (const id of [4837, 4838]) assert.deepEqual(playerClubs(players.find(x => x.id === id)!), ['Madrid']);
  assert.ok(isCustomCard(4839) && isTradeLocked({ playerId: 4839 }) && !hasSystemSale({ playerId: 4839 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4839, level }).price, 0);
  assert.equal(giftRewardText({ card: 4839, level: 1 }), 'Thẻ Sữa +1');
  const sql = readFileSync('supabase/migrations/202612100030_fco_custom_card_sua.sql', 'utf8');
  assert.ok(sql.includes("(4839, 'Sữa · MY')") && sql.includes("(4839,'my')") && sql.includes("('MYCARD-4839', 4839, 4839)"));
});

test('thẻ riêng Quỷ Vương Faker 4840: mùa NARUTO, ST, OVR 132, Hàn Quốc, CSA vàng Ảo thuật gia, team color Bayern + Inter + Barcelona (2026-12-15); không bán, BP 0', () => {
  const p = players.find(x => x.id === 4840)!;
  assert.equal(p.name, 'Quỷ Vương Faker'); assert.equal(p.tier, 'naruto'); assert.equal(p.pos, 'ST'); assert.equal(p.nation, 'Hàn Quốc'); assert.equal(p.flag, 'KR');
  assert.equal(ovr({ playerId: 4840, level: 1 }), 132);
  assert.equal(goldTraitOf(4840)?.name, 'Ảo thuật gia');
  assert.ok(extraOf(4840)?.birth);
  // Người dùng 2026-12-10: "chỉnh 1m77 vs 2c 55" — cao 177 cm, hai chân 5/5 (cân nặng 81 vẫn chép R. Lewandowski).
  assert.deepEqual([physicalOf(4840)?.height, physicalOf(4840)?.left, physicalOf(4840)?.right], [177, 5, 5]);
  assert.deepEqual(playerClubs(p), ['Barcelona', 'Bayern', 'Inter']);
  for (const f of ['naruto-4840-card.webp', 'portraits/custom/mycard-faker-v2.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4840), 'mycard-faker');
  assert.ok(isCustomCard(4840) && isTradeLocked({ playerId: 4840 }) && !hasSystemSale({ playerId: 4840 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4840, level }).price, 0);
  assert.equal(giftRewardText({ card: 4840, level: 1 }), 'Thẻ Quỷ Vương Faker +1');
  const sql = readFileSync('supabase/migrations/202612100031_fco_custom_card_faker.sql', 'utf8');
  assert.ok(sql.includes("(4840, 'Quỷ Vương Faker · NARUTO')") && sql.includes("(4840,'naruto')") && sql.includes("('MYCARD-4840', 4840, 4840)"));
});

test('thẻ riêng Cristiano Ronaldo IP 4841: mùa IP, OVR 136; vị trí / lương / quốc tịch / CLB / CSA / hồ sơ như thẻ EL 4085; khung động IP; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4841)!, el = players.find(x => x.id === 4085)!;
  assert.equal(p.tier, 'prime'); assert.equal(ovr({ playerId: 4841, level: 1 }), 136);
  for (const k of ['name', 'pos', 'wage', 'nation', 'flag', 'club', 'teamLogo'] as const) assert.equal(p[k], el[k], k);
  assert.deepEqual(goldTraitOf(4841), goldTraitOf(4085));
  assert.deepEqual(extraOf(4841), extraOf(4085));
  assert.deepEqual(physicalOf(4841), physicalOf(4085));
  for (const f of ['prime-4841-card.webp', 'ip-over/4841.webp', 'portraits/custom/mycard-ronaldo-ip.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4841), 'mycard-ronaldo-ip');
  assert.notEqual(customDefaultOf(4085), 'mycard-ronaldo-ip');
  assert.ok(isCustomCard(4841) && isTradeLocked({ playerId: 4841 }) && !hasSystemSale({ playerId: 4841 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4841, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612100032_fco_custom_card_ronaldo_ip.sql', 'utf8');
  assert.ok(sql.includes("(4841, 'Cristiano Ronaldo · IP')") && sql.includes("(4841,'prime')") && sql.includes("('MYCARD-4841', 4841, 4841)"));
});

test('thẻ riêng P. Evra 4842: mùa EL, LB, OVR 133, Pháp, CSA vàng Chuyên gia đeo bám; ảnh thẻ + khung động + miniface riêng; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4842)!;
  assert.equal(p.name, 'P. Evra'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'LB'); assert.equal(p.flag, 'FR');
  assert.equal(ovr({ playerId: 4842, level: 1 }), 133);
  assert.equal(goldTraitOf(4842)?.name, 'Chuyên gia đeo bám');
  assert.ok(extraOf(4842)?.birth && physicalOf(4842)?.height);
  for (const f of ['el-4842-card.webp', 'el-4842-fx.webp', 'el-over/4842.webp', 'portraits/custom/mycard-evra.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4842), 'mycard-evra');
  assert.ok(playerClubs(p).includes('Manchester Đỏ'));
  assert.ok(isCustomCard(4842) && isTradeLocked({ playerId: 4842 }) && !hasSystemSale({ playerId: 4842 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4842, level }).price, 0);
  assert.ok(!packOdds(defaultPacks.find(x => x.id === 'el')!).pool.some(x => x.id === 4842));
  const sql = readFileSync('supabase/migrations/202612130003_fco_custom_card_evra.sql', 'utf8');
  assert.ok(sql.includes("(4842, 'P. Evra · EL')") && sql.includes("(4842,'el')") && sql.includes("('MYCARD-4842', 4842, 4842)"));
});

test('thẻ riêng Cristiano Ronaldo IP 4843: mùa IP, LW (ban đầu LB, rồi ST), OVR 136, CSA vàng Bậc thầy chạy chỗ; quốc tịch / CLB / hồ sơ như 4841; vị trí OVR / tên / huy hiệu như thẻ nền 339; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4843)!, ip = players.find(x => x.id === 4841)!;
  assert.equal(p.tier, 'prime'); assert.equal(p.pos, 'LW'); assert.equal(ovr({ playerId: 4843, level: 1 }), 136);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4843, [^\n]*base=339, pos=382,[^\n]*mini=\(\d+, \d+, \d+\), mini_src='cr7-real-mini\.png'[^\n]*mini_out='real-cristiano-ronaldo-3', rev='-v2'/);   // chữ LW chép từ Ronaldinho IP 382, ảnh -v2; miniface từ ảnh cận mặt áo Real (2026-12-14)
  for (const k of ['name', 'nation', 'flag', 'club', 'teamLogo'] as const) assert.equal(p[k], ip[k], k);
  assert.equal(goldTraitOf(4843)?.name, 'Bậc thầy chạy chỗ');
  assert.equal(extraOf(4843)?.birth, extraOf(4841)?.birth); assert.deepEqual(physicalOf(4843), physicalOf(4841));
  for (const f of ['prime-4843-card-v2.webp', 'ip-over/4843-v2.webp', 'portraits/custom/real-cristiano-ronaldo-3.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  for (const f of ['prime-4843-card.webp', 'ip-over/4843.webp', 'portraits/custom/mycard-ronaldo-ip-lb.webp', 'portraits/custom/mycard-ronaldo-ip-lb-v2.webp']) assert.ok(!existsSync(`public/assets/${f}`), `${f}: ảnh cũ phải xoá`);
  assert.match(p.cardFace!, /prime-4843-card-v2\.webp$/); assert.match(readFileSync('src/App.tsx', 'utf8'), /OVER_REV[^\n]*4843: '-v2'/);
  assert.equal(customDefaultOf(4843), 'mycard-ronaldo-ip-lb'); assert.equal(customDefaultOf(4841), 'mycard-ronaldo-ip');
  // Miniface 4843 = ảnh CR7 áo Real người dùng gửi 2026-12-14, cũng là lựa chọn 'Real Madrid' của mọi thẻ C. Ronaldo (không đổi mặc định thẻ khác).
  assert.match(portraitOf(4843)!, /portraits\/custom\/real-cristiano-ronaldo-3\.webp$/);
  assert.ok(minifaceOptions(ip).some(m => m.value === 'real-cristiano-ronaldo-3' && m.label === 'Real Madrid'));
  assert.equal(customDefaultOf(4841), 'mycard-ronaldo-ip');
  assert.ok(isCustomCard(4843) && isTradeLocked({ playerId: 4843 }) && !hasSystemSale({ playerId: 4843 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4843, level }).price, 0);
  const css = (f: string, id: number) => readFileSync(f, 'utf8').match(new RegExp(`\\.face-${id}\\{([^}]*)\\}`))?.[1];
  for (const f of ['src/prime-cards.css', 'src/card-names.css']) assert.equal(css(f, 4843), css(f, 339), f);
  const sql = readFileSync('supabase/migrations/202612130004_fco_custom_card_ronaldo_ip_lb.sql', 'utf8');
  assert.ok(sql.includes("(4843, 'Cristiano Ronaldo · IP LB')") && sql.includes("(4843,'prime')") && sql.includes("('MYCARD-4843', 4843, 4843)"));
});

test('thẻ riêng Tí 4844: mùa MY, RB, OVR 136, Việt Nam, CSA vàng Chuyên gia đeo bám; ảnh thẻ + lớp MY + miniface riêng; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4844)!;
  assert.equal(p.name, 'Tí'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'RB'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4844, level: 1 }), 136);
  assert.equal(goldTraitOf(4844)?.name, 'Chuyên gia đeo bám');
  assert.ok(extraOf(4844)?.skill && physicalOf(4844)?.height);
  for (const f of ['my-4844-card.webp', 'my-over/4844.webp', 'portraits/custom/mycard-ti.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4844), 'mycard-ti');
  assert.ok(isCustomCard(4844) && isTradeLocked({ playerId: 4844 }) && !hasSystemSale({ playerId: 4844 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4844, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612130005_fco_custom_card_ti.sql', 'utf8');
  assert.ok(sql.includes("(4844, 'Tí · MY')") && sql.includes("(4844,'my')") && sql.includes("('MYCARD-4844', 4844, 4844)"));
});

test('thẻ riêng Văn Nghĩa 4845: mùa MY, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt, team color Real; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4845)!;
  assert.equal(p.name, 'Văn Nghĩa'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4845, level: 1 }), 136);
  assert.equal(goldTraitOf(4845)?.name, 'Sát thủ băng cắt');
  assert.deepEqual(playerClubs(p), ['Madrid']);
  for (const f of ['my-4845-card.webp', 'my-over/4845.webp', 'portraits/custom/mycard-van-nghia.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4845), 'mycard-van-nghia');
  assert.ok(isCustomCard(4845) && isTradeLocked({ playerId: 4845 }) && !hasSystemSale({ playerId: 4845 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4845, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612130007_fco_custom_card_van_nghia.sql', 'utf8');
  assert.ok(sql.includes("(4845, 'Văn Nghĩa · MY')") && sql.includes("(4845,'my')") && sql.includes("('MYCARD-4845', 4845, 4845)"));
});

test('thẻ riêng M. Özil 4846: mùa MY, CAM, OVR 136, Đức, CSA vàng Ảo thuật gia; hồ sơ như Özil EBS 3676; không bán, BP 0; miniface riêng chỉ ở thẻ này', () => {
  const p = players.find(x => x.id === 4846)!;
  assert.equal(p.name, 'M. Özil'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CAM'); assert.equal(p.flag, 'DE'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4846, level: 1 }), 136);
  assert.equal(goldTraitOf(4846)?.name, 'Ảo thuật gia');
  assert.equal(extraOf(4846)?.birth, extraOf(3676)?.birth); assert.deepEqual(physicalOf(4846), physicalOf(3676));
  assert.ok(playerClubs(p).includes('Madrid'));
  for (const f of ['my-4846-card.webp', 'my-over/4846.webp', 'portraits/custom/mycard-ozil.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4846), 'mycard-ozil'); assert.notEqual(customDefaultOf(3676), 'mycard-ozil');
  assert.ok(isCustomCard(4846) && isTradeLocked({ playerId: 4846 }) && !hasSystemSale({ playerId: 4846 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4846, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612130008_fco_custom_card_ozil.sql', 'utf8');
  assert.ok(sql.includes("(4846, 'M. Özil · MY')") && sql.includes("(4846,'my')") && sql.includes("('MYCARD-4846', 4846, 4846)"));
});

test('thẻ riêng Mai Chí Nguyên 4847: mùa MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, team color AC Milan + MU + Arsenal; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4847)!;
  assert.equal(p.name, 'Mai Chí Nguyên'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CM'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4847, level: 1 }), 136);
  assert.equal(goldTraitOf(4847)?.name, 'Dứt điểm 1 chạm');
  assert.deepEqual([...playerClubs(p)].sort(), ['Arsenal', 'Manchester Đỏ', 'Milano']);
  for (const f of ['my-4847-card.webp', 'my-over/4847.webp', 'portraits/custom/mycard-mai-chi-nguyen.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4847), 'mycard-mai-chi-nguyen');
  assert.ok(isCustomCard(4847) && isTradeLocked({ playerId: 4847 }) && !hasSystemSale({ playerId: 4847 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4847, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612130009_fco_custom_card_mai_chi_nguyen.sql', 'utf8');
  assert.ok(sql.includes("(4847, 'Mai Chí Nguyên · MY')") && sql.includes("(4847,'my')") && sql.includes("('MYCARD-4847', 4847, 4847)"));
});

test('thẻ riêng Bao Bao RW 4848: mùa MY, RW, OVR 136, CSA vàng Siêu Bứt Tốc; thẻ thứ hai cùng tên 4837, mỗi thẻ giữ miniface riêng; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4848)!;
  assert.equal(p.name, 'Bao Bao'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'RW'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4848, level: 1 }), 136);
  assert.equal(goldTraitOf(4848)?.name, 'Siêu Bứt Tốc');
  assert.deepEqual(playerClubs(p), ['Madrid']);
  for (const f of ['my-4848-card.webp', 'my-over/4848.webp', 'portraits/custom/mycard-bao-bao-rw.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4848), 'mycard-bao-bao-rw'); assert.equal(customDefaultOf(4837), 'mycard-bao-bao');
  assert.ok(isCustomCard(4848) && isTradeLocked({ playerId: 4848 }) && !hasSystemSale({ playerId: 4848 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4848, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612130010_fco_custom_card_bao_bao_rw.sql', 'utf8');
  assert.ok(sql.includes("(4848, 'Bao Bao · MY RW')") && sql.includes("(4848,'my')") && sql.includes("('MYCARD-4848', 4848, 4848)"));
});

test('thẻ riêng Dâu 4849: mùa MY, RW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4849)!;
  assert.equal(p.name, 'Dâu'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'RW'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4849, level: 1 }), 136);
  assert.equal(goldTraitOf(4849)?.name, 'Bậc thầy chạy chỗ');
  for (const f of ['my-4849-card.webp', 'my-over/4849.webp', 'portraits/custom/mycard-dau.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4849), 'mycard-dau');
  assert.ok(isCustomCard(4849) && isTradeLocked({ playerId: 4849 }) && !hasSystemSale({ playerId: 4849 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4849, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612140002_fco_custom_card_dau.sql', 'utf8');
  assert.ok(sql.includes("(4849, 'Dâu · MY')") && sql.includes("(4849,'my')") && sql.includes("('MYCARD-4849', 4849, 4849)"));
});

test('thẻ riêng Bao Bao 4852: mùa MY, LW, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc (thẻ thứ ba cùng tên); không bán, BP 0', () => {
  const p = players.find(x => x.id === 4852)!;
  assert.equal(p.name, 'Bao Bao'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'LW'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.deepEqual(players.filter(x => x.name === 'Bao Bao').map(x => x.id).sort((a, b) => a - b), [4837, 4848, 4852, 4891, 4892, 4908, 4909, 4910, 4911, 4912]);   // + Bao Bao ST 4891, Bao Bao CAM 4892 (2026-12-16), Bao Bao CM 4908, 4909, CB 4910, CAM 4911, GK 4912 (2026-12-19)
  assert.equal(ovr({ playerId: 4852, level: 1 }), 136);
  assert.equal(goldTraitOf(4852)?.name, 'Siêu Bứt Tốc');
  for (const f of ['my-4852-card.webp', 'my-over/4852.webp', 'portraits/custom/mycard-bao-bao-lw.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4852), 'mycard-bao-bao-lw');
  assert.ok(isCustomCard(4852) && isTradeLocked({ playerId: 4852 }) && !hasSystemSale({ playerId: 4852 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4852, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612140006_fco_custom_card_bao_bao_lw.sql', 'utf8');
  assert.ok(sql.includes("(4852, 'Bao Bao · MY LW')") && sql.includes("(4852,'my')") && sql.includes("('MYCARD-4852', 4852, 4852)"));
});

test('thẻ riêng Cristiano Ronalquang 4853: mùa MY, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4853)!;
  assert.equal(p.name, 'Cristiano Ronalquang'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4853, level: 1 }), 136);
  assert.equal(goldTraitOf(4853)?.name, 'Sát thủ băng cắt');
  for (const f of ['my-4853-card.webp', 'my-over/4853.webp', 'portraits/custom/mycard-ronalquang.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4853), 'mycard-ronalquang');
  assert.ok(isCustomCard(4853) && isTradeLocked({ playerId: 4853 }) && !hasSystemSale({ playerId: 4853 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4853, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612150001_fco_custom_card_ronalquang.sql', 'utf8');
  assert.ok(sql.includes("(4853, 'Cristiano Ronalquang · MY')") && sql.includes("(4853,'my')") && sql.includes("('MYCARD-4853', 4853, 4853)"));
});

test('thẻ riêng Camera 4854: mùa EL, CM (đổi từ ST 2026-12-16), team color Barcelona, OVR 136, Việt Nam (cờ VN dán đè nền Eusébio 4089), CSA vàng Dứt điểm 1 chạm; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4854)!;
  assert.equal(p.name, 'Camera'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'CM'); assert.ok(playerClubs(p).includes('Barcelona')); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 37);
  assert.equal(ovr({ playerId: 4854, level: 1 }), 136);
  assert.equal(goldTraitOf(4854)?.name, 'Dứt điểm 1 chạm');
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4854, [^\n]*base=4089, pos=4090, wage=4089, alpha=True, flagpng='VN'[^\n]*rev='-v2'/);
  assert.match(p.cardFace!, /el-4854-card-v2\.webp$/); assert.match(readFileSync('src/App.tsx', 'utf8'), /OVER_REV[^\n]*4854: '-v2'/);
  for (const f of ['el-4854-card-v2.webp', 'el-4854-fx-v2.webp', 'el-over/4854-v2.webp', 'portraits/custom/mycard-camera.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4854), 'mycard-camera');
  assert.ok(isCustomCard(4854) && isTradeLocked({ playerId: 4854 }) && !hasSystemSale({ playerId: 4854 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4854, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612150003_fco_custom_card_camera.sql', 'utf8');
  assert.ok(sql.includes("(4854, 'Camera · EL')") && sql.includes("(4854,'el')") && sql.includes("('MYCARD-4854', 4854, 4854)"));
});

test('thẻ riêng MinhLve 4850: mùa DB (thẻ riêng đầu tiên của DB), GK, OVR 136, CSA vàng GK Bắt bài Sút xa; không ra từ gói DB, không bán, BP 0', () => {
  const p = players.find(x => x.id === 4850)!;
  assert.equal(p.name, 'MinhLve'); assert.equal(p.tier, 'db'); assert.equal(p.pos, 'GK'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4850, level: 1 }), 136);
  assert.equal(goldTraitOf(4850)?.name, 'GK Bắt bài Sút xa');
  assert.match(p.teamLogo!, /db-team\.webp$/);
  for (const f of ['db-4850-card.webp', 'portraits/custom/mycard-minhlve.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4850), 'mycard-minhlve');
  assert.ok(isCustomCard(4850) && isTradeLocked({ playerId: 4850 }) && !hasSystemSale({ playerId: 4850 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4850, level }).price, 0);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4850, [^\n]*season='db', pos='GK'/);
  const sql = readFileSync('supabase/migrations/202612140004_fco_custom_card_minhlve.sql', 'utf8');
  assert.ok(sql.includes("(4850, 'MinhLve · DB GK')") && sql.includes("(4850,'db')") && sql.includes("('MYCARD-4850', 4850, 4850)"));
});

test('thẻ riêng I. Provedel IP 4851: mùa IP, GK, OVR 136, Ý, CSA vàng GK Bắt bài Sút xa; nền Buffon IP 327; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4851)!;
  assert.equal(p.name, 'I. Provedel'); assert.equal(p.tier, 'prime'); assert.equal(p.pos, 'GK'); assert.equal(p.flag, 'IT'); assert.equal(p.wage, 33);
  assert.equal(ovr({ playerId: 4851, level: 1 }), 136);
  assert.equal(goldTraitOf(4851)?.name, 'GK Bắt bài Sút xa');
  assert.equal(extraOf(4851)?.birth, extraOf(3924)?.birth); assert.equal(physicalOf(4851)?.height, physicalOf(3924)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4851, [^\n]*base=327, flagcard=327,/);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4851, [^\n]*mini_src='provedel-mini\.png'/);   // miniface từ ảnh cận mặt người dùng gửi sau (2026-12-14)
  for (const f of ['prime-4851-card.webp', 'ip-over/4851.webp', 'portraits/custom/mycard-provedel.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4851), 'mycard-provedel');
  assert.ok(isCustomCard(4851) && isTradeLocked({ playerId: 4851 }) && !hasSystemSale({ playerId: 4851 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4851, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612140005_fco_custom_card_provedel.sql', 'utf8');
  assert.ok(sql.includes("(4851, 'I. Provedel · IP GK')") && sql.includes("(4851,'prime')") && sql.includes("('MYCARD-4851', 4851, 4851)"));
});

test('mọi thẻ IP (kể cả thẻ riêng 4841) có vị trí OVR / ô cấp, tên và huy hiệu mùa động riêng — thiếu thì OVR rơi ra ngoài thẻ (lỗi 2026-12-10)', () => {
  const css = ['src/prime-cards.css', 'src/card-names.css', 'src/itm-badges.css'].map(f => readFileSync(f, 'utf8'));
  for (const p of players.filter(x => x.tier === 'prime')) for (const [i, c] of css.entries()) assert.ok(c.includes(`.face-${p.id}{`), `${p.name} (${p.id}) thiếu .face-${p.id} ở ${['prime-cards.css', 'card-names.css', 'itm-badges.css'][i]}`);
});

test('thẻ riêng Văn Trọng 4886: mùa MY, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4886)!;
  assert.equal(p.name, 'Văn Trọng'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4886, level: 1 }), 136);
  assert.equal(goldTraitOf(4886)?.name, 'Sát thủ băng cắt');
  for (const f of ['my-4886-card.webp', 'my-over/4886.webp', 'portraits/custom/mycard-van-trong.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4886), 'mycard-van-trong');
  assert.ok(isCustomCard(4886) && isTradeLocked({ playerId: 4886 }) && !hasSystemSale({ playerId: 4886 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4886, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612150006_fco_custom_card_van_trong.sql', 'utf8');
  assert.ok(sql.includes("(4886, 'Văn Trọng · MY')") && sql.includes("(4886,'my')") && sql.includes("('MYCARD-4886', 4886, 4886)"));
});

test('thẻ riêng Dwang 4887: mùa MY, ST, OVR 136, Việt Nam, CSA vàng Ảo thuật gia; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4887)!;
  assert.equal(p.name, 'Dwang'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4887, level: 1 }), 136);
  assert.equal(goldTraitOf(4887)?.name, 'Ảo thuật gia');
  for (const f of ['my-4887-card.webp', 'my-over/4887.webp', 'portraits/custom/mycard-dwang.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4887), 'mycard-dwang');
  assert.ok(isCustomCard(4887) && isTradeLocked({ playerId: 4887 }) && !hasSystemSale({ playerId: 4887 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4887, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612150007_fco_custom_card_dwang.sql', 'utf8');
  assert.ok(sql.includes("(4887, 'Dwang · MY')") && sql.includes("(4887,'my')") && sql.includes("('MYCARD-4887', 4887, 4887)"));
});

test('thẻ riêng Wduck 4888: mùa MY, CDM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4888)!;
  assert.equal(p.name, 'Wduck'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CDM'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4888, level: 1 }), 136);
  assert.equal(goldTraitOf(4888)?.name, 'Dứt điểm 1 chạm');
  for (const f of ['my-4888-card.webp', 'my-over/4888.webp', 'portraits/custom/mycard-wduck.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4888), 'mycard-wduck');
  assert.ok(isCustomCard(4888) && isTradeLocked({ playerId: 4888 }) && !hasSystemSale({ playerId: 4888 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4888, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612150008_fco_custom_card_wduck.sql', 'utf8');
  assert.ok(sql.includes("(4888, 'Wduck · MY')") && sql.includes("(4888,'my')") && sql.includes("('MYCARD-4888', 4888, 4888)"));
});

test('thẻ riêng Nani LW 4889: mùa EL, LW, OVR 132, Bồ Đào Nha, CSA vàng Siêu Bứt Tốc (thẻ thứ hai cùng tên 4836); không bán, BP 0', () => {
  const p = players.find(x => x.id === 4889)!;
  assert.equal(p.name, 'Nani'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'LW'); assert.equal(p.flag, 'PT'); assert.equal(p.wage, 35);
  assert.equal(ovr({ playerId: 4889, level: 1 }), 132);
  assert.equal(goldTraitOf(4889)?.name, 'Siêu Bứt Tốc');
  assert.ok(extraOf(4889)?.birth && physicalOf(4889)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4889, [^\n]*base=4089, pos=4139, wage=4139, alpha=True/);
  for (const f of ['el-4889-card.webp', 'el-4889-fx.webp', 'el-over/4889.webp', 'portraits/custom/mycard-nani-lw.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4889), 'mycard-nani-lw');
  assert.equal(customDefaultOf(4836), 'mycard-nani');
  assert.ok(isCustomCard(4889) && isTradeLocked({ playerId: 4889 }) && !hasSystemSale({ playerId: 4889 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4889, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612150009_fco_custom_card_nani_lw.sql', 'utf8');
  assert.ok(sql.includes("(4889, 'Nani · EL LW')") && sql.includes("(4889,'el')") && sql.includes("('MYCARD-4889', 4889, 4889)"));
});

test('thẻ riêng Gullit 4890: mùa MY, ST, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4890)!;
  assert.equal(p.name, 'Gullit'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4890, level: 1 }), 136);
  assert.equal(goldTraitOf(4890)?.name, 'Dứt điểm 1 chạm');
  assert.ok(extraOf(4890) && physicalOf(4890)?.height);
  for (const f of ['my-4890-card.webp', 'my-over/4890.webp', 'portraits/custom/mycard-gullit.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4890), 'mycard-gullit');
  assert.ok(isCustomCard(4890) && isTradeLocked({ playerId: 4890 }) && !hasSystemSale({ playerId: 4890 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4890, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612150011_fco_custom_card_gullit.sql', 'utf8');
  assert.ok(sql.includes("(4890, 'Gullit · MY')") && sql.includes("(4890,'my')") && sql.includes("('MYCARD-4890', 4890, 4890)"));
});

test('thẻ riêng Bao Bao ST 4891: mùa MY, ST, OVR 136, Việt Nam, CSA vàng Chuyên gia vô lê, team color Real (Madrid, lịch sử CLB chung tên); không bán, BP 0', () => {
  const p = players.find(x => x.id === 4891)!;
  assert.equal(p.name, 'Bao Bao'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4891, level: 1 }), 136);
  assert.equal(goldTraitOf(4891)?.name, 'Chuyên gia vô lê');
  assert.ok(extraOf(4891) && physicalOf(4891)?.height);
  assert.ok(playerClubs(p).includes('Madrid'));
  for (const f of ['my-4891-card.webp', 'my-over/4891.webp', 'portraits/custom/mycard-bao-bao-st.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4891), 'mycard-bao-bao-st');
  assert.ok(isCustomCard(4891) && isTradeLocked({ playerId: 4891 }) && !hasSystemSale({ playerId: 4891 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4891, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612160005_fco_custom_card_bao_bao_st.sql', 'utf8');
  assert.ok(sql.includes("(4891, 'Bao Bao · MY ST')") && sql.includes("(4891,'my')") && sql.includes("('MYCARD-4891', 4891, 4891)"));
});

test('thẻ riêng Bao Bao CAM 4892: mùa MY, CAM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, team color Real (Madrid, lịch sử CLB chung tên); không bán, BP 0', () => {
  const p = players.find(x => x.id === 4892)!;
  assert.equal(p.name, 'Bao Bao'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CAM'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4892, level: 1 }), 136);
  assert.equal(goldTraitOf(4892)?.name, 'Dứt điểm 1 chạm');
  assert.ok(extraOf(4892) && physicalOf(4892)?.height);
  assert.deepEqual(playerClubs(p), ['Madrid']);
  for (const f of ['my-4892-card.webp', 'my-over/4892.webp', 'portraits/custom/mycard-bao-bao-cam.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4892), 'mycard-bao-bao-cam');
  assert.ok(isCustomCard(4892) && isTradeLocked({ playerId: 4892 }) && !hasSystemSale({ playerId: 4892 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4892, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612160006_fco_custom_card_bao_bao_cam.sql', 'utf8');
  assert.ok(sql.includes("(4892, 'Bao Bao · MY CAM')") && sql.includes("(4892,'my')") && sql.includes("('MYCARD-4892', 4892, 4892)"));
});

test('thẻ riêng Sicon 4893: mùa EL, ST, OVR 136, Việt Nam (cờ VN dán đè nền Eusébio 4089), CSA vàng Ảo thuật gia; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4893)!;
  assert.equal(p.name, 'Sicon'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 37);
  assert.equal(ovr({ playerId: 4893, level: 1 }), 136);
  assert.equal(goldTraitOf(4893)?.name, 'Ảo thuật gia');
  assert.ok(extraOf(4893) && physicalOf(4893)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4893, [^\n]*base=4089, pos=4089, wage=4089, alpha=True, flagpng='VN', crop=/);
  for (const f of ['el-4893-card.webp', 'el-4893-fx.webp', 'el-over/4893.webp', 'portraits/custom/mycard-sicon.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4893), 'mycard-sicon');
  assert.ok(isCustomCard(4893) && isTradeLocked({ playerId: 4893 }) && !hasSystemSale({ playerId: 4893 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4893, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612160007_fco_custom_card_sicon.sql', 'utf8');
  assert.ok(sql.includes("(4893, 'Sicon · EL')") && sql.includes("(4893,'el')") && sql.includes("('MYCARD-4893', 4893, 4893)"));
});

test('thẻ riêng Filippo Inzaghi 4894: mùa EL, ST, OVR 130, Ý (nền Pirlo 4111, chữ ST + lương 33 của Zamorano 4163), CSA vàng Sát thủ băng cắt; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4894)!;
  assert.equal(p.name, 'Filippo Inzaghi'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'IT'); assert.equal(p.wage, 33);
  assert.equal(ovr({ playerId: 4894, level: 1 }), 130);
  assert.equal(goldTraitOf(4894)?.name, 'Sát thủ băng cắt');
  assert.ok(extraOf(4894) && physicalOf(4894)?.height === 181);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4894, [^\n]*base=4111, pos=4163, wage=4163, cut='person'/);
  for (const f of ['el-4894-card.webp', 'el-4894-fx.webp', 'el-over/4894.webp', 'portraits/custom/mycard-inzaghi.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4894), 'mycard-inzaghi');
  assert.ok(isCustomCard(4894) && isTradeLocked({ playerId: 4894 }) && !hasSystemSale({ playerId: 4894 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4894, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612160008_fco_custom_card_inzaghi.sql', 'utf8');
  assert.ok(sql.includes("(4894, 'Filippo Inzaghi · EL')") && sql.includes("(4894,'el')") && sql.includes("('MYCARD-4894', 4894, 4894)"));
});

test('thẻ riêng Vũ Mạnh Cường 4895: mùa MY, ST, OVR 130, Việt Nam, lương 32, CSA vàng Sát thủ băng cắt; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4895)!;
  assert.equal(p.name, 'Vũ Mạnh Cường'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 32);
  assert.equal(ovr({ playerId: 4895, level: 1 }), 130);
  assert.equal(goldTraitOf(4895)?.name, 'Sát thủ băng cắt');
  assert.ok(extraOf(4895) && physicalOf(4895)?.height);
  for (const f of ['my-4895-card.webp', 'my-over/4895.webp', 'portraits/custom/mycard-vu-manh-cuong.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4895), 'mycard-vu-manh-cuong');
  assert.deepEqual(playerClubs(p), ['Manchester Đỏ']);   // team color MU (người dùng 2026-12-20), trên thẻ vẫn "Tự do"
  assert.ok(isCustomCard(4895) && isTradeLocked({ playerId: 4895 }) && !hasSystemSale({ playerId: 4895 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4895, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612160009_fco_custom_card_vu_manh_cuong.sql', 'utf8');
  assert.ok(sql.includes("(4895, 'Vũ Mạnh Cường · MY')") && sql.includes("(4895,'my')") && sql.includes("('MYCARD-4895', 4895, 4895)"));
});

test('thẻ riêng Tabi IP 4896: mùa IP, CM, OVR 130, Việt Nam, lương 33, CSA vàng Nhạc trưởng; nền Park Ji Sung IP 351; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4896)!;
  assert.equal(p.name, 'Tabi'); assert.equal(p.tier, 'prime'); assert.equal(p.pos, 'CM'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 33);
  assert.equal(ovr({ playerId: 4896, level: 1 }), 130);
  assert.equal(goldTraitOf(4896)?.name, 'Nhạc trưởng');
  assert.ok(extraOf(4896) && physicalOf(4896)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4896, [^\n]*base=351, pos=323, flagcard=323,/);
  for (const css of ['src/card-names.css', 'src/itm-badges.css', 'src/prime-cards.css']) assert.match(readFileSync(css, 'utf8'), /\.face-4896\{/, css);
  for (const f of ['prime-4896-card.webp', 'ip-over/4896.webp', 'portraits/custom/mycard-tabi.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4896), 'mycard-tabi');
  assert.ok(isCustomCard(4896) && isTradeLocked({ playerId: 4896 }) && !hasSystemSale({ playerId: 4896 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4896, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612160010_fco_custom_card_tabi.sql', 'utf8');
  assert.ok(sql.includes("(4896, 'Tabi · IP CM')") && sql.includes("(4896,'prime')") && sql.includes("('MYCARD-4896', 4896, 4896)"));
});

test('thẻ riêng duyzozo12 4897: mùa EL, LW, OVR 130, Việt Nam (cờ VN dán đè nền Eusébio 4089), lương 33, CSA vàng Ảo thuật gia; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4897)!;
  assert.equal(p.name, 'duyzozo12'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'LW'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 33);
  assert.equal(ovr({ playerId: 4897, level: 1 }), 130);
  assert.equal(goldTraitOf(4897)?.name, 'Ảo thuật gia');
  assert.ok(extraOf(4897) && physicalOf(4897)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4897, [^\n]*base=4089, pos=4162, wage=4162, alpha=True, flagpng='VN'/);
  for (const f of ['el-4897-card.webp', 'el-4897-fx.webp', 'el-over/4897.webp', 'portraits/custom/mycard-duyzozo12.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4897), 'mycard-duyzozo12');
  assert.ok(isCustomCard(4897) && isTradeLocked({ playerId: 4897 }) && !hasSystemSale({ playerId: 4897 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4897, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612160011_fco_custom_card_duyzozo12.sql', 'utf8');
  assert.ok(sql.includes("(4897, 'duyzozo12 · EL')") && sql.includes("(4897,'el')") && sql.includes("('MYCARD-4897', 4897, 4897)"));
});

test('thẻ riêng Nhót 4898: mùa MY, CB, OVR 136, Việt Nam, CSA vàng Chặn đà tấn công; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4898)!;
  assert.equal(p.name, 'Nhót'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CB'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4898, level: 1 }), 136);
  assert.equal(goldTraitOf(4898)?.name, 'Chặn đà tấn công');
  assert.ok(extraOf(4898) && physicalOf(4898)?.height);
  for (const f of ['my-4898-card.webp', 'my-over/4898.webp', 'portraits/custom/mycard-nhot.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4898), 'mycard-nhot');
  assert.ok(isCustomCard(4898) && isTradeLocked({ playerId: 4898 }) && !hasSystemSale({ playerId: 4898 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4898, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612160012_fco_custom_card_nhot.sql', 'utf8');
  assert.ok(sql.includes("(4898, 'Nhót · MY')") && sql.includes("(4898,'my')") && sql.includes("('MYCARD-4898', 4898, 4898)"));
});

test('thẻ riêng N.Khai 4899: mùa MY, CDM, OVR 134, lương 35, Việt Nam, CSA vàng Dứt điểm 1 chạm, team color Bayern; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4899)!;
  assert.equal(p.name, 'N.Khai'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CDM'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 35);
  assert.equal(ovr({ playerId: 4899, level: 1 }), 134);
  assert.equal(goldTraitOf(4899)?.name, 'Dứt điểm 1 chạm');
  assert.ok(extraOf(4899) && physicalOf(4899)?.height);
  assert.deepEqual(playerClubs(p), ['Bayern']);
  for (const f of ['my-4899-card.webp', 'my-over/4899.webp', 'portraits/custom/mycard-n-khai.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4899), 'mycard-n-khai');
  assert.ok(isCustomCard(4899) && isTradeLocked({ playerId: 4899 }) && !hasSystemSale({ playerId: 4899 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4899, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612160013_fco_custom_card_n_khai.sql', 'utf8');
  assert.ok(sql.includes("(4899, 'N.Khai · MY')") && sql.includes("(4899,'my')") && sql.includes("('MYCARD-4899', 4899, 4899)"));
});

test('thẻ riêng Khoi Nguyen 4900: mùa ITM, LW, OVR 130, lương 34, Việt Nam, CSA vàng Bậc thầy chạy chỗ, team color Barça; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4900)!;
  assert.equal(p.name, 'Khoi Nguyen'); assert.equal(p.tier, 'eternal'); assert.equal(p.pos, 'LW'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 34);
  assert.equal(ovr({ playerId: 4900, level: 1 }), 130);
  assert.equal(goldTraitOf(4900)?.name, 'Bậc thầy chạy chỗ');
  assert.ok(extraOf(4900) && physicalOf(4900)?.height);
  assert.deepEqual(playerClubs(p), ['Barcelona']);
  for (const f of ['itm-faces/4900.webp', 'itm-over-v2/4900.webp', 'portraits/custom/mycard-khoi-nguyen.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4900), 'mycard-khoi-nguyen');
  assert.ok(isCustomCard(4900) && isTradeLocked({ playerId: 4900 }) && !hasSystemSale({ playerId: 4900 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4900, level }).price, 0);
  const css = readFileSync('src/card-names.css', 'utf8') + readFileSync('src/itm-badges.css', 'utf8');
  assert.ok(css.includes('.face-4900{--nx:') && css.includes('.face-4900{--ibx:'));
  const sql = readFileSync('supabase/migrations/202612190008_fco_custom_card_khoi_nguyen.sql', 'utf8');
  assert.ok(sql.includes("(4900, 'Khoi Nguyen · ITM')") && sql.includes("(4900,'eternal')") && sql.includes("('MYCARD-4900', 4900, 4900)"));
});

test('thẻ riêng Sully IP 4901: mùa IP, ST, OVR 136, Việt Nam, lương 38, CSA vàng Ảo thuật gia; nền M. van Basten IP 378; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4901)!;
  assert.equal(p.name, 'Sully'); assert.equal(p.tier, 'prime'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 38);
  assert.equal(ovr({ playerId: 4901, level: 1 }), 136);
  assert.equal(goldTraitOf(4901)?.name, 'Ảo thuật gia');
  assert.ok(extraOf(4901) && physicalOf(4901)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4901, [^\n]*base=378, flagcard=323,/);
  for (const css of ['src/card-names.css', 'src/itm-badges.css', 'src/prime-cards.css']) assert.match(readFileSync(css, 'utf8'), /\.face-4901\{/, css);
  for (const f of ['prime-4901-card.webp', 'ip-over/4901.webp', 'portraits/custom/mycard-sully.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4901), 'mycard-sully');
  assert.ok(isCustomCard(4901) && isTradeLocked({ playerId: 4901 }) && !hasSystemSale({ playerId: 4901 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4901, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612190009_fco_custom_card_sully.sql', 'utf8');
  assert.ok(sql.includes("(4901, 'Sully · IP ST')") && sql.includes("(4901,'prime')") && sql.includes("('MYCARD-4901', 4901, 4901)"));
});

test('thẻ riêng Triệu Vân 4902: mùa EL, ST, OVR 132, Trung Quốc (cờ CN dán đè nền Zamorano 4163), lương 33, CSA vàng Bậc thầy chạy chỗ, team color Juventus; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4902)!;
  assert.equal(p.name, 'Triệu Vân'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'ST'); assert.equal(p.nation, 'Trung Quốc'); assert.equal(p.flag, 'CN'); assert.equal(p.wage, 33);
  assert.equal(ovr({ playerId: 4902, level: 1 }), 132);
  assert.equal(goldTraitOf(4902)?.name, 'Bậc thầy chạy chỗ');
  assert.ok(extraOf(4902) && physicalOf(4902)?.height);
  assert.deepEqual(playerClubs(p), ['Juventus']);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4902, [^\n]*base=4163, pos=4163, wage=4163, alpha=True, flagpng='CN'/);
  assert.ok(JSON.parse(readFileSync('src/flag-assets.json', 'utf8')).CN.includes('flag-icons-cn'));
  for (const f of ['el-4902-card.webp', 'el-4902-fx.webp', 'el-over/4902.webp', 'portraits/custom/mycard-trieu-van.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4902), 'mycard-trieu-van');
  assert.ok(isCustomCard(4902) && isTradeLocked({ playerId: 4902 }) && !hasSystemSale({ playerId: 4902 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4902, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612190010_fco_custom_card_trieu_van.sql', 'utf8');
  assert.ok(sql.includes("(4902, 'Triệu Vân · EL')") && sql.includes("(4902,'el')") && sql.includes("('MYCARD-4902', 4902, 4902)"));
});

test('thẻ riêng Hndzai 4903: mùa MY, CM, OVR 136, Việt Nam, CSA vàng Chặn đà tấn công, team color Real; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4903)!;
  assert.deepEqual(playerClubs(p), ['Madrid']);
  assert.equal(p.name, 'Hndzai'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CM'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4903, level: 1 }), 136);
  assert.equal(goldTraitOf(4903)?.name, 'Chặn đà tấn công');
  assert.ok(extraOf(4903) && physicalOf(4903)?.height);
  for (const f of ['my-4903-card.webp', 'my-over/4903.webp', 'portraits/custom/mycard-hndzai.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4903), 'mycard-hndzai');
  assert.ok(isCustomCard(4903) && isTradeLocked({ playerId: 4903 }) && !hasSystemSale({ playerId: 4903 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4903, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612190011_fco_custom_card_hndzai.sql', 'utf8');
  assert.ok(sql.includes("(4903, 'Hndzai · MY')") && sql.includes("(4903,'my')") && sql.includes("('MYCARD-4903', 4903, 4903)"));
});

test('thẻ riêng Miu IP 4904: mùa IP, RW, OVR 136, Việt Nam, lương 37, CSA vàng Ảo thuật gia; nền G. Best IP 362; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4904)!;
  assert.equal(p.name, 'Miu'); assert.equal(p.tier, 'prime'); assert.equal(p.pos, 'RW'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 37);
  assert.equal(ovr({ playerId: 4904, level: 1 }), 136);
  assert.equal(goldTraitOf(4904)?.name, 'Ảo thuật gia');
  assert.ok(playerClubs(p).includes('Chelsea'));   // team color Chelsea (người dùng 2026-12-20)
  assert.ok(extraOf(4904) && physicalOf(4904)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4904, [^\n]*base=362, flagcard=323,/);
  for (const css of ['src/card-names.css', 'src/itm-badges.css', 'src/prime-cards.css']) assert.match(readFileSync(css, 'utf8'), /\.face-4904\{/, css);
  for (const f of ['prime-4904-card.webp', 'ip-over/4904.webp', 'portraits/custom/mycard-miu.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4904), 'mycard-miu');
  assert.ok(isCustomCard(4904) && isTradeLocked({ playerId: 4904 }) && !hasSystemSale({ playerId: 4904 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4904, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612190012_fco_custom_card_miu.sql', 'utf8');
  assert.ok(sql.includes("(4904, 'Miu · IP RW')") && sql.includes("(4904,'prime')") && sql.includes("('MYCARD-4904', 4904, 4904)"));
});

test('thẻ riêng Kem 4905: mùa EL, ST, OVR 131, Việt Nam (cờ VN dán đè nền D. Forlán 4154), lương 35, CSA vàng Bậc thầy chạy chỗ, team color Chelsea; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4905)!;
  assert.equal(p.name, 'Kem'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'ST'); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 35);
  assert.equal(ovr({ playerId: 4905, level: 1 }), 131);
  assert.equal(goldTraitOf(4905)?.name, 'Bậc thầy chạy chỗ');
  assert.ok(extraOf(4905) && physicalOf(4905)?.height);
  assert.deepEqual(playerClubs(p), ['Chelsea']);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4905, [^\n]*base=4154, pos=4154, wage=4154, alpha=True, flagpng='VN'/);
  for (const f of ['el-4905-card.webp', 'el-4905-fx.webp', 'el-over/4905.webp', 'portraits/custom/mycard-kem.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4905), 'mycard-kem');
  assert.ok(isCustomCard(4905) && isTradeLocked({ playerId: 4905 }) && !hasSystemSale({ playerId: 4905 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4905, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612190013_fco_custom_card_kem.sql', 'utf8');
  assert.ok(sql.includes("(4905, 'Kem · EL')") && sql.includes("(4905,'el')") && sql.includes("('MYCARD-4905', 4905, 4905)"));
});

test('thẻ riêng An 4906: mùa MY, CB, OVR 130, Việt Nam, CSA vàng Cao thủ tắc bóng, team color Paris; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4906)!;
  assert.equal(p.name, 'An'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CB'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 32);
  assert.equal(ovr({ playerId: 4906, level: 1 }), 130);
  assert.equal(goldTraitOf(4906)?.name, 'Cao thủ tắc bóng');
  assert.deepEqual(playerClubs(p), ['Paris']);
  assert.ok(extraOf(4906) && physicalOf(4906)?.height);
  for (const f of ['my-4906-card.webp', 'my-over/4906.webp', 'portraits/custom/mycard-an.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4906), 'mycard-an');
  assert.ok(isCustomCard(4906) && isTradeLocked({ playerId: 4906 }) && !hasSystemSale({ playerId: 4906 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4906, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612190014_fco_custom_card_an.sql', 'utf8');
  assert.ok(sql.includes("(4906, 'An · MY')") && sql.includes("(4906,'my')") && sql.includes("('MYCARD-4906', 4906, 4906)"));
});

test('thẻ riêng Waguri 4907: mùa MY, LW, OVR 130, Việt Nam, CSA vàng Bậc thầy chạy chỗ, team color AC Milan; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4907)!;
  assert.equal(p.name, 'Waguri'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'LW'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 32);
  assert.equal(ovr({ playerId: 4907, level: 1 }), 130);
  assert.equal(goldTraitOf(4907)?.name, 'Bậc thầy chạy chỗ');
  assert.ok(extraOf(4907) && physicalOf(4907)?.height);
  assert.deepEqual(playerClubs(p), ['Milano']);
  for (const f of ['my-4907-card.webp', 'my-over/4907.webp', 'portraits/custom/mycard-waguri.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4907), 'mycard-waguri');
  assert.ok(isCustomCard(4907) && isTradeLocked({ playerId: 4907 }) && !hasSystemSale({ playerId: 4907 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4907, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612190015_fco_custom_card_waguri.sql', 'utf8');
  assert.ok(sql.includes("(4907, 'Waguri · MY')") && sql.includes("(4907,'my')") && sql.includes("('MYCARD-4907', 4907, 4907)"));
});

test('thẻ riêng Bao Bao CM 4908: mùa MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, team color Real (Madrid, lịch sử CLB chung tên); không bán, BP 0', () => {
  const p = players.find(x => x.id === 4908)!;
  assert.equal(p.name, 'Bao Bao'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CM'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4908, level: 1 }), 136);
  assert.equal(goldTraitOf(4908)?.name, 'Dứt điểm 1 chạm');
  assert.ok(extraOf(4908) && physicalOf(4908)?.height);
  assert.deepEqual(playerClubs(p), ['Madrid']);
  for (const f of ['my-4908-card.webp', 'my-over/4908.webp', 'portraits/custom/mycard-bao-bao-cm.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4908), 'mycard-bao-bao-cm');
  assert.ok(isCustomCard(4908) && isTradeLocked({ playerId: 4908 }) && !hasSystemSale({ playerId: 4908 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4908, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612190016_fco_custom_card_bao_bao_cm.sql', 'utf8');
  assert.ok(sql.includes("(4908, 'Bao Bao · MY CM')") && sql.includes("(4908,'my')") && sql.includes("('MYCARD-4908', 4908, 4908)"));
});

test('thẻ riêng Bao Bao CM thứ hai 4909: mùa MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, team color Real (Madrid, lịch sử CLB chung tên); không bán, BP 0', () => {
  const p = players.find(x => x.id === 4909)!;
  assert.equal(p.name, 'Bao Bao'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CM'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4909, level: 1 }), 136);
  assert.equal(goldTraitOf(4909)?.name, 'Dứt điểm 1 chạm');
  assert.ok(extraOf(4909) && physicalOf(4909)?.height);
  assert.deepEqual(playerClubs(p), ['Madrid']);
  for (const f of ['my-4909-card.webp', 'my-over/4909.webp', 'portraits/custom/mycard-bao-bao-cm2.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4909), 'mycard-bao-bao-cm2');
  assert.ok(isCustomCard(4909) && isTradeLocked({ playerId: 4909 }) && !hasSystemSale({ playerId: 4909 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4909, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612190017_fco_custom_card_bao_bao_cm2.sql', 'utf8');
  assert.ok(sql.includes("(4909, 'Bao Bao · MY CM 2')") && sql.includes("(4909,'my')") && sql.includes("('MYCARD-4909', 4909, 4909)"));
});

test('thẻ riêng Bao Bao CB 4910: mùa MY, CB, OVR 136, Việt Nam, CSA vàng Chặn đà tấn công, team color Real (Madrid, lịch sử CLB chung tên); không bán, BP 0', () => {
  const p = players.find(x => x.id === 4910)!;
  assert.equal(p.name, 'Bao Bao'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CB'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4910, level: 1 }), 136);
  assert.equal(goldTraitOf(4910)?.name, 'Chặn đà tấn công');
  assert.ok(extraOf(4910) && physicalOf(4910)?.height);
  assert.deepEqual(playerClubs(p), ['Madrid']);
  for (const f of ['my-4910-card.webp', 'my-over/4910.webp', 'portraits/custom/mycard-bao-bao-cb.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4910), 'mycard-bao-bao-cb');
  assert.ok(portraitOf(4910)?.endsWith('/portraits/custom/mycard-bao-bao-cb-v2.webp') && existsSync('public/assets/portraits/custom/mycard-bao-bao-cb-v2.webp'));   // 2026-12-19: đổi miniface sau khi đã phát hành → file -v2, mã giữ nguyên
  assert.ok(isCustomCard(4910) && isTradeLocked({ playerId: 4910 }) && !hasSystemSale({ playerId: 4910 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4910, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612190018_fco_custom_card_bao_bao_cb.sql', 'utf8');
  assert.ok(sql.includes("(4910, 'Bao Bao · MY CB')") && sql.includes("(4910,'my')") && sql.includes("('MYCARD-4910', 4910, 4910)"));
});

test('thẻ riêng Bao Bao CAM thứ hai 4911: mùa MY, CAM, OVR 136, Việt Nam, chỉ số ẩn Thánh chuyền bóng + CSA vàng Nhạc trưởng, team color Real (Madrid, lịch sử CLB chung tên); không bán, BP 0', () => {
  const p = players.find(x => x.id === 4911)!;
  assert.equal(p.name, 'Bao Bao'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CAM'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4911, level: 1 }), 136);
  assert.equal(goldTraitOf(4911)?.name, 'Nhạc trưởng');
  assert.ok(extraOf(4911) && physicalOf(4911)?.height);
  assert.ok(JSON.parse(readFileSync('src/player-extra.json', 'utf8')).cards['4911'][3].includes(27));   // 27 = Thánh chuyền bóng (chỉ số ẩn thường)
  assert.deepEqual(playerClubs(p), ['Madrid']);
  for (const f of ['my-4911-card.webp', 'my-over/4911.webp', 'portraits/custom/mycard-bao-bao-cam2.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4911), 'mycard-bao-bao-cam2');
  assert.ok(isCustomCard(4911) && isTradeLocked({ playerId: 4911 }) && !hasSystemSale({ playerId: 4911 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4911, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612190019_fco_custom_card_bao_bao_cam2.sql', 'utf8');
  assert.ok(sql.includes("(4911, 'Bao Bao · MY CAM 2')") && sql.includes("(4911,'my')") && sql.includes("('MYCARD-4911', 4911, 4911)"));
});

test('thẻ riêng Bao Bao GK 4912: mùa MY, GK, OVR 136, Việt Nam, CSA vàng GK Bắt bài Sút xa, team color Real (Madrid, lịch sử CLB chung tên); không bán, BP 0', () => {
  const p = players.find(x => x.id === 4912)!;
  assert.equal(p.name, 'Bao Bao'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'GK'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4912, level: 1 }), 136);
  assert.equal(goldTraitOf(4912)?.name, 'GK Bắt bài Sút xa');
  assert.ok(extraOf(4912) && physicalOf(4912)?.height);
  assert.deepEqual(playerClubs(p), ['Madrid']);
  for (const f of ['my-4912-card.webp', 'my-over/4912.webp', 'portraits/custom/mycard-bao-bao-gk.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4912), 'mycard-bao-bao-gk');
  assert.ok(isCustomCard(4912) && isTradeLocked({ playerId: 4912 }) && !hasSystemSale({ playerId: 4912 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4912, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612190020_fco_custom_card_bao_bao_gk.sql', 'utf8');
  assert.ok(sql.includes("(4912, 'Bao Bao · MY GK')") && sql.includes("(4912,'my')") && sql.includes("('MYCARD-4912', 4912, 4912)"));
});

test('thẻ riêng ATHU 4913: mùa MY, ST, OVR 132, Việt Nam, CSA vàng Bậc thầy chạy chỗ, team color Real; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4913)!;
  assert.equal(p.name, 'ATHU'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 34);
  assert.equal(ovr({ playerId: 4913, level: 1 }), 132);
  assert.equal(goldTraitOf(4913)?.name, 'Bậc thầy chạy chỗ');
  assert.ok(extraOf(4913) && physicalOf(4913)?.height);
  assert.deepEqual(playerClubs(p), ['Madrid']);
  for (const f of ['my-4913-card-v2.webp', 'my-over/4913-v2.webp', 'portraits/custom/mycard-athu.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4913), 'mycard-athu');
  assert.ok(isCustomCard(4913) && isTradeLocked({ playerId: 4913 }) && !hasSystemSale({ playerId: 4913 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4913, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612190021_fco_custom_card_athu.sql', 'utf8');
  assert.ok(sql.includes("(4913, 'ATHU · MY')") && sql.includes("(4913,'my')") && sql.includes("('MYCARD-4913', 4913, 4913)"));
});

test('thẻ riêng Cu Emm 4914: mùa MY, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, team color Real; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4914)!;
  assert.equal(p.name, 'Cu Emm'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4914, level: 1 }), 136);
  assert.equal(goldTraitOf(4914)?.name, 'Bậc thầy chạy chỗ');
  assert.ok(extraOf(4914) && physicalOf(4914)?.height);
  assert.deepEqual(playerClubs(p), ['Madrid']);
  for (const f of ['my-4914-card.webp', 'my-over/4914.webp', 'portraits/custom/mycard-cu-emm.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4914), 'mycard-cu-emm');
  assert.ok(isCustomCard(4914) && isTradeLocked({ playerId: 4914 }) && !hasSystemSale({ playerId: 4914 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4914, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612200004_fco_custom_card_cu_emm.sql', 'utf8');
  assert.ok(sql.includes("(4914, 'Cu Emm · MY')") && sql.includes("(4914,'my')") && sql.includes("('MYCARD-4914', 4914, 4914)"));
});

test('thẻ riêng Alessandro Costacurta 4915: mùa EL, CB, OVR 136, Ý (nền + CB Nesta 4114, lương 37 Beckenbauer 4091), CSA vàng Siêu đánh chặn, team color Real; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4915)!;
  assert.equal(p.name, 'Alessandro Costacurta'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'CB'); assert.equal(p.nation, 'Ý'); assert.equal(p.flag, 'IT'); assert.equal(p.wage, 37);
  assert.equal(ovr({ playerId: 4915, level: 1 }), 136);
  assert.equal(goldTraitOf(4915)?.name, 'Siêu đánh chặn');
  assert.ok(extraOf(4915) && physicalOf(4915)?.height === 183);
  assert.ok(playerClubs(p).includes('Madrid'));
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4915, [^\n]*base=4114, pos=4114, wage=4091, alpha=True/);
  for (const f of ['el-4915-card.webp', 'el-4915-fx.webp', 'el-over/4915.webp', 'portraits/custom/mycard-costacurta.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4915), 'mycard-costacurta');
  assert.ok(isCustomCard(4915) && isTradeLocked({ playerId: 4915 }) && !hasSystemSale({ playerId: 4915 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4915, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612200005_fco_custom_card_costacurta.sql', 'utf8');
  assert.ok(sql.includes("(4915, 'Alessandro Costacurta · EL')") && sql.includes("(4915,'el')") && sql.includes("('MYCARD-4915', 4915, 4915)"));
});

test('thẻ riêng Doraemon 4916: mùa MY, RB, OVR 132, Việt Nam, lương 34, CSA vàng Chặn đà tấn công + 5 chỉ số ẩn theo ảnh, team color MU; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4916)!;
  assert.equal(p.name, 'Doraemon'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'RB'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 34);
  assert.equal(ovr({ playerId: 4916, level: 1 }), 132);
  assert.equal(goldTraitOf(4916)?.name, 'Chặn đà tấn công');
  for (const t of [29, 28, 22, 10, 7]) assert.ok(extraOf(4916)?.traits.includes(t), `chỉ số ẩn ${t}`);   // Siêu cản phá, Nỗ lực đến cùng, Đánh đầu mạnh, Lãnh đạo, Xoạc bóng
  assert.ok(physicalOf(4916)?.height);
  assert.ok(playerClubs(p).includes('Manchester Đỏ'));
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4916, slug='mycard-doraemon', [^\n]*season='my', pos='RB', wage='34', flag='VN'/);
  for (const f of ['my-4916-card.webp', 'my-over/4916.webp', 'portraits/custom/mycard-doraemon.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4916), 'mycard-doraemon');
  assert.ok(isCustomCard(4916) && isTradeLocked({ playerId: 4916 }) && !hasSystemSale({ playerId: 4916 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4916, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612200006_fco_custom_card_doraemon.sql', 'utf8');
  assert.ok(sql.includes("(4916, 'Doraemon · MY')") && sql.includes("(4916,'my')") && sql.includes("('MYCARD-4916', 4916, 4916)"));
});

test('thẻ riêng Phan Đình Tùng 4917: mùa MY, LW, OVR 136, Việt Nam, lương 36, CSA vàng Bậc thầy chạy chỗ, team color MU + Real; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4917)!;
  assert.equal(p.name, 'Phan Đình Tùng'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'LW'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4917, level: 1 }), 136);
  assert.equal(goldTraitOf(4917)?.name, 'Bậc thầy chạy chỗ');
  assert.deepEqual(playerClubs(p), ['Manchester Đỏ', 'Madrid']);
  assert.ok(extraOf(4917) && physicalOf(4917)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4917, slug='mycard-phan-dinh-tung', [^\n]*season='my', pos='LW', wage='36', flag='VN'/);
  for (const f of ['my-4917-card.webp', 'my-over/4917.webp', 'portraits/custom/mycard-phan-dinh-tung.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4917), 'mycard-phan-dinh-tung');
  assert.ok(isCustomCard(4917) && isTradeLocked({ playerId: 4917 }) && !hasSystemSale({ playerId: 4917 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4917, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612200007_fco_custom_card_phan_dinh_tung.sql', 'utf8');
  assert.ok(sql.includes("(4917, 'Phan Đình Tùng · MY')") && sql.includes("(4917,'my')") && sql.includes("('MYCARD-4917', 4917, 4917)"));
});

test('thẻ riêng Candy 4918: mùa MY, ST, OVR 136, Việt Nam, lương 36, CSA vàng Sát thủ băng cắt; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4918)!;
  assert.equal(p.name, 'Candy'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4918, level: 1 }), 136);
  assert.equal(goldTraitOf(4918)?.name, 'Sát thủ băng cắt');
  assert.ok(extraOf(4918) && physicalOf(4918)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4918, slug='mycard-candy', [^\n]*season='my', pos='ST', wage='36', flag='VN'/);
  for (const f of ['my-4918-card.webp', 'my-over/4918.webp', 'portraits/custom/mycard-candy.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4918), 'mycard-candy');
  assert.ok(isCustomCard(4918) && isTradeLocked({ playerId: 4918 }) && !hasSystemSale({ playerId: 4918 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4918, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612200008_fco_custom_card_candy.sql', 'utf8');
  assert.ok(sql.includes("(4918, 'Candy · MY')") && sql.includes("(4918,'my')") && sql.includes("('MYCARD-4918', 4918, 4918)"));
});

test('thẻ riêng N.Tungr 4919: mùa DB, ST, OVR 130, Việt Nam, lương 32, CSA vàng Sát thủ băng cắt, team color Barça; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4919)!;
  assert.equal(p.name, 'N.Tungr'); assert.equal(p.tier, 'db'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 32);
  assert.equal(ovr({ playerId: 4919, level: 1 }), 130);
  assert.equal(goldTraitOf(4919)?.name, 'Sát thủ băng cắt');
  assert.deepEqual(playerClubs(p), ['Barcelona']);
  assert.match(p.teamLogo!, /db-team\.webp$/);
  assert.ok(extraOf(4919) && physicalOf(4919)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4919, slug='mycard-n-tungr', [^\n]*season='db', pos='ST', wage='32', flag='VN'/);
  for (const f of ['db-4919-card.webp', 'portraits/custom/mycard-n-tungr.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4919), 'mycard-n-tungr');
  assert.ok(isCustomCard(4919) && isTradeLocked({ playerId: 4919 }) && !hasSystemSale({ playerId: 4919 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4919, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612200009_fco_custom_card_n_tungr.sql', 'utf8');
  assert.ok(sql.includes("(4919, 'N.Tungr · DB')") && sql.includes("(4919,'db')") && sql.includes("('MYCARD-4919', 4919, 4919)"));
});

test('thẻ riêng Chip 4920: mùa MY, RB, OVR 136, Việt Nam, lương 36, CSA vàng Chuyên gia đeo bám; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4920)!;
  assert.equal(p.name, 'Chip'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'RB'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4920, level: 1 }), 136);
  assert.equal(goldTraitOf(4920)?.name, 'Chuyên gia đeo bám');
  assert.ok(extraOf(4920) && physicalOf(4920)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4920, slug='mycard-chip', [^\n]*season='my', pos='RB', wage='36', flag='VN'/);
  for (const f of ["my-4920-card.webp", "portraits/custom/mycard-chip.webp", "my-over/4920.webp"]) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4920), 'mycard-chip');
  assert.ok(isCustomCard(4920) && isTradeLocked({ playerId: 4920 }) && !hasSystemSale({ playerId: 4920 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4920, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612200010_fco_custom_card_chip.sql', 'utf8');
  assert.ok(sql.includes("(4920, 'Chip · MY')") && sql.includes("(4920,'my')") && sql.includes("('MYCARD-4920', 4920, 4920)"));
});

test('thẻ riêng Thànhh 4921: mùa EL, ST, OVR 130, Việt Nam, lương 33, CSA vàng Ảo thuật gia, team color Real; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4921)!;
  assert.equal(p.name, 'Thànhh'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'ST'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 33);
  assert.equal(ovr({ playerId: 4921, level: 1 }), 130);
  assert.equal(goldTraitOf(4921)?.name, 'Ảo thuật gia');
  assert.deepEqual(playerClubs(p), ['Madrid']);
  assert.ok(extraOf(4921) && physicalOf(4921)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4921, slug='mycard-thanhh', [^\n]*base=4163, pos=4163, wage=4163, alpha=True, flagpng='VN'/);
  for (const f of ["el-4921-card.webp", "portraits/custom/mycard-thanhh.webp", "el-4921-fx.webp", "el-over/4921.webp"]) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4921), 'mycard-thanhh');
  assert.ok(isCustomCard(4921) && isTradeLocked({ playerId: 4921 }) && !hasSystemSale({ playerId: 4921 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4921, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612200011_fco_custom_card_thanhh.sql', 'utf8');
  assert.ok(sql.includes("(4921, 'Thànhh · EL')") && sql.includes("(4921,'el')") && sql.includes("('MYCARD-4921', 4921, 4921)"));
});

test('thẻ riêng Trường con 4922: mùa JUVENTUS, CB, OVR 135, Việt Nam, lương 36, CSA vàng Chặn đà tấn công; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4922)!;
  assert.equal(p.name, 'Trường con'); assert.equal(p.tier, 'juventus'); assert.equal(p.pos, 'CB'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 4922, level: 1 }), 135);
  assert.equal(goldTraitOf(4922)?.name, 'Chặn đà tấn công');
  assert.ok(extraOf(4922) && physicalOf(4922)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4922, slug='mycard-truong-con', [^\n]*season='juventus', base=3731, pos='CB', wage='36', flagpng='VN'/);
  for (const f of ["juventus-4922-card.webp", "portraits/custom/mycard-truong-con.webp"]) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4922), 'mycard-truong-con');
  assert.ok(isCustomCard(4922) && isTradeLocked({ playerId: 4922 }) && !hasSystemSale({ playerId: 4922 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4922, level }).price, 0);
  assert.equal(p.club, 'Juventus'); assert.ok(playerClubs(p).includes('Juventus'));
  const sql = readFileSync('supabase/migrations/202612200012_fco_custom_card_truong_con.sql', 'utf8');
  assert.ok(sql.includes("(4922, 'Trường con · JUVENTUS')") && sql.includes("(4922,'juventus')") && sql.includes("('MYCARD-4922', 4922, 4922)"));
});

test('thẻ riêng Nha Vy 4923: mùa EL, CAM, OVR 130, Việt Nam, lương 33, CSA vàng Ảo thuật gia; không bán, BP 0', () => {
  const p = players.find(x => x.id === 4923)!;
  assert.equal(p.name, 'Nha Vy'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'CAM'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 33);
  assert.equal(ovr({ playerId: 4923, level: 1 }), 130);
  assert.equal(goldTraitOf(4923)?.name, 'Ảo thuật gia');
  assert.ok(extraOf(4923) && physicalOf(4923)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=4923, slug='mycard-nha-vy', [^\n]*base=4156, pos=4156, wage=4163, alpha=True, flagpng='VN'/);
  for (const f of ["el-4923-card.webp", "portraits/custom/mycard-nha-vy.webp", "el-4923-fx.webp", "el-over/4923.webp"]) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(4923), 'mycard-nha-vy');
  assert.ok(isCustomCard(4923) && isTradeLocked({ playerId: 4923 }) && !hasSystemSale({ playerId: 4923 }));
  for (let level = 1; level <= 13; level++) assert.equal(marketQuote({ playerId: 4923, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612200013_fco_custom_card_nha_vy.sql', 'utf8');
  assert.ok(sql.includes("(4923, 'Nha Vy · EL')") && sql.includes("(4923,'el')") && sql.includes("('MYCARD-4923', 4923, 4923)"));
});

test('thẻ riêng Florentino Pérez 5655: mùa PXR, ST, OVR 136, Tây Ban Nha, team color Real, đá mọi vị trí AF + MF; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5655)!;
  assert.equal(p.name, 'Florentino Pérez'); assert.equal(p.tier, 'pxr'); assert.equal(p.pos, 'ST'); assert.equal(p.nation, 'Tây Ban Nha'); assert.equal(p.flag, 'ES'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 5655, level: 1 }), 136);
  assert.equal(goldTraitOf(5655)?.name, 'Bậc thầy chạy chỗ');
  assert.ok(playerClubs(p).includes('Madrid'));
  assert.deepEqual(physicalOf(5655), { height: 180, weight: 85, body: 'To', left: 5, right: 5 });
  assert.deepEqual(playerPositions(p).slice(0, 3), ['ST', 'CAM', 'CM']);
  for (const role of ['ST', 'CF', 'LW', 'RW', 'CAM', 'CM', 'CDM', 'LM', 'RM']) assert.equal(playerPenalty(p, role), 0, role);
  for (const role of ['CB', 'LB', 'RB', 'GK']) assert.ok(playerPenalty(p, role) > 0, role);
  assert.ok(extraOf(5655));
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5655, slug='mycard-florentino-perez', [^\n]*season='pxr', pos='ST', wage='36', flag='ES'/);
  for (const f of ['pxr-5655-card.webp', 'pxr-over/5655.webp', 'portraits/custom/mycard-florentino-perez.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5655), 'mycard-florentino-perez');
  assert.ok(isCustomCard(5655) && isTradeLocked({ playerId: 5655 }) && !hasSystemSale({ playerId: 5655 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5655), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5655, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612260008_fco_custom_card_florentino_perez.sql', 'utf8');
  assert.ok(sql.includes("(5655, 'Florentino Pérez · PXR')") && sql.includes("(5655,'pxr')") && sql.includes("('MYCARD-5655', 5655, 5655)"));
});

test('thẻ riêng Bánh bao 5656: mùa PXR, RW, OVR 136, Việt Nam, team color Real, cao 1m88 chân 5/5; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5656)!;
  assert.equal(p.name, 'Bánh bao'); assert.equal(p.tier, 'pxr'); assert.equal(p.pos, 'RW'); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 5656, level: 1 }), 136);
  assert.equal(goldTraitOf(5656)?.name, 'Bậc thầy chạy chỗ');
  assert.ok(playerClubs(p).includes('Madrid')); assert.ok(extraOf(5656));
  assert.deepEqual(physicalOf(5656), { height: 188, weight: 80, body: 'TB', left: 5, right: 5 });
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5656, slug='mycard-banh-bao', [^\n]*season='pxr', pos='RW', wage='36', flag='VN'/);
  for (const f of ['pxr-5656-card.webp', 'pxr-over/5656.webp', 'portraits/custom/mycard-banh-bao.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5656), 'mycard-banh-bao');
  assert.ok(isCustomCard(5656) && isTradeLocked({ playerId: 5656 }) && !hasSystemSale({ playerId: 5656 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5656), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5656, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612260009_fco_custom_card_banh_bao.sql', 'utf8');
  assert.ok(sql.includes("(5656, 'Bánh bao · PXR')") && sql.includes("(5656,'pxr')") && sql.includes("('MYCARD-5656', 5656, 5656)"));
});

test('thẻ riêng R. Gullit 5657: mùa MY, ST, OVR 136, Hà Lan, team color Chelsea, CSA vàng Sát thủ băng cắt; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5657)!;
  assert.equal(p.name, 'R. Gullit'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.nation, 'Hà Lan'); assert.equal(p.flag, 'NL'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 5657, level: 1 }), 136);
  assert.equal(goldTraitOf(5657)?.name, 'Sát thủ băng cắt');
  assert.equal(p.club, 'Chelsea'); assert.ok(playerClubs(p).includes('Chelsea')); assert.ok(extraOf(5657));
  assert.deepEqual([physicalOf(5657)?.height, physicalOf(5657)?.left, physicalOf(5657)?.right], [191, 5, 5]);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5657, slug='mycard-r-gullit', [^\n]*season='my', pos='ST', wage='36', flag='NL'/);
  for (const f of ['my-5657-card.webp', 'my-over/5657.webp', 'portraits/custom/mycard-r-gullit.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5657), 'mycard-r-gullit'); assert.notEqual(customDefaultOf(4706), 'mycard-r-gullit');
  assert.ok(isCustomCard(5657) && isTradeLocked({ playerId: 5657 }) && !hasSystemSale({ playerId: 5657 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'my')!).pool.some(o => o.player.id === 5657), 'gói MY không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5657, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612260010_fco_custom_card_r_gullit.sql', 'utf8');
  assert.ok(sql.includes("(5657, 'R. Gullit · MY')") && sql.includes("(5657,'my')") && sql.includes("('MYCARD-5657', 5657, 5657)"));
});

test('thẻ riêng Hoàng Bảo 5658: mùa MY, ST, OVR 136, Việt Nam, team color Real, 1m85 78 kg chân 5/5; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5658)!;
  assert.equal(p.name, 'Hoàng Bảo'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 5658, level: 1 }), 136);
  assert.equal(goldTraitOf(5658)?.name, 'Bậc thầy chạy chỗ');
  assert.ok(playerClubs(p).includes('Madrid')); assert.ok(extraOf(5658));
  assert.deepEqual(physicalOf(5658), { height: 185, weight: 78, body: 'TB', left: 5, right: 5 });
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5658, slug='mycard-hoang-bao', [^\n]*season='my', pos='ST', wage='36', flag='VN'/);
  for (const f of ['my-5658-card-v2.webp', 'my-over/5658-v2.webp', 'portraits/custom/mycard-hoang-bao.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5658), 'mycard-hoang-bao');
  assert.ok(isCustomCard(5658) && isTradeLocked({ playerId: 5658 }) && !hasSystemSale({ playerId: 5658 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'my')!).pool.some(o => o.player.id === 5658), 'gói MY không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5658, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612260011_fco_custom_card_hoang_bao.sql', 'utf8');
  assert.ok(sql.includes("(5658, 'Hoàng Bảo · MY')") && sql.includes("(5658,'my')") && sql.includes("('MYCARD-5658', 5658, 5658)"));
});

test('thẻ riêng Patrick 5659: mùa PXR, GK, OVR 136, Tây Ban Nha, team color Barcelona + Real, trái 5 / phải 4; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5659)!;
  assert.equal(p.name, 'Patrick'); assert.equal(p.tier, 'pxr'); assert.equal(p.pos, 'GK'); assert.equal(p.nation, 'Tây Ban Nha'); assert.equal(p.flag, 'ES'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 5659, level: 1 }), 136);
  assert.equal(goldTraitOf(5659)?.name, 'GK Bắt bài Sút xa');
  assert.deepEqual(playerClubs(p), ['Barcelona', 'Madrid']); assert.ok(extraOf(5659));
  assert.deepEqual(physicalOf(5659), { height: 188, weight: 102, body: 'To', left: 5, right: 4 });
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5659, slug='mycard-patrick', [^\n]*season='pxr', pos='GK', wage='36', flag='ES'/);
  for (const f of ['pxr-5659-card.webp', 'pxr-over/5659.webp', 'portraits/custom/mycard-patrick.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5659), 'mycard-patrick');
  assert.ok(isCustomCard(5659) && isTradeLocked({ playerId: 5659 }) && !hasSystemSale({ playerId: 5659 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5659), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5659, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612260012_fco_custom_card_patrick.sql', 'utf8');
  assert.ok(sql.includes("(5659, 'Patrick · PXR')") && sql.includes("(5659,'pxr')") && sql.includes("('MYCARD-5659', 5659, 5659)"));
});

test('thẻ riêng Mohamed ThanhKha 5660: mùa PXR, ST, OVR 130, Ả Rập Xê Út, team color Al Fayha, CSA vàng Bậc thầy chạy chỗ; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5660)!;
  assert.equal(p.name, 'Mohamed ThanhKha'); assert.equal(p.tier, 'pxr'); assert.equal(p.pos, 'ST'); assert.equal(p.nation, 'Ả Rập Xê Út'); assert.equal(p.flag, 'SA'); assert.equal(p.wage, 32);
  assert.equal(ovr({ playerId: 5660, level: 1 }), 130);
  assert.equal(goldTraitOf(5660)?.name, 'Bậc thầy chạy chỗ');
  assert.deepEqual(playerClubs(p), ['Al Fayha']); assert.ok(extraOf(5660) && physicalOf(5660)?.height);
  assert.ok(players.some(q => q.id === 4441 && q.club === p.club), 'cùng khoá CLB với C. Smalling'); assert.ok(players.some(q => q.id !== 5660 && q.nation === p.nation), 'cùng khoá quốc gia');
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5660, slug='mycard-mohamed-thanhkha', [^\n]*season='pxr', pos='ST', wage='32', flag='SA'/);
  for (const f of ['pxr-5660-card.webp', 'pxr-over/5660.webp', 'portraits/custom/mycard-mohamed-thanhkha.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5660), 'mycard-mohamed-thanhkha');
  assert.ok(isCustomCard(5660) && isTradeLocked({ playerId: 5660 }) && !hasSystemSale({ playerId: 5660 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5660), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5660, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612260013_fco_custom_card_mohamed_thanhkha.sql', 'utf8');
  assert.ok(sql.includes("(5660, 'Mohamed ThanhKha · PXR')") && sql.includes("(5660,'pxr')") && sql.includes("('MYCARD-5660', 5660, 5660)"));
});

test('thẻ riêng Gwen 5661: mùa EL, CAM, OVR 136, Việt Nam, team color Real, lương 37, CSA vàng Nhạc trưởng; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5661)!;
  assert.equal(p.name, 'Gwen'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'CAM'); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 37);
  assert.equal(ovr({ playerId: 5661, level: 1 }), 136);
  assert.equal(goldTraitOf(5661)?.name, 'Nhạc trưởng');
  assert.ok(playerClubs(p).includes('Madrid')); assert.ok(extraOf(5661) && physicalOf(5661)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5661, slug='mycard-gwen', [^\n]*base=4088, pos=4088, wage=4091, alpha=True, flagpng='VN'/);
  for (const f of ['el-5661-card.webp', 'portraits/custom/mycard-gwen.webp', 'el-5661-fx.webp', 'el-over/5661.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5661), 'mycard-gwen');
  assert.ok(isCustomCard(5661) && isTradeLocked({ playerId: 5661 }) && !hasSystemSale({ playerId: 5661 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'el')!).pool.some(o => o.player.id === 5661), 'gói EL không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5661, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612260014_fco_custom_card_gwen.sql', 'utf8');
  assert.ok(sql.includes("(5661, 'Gwen · EL')") && sql.includes("(5661,'el')") && sql.includes("('MYCARD-5661', 5661, 5661)"));
});

test('thẻ riêng Ahri 5662: mùa EL, RB, OVR 136, Việt Nam, team color Real, lương 37, CSA vàng Siêu Bứt Tốc; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5662)!;
  assert.equal(p.name, 'Ahri'); assert.equal(p.tier, 'el'); assert.equal(p.pos, 'RB'); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 37);
  assert.equal(ovr({ playerId: 5662, level: 1 }), 136);
  assert.equal(goldTraitOf(5662)?.name, 'Siêu Bứt Tốc');
  assert.ok(playerClubs(p).includes('Madrid')); assert.ok(extraOf(5662) && physicalOf(5662)?.height);
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5662, slug='mycard-ahri', [^\n]*base=4114, pos=4114, wage=4091, pos_rb=True, alpha=True, flagpng='VN'/);
  for (const f of ['el-5662-card.webp', 'portraits/custom/mycard-ahri.webp', 'el-5662-fx.webp', 'el-over/5662.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5662), 'mycard-ahri');
  assert.ok(isCustomCard(5662) && isTradeLocked({ playerId: 5662 }) && !hasSystemSale({ playerId: 5662 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'el')!).pool.some(o => o.player.id === 5662), 'gói EL không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5662, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612260015_fco_custom_card_ahri.sql', 'utf8');
  assert.ok(sql.includes("(5662, 'Ahri · EL')") && sql.includes("(5662,'el')") && sql.includes("('MYCARD-5662', 5662, 5662)"));
});

test('thẻ riêng Lưu Quốc Anh 5663: mùa MY, ST, OVR 136, Việt Nam, team color MU, chân 5/5; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5663)!;
  assert.equal(p.name, 'Lưu Quốc Anh'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 5663, level: 1 }), 136);
  assert.equal(goldTraitOf(5663)?.name, 'Sát thủ băng cắt');
  assert.ok(playerClubs(p).includes('Manchester Đỏ')); assert.ok(extraOf(5663));
  assert.deepEqual(physicalOf(5663), { height: 180, weight: 72, body: 'TB', left: 5, right: 5 });
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5663, slug='mycard-luu-quoc-anh', [^\n]*season='my', pos='ST', wage='36', flag='VN'/);
  for (const f of ['my-5663-card.webp', 'my-over/5663.webp', 'portraits/custom/mycard-luu-quoc-anh.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5663), 'mycard-luu-quoc-anh');
  assert.ok(isCustomCard(5663) && isTradeLocked({ playerId: 5663 }) && !hasSystemSale({ playerId: 5663 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'my')!).pool.some(o => o.player.id === 5663), 'gói MY không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5663, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612260016_fco_custom_card_luu_quoc_anh.sql', 'utf8');
  assert.ok(sql.includes("(5663, 'Lưu Quốc Anh · MY')") && sql.includes("(5663,'my')") && sql.includes("('MYCARD-5663', 5663, 5663)"));
});

test('thẻ riêng Đức Cris 5664: mùa MY, ST, OVR 136, Việt Nam, team color Real, 1m87 chân 5/5, chỉ số như C. Ronaldo MY; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5664)!;
  assert.equal(p.name, 'Đức Cris'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 5664, level: 1 }), 136);
  assert.equal(goldTraitOf(5664)?.name, 'Bậc thầy chạy chỗ');
  assert.ok(playerClubs(p).includes('Madrid')); assert.ok(extraOf(5664));
  assert.deepEqual(physicalOf(5664), { height: 187, weight: 85, body: 'TB', left: 5, right: 5 });
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5664, slug='mycard-duc-cris', [^\n]*season='my', pos='ST', wage='36', flag='VN'/);
  for (const f of ['my-5664-card.webp', 'my-over/5664.webp', 'portraits/custom/mycard-duc-cris.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5664), 'mycard-duc-cris');
  assert.ok(isCustomCard(5664) && isTradeLocked({ playerId: 5664 }) && !hasSystemSale({ playerId: 5664 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'my')!).pool.some(o => o.player.id === 5664), 'gói MY không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5664, level }).price, 0);
  // Người chơi xin "chỉ số kiểu như anh bảy": cùng bộ độ lệch chỉ số với C. Ronaldo mùa MY 4711 (cùng OVR thì cùng chỉ số), cả 5 nhóm GLXH.
  const cr7 = players.find(x => x.id === 4711)!; assert.equal(cr7.name, 'Cristiano Ronaldo');
  assert.deepEqual(allStats(p, 136), allStats(cr7, 136)); assert.deepEqual(statGroups(p), statGroups(cr7));
  const sql = readFileSync('supabase/migrations/202612260018_fco_custom_card_duc_cris.sql', 'utf8');
  assert.ok(sql.includes("(5664, 'Đức Cris · MY')") && sql.includes("(5664,'my')") && sql.includes("('MYCARD-5664', 5664, 5664)"));
});

test('thẻ riêng Trần Bình Prime 5665: mùa PXR, LW, OVR 132, Việt Nam, team color Barcelona, 1m78 thuận chân phải; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5665)!;
  assert.equal(p.name, 'Trần Bình Prime'); assert.equal(p.tier, 'pxr'); assert.equal(p.pos, 'LW'); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 34);
  assert.equal(ovr({ playerId: 5665, level: 1 }), 132);
  assert.equal(goldTraitOf(5665)?.name, 'Ảo thuật gia');
  assert.ok(playerClubs(p).includes('Barcelona')); assert.ok(extraOf(5665));
  assert.deepEqual(physicalOf(5665), { height: 178, weight: 70, body: 'TB', left: 4, right: 5 });
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5665, slug='mycard-tran-binh-prime', [^\n]*season='pxr', pos='LW', wage='34', flag='VN'/);
  for (const f of ['pxr-5665-card.webp', 'pxr-over/5665.webp', 'portraits/custom/mycard-tran-binh-prime.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5665), 'mycard-tran-binh-prime');
  assert.ok(isCustomCard(5665) && isTradeLocked({ playerId: 5665 }) && !hasSystemSale({ playerId: 5665 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5665), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5665, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612260019_fco_custom_card_tran_binh_prime.sql', 'utf8');
  assert.ok(sql.includes("(5665, 'Trần Bình Prime · PXR')") && sql.includes("(5665,'pxr')") && sql.includes("('MYCARD-5665', 5665, 5665)"));
});

test('thẻ riêng MCK 5666: mùa ITM, GK, OVR 132, Việt Nam, team color Real; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5666)!;
  assert.equal(p.name, 'MCK'); assert.equal(p.tier, 'eternal'); assert.equal(p.pos, 'GK'); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 34);
  assert.equal(ovr({ playerId: 5666, level: 1 }), 132);
  assert.equal(goldTraitOf(5666)?.name, 'Phản ứng nhanh (GK)');
  assert.ok(playerClubs(p).includes('Madrid')); assert.ok(extraOf(5666));
  assert.deepEqual(physicalOf(5666), { height: 188, weight: 82, body: 'TB', left: 4, right: 5 });
  assert.match(readFileSync('scripts/add-itm-cards.py', 'utf8'), /dict\(id=5666, slug='mck', [^\n]*pos='yashin', wage='pele'/);
  for (const f of ['itm-faces/5666.webp', 'itm-over-v2/5666.webp', 'portraits/custom/mycard-mck.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5666), 'mycard-mck');
  assert.ok(isCustomCard(5666) && isTradeLocked({ playerId: 5666 }) && !hasSystemSale({ playerId: 5666 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'eternal')!).pool.some(o => o.player.id === 5666), 'gói ITM không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5666, level }).price, 0);
  const css = readFileSync('src/card-names.css', 'utf8') + readFileSync('src/itm-badges.css', 'utf8');
  assert.ok(css.includes('.face-5666{--nx:') && css.includes('.face-5666{--ibx:'));
  const sql = readFileSync('supabase/migrations/202612260020_fco_custom_card_mck.sql', 'utf8');
  assert.ok(sql.includes("(5666, 'MCK · ITM')") && sql.includes("(5666,'eternal')") && sql.includes("('MYCARD-5666', 5666, 5666)"));
});

test('thẻ riêng Lelouch -Vi Britannia 5667: mùa PXR, CAM, OVR 132, team color Nhật Bản + Đức, 1m78 chân 5/5, Thủ = 0 mọi cấp; không bán, BP 0', async () => {
  const { allStats, statGroups, summaryStats } = await import('../src/player-stats.ts');
  const p = players.find(x => x.id === 5667)!;
  assert.equal(p.name, 'Lelouch -Vi Britannia'); assert.equal(p.tier, 'pxr'); assert.equal(p.pos, 'CAM'); assert.equal(p.nation, 'Đức'); assert.equal(p.flag, 'DE'); assert.equal(p.wage, 34);
  assert.equal(ovr({ playerId: 5667, level: 1 }), 132);
  assert.equal(goldTraitOf(5667)?.name, 'Ảo thuật gia');
  assert.deepEqual(playerClubs(p), ['Nhật Bản']); assert.ok(extraOf(5667));
  assert.deepEqual(physicalOf(5667), { height: 178, weight: 60, body: 'Nhỏ', left: 5, right: 5 });
  for (let level = 1; level <= 16; level++) {
    const at = ovr({ playerId: 5667, level }), details = new Map(allStats(p, at).map(s => [s.name, s.value]));
    assert.deepEqual(summaryStats(p, at).filter(s => s.value < 100).map(s => [s.name, s.value]), [['Thủ', 0]]);
    for (const name of ['Kèm người', 'Lấy bóng', 'Cắt bóng', 'Xoạc bóng']) assert.equal(details.get(name), 0, name);
    assert.equal([...details.values()].filter(v => v === 0).length, 4);
    assert.equal(marketQuote({ playerId: 5667, level }).price, 0);
  }
  assert.equal(statGroups(p)[2], -15, 'GLXH: nhóm thủ ở mức sàn');
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5667, slug='mycard-lelouch', [^\n]*season='pxr', pos='CAM', wage='34', flag='DE'/);
  for (const f of ['pxr-5667-card.webp', 'pxr-over/5667.webp', 'portraits/custom/mycard-lelouch.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5667), 'mycard-lelouch');
  assert.ok(isCustomCard(5667) && isTradeLocked({ playerId: 5667 }) && !hasSystemSale({ playerId: 5667 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5667), 'gói PXR không ra thẻ riêng');
  const sql = readFileSync('supabase/migrations/202612260021_fco_custom_card_lelouch.sql', 'utf8');
  assert.ok(sql.includes("(5667, 'Lelouch -Vi Britannia · PXR')") && sql.includes("(5667,'pxr')") && sql.includes("('MYCARD-5667', 5667, 5667)"));
});

test('thẻ riêng Dyadia 5668: mùa MY, ST, OVR 136, Việt Nam, team color AC Milan; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5668)!;
  assert.equal(p.name, 'Dyadia'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'ST'); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 5668, level: 1 }), 136);
  assert.equal(goldTraitOf(5668)?.name, 'Bậc thầy chạy chỗ');
  assert.deepEqual(playerClubs(p), ['Milano']); assert.ok(extraOf(5668));
  assert.deepEqual(physicalOf(5668), { height: 170, weight: 55, body: 'Nhỏ', left: 4, right: 5 });
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5668, slug='mycard-dyadia', [^\n]*season='my', pos='ST', wage='36', flag='VN'/);
  for (const f of ['my-5668-card.webp', 'my-over/5668.webp', 'portraits/custom/mycard-dyadia.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5668), 'mycard-dyadia');
  assert.ok(isCustomCard(5668) && isTradeLocked({ playerId: 5668 }) && !hasSystemSale({ playerId: 5668 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'my')!).pool.some(o => o.player.id === 5668), 'gói MY không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5668, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612260022_fco_custom_card_dyadia.sql', 'utf8');
  assert.ok(sql.includes("(5668, 'Dyadia · MY')") && sql.includes("(5668,'my')") && sql.includes("('MYCARD-5668', 5668, 5668)"));
});

test('thẻ riêng Phùng Khánh Linh 5669: mùa MY, CM, OVR 136, Việt Nam, team color Barcelona, 2m50 chân 5/5; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5669)!;
  assert.equal(p.name, 'Phùng Khánh Linh'); assert.equal(p.tier, 'my'); assert.equal(p.pos, 'CM'); assert.equal(p.nation, 'Việt Nam'); assert.equal(p.flag, 'VN'); assert.equal(p.wage, 36);
  assert.equal(ovr({ playerId: 5669, level: 1 }), 136);
  assert.equal(goldTraitOf(5669)?.name, 'Dứt điểm 1 chạm');
  assert.deepEqual(playerClubs(p), ['Barcelona']); assert.ok(extraOf(5669));
  assert.deepEqual(physicalOf(5669), { height: 250, weight: 110, body: 'Nhỏ', left: 5, right: 5 });
  assert.match(readFileSync('scripts/add-custom-cards.py', 'utf8'), /dict\(id=5669, slug='mycard-phung-khanh-linh', [^\n]*season='my', pos='CM', wage='36', flag='VN'/);
  for (const f of ['my-5669-card.webp', 'my-over/5669.webp', 'portraits/custom/mycard-phung-khanh-linh.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5669), 'mycard-phung-khanh-linh');
  assert.ok(isCustomCard(5669) && isTradeLocked({ playerId: 5669 }) && !hasSystemSale({ playerId: 5669 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'my')!).pool.some(o => o.player.id === 5669), 'gói MY không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5669, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612270001_fco_custom_card_phung_khanh_linh.sql', 'utf8');
  assert.ok(sql.includes("(5669, 'Phùng Khánh Linh · MY')") && sql.includes("(5669,'my')") && sql.includes("('MYCARD-5669', 5669, 5669)"));
});

test('thẻ riêng Keria 5670: mùa PXR, CM, OVR 132, Hàn Quốc, CSA vàng Chặn đà tấn công, club Tottenham; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5670)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Keria', 'pxr', 'CM', 'Hàn Quốc', 'KR', 34]);
  assert.equal(ovr({ playerId: 5670, level: 1 }), 132);
  assert.equal(goldTraitOf(5670)?.name, 'Chặn đà tấn công');
  assert.deepEqual(playerClubs(p), ['Tottenham']); assert.equal(extraOf(5670)!.birth, '2002.10.14');
  assert.deepEqual(physicalOf(5670), { height: 165, weight: 55, body: 'Nhỏ', left: 5, right: 5 });
  for (const f of ['pxr-5670-card.webp', 'pxr-over/5670.webp', 'portraits/custom/mycard-keria.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5670), 'mycard-keria');
  assert.ok(isCustomCard(5670) && isTradeLocked({ playerId: 5670 }) && !hasSystemSale({ playerId: 5670 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5670), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5670, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612270002_fco_custom_card_keria.sql', 'utf8');
  assert.ok(sql.includes("(5670, 'Keria · PXR')") && sql.includes("(5670,'pxr')") && sql.includes("('MYCARD-5670', 5670, 5670)"));
});

test('thẻ riêng Văn Trọng 5671: mùa PXR, LW, OVR 125, Việt Nam, CSA vàng Siêu Bứt Tốc, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5671)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Văn Trọng', 'pxr', 'LW', 'Việt Nam', 'VN', 32]);
  assert.equal(ovr({ playerId: 5671, level: 1 }), 125);
  assert.equal(goldTraitOf(5671)?.name, 'Siêu Bứt Tốc');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5671)!.birth, null);
  assert.deepEqual(physicalOf(5671), { height: 191, weight: 88, body: 'Nhỏ', left: 5, right: 5 });
  for (const f of ['pxr-5671-card.webp', 'pxr-over/5671.webp', 'portraits/custom/mycard-van-trong-lw.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5671), 'mycard-van-trong-lw');
  assert.ok(isCustomCard(5671) && isTradeLocked({ playerId: 5671 }) && !hasSystemSale({ playerId: 5671 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5671), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5671, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612270003_fco_custom_card_van_trong_lw.sql', 'utf8');
  assert.ok(sql.includes("(5671, 'Văn Trọng · PXR')") && sql.includes("(5671,'pxr')") && sql.includes("('MYCARD-5671', 5671, 5671)"));
});

test('thẻ riêng sư tử nhà 5672: mùa PXR, GK, OVR 136, Việt Nam, CSA vàng Phản ứng nhanh (GK), club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5672)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['sư tử nhà', 'pxr', 'GK', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5672, level: 1 }), 136);
  assert.equal(goldTraitOf(5672)?.name, 'Phản ứng nhanh (GK)');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5672)!.birth, null);
  assert.deepEqual(physicalOf(5672), { height: 170, weight: 55, body: 'Nhỏ', left: 4, right: 5 });
  for (const f of ['pxr-5672-card.webp', 'pxr-over/5672.webp', 'portraits/custom/mycard-su-tu-nha.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5672), 'mycard-su-tu-nha');
  assert.ok(isCustomCard(5672) && isTradeLocked({ playerId: 5672 }) && !hasSystemSale({ playerId: 5672 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5672), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5672, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612270005_fco_custom_card_su_tu_nha_name.sql', 'utf8');
  assert.ok(sql.includes("(5672, 'sư tử nhà · PXR')") && sql.includes("(5672,'pxr')") && sql.includes("('MYCARD-5672', 5672, 5672)"));
});

test('thẻ riêng G. Müller 5673: mùa PXR, ST, OVR 130, Đức, CSA vàng Sát thủ băng cắt, club Bayern; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5673)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['G. Müller', 'pxr', 'ST', 'Đức', 'DE', 32]);
  assert.equal(ovr({ playerId: 5673, level: 1 }), 130);
  assert.equal(goldTraitOf(5673)?.name, 'Sát thủ băng cắt');
  assert.deepEqual(playerClubs(p), ['Bayern']); assert.equal(extraOf(5673)!.birth, '1945.11.3');
  assert.deepEqual(physicalOf(5673), { height: 176, weight: 72, body: 'To', left: 5, right: 5 });
  for (const f of ['pxr-5673-card.webp', 'pxr-over/5673.webp', 'portraits/custom/mycard-g-muller.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5673), 'mycard-g-muller');
  assert.ok(isCustomCard(5673) && isTradeLocked({ playerId: 5673 }) && !hasSystemSale({ playerId: 5673 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5673), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5673, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612270010_fco_custom_card_g_muller.sql', 'utf8');
  assert.ok(sql.includes("(5673, 'G. Müller · PXR')") && sql.includes("(5673,'pxr')") && sql.includes("('MYCARD-5673', 5673, 5673)"));
});

test('thẻ riêng Michu 5674: mùa PXR, LW, OVR 136, Tây Ban Nha, CSA vàng Bậc thầy chạy chỗ, club Barcelona; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5674)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Michu', 'pxr', 'LW', 'Tây Ban Nha', 'ES', 36]);
  assert.equal(ovr({ playerId: 5674, level: 1 }), 136);
  assert.equal(goldTraitOf(5674)?.name, 'Bậc thầy chạy chỗ');
  assert.deepEqual(playerClubs(p), ['Barcelona']); assert.equal(extraOf(5674)!.birth, '1986.3.21');
  assert.deepEqual(physicalOf(5674), { height: 185, weight: 80, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5674-card.webp', 'pxr-over/5674.webp', 'portraits/custom/mycard-michu.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5674), 'mycard-michu');
  assert.ok(isCustomCard(5674) && isTradeLocked({ playerId: 5674 }) && !hasSystemSale({ playerId: 5674 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5674), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5674, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612270014_fco_custom_card_michu.sql', 'utf8');
  assert.ok(sql.includes("(5674, 'Michu · PXR')") && sql.includes("(5674,'pxr')") && sql.includes("('MYCARD-5674', 5674, 5674)"));
});

test('thẻ riêng Trần Hà Linh 5675: mùa PXR, RB, OVR 136, Việt Nam, CSA vàng Chuyên gia đeo bám, club Manchester Đỏ; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5675)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Trần Hà Linh', 'pxr', 'RB', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5675, level: 1 }), 136);
  assert.equal(goldTraitOf(5675)?.name, 'Chuyên gia đeo bám');
  assert.deepEqual(playerClubs(p), ['Manchester Đỏ']); assert.equal(extraOf(5675)!.birth, null);
  assert.deepEqual(physicalOf(5675), { height: 180, weight: 78, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5675-card.webp', 'pxr-over/5675.webp', 'portraits/custom/mycard-tran-ha-linh.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5675), 'mycard-tran-ha-linh');
  assert.ok(isCustomCard(5675) && isTradeLocked({ playerId: 5675 }) && !hasSystemSale({ playerId: 5675 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5675), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5675, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612270015_fco_custom_card_tran_ha_linh.sql', 'utf8');
  assert.ok(sql.includes("(5675, 'Trần Hà Linh · PXR')") && sql.includes("(5675,'pxr')") && sql.includes("('MYCARD-5675', 5675, 5675)"));
});

test('thẻ riêng P.Cam 5676: mùa DB, CB, OVR 130, Việt Nam, CSA vàng Siêu đánh chặn, club Milano; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5676)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['P.Cam', 'db', 'CB', 'Việt Nam', 'VN', 32]);
  assert.equal(ovr({ playerId: 5676, level: 1 }), 130);
  assert.equal(goldTraitOf(5676)?.name, 'Siêu đánh chặn');
  assert.deepEqual(playerClubs(p), ['Milano']); assert.equal(extraOf(5676)!.birth, null);
  assert.deepEqual(physicalOf(5676), { height: 185, weight: 80, body: 'TB', left: 5, right: 5 });
  for (const f of ['db-5676-card.webp', 'portraits/custom/mycard-p-cam.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5676), 'mycard-p-cam');
  assert.ok(isCustomCard(5676) && isTradeLocked({ playerId: 5676 }) && !hasSystemSale({ playerId: 5676 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'db')!).pool.some(o => o.player.id === 5676), 'gói DB không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5676, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612270016_fco_custom_card_p_cam.sql', 'utf8');
  assert.ok(sql.includes("(5676, 'P.Cam · DB')") && sql.includes("(5676,'db')") && sql.includes("('MYCARD-5676', 5676, 5676)"));
});

test('thẻ riêng NOBITA 5677: mùa PXR, CM, OVR 136, Việt Nam, CSA vàng Siêu đánh chặn, club Manchester Đỏ; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5677)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['NOBITA', 'pxr', 'CM', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5677, level: 1 }), 136);
  assert.equal(goldTraitOf(5677)?.name, 'Siêu đánh chặn');
  assert.deepEqual(playerClubs(p), ['Manchester Đỏ']); assert.equal(extraOf(5677)!.birth, null);
  assert.deepEqual(physicalOf(5677), { height: 186, weight: 75, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5677-card.webp', 'pxr-over/5677.webp', 'portraits/custom/mycard-nobita.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5677), 'mycard-nobita');
  assert.ok(isCustomCard(5677) && isTradeLocked({ playerId: 5677 }) && !hasSystemSale({ playerId: 5677 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5677), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5677, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612270017_fco_custom_card_nobita.sql', 'utf8');
  assert.ok(sql.includes("(5677, 'NOBITA · PXR')") && sql.includes("(5677,'pxr')") && sql.includes("('MYCARD-5677', 5677, 5677)"));
});

test('thẻ riêng Cha Già 5678: mùa PXR, ST, OVR 136, Hàn Quốc, CSA vàng Sát thủ băng cắt, club Tottenham; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5678)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Cha Già', 'pxr', 'ST', 'Hàn Quốc', 'KR', 36]);
  assert.equal(ovr({ playerId: 5678, level: 1 }), 136);
  assert.equal(goldTraitOf(5678)?.name, 'Sát thủ băng cắt');
  assert.deepEqual(playerClubs(p), ['Tottenham']); assert.equal(extraOf(5678)!.birth, '1996.5.7');
  assert.deepEqual(physicalOf(5678), { height: 176, weight: 65, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5678-card.webp', 'pxr-over/5678.webp', 'portraits/custom/mycard-cha-gia.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5678), 'mycard-cha-gia');
  assert.ok(isCustomCard(5678) && isTradeLocked({ playerId: 5678 }) && !hasSystemSale({ playerId: 5678 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5678), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5678, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612270018_fco_custom_card_cha_gia.sql', 'utf8');
  assert.ok(sql.includes("(5678, 'Cha Già · PXR')") && sql.includes("(5678,'pxr')") && sql.includes("('MYCARD-5678', 5678, 5678)"));
});

test('thẻ riêng E. Cambiasso 5679: mùa PXR, CDM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5679)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['E. Cambiasso', 'pxr', 'CDM', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5679, level: 1 }), 136);
  assert.equal(goldTraitOf(5679)?.name, 'Dứt điểm 1 chạm');
  assert.ok(playerClubs(p).includes('Madrid')); assert.equal(extraOf(5679)!.birth, '1980.8.18');
  assert.deepEqual(physicalOf(5679), { height: 177, weight: 78, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5679-card.webp', 'pxr-over/5679.webp', 'portraits/custom/mycard-e-cambiasso.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5679), 'mycard-e-cambiasso');
  assert.ok(isCustomCard(5679) && isTradeLocked({ playerId: 5679 }) && !hasSystemSale({ playerId: 5679 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5679), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5679, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612270019_fco_custom_card_e_cambiasso.sql', 'utf8');
  assert.ok(sql.includes("(5679, 'E. Cambiasso · PXR')") && sql.includes("(5679,'pxr')") && sql.includes("('MYCARD-5679', 5679, 5679)"));
});

test('thẻ riêng Gia Cát Lượng 5680: mùa TKL, CAM, OVR 130, Trung Quốc, CSA vàng Bậc thầy chạy chỗ, club Chelsea; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5680)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Gia Cát Lượng', 'tkl', 'CAM', 'Trung Quốc', 'CN', 32]);
  assert.equal(ovr({ playerId: 5680, level: 1 }), 130);
  assert.equal(goldTraitOf(5680)?.name, 'Bậc thầy chạy chỗ');
  assert.deepEqual(playerClubs(p), ['Chelsea']); assert.equal(extraOf(5680)!.birth, null);
  assert.deepEqual(physicalOf(5680), { height: 190, weight: 80, body: 'TB', left: 5, right: 5 });
  for (const f of ['tkl-5680-card.webp', 'portraits/custom/mycard-gia-cat-luong.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5680), 'mycard-gia-cat-luong');
  assert.ok(isCustomCard(5680) && isTradeLocked({ playerId: 5680 }) && !hasSystemSale({ playerId: 5680 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'tkl')!).pool.some(o => o.player.id === 5680), 'gói TKL không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5680, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612270020_fco_custom_card_gia_cat_luong.sql', 'utf8');
  assert.ok(sql.includes("(5680, 'Gia Cát Lượng · TKL')") && sql.includes("(5680,'tkl')") && sql.includes("('MYCARD-5680', 5680, 5680)"));
});

test('thẻ riêng Acheron 5681: mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5681)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Acheron', 'pxr', 'ST', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5681, level: 1 }), 136);
  assert.equal(goldTraitOf(5681)?.name, 'Sát thủ băng cắt');
  assert.ok(playerClubs(p).includes('Madrid') && playerClubs(p).includes('Manchester Đỏ')); assert.equal(extraOf(5681)!.birth, null);
  assert.deepEqual(physicalOf(5681), { height: 170, weight: 55, body: 'Nhỏ', left: 5, right: 5 });
  for (const f of ['pxr-5681-card.webp', 'pxr-over/5681.webp', 'portraits/custom/mycard-acheron.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5681), 'mycard-acheron');
  assert.ok(isCustomCard(5681) && isTradeLocked({ playerId: 5681 }) && !hasSystemSale({ playerId: 5681 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5681), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5681, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612270021_fco_custom_card_acheron.sql', 'utf8');
  assert.ok(sql.includes("(5681, 'Acheron · PXR')") && sql.includes("(5681,'pxr')") && sql.includes("('MYCARD-5681', 5681, 5681)"));
});

test('thẻ riêng A. Garnacho 5682: mùa NARUTO, CAM, OVR 132, Argentina, CSA vàng Bậc thầy chạy chỗ, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5682)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['A. Garnacho', 'naruto', 'CAM', 'Argentina', 'AR', 32]);
  assert.equal(ovr({ playerId: 5682, level: 1 }), 132);
  assert.equal(goldTraitOf(5682)?.name, 'Bậc thầy chạy chỗ');
  assert.ok(playerClubs(p).includes('Madrid')); assert.equal(extraOf(5682)!.birth, '2004.7.1');
  assert.deepEqual(physicalOf(5682), { height: 190, weight: 80, body: 'Nhỏ', left: 5, right: 5 });
  for (const f of ['naruto-5682-card.webp', 'portraits/custom/mycard-garnacho.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5682), 'mycard-garnacho');
  assert.ok(isCustomCard(5682) && isTradeLocked({ playerId: 5682 }) && !hasSystemSale({ playerId: 5682 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'naruto')!).pool.some(o => o.player.id === 5682), 'gói NARUTO không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5682, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612290004_fco_custom_card_garnacho.sql', 'utf8');
  assert.ok(sql.includes("(5682, 'A. Garnacho · NARUTO')") && sql.includes("(5682,'naruto')") && sql.includes("('MYCARD-5682', 5682, 5682)"));
});

test('thẻ riêng Trúc Linh 5683: mùa PXR, LW, OVR 134, Việt Nam, CSA vàng Siêu Bứt Tốc, club Milano; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5683)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Trúc Linh', 'pxr', 'LW', 'Việt Nam', 'VN', 35]);
  assert.equal(ovr({ playerId: 5683, level: 1 }), 134);
  assert.equal(goldTraitOf(5683)?.name, 'Siêu Bứt Tốc');
  assert.deepEqual(playerClubs(p), ['Milano']); assert.equal(extraOf(5683)!.birth, null);
  assert.deepEqual(physicalOf(5683), { height: 170, weight: 55, body: 'Nhỏ', left: 5, right: 5 });
  for (const f of ['pxr-5683-card.webp', 'pxr-over/5683.webp', 'portraits/custom/mycard-truc-linh.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5683), 'mycard-truc-linh');
  assert.ok(isCustomCard(5683) && isTradeLocked({ playerId: 5683 }) && !hasSystemSale({ playerId: 5683 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5683), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5683, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612290005_fco_custom_card_truc_linh.sql', 'utf8');
  assert.ok(sql.includes("(5683, 'Trúc Linh · PXR')") && sql.includes("(5683,'pxr')") && sql.includes("('MYCARD-5683', 5683, 5683)"));
});

test('thẻ riêng Tlinh 5684: mùa PXR, RW, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5684)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Tlinh', 'pxr', 'RW', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5684, level: 1 }), 136);
  assert.equal(goldTraitOf(5684)?.name, 'Siêu Bứt Tốc');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5684)!.birth, null);
  assert.deepEqual(physicalOf(5684), { height: 170, weight: 55, body: 'Nhỏ', left: 5, right: 5 });
  for (const f of ['pxr-5684-card.webp', 'pxr-over/5684.webp', 'portraits/custom/mycard-tlinh.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5684), 'mycard-tlinh');
  assert.ok(isCustomCard(5684) && isTradeLocked({ playerId: 5684 }) && !hasSystemSale({ playerId: 5684 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5684), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5684, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612290006_fco_custom_card_tlinh.sql', 'utf8');
  assert.ok(sql.includes("(5684, 'Tlinh · PXR')") && sql.includes("(5684,'pxr')") && sql.includes("('MYCARD-5684', 5684, 5684)"));
});

test('thẻ riêng WXRDIE 5685: mùa EL, CDM, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5685)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['WXRDIE', 'el', 'CDM', 'Việt Nam', 'VN', 37]);
  assert.equal(ovr({ playerId: 5685, level: 1 }), 136);
  assert.equal(goldTraitOf(5685)?.name, 'Siêu Bứt Tốc');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5685)!.birth, null);
  assert.deepEqual(physicalOf(5685), { height: 175, weight: 70, body: 'TB', left: 5, right: 5 });
  for (const f of ['el-5685-card-v2.webp', 'el-over/5685-v2.webp', 'portraits/custom/mycard-wxrdie.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5685), 'mycard-wxrdie');
  assert.ok(isCustomCard(5685) && isTradeLocked({ playerId: 5685 }) && !hasSystemSale({ playerId: 5685 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'el')!).pool.some(o => o.player.id === 5685), 'gói EL không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5685, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612290007_fco_custom_card_wxrdie.sql', 'utf8');
  assert.ok(sql.includes("(5685, 'WXRDIE · EL')") && sql.includes("(5685,'el')") && sql.includes("('MYCARD-5685', 5685, 5685)"));
});

test('thẻ riêng Khai 5686: mùa PXR, RW, OVR 134, Pháp, CSA vàng Bậc thầy chạy chỗ, club Chelsea; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5686)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Khai', 'pxr', 'RW', 'Pháp', 'FR', 35]);
  assert.equal(ovr({ playerId: 5686, level: 1 }), 134);
  assert.equal(goldTraitOf(5686)?.name, 'Bậc thầy chạy chỗ');
  assert.deepEqual(playerClubs(p), ['Chelsea']); assert.equal(extraOf(5686)!.birth, null);
  assert.deepEqual(physicalOf(5686), { height: 175, weight: 70, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5686-card.webp', 'pxr-over/5686.webp', 'portraits/custom/mycard-khai.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5686), 'mycard-khai');
  assert.ok(isCustomCard(5686) && isTradeLocked({ playerId: 5686 }) && !hasSystemSale({ playerId: 5686 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5686), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5686, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612290008_fco_custom_card_khai.sql', 'utf8');
  assert.ok(sql.includes("(5686, 'Khai · PXR')") && sql.includes("(5686,'pxr')") && sql.includes("('MYCARD-5686', 5686, 5686)"));
});

test('thẻ riêng A. Lunin 5687: mùa PXR, GK, OVR 136, Ukraine, CSA vàng GK áp đảo không chiến, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5687)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['A. Lunin', 'pxr', 'GK', 'Ukraine', 'UA', 36]);
  assert.equal(ovr({ playerId: 5687, level: 1 }), 136);
  assert.equal(goldTraitOf(5687)?.name, 'GK áp đảo không chiến');
  assert.ok(playerClubs(p).includes('Madrid')); assert.equal(extraOf(5687)!.birth, '1999.2.11');
  assert.deepEqual(physicalOf(5687), { height: 191, weight: 83, body: 'TB', left: 3, right: 5 });
  for (const f of ['pxr-5687-card.webp', 'pxr-over/5687.webp', 'portraits/custom/mycard-lunin.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5687), 'mycard-lunin');
  assert.ok(isCustomCard(5687) && isTradeLocked({ playerId: 5687 }) && !hasSystemSale({ playerId: 5687 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5687), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5687, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612290009_fco_custom_card_lunin.sql', 'utf8');
  assert.ok(sql.includes("(5687, 'A. Lunin · PXR')") && sql.includes("(5687,'pxr')") && sql.includes("('MYCARD-5687', 5687, 5687)"));
});

test('thẻ riêng Quốc Dịu 5688: mùa PXR, RW, OVR 130, Việt Nam, CSA vàng Chuyên gia vô lê, club Manchester Đỏ; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5688)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Quốc Dịu', 'pxr', 'RW', 'Việt Nam', 'VN', 32]);
  assert.equal(ovr({ playerId: 5688, level: 1 }), 130);
  assert.equal(goldTraitOf(5688)?.name, 'Chuyên gia vô lê');
  assert.deepEqual(playerClubs(p), ['Manchester Đỏ']); assert.equal(extraOf(5688)!.birth, null);
  assert.deepEqual(physicalOf(5688), { height: 175, weight: 70, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5688-card.webp', 'pxr-over/5688.webp', 'portraits/custom/mycard-quoc-diu.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5688), 'mycard-quoc-diu');
  assert.ok(isCustomCard(5688) && isTradeLocked({ playerId: 5688 }) && !hasSystemSale({ playerId: 5688 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5688), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5688, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612290010_fco_custom_card_quoc_diu.sql', 'utf8');
  assert.ok(sql.includes("(5688, 'Quốc Dịu · PXR')") && sql.includes("(5688,'pxr')") && sql.includes("('MYCARD-5688', 5688, 5688)"));
});

test('thẻ riêng X Đạo 5689: mùa MY, CB, OVR 136, Việt Nam, CSA vàng Chủ Động Cản Phá, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5689)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['X Đạo', 'my', 'CB', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5689, level: 1 }), 136);
  assert.equal(goldTraitOf(5689)?.name, 'Chủ Động Cản Phá');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5689)!.birth, null);
  assert.deepEqual(physicalOf(5689), { height: 180, weight: 75, body: 'TB', left: 5, right: 5 });
  for (const f of ['my-5689-card.webp', 'my-over/5689.webp', 'portraits/custom/mycard-x-dao.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5689), 'mycard-x-dao');
  assert.ok(isCustomCard(5689) && isTradeLocked({ playerId: 5689 }) && !hasSystemSale({ playerId: 5689 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'my')!).pool.some(o => o.player.id === 5689), 'gói MY không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5689, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612290011_fco_custom_card_x_dao.sql', 'utf8');
  assert.ok(sql.includes("(5689, 'X Đạo · MY')") && sql.includes("(5689,'my')") && sql.includes("('MYCARD-5689', 5689, 5689)"));
});

test('thẻ riêng Chàng béo quê miền Tây 5690: mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5690)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Chàng béo quê miền Tây', 'pxr', 'ST', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5690, level: 1 }), 136);
  assert.equal(goldTraitOf(5690)?.name, 'Bậc thầy chạy chỗ');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5690)!.birth, null);
  assert.deepEqual(physicalOf(5690), { height: 222, weight: 222, body: 'To', left: 5, right: 5 });
  for (const f of ['pxr-5690-card.webp', 'pxr-over/5690.webp', 'portraits/custom/mycard-chang-beo-mien-tay.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.deepEqual(playerPositions(p), ['ST', 'CAM', 'CM', 'CF', 'LW', 'RW', 'LM', 'RM', 'CDM']);
  for (const role of ['LW', 'RW', 'CAM', 'CM', 'CDM', 'LM', 'RM', 'CF']) assert.equal(playerPenalty(p, role), 0, role);
  assert.ok(playerPenalty(p, 'CB') > 0);
  assert.deepEqual(extraOf(5690)!.traits, [3, 42, 41, 22, 17, 16, 14]);   // 3 = Ăn vạ
  assert.equal(customDefaultOf(5690), 'mycard-chang-beo-mien-tay');
  assert.ok(isCustomCard(5690) && isTradeLocked({ playerId: 5690 }) && !hasSystemSale({ playerId: 5690 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5690), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5690, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612290012_fco_custom_card_chang_beo_mien_tay.sql', 'utf8');
  assert.ok(sql.includes("(5690, 'Chàng béo quê miền Tây · PXR')") && sql.includes("(5690,'pxr')") && sql.includes("('MYCARD-5690', 5690, 5690)"));
});

test('thẻ riêng A Long 5691: mùa PXR, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5691)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['A Long', 'pxr', 'CM', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5691, level: 1 }), 136);
  assert.equal(goldTraitOf(5691)?.name, 'Dứt điểm 1 chạm');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5691)!.birth, null);
  assert.deepEqual(physicalOf(5691), { height: 195, weight: 88, body: 'Nhỏ', left: 5, right: 5 });
  for (const f of ['pxr-5691-card.webp', 'pxr-over/5691.webp', 'portraits/custom/mycard-a-long.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.deepEqual(statDeltas(p), statDeltas(players.find(x => x.id === 3945)!), 'chỉ số như R. Gullit đá CM');
  assert.deepEqual(extraOf(5691)!.traits, extraOf(5657)!.traits.slice());
  assert.equal(customDefaultOf(5691), 'mycard-a-long');
  assert.ok(isCustomCard(5691) && isTradeLocked({ playerId: 5691 }) && !hasSystemSale({ playerId: 5691 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5691), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5691, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612290013_fco_custom_card_a_long.sql', 'utf8');
  assert.ok(sql.includes("(5691, 'A Long · PXR')") && sql.includes("(5691,'pxr')") && sql.includes("('MYCARD-5691', 5691, 5691)"));
});

test('thẻ riêng Giang Cà Thọt 5692: mùa PXR, CM, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5692)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Giang Cà Thọt', 'pxr', 'CM', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5692, level: 1 }), 136);
  assert.equal(goldTraitOf(5692)?.name, 'Siêu Bứt Tốc');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5692)!.birth, null);
  assert.deepEqual(physicalOf(5692), { height: 190, weight: 88, body: 'Nhỏ', left: 5, right: 5 });
  for (const f of ['pxr-5692-card.webp', 'pxr-over/5692.webp', 'portraits/custom/mycard-giang-ca-thot.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.deepEqual(statDeltas(p), statDeltas(players.find(x => x.id === 3945)!), 'chỉ số như R. Gullit đá CM');
  assert.deepEqual(extraOf(5692)!.traits, extraOf(5657)!.traits.slice());
  assert.equal(customDefaultOf(5692), 'mycard-giang-ca-thot');
  assert.ok(isCustomCard(5692) && isTradeLocked({ playerId: 5692 }) && !hasSystemSale({ playerId: 5692 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5692), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5692, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612290014_fco_custom_card_giang_ca_thot.sql', 'utf8');
  assert.ok(sql.includes("(5692, 'Giang Cà Thọt · PXR')") && sql.includes("(5692,'pxr')") && sql.includes("('MYCARD-5692', 5692, 5692)"));
});

test('thẻ riêng R. James 5693: mùa PXR, RB, OVR 134, Anh, CSA vàng Chuyên gia đeo bám, club Chelsea; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5693)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['R. James', 'pxr', 'RB', 'Anh', 'EN', 35]);
  assert.equal(ovr({ playerId: 5693, level: 1 }), 134);
  assert.equal(goldTraitOf(5693)?.name, 'Chuyên gia đeo bám');
  assert.ok(playerClubs(p).includes('Chelsea')); assert.equal(extraOf(5693)!.birth, '1999.12.8');
  assert.deepEqual(physicalOf(5693), { height: 180, weight: 91, body: 'To', left: 4, right: 5 });
  for (const f of ['pxr-5693-card.webp', 'pxr-over/5693.webp', 'portraits/custom/mycard-r-james.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5693), 'mycard-r-james');
  assert.ok(isCustomCard(5693) && isTradeLocked({ playerId: 5693 }) && !hasSystemSale({ playerId: 5693 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5693), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5693, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612300018_fco_custom_card_r_james.sql', 'utf8');
  assert.ok(sql.includes("(5693, 'R. James · PXR')") && sql.includes("(5693,'pxr')") && sql.includes("('MYCARD-5693', 5693, 5693)"));
});

test('thẻ riêng Chipp Yeuu 5694: mùa MY, LW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5694)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Chipp Yeuu', 'my', 'LW', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5694, level: 1 }), 136);
  assert.equal(goldTraitOf(5694)?.name, 'Bậc thầy chạy chỗ');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5694)!.birth, null);
  assert.deepEqual(physicalOf(5694), { height: 168, weight: 55, body: 'Nhỏ', left: 5, right: 5 });
  for (const f of ['my-5694-card.webp', 'my-over/5694.webp', 'portraits/custom/mycard-chipp-yeuu.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5694), 'mycard-chipp-yeuu');
  assert.ok(isCustomCard(5694) && isTradeLocked({ playerId: 5694 }) && !hasSystemSale({ playerId: 5694 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'my')!).pool.some(o => o.player.id === 5694), 'gói MY không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5694, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612300020_fco_custom_cards_bay_the.sql', 'utf8');
  assert.ok(sql.includes("(5694, 'Chipp Yeuu · MY')") && sql.includes("(5694,'my')") && sql.includes("('MYCARD-5694', 5694, 5694)"));
});

test('thẻ riêng Lê Minh Quang 5695: mùa MY, ST, OVR 132, Việt Nam, CSA vàng Sát thủ băng cắt, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5695)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Lê Minh Quang', 'my', 'ST', 'Việt Nam', 'VN', 34]);
  assert.equal(ovr({ playerId: 5695, level: 1 }), 132);
  assert.equal(goldTraitOf(5695)?.name, 'Sát thủ băng cắt');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5695)!.birth, null);
  assert.deepEqual(physicalOf(5695), { height: 187, weight: 85, body: 'TB', left: 5, right: 5 });
  for (const f of ['my-5695-card.webp', 'my-over/5695.webp', 'portraits/custom/mycard-le-minh-quang.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5695), 'mycard-le-minh-quang');
  assert.ok(isCustomCard(5695) && isTradeLocked({ playerId: 5695 }) && !hasSystemSale({ playerId: 5695 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'my')!).pool.some(o => o.player.id === 5695), 'gói MY không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5695, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612300020_fco_custom_cards_bay_the.sql', 'utf8');
  assert.ok(sql.includes("(5695, 'Lê Minh Quang · MY')") && sql.includes("(5695,'my')") && sql.includes("('MYCARD-5695', 5695, 5695)"));
});

test('thẻ riêng Cristiano Đức 5696: mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5696)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Cristiano Đức', 'pxr', 'ST', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5696, level: 1 }), 136);
  assert.equal(goldTraitOf(5696)?.name, 'Bậc thầy chạy chỗ');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5696)!.birth, null);
  assert.deepEqual(physicalOf(5696), { height: 187, weight: 85, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5696-card.webp', 'pxr-over/5696.webp', 'portraits/custom/mycard-cristiano-duc.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.deepEqual(statDeltas(p), statDeltas(players.find(x => x.id === 4711)!), 'chỉ số như C. Ronaldo MY');
  assert.equal(customDefaultOf(5696), 'mycard-cristiano-duc');
  assert.ok(isCustomCard(5696) && isTradeLocked({ playerId: 5696 }) && !hasSystemSale({ playerId: 5696 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5696), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5696, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612300020_fco_custom_cards_bay_the.sql', 'utf8');
  assert.ok(sql.includes("(5696, 'Cristiano Đức · PXR')") && sql.includes("(5696,'pxr')") && sql.includes("('MYCARD-5696', 5696, 5696)"));
});

test('thẻ riêng P. Evra 5697: mùa PXR, LB, OVR 130, Senegal, CSA vàng Chuyên gia đeo bám, club Manchester Đỏ; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5697)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['P. Evra', 'pxr', 'LB', 'Senegal', 'SN', 32]);
  assert.equal(ovr({ playerId: 5697, level: 1 }), 130);
  assert.equal(goldTraitOf(5697)?.name, 'Chuyên gia đeo bám');
  assert.ok(playerClubs(p).includes('Manchester Đỏ')); assert.equal(extraOf(5697)!.birth, '1981.5.14');
  assert.deepEqual(physicalOf(5697), { height: 175, weight: 76, body: 'TB', left: 5, right: 3 });
  for (const f of ['pxr-5697-card.webp', 'pxr-over/5697.webp', 'portraits/custom/mycard-p-evra.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5697), 'mycard-p-evra');
  assert.ok(isCustomCard(5697) && isTradeLocked({ playerId: 5697 }) && !hasSystemSale({ playerId: 5697 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5697), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5697, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612300020_fco_custom_cards_bay_the.sql', 'utf8');
  assert.ok(sql.includes("(5697, 'P. Evra · PXR')") && sql.includes("(5697,'pxr')") && sql.includes("('MYCARD-5697', 5697, 5697)"));
});

test('thẻ riêng Phan Nam 5698: mùa PXR, CDM, OVR 125, Việt Nam, CSA vàng Nhạc trưởng, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5698)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Phan Nam', 'pxr', 'CDM', 'Việt Nam', 'VN', 32]);
  assert.equal(ovr({ playerId: 5698, level: 1 }), 125);
  assert.equal(goldTraitOf(5698)?.name, 'Nhạc trưởng');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5698)!.birth, null);
  assert.deepEqual(physicalOf(5698), { height: 175, weight: 68, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5698-card.webp', 'pxr-over/5698.webp', 'portraits/custom/mycard-phan-nam.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5698), 'mycard-phan-nam');
  assert.ok(isCustomCard(5698) && isTradeLocked({ playerId: 5698 }) && !hasSystemSale({ playerId: 5698 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5698), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5698, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612300020_fco_custom_cards_bay_the.sql', 'utf8');
  assert.ok(sql.includes("(5698, 'Phan Nam · PXR')") && sql.includes("(5698,'pxr')") && sql.includes("('MYCARD-5698', 5698, 5698)"));
});

test('thẻ riêng A kiên 5699: mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5699)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['A kiên', 'pxr', 'ST', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5699, level: 1 }), 136);
  assert.equal(goldTraitOf(5699)?.name, 'Bậc thầy chạy chỗ');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5699)!.birth, null);
  assert.deepEqual(physicalOf(5699), { height: 190, weight: 85, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5699-card.webp', 'pxr-over/5699.webp', 'portraits/custom/mycard-a-kien.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5699), 'mycard-a-kien');
  assert.ok(isCustomCard(5699) && isTradeLocked({ playerId: 5699 }) && !hasSystemSale({ playerId: 5699 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5699), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5699, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612300020_fco_custom_cards_bay_the.sql', 'utf8');
  assert.ok(sql.includes("(5699, 'A kiên · PXR')") && sql.includes("(5699,'pxr')") && sql.includes("('MYCARD-5699', 5699, 5699)"));
});

test('thẻ riêng Saitakien 5700: mùa PXR, LW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Milano; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5700)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Saitakien', 'pxr', 'LW', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5700, level: 1 }), 136);
  assert.equal(goldTraitOf(5700)?.name, 'Bậc thầy chạy chỗ');
  assert.deepEqual(playerClubs(p), ['Milano']); assert.equal(extraOf(5700)!.birth, null);
  assert.deepEqual(physicalOf(5700), { height: 175, weight: 70, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5700-card.webp', 'pxr-over/5700.webp', 'portraits/custom/mycard-saitakien.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5700), 'mycard-saitakien');
  assert.ok(isCustomCard(5700) && isTradeLocked({ playerId: 5700 }) && !hasSystemSale({ playerId: 5700 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5700), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5700, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202612300020_fco_custom_cards_bay_the.sql', 'utf8');
  assert.ok(sql.includes("(5700, 'Saitakien · PXR')") && sql.includes("(5700,'pxr')") && sql.includes("('MYCARD-5700', 5700, 5700)"));
});

test('thẻ riêng Văn Nghĩa 5701: mùa NARUTO, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5701)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Văn Nghĩa', 'naruto', 'ST', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5701, level: 1 }), 136);
  assert.equal(goldTraitOf(5701)?.name, 'Bậc thầy chạy chỗ');
  assert.ok(playerClubs(p).includes('Madrid')); assert.equal(extraOf(5701)!.birth, null);
  assert.deepEqual(physicalOf(5701), { height: 190, weight: 80, body: 'TB', left: 5, right: 5 });
  for (const f of ['naruto-5701-card.webp', 'portraits/custom/mycard-van-nghia-naruto.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5701), 'mycard-van-nghia-naruto');
  assert.ok(isCustomCard(5701) && isTradeLocked({ playerId: 5701 }) && !hasSystemSale({ playerId: 5701 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'naruto')!).pool.some(o => o.player.id === 5701), 'gói NARUTO không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5701, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202701010005_fco_custom_card_van_nghia_naruto.sql', 'utf8');
  assert.ok(sql.includes("(5701, 'Văn Nghĩa · NARUTO')") && sql.includes("(5701,'naruto')") && sql.includes("('MYCARD-5701', 5701, 5701)"));
});

test('thẻ riêng crazy 5702: mùa MY, RW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5702)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['crazy', 'my', 'RW', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5702, level: 1 }), 136);
  assert.equal(goldTraitOf(5702)?.name, 'Bậc thầy chạy chỗ');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5702)!.birth, null);
  assert.deepEqual(physicalOf(5702), { height: 175, weight: 70, body: 'TB', left: 5, right: 5 });
  for (const f of ['my-5702-card.webp', 'my-over/5702.webp', 'portraits/custom/mycard-crazy.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5702), 'mycard-crazy');
  assert.ok(isCustomCard(5702) && isTradeLocked({ playerId: 5702 }) && !hasSystemSale({ playerId: 5702 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'my')!).pool.some(o => o.player.id === 5702), 'gói MY không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5702, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202701010006_fco_custom_card_crazy.sql', 'utf8');
  assert.ok(sql.includes("(5702, 'crazy · MY')") && sql.includes("(5702,'my')") && sql.includes("('MYCARD-5702', 5702, 5702)"));
});

test('thẻ riêng Eren Yeager 5703: mùa PXR, ST, OVR 132, Đức, CSA vàng Sát thủ băng cắt, club Nhật Bản; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5703)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Eren Yeager', 'pxr', 'ST', 'Đức', 'DE', 34]);
  assert.equal(ovr({ playerId: 5703, level: 1 }), 132);
  assert.equal(goldTraitOf(5703)?.name, 'Sát thủ băng cắt');
  assert.deepEqual(playerClubs(p), ['Nhật Bản']); assert.equal(extraOf(5703)!.birth, '835.3.30');
  assert.deepEqual(physicalOf(5703), { height: 170, weight: 63, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5703-card.webp', 'pxr-over/5703.webp', 'portraits/custom/mycard-eren-yeager.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5703), 'mycard-eren-yeager');
  assert.ok(isCustomCard(5703) && isTradeLocked({ playerId: 5703 }) && !hasSystemSale({ playerId: 5703 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5703), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5703, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202701010007_fco_custom_card_eren_yeager.sql', 'utf8');
  assert.ok(sql.includes("(5703, 'Eren Yeager · PXR')") && sql.includes("(5703,'pxr')") && sql.includes("('MYCARD-5703', 5703, 5703)"));
});

test('thẻ riêng Minh Hà 5704: mùa PXR, CM, OVR 125, Việt Nam, CSA vàng Ảo thuật gia, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5704)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Minh Hà', 'pxr', 'CM', 'Việt Nam', 'VN', 32]);
  assert.equal(ovr({ playerId: 5704, level: 1 }), 125);
  assert.equal(goldTraitOf(5704)?.name, 'Ảo thuật gia');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5704)!.birth, null);
  assert.deepEqual(physicalOf(5704), { height: 175, weight: 70, body: 'TB', left: 4, right: 5 });
  for (const f of ['pxr-5704-card.webp', 'pxr-over/5704.webp', 'portraits/custom/mycard-minh-ha.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5704), 'mycard-minh-ha');
  assert.ok(isCustomCard(5704) && isTradeLocked({ playerId: 5704 }) && !hasSystemSale({ playerId: 5704 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5704), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5704, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202701010008_fco_custom_card_minh_ha.sql', 'utf8');
  assert.ok(sql.includes("(5704, 'Minh Hà · PXR')") && sql.includes("(5704,'pxr')") && sql.includes("('MYCARD-5704', 5704, 5704)"));
});

test('thẻ riêng Khánh Duy 5705: mùa EL, CM, OVR 132, Việt Nam, CSA vàng Siêu đánh chặn, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5705)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Khánh Duy', 'el', 'CM', 'Việt Nam', 'VN', 34]);
  assert.equal(ovr({ playerId: 5705, level: 1 }), 132);
  assert.equal(goldTraitOf(5705)?.name, 'Siêu đánh chặn');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5705)!.birth, null);
  assert.deepEqual(physicalOf(5705), { height: 180, weight: 75, body: 'TB', left: 5, right: 5 });
  for (const f of ['el-5705-card.webp', 'el-over/5705.webp', 'portraits/custom/mycard-khanh-duy.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5705), 'mycard-khanh-duy');
  // "đá được mọi vị trí ở hàng tiền vệ" + "mạnh về tốc độ và thể lực, cắt bóng tốt" (dáng chỉ số B. Matuidi 3710).
  assert.deepEqual(playerPositions(p), ['CM', 'CAM', 'CDM', 'LM', 'RM']); for (const role of ['CAM', 'CDM', 'LM', 'RM']) assert.equal(playerPenalty(p, role), 0, role); assert.ok(playerPenalty(p, 'ST') > 0);
  assert.deepEqual(statDeltas(p), statDeltas(players.find(x => x.id === 3710)!));
  assert.ok(isCustomCard(5705) && isTradeLocked({ playerId: 5705 }) && !hasSystemSale({ playerId: 5705 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'el')!).pool.some(o => o.player.id === 5705), 'gói EL không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5705, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202701010009_fco_custom_card_khanh_duy.sql', 'utf8');
  assert.ok(sql.includes("(5705, 'Khánh Duy · EL')") && sql.includes("(5705,'el')") && sql.includes("('MYCARD-5705', 5705, 5705)"));
});

test('thẻ riêng Francisco Gento 5706: mùa MY, CAM, OVR 136, Việt Nam, CSA vàng Ảo thuật gia, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5706)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Francisco Gento', 'my', 'CAM', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5706, level: 1 }), 136);
  assert.equal(goldTraitOf(5706)?.name, 'Ảo thuật gia');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5706)!.birth, '1933.10.21');
  assert.deepEqual(physicalOf(5706), { height: 168, weight: 64, body: 'TB', left: 5, right: 5 });
  for (const f of ['my-5706-card.webp', 'my-over/5706.webp', 'portraits/custom/mycard-francisco-gento.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5706), 'mycard-francisco-gento');
  assert.ok(isCustomCard(5706) && isTradeLocked({ playerId: 5706 }) && !hasSystemSale({ playerId: 5706 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'my')!).pool.some(o => o.player.id === 5706), 'gói MY không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5706, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202701010010_fco_custom_card_francisco_gento.sql', 'utf8');
  assert.ok(sql.includes("(5706, 'Francisco Gento · MY')") && sql.includes("(5706,'my')") && sql.includes("('MYCARD-5706', 5706, 5706)"));
});

test('thẻ riêng Shin 5707: mùa PXR, CB, OVR 136, Việt Nam, CSA vàng Siêu đánh chặn, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5707)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Shin', 'pxr', 'CB', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5707, level: 1 }), 136);
  assert.equal(goldTraitOf(5707)?.name, 'Siêu đánh chặn');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5707)!.birth, null);
  assert.deepEqual(physicalOf(5707), { height: 195, weight: 88, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5707-card.webp', 'pxr-over/5707.webp', 'portraits/custom/mycard-shin.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5707), 'mycard-shin');
  assert.ok(isCustomCard(5707) && isTradeLocked({ playerId: 5707 }) && !hasSystemSale({ playerId: 5707 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5707), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5707, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202701010011_fco_custom_card_shin.sql', 'utf8');
  assert.ok(sql.includes("(5707, 'Shin · PXR')") && sql.includes("(5707,'pxr')") && sql.includes("('MYCARD-5707', 5707, 5707)"));
});

test('thẻ riêng Nguyên 5708: mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Barcelona; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5708)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Nguyên', 'pxr', 'ST', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5708, level: 1 }), 136);
  assert.equal(goldTraitOf(5708)?.name, 'Bậc thầy chạy chỗ');
  assert.deepEqual(playerClubs(p), ['Barcelona']); assert.equal(extraOf(5708)!.birth, null);
  assert.deepEqual(physicalOf(5708), { height: 168, weight: 52, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5708-card.webp', 'pxr-over/5708.webp', 'portraits/custom/mycard-nguyen.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5708), 'mycard-nguyen');
  assert.ok(isCustomCard(5708) && isTradeLocked({ playerId: 5708 }) && !hasSystemSale({ playerId: 5708 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5708), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5708, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202701010012_fco_custom_card_nguyen.sql', 'utf8');
  assert.ok(sql.includes("(5708, 'Nguyên · PXR')") && sql.includes("(5708,'pxr')") && sql.includes("('MYCARD-5708', 5708, 5708)"));
});

test('thẻ riêng Phúc 5709: mùa DB, CB, OVR 136, Việt Nam, CSA vàng Chuyên gia đeo bám, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5709)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Phúc', 'db', 'CB', 'Việt Nam', 'VN', 36]);
  assert.equal(ovr({ playerId: 5709, level: 1 }), 136);
  assert.equal(goldTraitOf(5709)?.name, 'Chuyên gia đeo bám');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5709)!.birth, null);
  assert.deepEqual(physicalOf(5709), { height: 172, weight: 72, body: 'To', left: 3, right: 5 });
  for (const f of ['db-5709-card.webp', 'portraits/custom/mycard-phuc.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5709), 'mycard-phuc');
  assert.ok(isCustomCard(5709) && isTradeLocked({ playerId: 5709 }) && !hasSystemSale({ playerId: 5709 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'db')!).pool.some(o => o.player.id === 5709), 'gói DB không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5709, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202701010013_fco_custom_card_phuc.sql', 'utf8');
  assert.ok(sql.includes("(5709, 'Phúc · DB')") && sql.includes("(5709,'db')") && sql.includes("('MYCARD-5709', 5709, 5709)"));
});

test('thẻ riêng G. Piqué 5793: mùa NARUTO, CB, OVR 130, Tây Ban Nha, CSA vàng Chủ Động Cản Phá, club Barcelona; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5793)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['G. Piqué', 'naruto', 'CB', 'Tây Ban Nha', 'ES', 30]);
  assert.equal(ovr({ playerId: 5793, level: 1 }), 130);
  assert.equal(goldTraitOf(5793)?.name, 'Chủ Động Cản Phá');
  assert.deepEqual(playerClubs(p), ['Barcelona']); assert.equal(extraOf(5793)!.birth, '1987.2.2');
  assert.deepEqual(physicalOf(5793), { height: 195, weight: 85, body: 'TB', left: 5, right: 5 });
  for (const f of ['naruto-5793-card.webp', 'portraits/custom/mycard-g-pique.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5793), 'mycard-g-pique');
  assert.ok(isCustomCard(5793) && isTradeLocked({ playerId: 5793 }) && !hasSystemSale({ playerId: 5793 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'naruto')!).pool.some(o => o.player.id === 5793), 'gói NARUTO không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5793, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202701020002_fco_custom_cards_bon_the.sql', 'utf8');
  assert.ok(sql.includes("(5793, 'G. Piqué · NARUTO')") && sql.includes("(5793,'naruto')") && sql.includes("('MYCARD-5793', 5793, 5793)"));
});

test('thẻ riêng Ronaldo 5794: mùa PXR, ST, OVR 136, Brazil, CSA vàng Bậc thầy chạy chỗ, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5794)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Ronaldo', 'pxr', 'ST', 'Brazil', 'BR', 36]);
  assert.equal(ovr({ playerId: 5794, level: 1 }), 136);
  assert.equal(goldTraitOf(5794)?.name, 'Bậc thầy chạy chỗ');
  assert.ok(playerClubs(p).includes('Madrid')); assert.equal(extraOf(5794)!.birth, '1976.9.22');
  assert.deepEqual(physicalOf(5794), { height: 183, weight: 83, body: 'TB', left: 5, right: 5 });
  for (const f of ['pxr-5794-card.webp', 'pxr-over/5794.webp', 'portraits/custom/mycard-ronaldo-milan-real.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5794), 'mycard-ronaldo-milan-real');
  assert.ok(isCustomCard(5794) && isTradeLocked({ playerId: 5794 }) && !hasSystemSale({ playerId: 5794 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5794), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5794, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202701020002_fco_custom_cards_bon_the.sql', 'utf8');
  assert.ok(sql.includes("(5794, 'Ronaldo · PXR')") && sql.includes("(5794,'pxr')") && sql.includes("('MYCARD-5794', 5794, 5794)"));
});

test('thẻ riêng Santiago Bernabéu 5795: mùa MY, CAM, OVR 136, Tây Ban Nha, CSA vàng Dứt điểm 1 chạm, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5795)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Santiago Bernabéu', 'my', 'CAM', 'Tây Ban Nha', 'ES', 36]);
  assert.equal(ovr({ playerId: 5795, level: 1 }), 136);
  assert.equal(goldTraitOf(5795)?.name, 'Dứt điểm 1 chạm');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5795)!.birth, '1895.6.8');
  assert.deepEqual(physicalOf(5795), { height: 180, weight: 74, body: 'TB', left: 5, right: 5 });
  for (const f of ['my-5795-card.webp', 'my-over/5795.webp', 'portraits/custom/mycard-santiago-bernabeu.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5795), 'mycard-santiago-bernabeu');
  assert.ok(isCustomCard(5795) && isTradeLocked({ playerId: 5795 }) && !hasSystemSale({ playerId: 5795 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'my')!).pool.some(o => o.player.id === 5795), 'gói MY không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5795, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202701020002_fco_custom_cards_bon_the.sql', 'utf8');
  assert.ok(sql.includes("(5795, 'Santiago Bernabéu · MY')") && sql.includes("(5795,'my')") && sql.includes("('MYCARD-5795', 5795, 5795)"));
});

test('thẻ riêng Thy Bae 5796: mùa PXR, CM, OVR 132, Việt Nam, CSA vàng Dứt điểm 1 chạm, club Madrid; không bán, BP 0', () => {
  const p = players.find(x => x.id === 5796)!;
  assert.deepEqual([p.name, p.tier, p.pos, p.nation, p.flag, p.wage], ['Thy Bae', 'pxr', 'CM', 'Việt Nam', 'VN', 34]);
  assert.equal(ovr({ playerId: 5796, level: 1 }), 132);
  assert.equal(goldTraitOf(5796)?.name, 'Dứt điểm 1 chạm');
  assert.deepEqual(playerClubs(p), ['Madrid']); assert.equal(extraOf(5796)!.birth, null);
  assert.deepEqual(physicalOf(5796), { height: 170, weight: 55, body: 'Nhỏ', left: 5, right: 5 });
  for (const f of ['pxr-5796-card.webp', 'pxr-over/5796.webp', 'portraits/custom/mycard-thy-bae.webp']) assert.ok(existsSync(`public/assets/${f}`), f);
  assert.equal(customDefaultOf(5796), 'mycard-thy-bae');
  assert.ok(isCustomCard(5796) && isTradeLocked({ playerId: 5796 }) && !hasSystemSale({ playerId: 5796 }));
  assert.ok(!packOdds(defaultPacks.find(k => k.id === 'pxr')!).pool.some(o => o.player.id === 5796), 'gói PXR không ra thẻ riêng');
  for (let level = 1; level <= 16; level++) assert.equal(marketQuote({ playerId: 5796, level }).price, 0);
  const sql = readFileSync('supabase/migrations/202701020002_fco_custom_cards_bon_the.sql', 'utf8');
  assert.ok(sql.includes("(5796, 'Thy Bae · PXR')") && sql.includes("(5796,'pxr')") && sql.includes("('MYCARD-5796', 5796, 5796)"));
});
