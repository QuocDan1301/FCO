import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { players } from '../src/game.ts';
import { sourceOvr } from '../src/season-ovr.ts';
import { DETAIL_STATS, GK_STATS, GROUP_FLOOR, GK_GROUP_FLOOR, OUTFIELD_STATS, allStats, hasRealStats, playerStats, profileGroups, statDeltas, statGroups, statProfile, summaryStats } from '../src/player-stats.ts';
import { buildCatalog } from '../src/inventory-catalog.ts';

const byId = (id: number) => players.find(p => p.id === id)!;

test('Chỉ số thật: J. Bellingham CU đúng như fcoplayers ở OVR gốc, lên cấp thì mọi chỉ số cùng tăng', () => {
  const p = byId(946), base = sourceOvr(p);
  assert.equal(p.name, 'J. Bellingham'); assert.equal(base, 114);
  assert.ok(hasRealStats(p.id));
  const all = new Map(allStats(p, base).map(s => [s.name, s.value]));
  const expected: Record<string, number> = { 'Tốc độ': 113, 'Tăng tốc': 114, 'Dứt điểm': 115, 'Lực sút': 112, 'Sút xa': 109, 'Chọn vị trí': 117, 'Vô-lê': 104, 'Penalty': 98,
    'Chuyền ngắn': 118, 'Tầm nhìn': 114, 'Tạt bóng': 106, 'Chuyền dài': 116, 'Đá phạt': 94, 'Sút xoáy': 110, 'Rê bóng': 115, 'Giữ bóng': 115, 'Khéo léo': 114, 'Thăng bằng': 116,
    'Phản ứng': 113, 'Kèm người': 104, 'Lấy bóng': 107, 'Cắt bóng': 106, 'Đánh đầu': 109, 'Xoạc bóng': 105, 'Sức mạnh': 108, 'Thể lực': 120, 'Quyết đoán': 113, 'Nhảy': 111,
    'Bình tĩnh': 118, 'Đổ người': 21, 'Bắt bóng': 21, 'Phát bóng': 18, 'Phản xạ': 16, 'Chọn vị trí TM': 16 };
  assert.equal(all.size, 34);
  for (const [name, value] of Object.entries(expected)) assert.equal(all.get(name), value, name);
  assert.deepEqual(summaryStats(p, base), [['Tốc độ', 113], ['Sút', 111], ['Chuyền', 112], ['Rê bóng', 114], ['Thủ', 105], ['Thể chất', 112]].map(([name, value]) => ({ name, value })));
  assert.deepEqual(allStats(p, base + 9).map(s => s.value), allStats(p, base).map(s => s.value + 9));
  assert.deepEqual(playerStats(p, base).map(s => s.name), [...OUTFIELD_STATS]);
  for (const s of playerStats(p, base)) assert.equal(s.value, all.get(s.name), s.name);
});

test('Chỉ số thật: mọi thẻ có đủ 6 + 34 chỉ số; thẻ mượn trỏ tới thẻ thật cùng cầu thủ; thủ môn mạnh ở chỉ số thủ môn', () => {
  const table = JSON.parse(readFileSync('src/player-real-stats.json', 'utf8')) as { names: string[]; profiles: Record<string, number[]>; cards: Record<string, number[] | number> };
  assert.equal(DETAIL_STATS.length, 34); assert.equal(new Set(DETAIL_STATS).size, 34);
  for (const name of [...OUTFIELD_STATS, ...GK_STATS]) assert.ok(DETAIL_STATS.includes(name), name);
  for (const [id, row] of Object.entries(table.cards)) {
    const p = byId(Number(id));
    assert.ok(p, `thẻ ${id} có trong game`);
    if (typeof row === 'number') {
      const src = byId(row);
      assert.ok(Array.isArray(table.cards[String(row)]), `${id} mượn ${row}`);
      assert.equal(src.name, p.name); assert.equal(src.nation, p.nation); assert.equal(src.pos === 'GK', p.pos === 'GK');
    } else {
      assert.equal(row.length, 40, id); assert.ok(row.every(Number.isInteger), id);
    }
  }
  for (const profile of ['st', 'wing', 'mid', 'dm', 'fb', 'cb', 'gk']) assert.equal(table.profiles[profile].length, 40, profile);
  for (const p of players) {
    const d = statDeltas(p);
    assert.equal(d.length, 40, p.name); assert.ok(d.every(Number.isFinite), p.name);
    const s = playerStats(p, p.ovr);
    assert.equal(s.length, p.pos === 'GK' ? GK_STATS.length : OUTFIELD_STATS.length);
    assert.ok(s.every(x => Number.isInteger(x.value) && x.value >= (p.id === 5667 ? 0 : 1)), p.name);
    if (p.pos === 'GK') { const m = new Map(allStats(p, 120).map(x => [x.name, x.value])); assert.ok(m.get('Phản xạ')! > m.get('Dứt điểm')! + 15, `${p.id} ${p.name}`); }
  }
});

test('Chỉ số thật: thẻ không có dữ liệu và đội máy dùng dáng trung bình theo nhóm vị trí', () => {
  const get = (pos: string, name: string) => allStats({ id: 0, pos }, 120).find(s => s.name === name)!.value;
  assert.ok(get('ST', 'Dứt điểm') > get('ST', 'Xoạc bóng') + 15);
  assert.ok(get('CB', 'Xoạc bóng') > get('CB', 'Dứt điểm') + 8);
  assert.ok(get('GK', 'Phản xạ') > get('GK', 'Dứt điểm') + 15);
  assert.deepEqual(['ST', 'RW', 'CAM', 'CDM', 'LB', 'CB', 'GK'].map(statProfile), ['st', 'wing', 'mid', 'dm', 'fb', 'cb', 'gk']);
  // Thẻ lạ (không có trong dữ liệu): cùng dáng nhóm vị trí, lệch nhẹ cố định theo mã; 6 chỉ số chính giữ nguyên.
  const odd = { id: 987654321, pos: 'ST' }, bot = { id: 0, pos: 'ST' };
  assert.ok(!hasRealStats(odd.id));
  assert.deepEqual(statDeltas(odd), statDeltas(odd));
  assert.deepEqual(statDeltas(odd).slice(0, 6), statDeltas(bot).slice(0, 6));
  statDeltas(odd).forEach((v, i) => assert.ok(Math.abs(v - statDeltas(bot)[i]) <= 3.0001, String(i)));
  assert.notDeepEqual(statDeltas(odd), statDeltas(bot));
});

test('Chỉ số GLXH: 5 nhóm của thẻ làm tròn 1 chữ số, có sàn; danh mục gửi máy chủ đúng số đó, luật gửi dáng theo vị trí', () => {
  const p = byId(946), g = statGroups(p);
  // att = (115 + 112 + 117 + 109 + 104) / 5 − 114; pace = (113 + 114) / 2 − 114; gk chạm sàn −25.
  assert.deepEqual(g, [-2.6, 0, -6.6, -0.5, GK_GROUP_FLOOR]);
  for (const q of players) {
    const row = statGroups(q);
    assert.equal(row.length, 5);
    row.forEach((v, i) => { assert.ok(v >= (i === 4 ? GK_GROUP_FLOOR : GROUP_FLOOR), `${q.name} #${i}`); assert.equal(Math.round(v * 10) / 10, v); });
  }
  const catalog = buildCatalog();
  for (const row of catalog.players.filter((_, i) => i % 53 === 0)) assert.deepEqual(row[14], statGroups(byId(row[0])));
  assert.deepEqual(catalog.rules.ranked.statProfiles, profileGroups());
  assert.deepEqual(statGroups({ id: 0, pos: 'RW' }), profileGroups().wing);
});

test('Chỉ số GLXH: bảng dự phòng trong migration 202612230010 sát dáng theo vị trí của game (số chính xác đi theo Đồng bộ dữ liệu)', () => {
  const sql = readFileSync('supabase/migrations/202612230010_fco_ranked_real_stats.sql', 'utf8');
  const block = sql.slice(sql.indexOf('PROFILE-DEFAULTS-BEGIN'), sql.indexOf('PROFILE-DEFAULTS-END'));
  const found = Object.fromEntries([...block.matchAll(/when '(\w+)' then array\[([^\]]+)\]/g)].map(m => [m[1], m[2].split(',').map(Number)]));
  const now = profileGroups();
  assert.deepEqual(Object.keys(found).sort(), Object.keys(now).sort());
  for (const [profile, groups] of Object.entries(now)) groups.forEach((v, i) => assert.ok(Math.abs(v - found[profile][i]) <= 4, `${profile} #${i}: ${found[profile][i]} ↔ ${v}`));
});

test('Danh tiếng theo từng thẻ: J. Bellingham CU là Siêu sao (sửa tay), thẻ mùa khác của anh giữ dữ liệu cũ', async () => {
  const { extraOf } = await import('../src/player-extra.ts');
  assert.equal(extraOf(946)!.reputation, 'Siêu sao');
  assert.equal(extraOf(4004)!.reputation, 'Huyền thoại');
});

test('Thể hình hiển thị là Nhỏ / TB / To (không còn chữ "Sức khỏe" của nguồn dữ liệu); bộ lọc TTCN dùng cùng tên', async () => {
  const { physicalOf } = await import('../src/physical.ts');
  const bodies = new Set(players.map(p => physicalOf(p.id)?.body).filter(Boolean));
  assert.deepEqual([...bodies].sort(), ['Nhỏ', 'TB', 'To']);
  const rooney = players.find(p => p.tier === 'cu' && p.name === 'W. Rooney')!;
  assert.equal(physicalOf(rooney.id)!.body, 'To');
  assert.match(readFileSync('src/MarketAdvanced.tsx', 'utf8'), /\{ value: 'To', label: 'To' \}/);
});
