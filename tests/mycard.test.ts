import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MYCARD_MILESTONES, mycardMaxOvr, mycardNext, mycardProgress } from '../src/mycard.ts';

// Người dùng 2026-12-10: trang sự kiện "Tạo thẻ cầu thủ của bạn", banner trên băng chuyền trang chủ; nạp tích luỹ 10k FC → vé OVR ≤ 130,
// mỗi 10k FC +2 OVR tối đa 136; Luxury trở lên có vé vạn năng.
test('tạo thẻ riêng: mốc OVR theo FC nạp tích luỹ giống máy chủ', () => {
  assert.deepEqual(MYCARD_MILESTONES, [{ fc: 10000, ovr: 130 }, { fc: 20000, ovr: 132 }, { fc: 30000, ovr: 134 }, { fc: 40000, ovr: 136 }]);
  assert.equal(mycardMaxOvr(9999), null);
  assert.equal(mycardMaxOvr(10000), 130);
  assert.equal(mycardMaxOvr(29999), 132);
  assert.equal(mycardMaxOvr(40000), 136);
  assert.equal(mycardMaxOvr(1_000_000), 136);
  assert.deepEqual(mycardNext(0), { fc: 10000, ovr: 130 });
  assert.deepEqual(mycardNext(25000), { fc: 30000, ovr: 134 });
  assert.equal(mycardNext(40000), null);
  assert.equal(mycardProgress(20000), 0.5);
  assert.equal(mycardProgress(90000), 1);
  const sql = readFileSync('supabase/migrations/202612100021_fco_mycard.sql', 'utf8');
  assert.match(sql, /case when coalesce\(p_fc, 0\) < 10000 then null else least\(136, 130 \+ 2 \* \(p_fc \/ 10000 - 1\)\)::integer end/);
  assert.match(sql, /in \('luxury', 'royal', 'supreme'\)/, 'vé vạn năng: Luxury trở lên');
  assert.match(sql, /l\.reason = 'admin' and l\.created_at >= e\.starts_at/, 'chỉ tính nạp trong đợt');
});

test('tạo thẻ riêng: banner đầu băng chuyền, trang sự kiện đủ 3 bước + lưu ý, tab Quản trị', () => {
  const app = readFileSync('src/App.tsx', 'utf8'), page = readFileSync('src/MyCardPage.tsx', 'utf8');
  const carousel = app.slice(app.indexOf('<HomeEventBanners'));
  assert.ok(carousel.indexOf("key: 'mycard'") > 0 && carousel.indexOf("key: 'mycard'") < carousel.indexOf("key: 'goat'"), 'banner đứng đầu băng chuyền');
  assert.match(app, /view === 'mycard' && <MyCardPage name=\{coachName \?\? 'HLV'\} load=\{fetchMycard\}\/>/);
  assert.match(readFileSync('src/config.ts', 'utf8'), /export const EVENT_MYCARD_ENABLED = true;/);
  for (const text of ['Bước 1', 'Bước 2', 'Bước 3', 'role="progressbar"', '23h cùng ngày', '1 chỉ số ẩn vàng', 'Mini face', 'href={ZALO_GROUP}',
    '1 vé vạn năng', 'không thể giao dịch', 'BP = 0', 'GLXH']) assert.ok(page.includes(text), text);
  assert.ok(page.indexOf('role="progressbar"') < page.indexOf('Bước 2'), 'thanh tích luỹ nằm ngay dưới bước 1');
  const panel = readFileSync('src/AdminPanel.tsx', 'utf8');
  assert.match(panel, /\{ id: 'mycard', label: 'Tạo thẻ riêng'/);
  assert.match(panel, /tab === 'mycard' \? <MycardAdmin\/>/);
  assert.match(readFileSync('src/standalone/quan-tri-main.tsx', 'utf8'), /'mycard'/);
});
test('tạo thẻ riêng: bấm Đã tạo thẻ (vé thường) thì thanh tích luỹ reset, nạp tiếp tính mốc mới; trả lại vé khôi phục (202612160014)', () => {
  const sql = readFileSync('supabase/migrations/202612160014_fco_mycard_reset_on_use.sql', 'utf8');
  assert.match(sql, /create table if not exists public\.fco_mycard_resets/);
  assert.match(sql, /l\.created_at >= greatest\(e\.starts_at, coalesce\(r\.reset_at, e\.starts_at\)\)/);   // FC chỉ tính từ mốc reset
  assert.match(sql, /if p_kind = 'normal' then\s+insert into public\.fco_mycard_resets[^;]*prev_reset_at = public\.fco_mycard_resets\.reset_at, reset_at = excluded\.reset_at;/);
  assert.match(sql, /update public\.fco_mycard_resets set reset_at = old\.prev_reset_at/);   // trả lại vé: về mốc trước
  assert.match(sql, /select user_id, used_at from public\.fco_mycard_uses where kind = 'normal'/);   // người đã dùng vé trước đó
  // Có vé mới thì trang sự kiện + admin hiện vé mới trước "Đã tạo thẻ".
  const page = readFileSync('src/MyCardPage.tsx', 'utf8'), admin = readFileSync('src/admin/MycardAdmin.tsx', 'utf8');
  assert.match(page, /state\.maxOvr \? `OVR tối đa \$\{state\.maxOvr\}` : state\.normalUsed \? usedText/);
  assert.match(admin, /if \(used && \(kind === 'universal' \|\| !has\)\)/);
});