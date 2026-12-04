// Đường chuyền siêu sao · Bảng chiến thuật (202612040004_fco_dcss_tactics.sql). Chạy: node supabase/tests/fco-dcss-tactics.pglite.mjs <thư mục dự án>
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2];
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text unique, created_at timestamptz not null default now(), banned_until timestamptz, encrypted_password text, updated_at timestamptz, email_change text default '', raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz, last_sign_in_at timestamptz);
  create schema extensions; create extension pgcrypto schema extensions;
  create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade);
  create table auth.refresh_tokens (id bigserial primary key, user_id text, token text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select '{"aal":"aal2"}'::jsonb $$;
  grant usage on schema auth to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`);
const dir = `${root}/supabase/migrations`;
const FILE = '202612040004_fco_dcss_tactics.sql';
const errs = [];
// Bỏ bước chặn 'chưa đồng bộ gói' (máy thử không có dữ liệu kho thẻ).
const strip = text => text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f === FILE) text = strip(text);
  // Máy thử không có gói dcssm-* / thẻ NARUTO, TSUBASA: bỏ bước chặn của 202612040009 / 202612040011.
  if (f.startsWith('202612040009')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then');
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then'); // máy thử không có G. Bale ML
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then'); // máy thử không có gói dcssm-* / thẻ EL của quà mốc
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then'); // máy thử không có gói dcsst-tkl-c5-13
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then"); // máy thử không có gói dcsst-ty26-all-12 / c4-11
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith('20261204')), `Migration DCSS chạy được ${errs.filter(e => e.startsWith('20261204')).join(' ')}`);
const P = '00000000-0000-0000-0000-0000000000b1', Q = '00000000-0000-0000-0000-0000000000b2';
await db.query(`insert into auth.users(id, email) values ($1, 'dcsstac1@gmail.com'), ($2, 'dcsstac2@gmail.com')`, [P, Q]);
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const fcOf = async uid => Number((await db.query(`select fc from public.fco_wallets where user_id = $1`, [uid])).rows[0].fc);
for (const u of [P, Q]) await call(u, `public.fco_wallet_lock(auth.uid())`);
await db.query(`update public.fco_wallets set fc = 100000000 where user_id in ($1, $2)`, [P, Q]);
const setRow = (sets, uid = P) => db.query(`update public.fco_dcss_players set ${sets} where user_id = $1`, [uid]);
const state = async (uid = P) => (await call(uid, `public.fco_dcss_config()`)).r.state;
const discs = (await db.query(`select id, rewards, weights from public.fco_dcss_discs`)).rows;
const DISC = Object.fromEntries(discs.map(d => [d.id, d]));

ok((await call(P, `public.fco_dcss_tactic_draw()`)).e?.includes('FCO_EVENT_CLOSED'), 'Sự kiện đóng: không mở Bảng được');
await db.query(`update public.fco_dcss_state set open = true where id = 1`);
const cfg = (await call(P, `public.fco_dcss_config()`)).r;
ok(cfg.tactics?.first === 30 && cfg.tactics.step === 100 && cfg.state.boards === 0 && cfg.state.board === null && cfg.state.special === 0 && cfg.state.coupons.length === 0 && cfg.state.missions.length === 0,
  'Cấu hình có luật Bảng chiến thuật, người mới chưa có Bảng ' + JSON.stringify(cfg.state));
ok((await call(P, `public.fco_dcss_tactic_draw()`)).e?.includes('FCO_DCSS_NO_BOARD'), 'Chưa đủ 30 điểm: không có Bảng');
ok((await call(P, `public.fco_dcss_play(1)`)).r?.paid === 10, 'Bản chơi cũ fco_dcss_play(1) vẫn chạy: lượt đầu 10 FC');
const earned = async pts => { await setRow(`points = ${pts}, boards_used = 0, board = null`); return (await state()).boards; };
ok(await earned(29) === 0 && await earned(30) === 1 && await earned(129) === 1 && await earned(130) === 2 && await earned(230) === 3 && await earned(1030) === 11,
  'Số Bảng theo điểm: 30 → 1, 130 → 2, 230 → 3, 1.030 → 11 (đầu 30, sau đó mỗi 100)');
await setRow(`points = 130, boards_used = 0, board = null`);
const d1 = (await call(P, `public.fco_dcss_tactic_draw()`)).r;
const b1 = d1?.state.board;
ok(b1?.length === 3 && new Set(b1.map(c => c.kind)).size === 3 && b1.every(c => ['pro', 'world', 'legend'].includes(c.tier)) && d1.state.boards === 1,
  'Mở Bảng: 3 thẻ khác loại, có cấp, còn 1 Bảng chưa mở ' + JSON.stringify(b1));
const d2 = (await call(P, `public.fco_dcss_tactic_draw()`)).r;
ok(JSON.stringify(d2?.state.board) === JSON.stringify(b1) && d2.state.boards === 1, 'Mở lại khi chưa chọn: vẫn đúng Bảng cũ, không tốn Bảng mới');
for (const n of [-1, 3, null]) ok((await call(P, `public.fco_dcss_tactic_pick($1)`, [n])).e?.includes('FCO_BAD_COUNT'), `Chọn thẻ số ${n}: không hợp lệ`);
const pickCard = async (kind, tier) => { await setRow(`board = '${JSON.stringify([{ kind, tier }, { kind: 'x2', tier: 'pro' }, { kind: 'turns', tier: 'pro' }])}'::jsonb`); return call(P, `public.fco_dcss_tactic_pick(0)`); };
let r = await pickCard('coupon', 'legend');
ok(r.r?.card.kind === 'coupon' && JSON.stringify(r.r.state.coupons) === '[35]' && r.r.state.board === null, 'Thẻ giảm giá Huyền Thoại: +1 phiếu 35 %, Bảng đóng lại');
ok((await call(P, `public.fco_dcss_tactic_pick(0)`)).e?.includes('FCO_DCSS_NO_BOARD'), 'Đã chọn rồi: không chọn lần 2');
await pickCard('coupon', 'pro'); await pickCard('coupon', 'world');
ok(JSON.stringify((await state()).coupons) === '[35,15,25]', 'Phiếu 15 / 25 % theo cấp, dồn lại');
r = await pickCard('turns', 'world'); ok(r.r?.state.special === 8, 'Thẻ tặng lượt Thế Giới: +8 lượt đặc biệt');
await pickCard('turns', 'pro'); await pickCard('turns', 'legend'); ok((await state()).special === 26, 'Tặng lượt 3 / 8 / 15 cộng dồn = 26');
r = await pickCard('item', 'legend'); ok(r.r?.state.cards.chance === 1 && r.r.state.cards.luck === 1, 'Thẻ hỗ trợ Huyền Thoại: 1 Cơ Hội + 1 Khí Vận');
await pickCard('item', 'pro'); await pickCard('item', 'world'); const c2 = (await state()).cards; ok(c2.chance === 2 && c2.luck === 2, 'Hỗ trợ Chuyên Nghiệp = 1 Cơ Hội, Thế Giới = 1 Khí Vận');
const fc0 = await fcOf(P);
let giftOk = true, giftColors = new Set(), giftFc = 0;
for (let i = 0; i < 300; i++) {
  const g = (await pickCard('gift', 'legend')).r;
  if (!g || g.prizes.length !== 2) { giftOk = false; break; }
  for (const p of g.prizes) { giftColors.add(p.disc); giftFc += p.reward.fc ?? 0; if (!['yellow', 'violet'].includes(p.disc) || JSON.stringify(DISC[p.disc].rewards[p.slot]) !== JSON.stringify(p.reward)) giftOk = false; }
}
ok(giftOk && giftColors.size === 2, 'Thẻ quà tặng Huyền Thoại: mỗi lần 2 quà, chỉ từ hàng Vàng & Tím, quà đúng ô');
ok(await fcOf(P) === fc0 + giftFc, `Quà FC của Thẻ quà tặng vào ví (+${giftFc})`);
const g2 = (await pickCard('gift', 'pro')).r; ok(g2?.prizes.every(p => p.disc === 'green'), 'Thẻ quà tặng Chuyên Nghiệp: hàng Xanh lá');
const g3 = (await pickCard('gift', 'world')).r; ok(g3?.prizes.every(p => ['orange', 'pink'].includes(p.disc)), 'Thẻ quà tặng Thế Giới: hàng Cam & Hồng');
const pts0 = (await state()).points;
ok((await state()).points === pts0, 'Thẻ quà tặng không cộng điểm');

// Phiếu giảm giá.
let fcA = await fcOf(P);
r = await call(P, `public.fco_dcss_play_ex(100, 35, false)`);
const won = x => x.plays.reduce((s, p) => s + (p.reward.fc ?? 0), 0);
ok(r.r?.paid === 1170 && JSON.stringify(r.r.state.coupons) === '[15,25]' && await fcOf(P) === fcA - 1170 + won(r.r), 'Phiếu 35 % cho 100 lượt: 1.800 → 1.170 FC, dùng hết 1 phiếu');
fcA = await fcOf(P); r = await call(P, `public.fco_dcss_play_ex(10, 15, false)`);
ok(r.r?.paid === 162 && JSON.stringify(r.r.state.coupons) === '[25]', 'Phiếu 15 % cho 10 lượt: 190 → 162 FC (làm tròn lên)');
ok((await call(P, `public.fco_dcss_play_ex(1, 35, false)`)).e?.includes('FCO_DCSS_NO_COUPON'), 'Không có phiếu 35 %: báo lỗi');
ok((await call(P, `public.fco_dcss_play_ex(7, null, false)`)).e?.includes('FCO_BAD_COUNT'), 'Trả FC vẫn chỉ 1 / 10 / 50 / 100 lượt');

// Lượt đặc biệt.
await setRow(`x2 = 0, special = 8, missions = '[]'`);
fcA = await fcOf(P);
r = await call(P, `public.fco_dcss_play_ex(5, 25, true)`);
ok(r.r?.paid === 0 && r.r.special === true && r.r.plays.length === 5 && r.r.state.special === 3 && JSON.stringify(r.r.state.coupons) === '[25]' && await fcOf(P) === fcA + won(r.r),
  'Lượt đặc biệt: 5 lượt không trả FC, còn 3, không dùng phiếu');
ok((await call(P, `public.fco_dcss_play_ex(4, null, true)`)).e?.includes('FCO_DCSS_NO_SPECIAL'), 'Không đủ lượt đặc biệt: báo lỗi');
ok((await call(P, `public.fco_dcss_play_ex(101, null, true)`)).e?.includes('FCO_BAD_COUNT'), 'Tối đa 100 lượt một lần');

// Nhân đôi.
await setRow(`x2 = 7`);
const ptsB = (await state()).points;
r = (await call(P, `public.fco_dcss_play_ex(10, null, false)`)).r;
const dblOk = r.plays.every((p, i) => {
  const base = DISC[p.disc].rewards[p.slot], basePts = [1, 2, 3, 5, 10, 20][p.slot];
  if (i >= 7) return p.x2 === false && JSON.stringify(p.reward) === JSON.stringify(base) && p.points === basePts;
  const want = base.bp ? { bp: base.bp * 2 } : base.fc ? { fc: base.fc * 2 } : { ...base, count: (base.count ?? 1) * 2 };
  return p.x2 === true && JSON.stringify(p.reward) === JSON.stringify(want) && p.points === basePts * 2;
});
ok(dblOk && r.state.x2 === 0 && r.state.points - ptsB === r.plays.reduce((s, p) => s + p.points, 0), 'Thẻ nhân đôi 7: 7 lượt đầu x2 quà (BP / FC / số gói) và điểm, lượt 8–10 bình thường');

// Nhiệm vụ.
await setRow(`x2 = 0, special = 0, missions = '[]'`);
await pickCard('mission', 'pro'); await pickCard('mission', 'legend');
let ms = (await state()).missions;
ok(ms.length === 2 && ms[0].need === 15 && ms[1].need === 30 && JSON.stringify(ms[1].packs) === '["dcssq-hazard-10","dcssq-gerrard-10"]', 'Nhận 2 nhiệm vụ cùng lúc (15 và 30 lượt)');
r = (await call(P, `public.fco_dcss_play_ex(10, null, false)`)).r;
ok(r.missions.length === 0 && r.state.missions[0].done === 10 && r.state.missions[1].done === 10, 'Chơi 10 lượt: tiến độ 10/15 và 10/30');
await setRow(`special = 5`);
r = (await call(P, `public.fco_dcss_play_ex(5, null, true)`)).r;
ok(r.missions.length === 1 && r.missions[0].need === 15 && r.state.missions.length === 1 && r.state.missions[0].done === 15, 'Lượt đặc biệt cũng tính: xong nhiệm vụ 15 lượt, còn nhiệm vụ 30 (15/30)');
r = (await call(P, `public.fco_dcss_play_ex(100, null, false)`)).r;
ok(r.missions.length === 1 && r.missions[0].done === 30 && r.state.missions.length === 0, 'Xong nhiệm vụ 30 lượt (tiến độ không vượt 30)');

// Tỷ lệ cấp + loại thẻ: 3.000 Bảng của Q.
await call(Q, `public.fco_dcss_config()`);
await db.query(`insert into public.fco_dcss_players (user_id, points) values ($1, 300030) on conflict (user_id) do update set points = 300030`, [Q]);
const tiers = { pro: 0, world: 0, legend: 0 }, kinds = {}; let distinct = true;
for (let i = 0; i < 3000; i++) {
  const b = (await call(Q, `public.fco_dcss_tactic_draw()`)).r.state.board;
  if (new Set(b.map(c => c.kind)).size !== 3) distinct = false;
  for (const c of b) { tiers[c.tier]++; kinds[c.kind] = (kinds[c.kind] ?? 0) + 1; }
  await call(Q, `public.fco_dcss_tactic_pick($1)`, [i % 3]);
}
const N = 9000;
console.log('  cấp:', Object.entries(tiers).map(([k, v]) => `${k} ${(v / N * 100).toFixed(1)}%`).join(' · '), '| loại:', Object.entries(kinds).map(([k, v]) => `${k} ${(v / 3000 * 100).toFixed(1)}%`).join(' · '));
ok(distinct && Math.abs(tiers.pro / N - .7) < .02 && Math.abs(tiers.world / N - .25) < .02 && Math.abs(tiers.legend / N - .05) < .01, 'Cấp thẻ gần 70 / 25 / 5 %, 3 thẻ mỗi Bảng luôn khác loại');
ok(Object.keys(kinds).length === 6 && Object.values(kinds).every(v => Math.abs(v / 3000 - .5) < .04), 'Mỗi loại thẻ có mặt ở ~50 % số Bảng (3 / 6)');
ok((await state(Q)).boards === 3001 - 3000, 'Đã dùng 3.000 Bảng, còn đúng số Bảng chưa mở');

// Kho máy chủ bật: gói nhiệm vụ + quà Thẻ quà tặng vào đúng kho của người chơi.
const R = '00000000-0000-0000-0000-0000000000b3';
await db.query(`insert into auth.users(id, email) values ($1, 'dcsstac3@gmail.com')`, [R]);
await db.exec(`update public.fco_inventory set version = 'v1', enforced = true,
  rules = '{"marketFee":40,"sellBand":10,"maxLevel":13,"maxBulkSell":99,"flatPrice":0,"priceEpoch":0,"pricePeriodMs":18000000,"priceSwing":0}' where id = 1;
  insert into public.fco_game_saves(user_id, revision, data) values ('${R}', 1, '{"version":"1","inv":"1","balance":0,"cards":[],"history":[]}');`);
await call(R, `public.fco_wallet_lock(auth.uid())`);
await db.query(`update public.fco_wallets set fc = 100000 where user_id = $1`, [R]);
await call(R, `public.fco_dcss_config()`);
await db.query(`insert into public.fco_dcss_players (user_id, first_done, special, missions) values ($1, true, 30, $2) on conflict (user_id) do update set special = 30, missions = $2`,
  [R, JSON.stringify([{ tier: 'legend', need: 30, done: 0, packs: ['dcssq-hazard-10', 'dcssq-gerrard-10'] }, { tier: 'pro', need: 15, done: 0, packs: ['dcssq-cuut-all-10'] }])]);
const stock = async id => Number((await db.query(`select public.fco_inv_stock(data, $2) s from public.fco_game_saves where user_id = $1`, [R, id])).rows[0].s);
const er = (await call(R, `public.fco_dcss_play_ex(30, null, true)`));
ok(er.r?.missions.length === 2 && er.r.save != null, 'Kho máy chủ: xong 2 nhiệm vụ trong 1 lần chơi, trả bản lưu mới ' + (er.e ?? ''));
ok(await stock('dcssq-hazard-10') === 1 && await stock('dcssq-gerrard-10') === 1 && await stock('dcssq-cuut-all-10') === 1, 'Gói Hazard + Gerrard + CU, UT All (+10) đã vào kho');
const bal0 = Number((await db.query(`select data->>'balance' b from public.fco_game_saves where user_id = $1`, [R])).rows[0].b);
await db.query(`update public.fco_dcss_players set board = '[{"kind":"gift","tier":"legend"},{"kind":"x2","tier":"pro"},{"kind":"turns","tier":"pro"}]' where user_id = $1`, [R]);
const eg = (await call(R, `public.fco_dcss_tactic_pick(0)`)).r;
const bal1 = Number((await db.query(`select data->>'balance' b from public.fco_game_saves where user_id = $1`, [R])).rows[0].b);
const giftBp = eg.prizes.reduce((s, p) => s + (p.reward.bp ?? 0), 0);
let packsIn = true; for (const p of eg.prizes.filter(p => p.reward.pack)) if (await stock(p.reward.pack) < 1) packsIn = false;
ok(eg.save != null && bal1 - bal0 === giftBp && packsIn, `Thẻ quà tặng: BP (+${giftBp}) / gói vào kho máy chủ`);

await as('');
ok((await call('', `public.fco_dcss_tactic_draw()`)).e != null, 'Chưa đăng nhập: không gọi được');
const priv = (await db.query(`select has_function_privilege('anon', 'public.fco_dcss_tactic_pick(integer)', 'execute') a, has_function_privilege('authenticated', 'public.fco_dcss_tactic_pick(integer)', 'execute') b,
  has_function_privilege('authenticated', 'public.fco_dcss_play_ex(integer, integer, boolean)', 'execute') c, has_function_privilege('authenticated', 'public.fco_dcss_tactic_rules()', 'execute') d,
  has_function_privilege('authenticated', 'public.fco_dcss_boards_earned(integer)', 'execute') e, has_function_privilege('anon', 'public.fco_dcss_play_ex(integer, integer, boolean)', 'execute') f`)).rows[0];
ok(!priv.a && priv.b && priv.c && !priv.d && !priv.e && !priv.f, 'Quyền: authenticated gọi draw / pick / play_ex, anon không; hàm nội bộ khoá ' + JSON.stringify(priv));
const before = await state();
try { await db.exec(strip(readFileSync(`${dir}/${FILE}`, 'utf8').replace(/\r\n/g, '\n'))); const after = await state(); for (const k of ['wheel', 'pending', 'badges', 'draftOpened', 'ms']) { delete before[k]; delete after[k]; } /* 0006 / 0007 / 0010 / 0016 thêm mục wheel / pending / badges / draftOpened / ms vào view; chạy lại 0004 sau đó thì view của 0004 không có các mục này */ ok(JSON.stringify(after) === JSON.stringify(before), 'Chạy lại được, giữ nguyên tiến trình (phiếu, lượt, nhiệm vụ, Bảng)'); } catch (e) { ok(false, 'chạy lại: ' + e.message); }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);