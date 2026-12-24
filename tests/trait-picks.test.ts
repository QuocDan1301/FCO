import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { NORMAL_GK, NORMAL_PICKS, PICK_LEVEL, SILVER_PICKS, dropClosedPicks, pickChoices, pickOpen, pickValid, silverTraitIcon } from '../src/trait-picks.ts';
import { baseTraitName } from '../src/player-extra.ts';

// Chỉ số ẩn tự chọn (người dùng 2026-12-21): TTCN khóa cả 3 ô; thẻ mình +5 mở ô xám (thường), +8 ô bạc, +11 ô vàng.
test('Mở ô theo cấp: xám từ +5, bạc từ +8', () => {
  assert.deepEqual(PICK_LEVEL, { n: 5, s: 8 });
  assert.equal(pickOpen(4, 'n'), false); assert.equal(pickOpen(5, 'n'), true);
  assert.equal(pickOpen(7, 's'), false); assert.equal(pickOpen(8, 's'), true);
});

test('Danh sách chọn: chỉ số thường có tên, không có chỉ số xấu; GK chỉ chỉ số thủ môn; ảnh bạc đủ', () => {
  for (const id of NORMAL_PICKS) assert.ok(baseTraitName(id), `thiếu tên ${id}`);
  for (const bad of [3, 4, 11]) assert.ok(!(NORMAL_PICKS as readonly number[]).includes(bad));
  assert.deepEqual(pickChoices('n', 'GK'), [...NORMAL_GK]);
  assert.ok(!pickChoices('n', 'ST').some(id => (NORMAL_GK as readonly number[]).includes(id)));
  for (const id of SILVER_PICKS) assert.ok(existsSync(`public${silverTraitIcon(id).replace(/^.*?\/assets\//, '/assets/')}`), `thiếu ảnh bạc ${id}`);
  assert.equal(pickValid('n', 13, 5, 'ST'), true); assert.equal(pickValid('n', 13, 4, 'ST'), false);
  assert.equal(pickValid('n', 20, 6, 'ST'), false, 'cầu thủ thường không chọn TM đấm bóng');
  assert.equal(pickValid('s', 33, 8, 'ST'), true); assert.equal(pickValid('s', 33, 7, 'ST'), false);
});

test('Tụt dưới mốc thì mất ô đó', () => {
  assert.deepEqual(dropClosedPicks({ level: 7, pick: { n: 13, s: 33 } }), { level: 7, pick: { n: 13 } });
  assert.deepEqual(dropClosedPicks({ level: 4, pick: { n: 13 } }), { level: 4 });
  const keep = { level: 9, pick: { n: 13, s: 33 } };
  assert.equal(dropClosedPicks(keep), keep);
});

test('Máy chủ cùng danh sách với src/trait-picks.ts', () => {
  const sql = readFileSync('supabase/migrations/202612210001_fco_trait_picks.sql', 'utf8');
  const arr = (name: string) => sql.match(new RegExp(`${name} constant integer\\[\\] := array\\[([^\\]]*)\\]`))![1].split(',').map(s => Number(s.trim()));
  assert.deepEqual(arr('normal_all'), [...NORMAL_PICKS]);
  assert.deepEqual(arr('normal_gk'), [...NORMAL_GK]);
  assert.deepEqual(arr('silver_all'), SILVER_PICKS);
});

test('Thông tin cầu thủ: 3 ô xám / bạc / vàng; TTCN (không onPick) khóa; App truyền onPick cho thẻ mình', () => {
  const src = readFileSync('src/PlayerDetail.tsx', 'utf8'), app = readFileSync('src/App.tsx', 'utf8');
  assert.match(src, /const canPick = !!onPick && level === owned\.level && !other;/);
  assert.match(src, /if \(!canPick \|\| !pickOpen\(owned\.level, slot\)\) return <span[^>]*is-locked[^>]*><img src=\{traitLockIcon\(tone\)\}/);
  assert.match(src, /<img src=\{traitLockIcon\('gold'\)\}/);
  assert.match(app, /<PlayerDetail [^\n]*onPick=\{\(slot, trait\) => choosePick\(detail\.uid, slot, trait\)\}/);
  assert.ok(!/previewCard[^\n]*<PlayerDetail [^\n]*onPick=/.test(app), 'cầu thủ TTCN không có onPick');
});
