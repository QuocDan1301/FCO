import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OTHER_GROUP, SHOP_GROUP, VOUCHER_GROUP, copyId, groupPacks, matchesFilter, matchesSearch, packGroup, referencedIds, searchPacks } from '../src/admin/pack-groups.ts';
import type { PackLike } from '../src/admin/pack-groups.ts';

// Trang Quản trị gói (2026-12-09): danh sách hàng trăm gói chia nhóm theo sự kiện, tìm không dấu, lọc, nhân bản, quét chỗ dùng.
const packs: PackLike[] = JSON.parse(readFileSync('src/packs.json', 'utf8')).packs;

test('Mọi gói trong packs.json vào đúng một nhóm; Shop đầu, "Gói khác" cuối; giữ thứ tự gói trong file', () => {
  const groups = groupPacks(packs);
  assert.equal(groups.reduce((n, g) => n + g.packs.length, 0), packs.length);
  assert.equal(new Set(groups.map(g => g.label)).size, groups.length);
  assert.equal(groups[0].label, SHOP_GROUP);
  if (groups.some(g => g.label === OTHER_GROUP)) assert.equal(groups.at(-1)!.label, OTHER_GROUP);
  for (const g of groups) assert.deepEqual(g.packs, packs.filter(p => packGroup(p) === g.label));
  // Gói quà sự kiện chính đều có nhóm riêng, không rơi vào "Gói khác".
  for (const id of ['dcssm-1', 'dcsst-el135', 'ctpm-1-1', 'vqt-1', 'blm-1-1', 'tdhm-dr-c5-13', 'ms-1-1', 'event-multi-118', 'gr-d1', 'p8-1']) {
    const pack = packs.find(p => p.id === id);
    if (pack) assert.notEqual(packGroup(pack), OTHER_GROUP, id);
  }
  assert.equal(packGroup({ id: 'dcssm-1', name: 'x', published: true, eventOnly: true }), 'Đường chuyền siêu sao · quà mốc');
  assert.equal(packGroup({ id: 'dcss-1', name: 'x', published: true, eventOnly: true }), 'Đường chuyền siêu sao · quà lượt');
  assert.equal(packGroup({ id: 'dcssm-1', name: 'x', published: true }), SHOP_GROUP);
  assert.equal(packGroup({ id: 'phieu-thue-30', name: 'x', published: true, eventOnly: true, voucher: 30 }), VOUCHER_GROUP);
});

test('Lọc Shop / Quà / Nháp / Phiếu và tìm không dấu, nhiều từ', () => {
  const shop = { id: 'a', name: 'Gói EL 133+', published: true }, gift = { id: 'dcssm-9', name: 'Quà mốc Đường chuyền', published: true, eventOnly: true };
  const draft = { id: 'b', name: 'Nháp', published: false }, voucher = { id: 'phieu-thue-30', name: 'Phiếu giảm thuế 30%', published: true, eventOnly: true, voucher: 30 };
  const all = [shop, gift, draft, voucher];
  assert.deepEqual(all.filter(p => matchesFilter(p, 'all')), all);
  assert.deepEqual(all.filter(p => matchesFilter(p, 'shop')), [shop, draft]);
  assert.deepEqual(all.filter(p => matchesFilter(p, 'gift')), [gift]);
  assert.deepEqual(all.filter(p => matchesFilter(p, 'draft')), [draft]);
  assert.deepEqual(all.filter(p => matchesFilter(p, 'voucher')), [voucher]);
  assert.ok(matchesSearch(gift, 'duong chuyen'));
  assert.ok(matchesSearch(gift, 'DCSSM'));
  assert.ok(matchesSearch(gift, 'quà mốc'));
  assert.ok(matchesSearch(voucher, 'phieu 30'));
  assert.ok(!matchesSearch(shop, 'el 134'));
  assert.ok(matchesSearch(shop, '  '));
});

test('Nhân bản: mã mới chưa dùng, không quá 32 ký tự', () => {
  const taken = new Set(['dcssm-10', 'dcssm-10-2']);
  assert.equal(copyId('dcssm-10', id => taken.has(id)), 'dcssm-10-3');
  assert.equal(copyId('ab', () => false), 'ab-2');
  const long = 'a'.repeat(32);
  assert.equal(copyId(long, () => false), `${'a'.repeat(30)}-2`);
});

test('Quét chỗ dùng: chỉ chuỗi trong nháy khớp đúng mã gói', () => {
  const ids = new Set(['dcssm-1', 'dcssm-10', 'gr-d1']);
  const text = `{ pack: 'dcssm-10', count: 1 } "gr-d1" -- dcssm-1 không nháy; 'dcssm-1x'`;
  assert.deepEqual([...referencedIds(text, ids)].sort(), ['dcssm-10', 'gr-d1']);
  // Mã ghép trong template (Plus8Page: `p8-${rank}`).
  assert.deepEqual([...referencedIds('pack: `p8-${rank}`', new Set(['p8-1', 'p8-5', 'p80', 'x-1']))].sort(), ['p8-1', 'p8-5']);
});

// Ô gõ tên gói ở Tặng quà / Gift code (người dùng 2026-12-25).
test('Gõ tên gói khi tặng quà: không cần dấu, khớp tên đứng trước khớp nhóm, trống thì ra đủ gói', () => {
  assert.equal(searchPacks(packs, '  ').length, packs.length);
  const hit = searchPacks(packs, '24ep 114');
  assert.ok(hit.length && /24EP.*114/.test(hit[0].name), hit[0]?.name);
  assert.ok(searchPacks(packs, 'uc chi dinh').every(p => /UC/i.test(`${p.name} ${p.id}`)));
  assert.ok(searchPacks(packs, 'GRU CHỈ ĐỊNH 100')[0].name.startsWith('GRU chỉ định 100'));
  const byGroup = searchPacks(packs, 'top');
  const first = byGroup.findIndex(p => !/top/i.test(p.name));
  assert.ok(first > 0 && byGroup.slice(first).every(p => !/top/i.test(p.name)), 'khớp nhờ tên nhóm xếp sau khớp tên');
  assert.deepEqual(searchPacks(packs, 'khongcogoinay'), []);
  const accounts = readFileSync('src/Accounts.tsx', 'utf8');
  assert.equal(accounts.match(/<PackSearch /g)?.length, 2, 'tặng một tài khoản và tặng hàng loạt');
  assert.match(readFileSync('src/admin/GiftCodeAdmin.tsx', 'utf8'), /<PackSearch /);
});
