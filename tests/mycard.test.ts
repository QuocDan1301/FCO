import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MYCARD_MAX_OVR, MYCARD_MILESTONES, MYCARD_NAME_MAX, MYCARD_NOTE_MAX, MYCARD_OVR_MIN, MYCARD_POSITIONS, mycardInfoError, mycardKinds, mycardMaxOvr, mycardNext, mycardNormalTickets, mycardNoteJoin, mycardNoteSplit, mycardOpenRequest, mycardOvrMax, mycardProgress, mycardRound, mycardTurns } from '../src/mycard.ts';
import type { MycardRequest, MycardState } from '../src/mycard.ts';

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
  assert.match(readFileSync('src/standalone/AdminApp.tsx', 'utf8'), /'mycard'/);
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
test('tạo thẻ riêng: điền thông tin trên trang + lượt tạo thẻ (202612250003)', () => {
  const used = { ovr: 130, at: 1 }, info = { name: 'Bao Bao', ovr: 130, pos: 'ST', season: 'el', gold: '52', note: '' };
  const req = (patch: Partial<MycardRequest>): MycardRequest => ({ ...info, id: 1, kind: 'normal', status: 'pending', reason: '', at: 1, photo: true, ...patch });
  const s = (maxOvr: number | null, universal: boolean, universalUsed: typeof used | null, requests?: MycardRequest[]) => ({ maxOvr, universal, universalUsed, requests });
  assert.deepEqual(mycardKinds(s(null, false, null)), []);
  assert.deepEqual(mycardKinds(s(132, true, null)), ['normal', 'universal']);
  assert.deepEqual(mycardKinds(s(132, true, used)), ['normal'], 'vé vạn năng chỉ dùng một lần');
  assert.equal(mycardOpenRequest(s(132, false, null, [req({})]), 'normal')?.id, 1);
  assert.equal(mycardOpenRequest(s(132, false, null, [req({ status: 'done' })]), 'normal'), null, 'thẻ trước đã tạo → lượt mới điền từ đầu');
  assert.equal(mycardOpenRequest(s(null, false, null, [req({})]), 'normal'), null);
  assert.equal(mycardOvrMax(s(132, true, null), 'normal'), 132);
  // Vé vạn năng cũng tối đa 136 (người dùng 2026-12-26, 202612260017): phiếu, trang sự kiện và máy chủ cùng một mức.
  assert.equal(mycardOvrMax(s(132, true, null), 'universal'), 136); assert.equal(MYCARD_MAX_OVR, 136);
  assert.ok(mycardInfoError({ ...info, ovr: 137 }, mycardOvrMax(s(null, true, null), 'universal'), true)); assert.equal(mycardInfoError({ ...info, ovr: 136 }, mycardOvrMax(s(null, true, null), 'universal'), true), null);
  const cap = readFileSync('supabase/migrations/202612260017_fco_mycard_universal_136.sql', 'utf8'), before = readFileSync('supabase/migrations/202612250004_fco_mycard_team_color.sql', 'utf8');
  const submitSql = (t: string) => t.replace(/\r\n/g, '\n').match(/create or replace function public\.fco_mycard_submit[\s\S]*?\n\$\$;/)![0];
  assert.equal(submitSql(cap), submitSql(before).replace('top := 200;', 'top := 136;'), 'chỉ đổi mức tối đa');
  for (const f of ['src/MyCardForm.tsx', 'src/MyCardPage.tsx', 'src/admin/MycardAdmin.tsx']) assert.doesNotMatch(readFileSync(f, 'utf8'), /không giới hạn( OVR)?/i, f);
  assert.equal(mycardInfoError(info, 130, true), null);
  assert.ok(mycardInfoError(info, 130, false));
  for (const bad of [{ name: ' ' }, { name: 'x'.repeat(25) }, { ovr: 131 }, { ovr: NaN }, { ovr: 59 }, { pos: '' }, { season: '' }, { season: 'bluelock' }, { gold: '' }, { note: 'x'.repeat(201) }]) assert.ok(mycardInfoError({ ...info, ...bad }, 130, true), JSON.stringify(bad));
  assert.ok(mycardInfoError(info, 130, true, true), 'team color bắt buộc khi máy chủ đã hỗ trợ');
  assert.equal(mycardInfoError({ ...info, club: 'Madrid', nation: 'Việt Nam' }, 130, true, true), null);
  assert.deepEqual(mycardNoteSplit(mycardNoteJoin('Real Madrid · Việt Nam', 'Chân trái\nCao 1m80')), { club: 'Real Madrid', nation: 'Việt Nam', note: 'Chân trái\nCao 1m80' });
  assert.deepEqual(mycardNoteSplit(mycardNoteJoin('Real Madrid · Việt Nam', '')), { club: 'Real Madrid', nation: 'Việt Nam', note: '' });
  assert.equal(mycardNoteSplit('Chân trái'), null);
  // Giới hạn trùng với máy chủ.
  const sql = readFileSync('supabase/migrations/202612250003_fco_mycard_requests.sql', 'utf8');
  for (const pos of MYCARD_POSITIONS) assert.ok(sql.includes(`'${pos}'`), pos);
  assert.deepEqual([MYCARD_NAME_MAX, MYCARD_NOTE_MAX, MYCARD_OVR_MIN], [24, 200, 60]);
  assert.match(sql, /between 1 and 24/); assert.match(sql, /between 60 and 200/);
  const team = readFileSync('supabase/migrations/202612250004_fco_mycard_team_color.sql', 'utf8');
  assert.match(team, /'teamColor', true/); assert.match(team, /add column if not exists club/);
  const page = readFileSync('src/MyCardPage.tsx', 'utf8'), form = readFileSync('src/MyCardForm.tsx', 'utf8'), errors = readFileSync('src/wallet-state.ts', 'utf8');
  assert.ok(page.includes('Điền thông tin') && page.includes('Lượt tạo thẻ') && page.includes('<MyCardForm'));
  assert.match(page, /const canFill = !!state\?\.requests;/, 'máy chủ chưa chạy migration thì chỉ còn nút Zalo');
  assert.match(form, /if \(e\.target !== e\.currentTarget\) return;/, 'hủy chọn ảnh không đóng bảng');
  for (const code of new Set(sql.match(/FCO_[A-Z_]+/g))) assert.ok(errors.includes(`${code}:`), code);
  const panel = readFileSync('src/AdminPanel.tsx', 'utf8');
  assert.match(panel, /id === 'mycard' && badges\.mycard/);
});
// Người dùng 2026-12-31: nạp vượt mốc 40.000 FC thì sang vòng mới, phần dư không mất.
test('tạo thẻ riêng: nạp vượt 40.000 FC sang vòng mới (202612310002)', () => {
  const s = (fc: number, round?: number): MycardState => ({ fc, round, maxOvr: mycardMaxOvr(fc), tier: '', universal: false, normalUsed: null, universalUsed: null, startsAt: 0, endsAt: null });
  assert.deepEqual(mycardRound(s(39999, 1)), { no: 1, rounds: true, full: 0, fc: 39999, maxOvr: 134 });
  assert.deepEqual(mycardRound(s(40000, 2)), { no: 2, rounds: true, full: 1, fc: 0, maxOvr: null });
  assert.deepEqual(mycardRound(s(55000, 2)), { no: 2, rounds: true, full: 1, fc: 15000, maxOvr: 130 });
  assert.deepEqual([0, 9999, 10000, 40000, 49999, 55000, 95000].map(fc => mycardNormalTickets(s(fc, 1))), [0, 0, 1, 1, 1, 2, 3]);
  assert.equal(mycardTurns({ ...s(55000, 2), universal: true }), 3, 'cộng vé vạn năng');
  assert.equal(mycardTurns({ ...s(55000, 2), universal: true, universalUsed: { ovr: 136, at: 1 } }), 2);
  // Máy chủ chưa chạy migration: vẫn một vé, thanh dừng ở mức cao nhất như trước.
  assert.deepEqual(mycardRound(s(55000)), { no: 1, rounds: false, full: 0, fc: 55000, maxOvr: 136 }); assert.equal(mycardTurns(s(55000)), 1);
  const sql = readFileSync('supabase/migrations/202612310002_fco_mycard_rounds.sql', 'utf8');
  assert.match(sql, /select 40000::bigint/); assert.match(sql, /'round', coalesce\(d\.cards, 0\) \+ f\.fc \/ public\.fco_mycard_round_fc\(\) \+ 1/);
  assert.match(sql, /and l\.created_at >= greatest\(e\.starts_at, coalesce\(r\.reset_at, e\.starts_at\)\)/);
});
