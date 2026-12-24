import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { makeCard, players, upgrade } from '../src/game.ts';
import type { Card } from '../src/game.ts';
import { initialSave } from './stocked-save.ts';
import { upgradeWithProtection } from '../src/insurance.ts';
import { LEAP_MAX_FROM, LEAP_RATE, leapGain } from '../src/upgrade-leap.ts';

const at = (level: number, i: number): Card => ({ ...makeCard(8), uid: `leap-${level}-${i}`, level });
// Phôi khác cầu thủ, cùng mùa với thẻ chính (không phải bản sao).
const others = players.filter(p => p.id !== 8 && p.tier === players.find(x => x.id === 8)!.tier).slice(0, 5).map(p => p.id);
// Thẻ chính + 5 phôi cùng cấp, trong đó `clones` phôi là chính cầu thủ đó; rng 0 → lượt đập thành công.
const hit = (level: number, leapRoll?: number, viaInsurance = false, clones = 5) => {
  const cards = Array.from({ length: 6 }, (_, i) => i === 0 || i <= clones ? at(level, i) : { ...makeCard(others[i - 1]), uid: `leap-o-${level}-${i}`, level });
  const state = { ...initialSave(), cards };
  const ids = cards.slice(1).map(c => c.uid), leapRng = leapRoll === undefined ? undefined : () => leapRoll;
  const out = viaInsurance ? upgradeWithProtection(state, cards[0].uid, ids, () => 0, false, { leapRng }) : upgrade(state, cards[0].uid, ids, () => 0, false, { leapRng });
  return out;
};

test('Nhảy bậc (người dùng 2026-12-23): cố định 5%, chỉ thẻ +1…+5, tối đa +5 → +7, cần phôi là chính cầu thủ đó', () => {
  assert.equal(LEAP_RATE, 5); assert.equal(LEAP_MAX_FROM, 5);
  for (let level = 1; level <= 5; level++) {
    assert.equal(leapGain(level, 0, true), 2, `+${level} trúng nhảy bậc`);
    assert.equal(leapGain(level, .0499, true), 2);
    assert.equal(leapGain(level, .05, true), 1, 'đúng 5%: roll 0,05 không trúng');
    assert.equal(leapGain(level, .9, true), 1);
    assert.equal(leapGain(level, 0, false), 1, `+${level}: không có phôi cùng cầu thủ thì roll trúng cũng không nhảy`);
  }
  for (const level of [0, 6, 7, 8, 13, 15]) assert.equal(leapGain(level, 0, true), 1, `+${level} không nhảy bậc`);
  let leaps = 0; for (let i = 0; i < 100000; i++) leaps += leapGain(3, (i + .5) / 100000, true) - 1;
  assert.equal(leaps, 5000, 'đúng 5% trên dải roll đều');
});

test('Đập cục bộ: thành công + trúng nhảy bậc → lên 2 cấp; không có leapRng thì luôn lên 1 cấp (chuỗi rng của các test cũ không đổi)', () => {
  for (const level of [1, 3, 5]) {
    const leap = hit(level, 0);
    assert.equal(leap.success, true); assert.equal(leap.result.level, level + 2, `+${level} → +${level + 2}`);
    assert.match(leap.state.history[0].detail, new RegExp(`^\\+${level} → \\+${level + 2} `));
    assert.equal(hit(level, .5).result.level, level + 1, 'không trúng → lên 1 cấp');
    assert.equal(hit(level).result.level, level + 1, 'không truyền leapRng → lên 1 cấp');
  }
  assert.equal(hit(6, 0).result.level, 7, '+6 không nhảy bậc dù roll trúng');
  assert.equal(hit(7, 0).result.level, 8);
  assert.equal(hit(4, 0, true).result.level, 6, 'upgradeWithProtection chuyển leapRng xuống');
  // Điều kiện cần (người dùng 2026-12-23): trong phôi phải có ít nhất 1 thẻ là chính cầu thủ đó, cấp nào cũng được.
  for (const level of [1, 3, 5]) {
    const none = hit(level, 0, false, 0);
    assert.equal(none.success, true); assert.equal(none.result.level, level + 1, `+${level}: 5 phôi khác cầu thủ → không nhảy bậc dù roll trúng`);
    assert.equal(hit(level, 0, false, 1).result.level, level + 2, `+${level}: 1 phôi cùng cầu thủ là đủ điều kiện`);
  }
  // Phôi cùng cầu thủ ở cấp khác thẻ chính vẫn tính; cùng người nhưng khác mùa (khác mã thẻ) thì không.
  const main = at(4, 0), low = { ...at(1, 1) }, rest = others.slice(0, 4).map((id, i) => ({ ...makeCard(id), uid: `leap-r-${i}`, level: 4 }));
  const mixed = upgrade({ ...initialSave(), cards: [main, low, ...rest] }, main.uid, [low, ...rest].map(c => c.uid), () => 0, false, { leapRng: () => 0 });
  assert.equal(mixed.success, true); assert.equal(mixed.result.level, 6, 'phôi cùng cầu thủ +1 cho thẻ chính +4 vẫn đủ điều kiện');
  const name = players.find(p => p.id === 8)!.name, twin = players.find(p => p.id !== 8 && p.name === name);
  if (twin) {
    const other = { ...makeCard(twin.id), uid: 'leap-twin', level: 4 };
    const out = upgrade({ ...initialSave(), cards: [main, other, ...rest] }, main.uid, [other, ...rest].map(c => c.uid), () => 0, false, { leapRng: () => 0 });
    if (out.success) assert.equal(out.result.level, 5, 'cùng tên nhưng khác mùa không phải "chính cầu thủ đó"');
  }
  // Thất bại không roll nhảy bậc: leapRng ném lỗi nếu bị gọi.
  const cards = Array.from({ length: 6 }, (_, i) => at(5, i));
  const fail = upgrade({ ...initialSave(), cards }, cards[0].uid, cards.slice(1).map(c => c.uid), () => .999, false, { leapRng: () => { throw new Error('không được roll nhảy bậc khi thất bại'); } });
  assert.equal(fail.success, false);
});

test('Máy chủ khớp số với game; tỉ lệ nhảy bậc không hiện ở giao diện', () => {
  const sql = readFileSync('supabase/migrations/202612230008_fco_upgrade_leap.sql', 'utf8');
  assert.ok(sql.includes(`p_level between 1 and ${LEAP_MAX_FROM} and random() < ${String(LEAP_RATE / 100).replace(/^0/, '')} then 2 else 1`), 'fco_upgrade_leap dùng đúng 5% và mốc +5');
  assert.match(sql, /revoke all on function public\.fco_upgrade_leap\(integer\) from public, anon, authenticated/);
  const clone = readFileSync('supabase/migrations/202612230009_fco_upgrade_leap_clone.sql', 'utf8');
  assert.ok(clone.includes(`coalesce(p_clone, false) and p_level between 1 and ${LEAP_MAX_FROM} and random() < ${String(LEAP_RATE / 100).replace(/^0/, '')} then 2 else 1`), 'bản có điều kiện phôi giữ đúng 5% và mốc +5');
  assert.match(clone, /fco_inv_card\(d, leap_m\)->>''playerId''\)::integer = t_player/, 'máy chủ so mã cầu thủ của phôi với thẻ chính');
  assert.match(clone, /revoke all on function public\.fco_upgrade_leap\(integer, boolean\) from public, anon, authenticated/);
  assert.match(readFileSync('src/App.tsx', 'utf8'), /leapRng: random/, 'chế độ đập cục bộ có roll nhảy bậc');
  // Chỉ game.ts (luật) được dùng các hằng số này: không file giao diện nào đọc tỉ lệ.
  const users = readdirSync('src').filter(f => /\.tsx?$/.test(f) && f !== 'upgrade-leap.ts' && /upgrade-leap/.test(readFileSync(`src/${f}`, 'utf8')));
  assert.deepEqual(users, ['game.ts']);
});
