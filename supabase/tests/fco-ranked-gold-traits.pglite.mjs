// GLXH: CSA vàng có tác dụng thật (202612230007_fco_ranked_gold_traits.sql): cột gold của danh mục, đếm CSA hai đội, dời tỉ lệ / tỉ số.
// Chạy: node fco-ranked-gold-traits.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2];
const N = Number(process.env.GLXH_N || 20000);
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
const errs = [];
const MIG = '202612230007_fco_ranked_gold_traits.sql';
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
for (const f of files) await run(f);
let fails = 0;
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0] ?? {})[0];
const pc = x => (x * 100).toFixed(1) + '%';
const near = (a, b) => Math.abs(a - b) < 1e-9;

ok(!errs.some(e => e.startsWith(MIG)), `Migration ${MIG} chạy được ${errs.filter(e => e.startsWith(MIG)).join(' | ')}`);
ok(files.indexOf(MIG) > files.indexOf('202612220008_fco_gold_14.sql') && files.indexOf(MIG) > files.indexOf('202612200003_fco_glxh_balance.sql'), 'chạy sau 202612200003 và 202612220008');
await run(MIG);
ok(!errs.some(e => e.startsWith(MIG)), 'Chạy lại lần 2 không lỗi ' + errs.filter(e => e.startsWith(MIG)).join(' | '));
const def = await one(`select pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure)`);
const times = s => def.split(s).length - 1;
ok(times('fco_ranked_trait_shift(my_traits, opp_traits)') === 1 && times('my_traits := my_traits +') === 1 && times("'traitShift'") === 1 && times("'traits', my_traits") === 1 && times("'traits', opp_traits") === 1,
  'fco_ranked_play: vá đúng 1 lần mỗi chỗ (chạy 2 lần không vá chồng)');
ok(def.includes("'faces'") && def.includes('FCO_RANKED_WAGE') && def.includes('fco_ranked_opp_eval') && def.includes('fco_rank_round_tick'), 'fco_ranked_play: giữ nguyên phần còn lại (faces, chặn lương, ghép trận, chốt vòng)');
ok(await one(`select count(*)::int from pg_proc where proname = 'fco_ranked_odds'`) === 2 && await one(`select count(*)::int from pg_proc where proname = 'fco_ranked_score'`) === 3, 'fco_ranked_odds 2 bản (cũ làm vỏ + mới), fco_ranked_score 3 bản (3 / 4 tham số làm vỏ + mới)');
// Chạy lại migration cân bằng cũ sau migration này vẫn không lỗi trùng chữ ký; chạy lại migration này thì vá lại được.
await run('202612200003_fco_glxh_balance.sql'); await run(MIG);
// Bản cân bằng cũ ghi đè hàm ghép trận. Khôi phục các hàm dùng khoá (user_id, board).
const WEEKLY = '202612240003_fco_ranked_weekly.sql';
await run(WEEKLY);
const TEN_BANS = '202612240004_fco_ranked_ten_bans.sql';
await run(TEN_BANS);
ok(!errs.some(e => e.startsWith(TEN_BANS)), 'Cài mới và chạy lại bản cấm 10 mùa');
const FIFTEEN_BANS = '202612240005_fco_ranked_fifteen_bans.sql';
await run(FIFTEEN_BANS);
ok(!errs.some(e => e.startsWith(FIFTEEN_BANS)), 'Cài mới và chạy lại bản cấm 15 mùa');
const TWENTY_BANS = '202612240006_fco_ranked_twenty_bans.sql';
await run(TWENTY_BANS);
ok(!errs.some(e => e.startsWith(TWENTY_BANS)), 'Cài mới và chạy lại bản cấm 20 mùa');
ok(!errs.some(e => e.startsWith(WEEKLY)), 'Cập nhật lại GLXH Cấm mùa ' + errs.filter(e => e.startsWith(WEEKLY)).join(' | '));
ok(!errs.some(e => e.startsWith('202612200003') || e.startsWith(MIG)), 'chạy lại 202612200003 rồi migration này: không lỗi ' + errs.filter(e => e.startsWith('2026122')).join(' | '));
ok((await one(`select pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure)`)).split('fco_ranked_trait_shift(my_traits, opp_traits)').length === 2, 'sau khi chạy lại: fco_ranked_play vẫn có phần CSA vàng (1 lần)');
for (const fn of ['fco_ranked_odds(double precision, double precision, boolean, text)', 'fco_ranked_score(double precision, double precision, boolean, text)', 'fco_ranked_card_traits(integer, jsonb)', 'fco_ranked_trait_shift(integer, integer)', 'fco_ranked_odds(double precision, double precision, boolean, text, double precision)', 'fco_ranked_score(double precision, double precision, boolean, text, double precision)'])
  ok(!(await one(`select has_function_privilege('authenticated', $1, 'execute')`, ['public.' + fn])) && !(await one(`select has_function_privilege('anon', $1, 'execute')`, ['public.' + fn])), `người chơi không gọi thẳng được ${fn.split('(')[0]}`);

// ---------- 1) Độ dời + bảng tỉ lệ ----------
ok(near(await one(`select public.fco_ranked_trait_shift(11, 11)`), 0) && near(await one(`select public.fco_ranked_trait_shift(12, 11)`), .15) && near(await one(`select public.fco_ranked_trait_shift(3, 9)`), -.9)
  && near(await one(`select public.fco_ranked_trait_shift(60, 0)`), 2) && near(await one(`select public.fco_ranked_trait_shift(0, 60)`), -2) && near(await one(`select public.fco_ranked_trait_shift(null, 2)`), -.3),
  'fco_ranked_trait_shift: 0,15 OVR mỗi CSA hơn đối thủ, chặn ±2');
const odds = async (d, edge, bot, tier, tr) => (await db.query(tr === undefined ? `select * from public.fco_ranked_odds($1, $2, $3, $4)` : `select * from public.fco_ranked_odds($1, $2, $3, $4, $5)`, tr === undefined ? [d, edge, bot, tier] : [d, edge, bot, tier, tr])).rows[0];
const T = [[1, .45, .25, .30], [3, .55, .22, .23], [5, .65, .18, .17], [10, .80, .10, .10], [15, .90, .05, .05]];
let same = true;
for (const [g, w, dr, l] of T) for (const tr of [undefined, 0, null]) { const a = await odds(g, 0, false, 'bronze', tr), b = await odds(-g, 0, false, 'bronze', tr); if (!(near(a.win, w) && near(a.draw, dr) && near(a.loss, l) && near(b.win, l) && near(b.loss, w))) { same = false; console.log('  sai', g, tr, a, b); } }
ok(same, 'Không có CSA (p_trait bỏ trống / 0 / null): bảng tỉ lệ y như 202612200003');
const a1 = await odds(3, 0, false, 'bronze', 2), a2 = await odds(3, 0, false, 'bronze', -2), a3 = await odds(-3, 0, false, 'bronze', 2), a4 = await odds(1, 0, false, 'bronze', -2), a5 = await odds(3, 8, false, 'bronze', 2), a6 = await odds(3, 0, false, 'bronze', 9);
ok(near(a1.win, .65) && near(a1.draw, .18) && near(a2.win, .45) && near(a3.loss, .45) && near(a3.win, .30) && near(a4.win, .45) && near(a5.win, .71) && near(a6.win, .65),
  `Người thật khác OVR: CSA dời chênh hiệu dụng tối đa ±2 OVR (chênh 3: 55% → ${pc(a1.win)} / ${pc(a2.win)}), cộng dồn với chênh chỉ số, không đảo cửa trên`);
const eq = await odds(0, 0, false, 'bronze', 2);
ok(eq.win === null, 'Người thật cùng OVR: vẫn không ép tỉ lệ (Poisson dời theo CSA)');
const botT = { bronze: .6, gold: .6, platinum: .55, diamond: .55, elite: .5, legend: .45 };
let botOk = true;
for (const [t, w] of Object.entries(botT)) {
  const o0 = await odds(3, 0, true, t, 0), o1 = await odds(3, 0, true, t, .9), o2 = await odds(3, 0, true, t, 2), o3 = await odds(3, 0, true, t, -2), o4 = await odds(3, 0, true, t, 7);
  if (!(near(o0.win, w) && near(o1.win, w + .0225) && near(o2.win, w + .05) && near(o2.draw, .2) && near(o2.loss, 1 - w - .25) && near(o3.win, w) && near(o4.win, w + .05))) { botOk = false; console.log('  sai bậc', t, o0, o1, o2, o3, o4); }
}
ok(botOk, 'Đội máy: +2,5% thắng mỗi 1 OVR hiệu dụng, tối đa +5% (lấy từ tỉ lệ thua), hoà giữ 20%, không bao giờ bị trừ');

// ---------- 2) Mô phỏng N trận (fco_ranked_score) ----------
const sim = async (d, edge, bot, tier, tr) => (await db.query(`select avg((s.gm > s.go)::int)::float w, avg((s.gm = s.go)::int)::float d, avg((s.gm < s.go)::int)::float l, avg(s.gm)::float gm, avg(s.go)::float go
  from generate_series(1, ${N}) g, lateral public.fco_ranked_score($1::double precision + g * 0, $2, $3, $4, $5) s`, [d, edge, bot, tier, tr])).rows[0];
const tol = 2.2 / Math.sqrt(N) + .004;
const s0 = await sim(0, 0, false, 'bronze', 0), sp = await sim(0, 0, false, 'bronze', 2), sm = await sim(0, 0, false, 'bronze', -2), s1 = await sim(0, 0, false, 'bronze', .15);
ok(Math.abs(s0.w - s0.l) < 2 * tol && sp.w > s0.w + .10 && sp.l < s0.l - .07 && sm.l > s0.l + .10 && Math.abs(sp.w - sm.l) < 2 * tol && s1.w > s0.w - tol && s1.w < s0.w + .03,
  `Cùng OVR, ${N} trận: không CSA ${pc(s0.w)}/${pc(s0.d)}/${pc(s0.l)} · hơn 1 CSA ${pc(s1.w)} · hơn tối đa ${pc(sp.w)}/${pc(sp.d)}/${pc(sp.l)} · kém tối đa ${pc(sm.w)}/${pc(sm.d)}/${pc(sm.l)}`);
const h3 = await sim(3, 0, false, 'bronze', 2), b0 = await sim(-4, 0, true, 'legend', 0), b2 = await sim(-4, 0, true, 'legend', 2), bb = await sim(-4, 0, true, 'bronze', 2);
ok(Math.abs(h3.w - .65) < tol && Math.abs(h3.d - .18) < tol, `Hơn 3 OVR + CSA tối đa: ${pc(h3.w)}/${pc(h3.d)}/${pc(h3.l)} (đích 65/18/17)`);
ok(Math.abs(b0.w - .45) < tol && Math.abs(b2.w - .50) < tol && Math.abs(b2.d - .20) < tol && Math.abs(bb.w - .65) < tol, `Đội máy: Huyền thoại ${pc(b0.w)} → ${pc(b2.w)} khi đủ CSA, Đồng ${pc(bb.w)} (đích 45 → 50, 65)`);
const old3 = await one(`select avg((s.gm > s.go)::int)::float from generate_series(1, 4000) g, lateral public.fco_ranked_score(2::double precision + g * 0, 0, true) s`);
ok(Math.abs(old3 - .60) < .04, `Bản 3 tham số cũ vẫn chạy (${pc(old3)} ≈ 60%)`);

// ---------- 3) Danh mục: cột gold ----------
const ME = 'bbbbbbbb-0000-0000-0000-000000000001', OPP = 'bbbbbbbb-0000-0000-0000-000000000002';
const roles = ['LW', 'ST', 'RW', 'LCM', 'CM', 'RCM', 'LB', 'LCB', 'RCB', 'RB', 'GK'];
const pen = Object.fromEntries(roles.map(r => [r, 0]));
const rules = { marketFee: 40, sellBand: 10, maxLevel: 16, maxBulkSell: 99, flatPrice: 0, priceEpoch: 0, pricePeriodMs: 18000000, priceSwing: 0,
  ranked: { penalty: { CM: pen }, labels: {}, identity: {}, upgrade: [], lineupBonus: 0 } };
const arr = (b, step = 1) => Array.from({ length: 16 }, (_, i) => b + i * step);
await db.query(`update public.fco_inventory set version = 'v1', staging = 'v2', enforced = true, rules = $1::jsonb where id = 1`, [JSON.stringify(rules)]);
await db.query(`select set_config('request.jwt.claims', '{"role":"service_role"}', false)`);
const row = (id, name, gold) => [id, name, arr(120), arr(1000000, 1000000), true, 0, 10, 'CM', ['CM'], [], '', '', 1, ...(gold === undefined ? [] : [gold])];
const wrote = await one(`select public.fco_admin_catalog_players('v2', $1::jsonb)`, [JSON.stringify([row(10, 'Co CSA', '52'), row(20, 'Khong CSA', ''), row(30, 'Ban cu')])]);
const next = (await db.query(`select id, gold from public.fco_cat_players_next order by id`)).rows;
ok(wrote === 3 && next.map(r => `${r.id}:${r.gold}`).join() === '10:52,20:,30:', `Đồng bộ: phần tử thứ 14 ghi vào cột gold, dòng bản game cũ (13 phần tử) → rỗng (${next.map(r => `${r.id}:${r.gold}`).join()})`);
await db.query(`select set_config('request.jwt.claims', '', false)`);
await db.exec(`delete from public.fco_cat_players where true; insert into public.fco_cat_players select * from public.fco_cat_players_next; delete from public.fco_cat_players_next where true;`);
ok(await one(`select gold from public.fco_cat_players where id = 10`) === '52', 'chép bảng tạm sang bảng chính (select *) giữ đúng cột gold');

const ct = (pid, g) => one(`select public.fco_ranked_card_traits($1, $2::jsonb)`, [pid, g === null ? null : JSON.stringify(g)]);
ok(await ct(10, null) === 1 && await ct(20, null) === 0 && await ct(999, null) === 0 && await ct(10, { 11: '53' }) === 2 && await ct(10, { 11: '52' }) === 1 && await ct(10, { 7: '53', 11: '54', 14: '53' }) === 3
  && await ct(20, ['53', '54']) === 2 && await ct(10, ['52', '53', '']) === 2 && await ct(10, 'x') === 1,
  'fco_ranked_card_traits: CSA gốc + ô tự chọn (object hoặc mảng gx), trùng mã chỉ tính 1, thẻ lạ / dữ liệu lạ = 0 thêm');

// ---------- 4) Trận thật ----------
for (const [u, e] of [[ME, 'goldtraitme'], [OPP, 'goldtraitopp']]) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [u, `${e}@gmail.com`]);
  await db.query(`select public.fco_wallet_lock($1)`, [u]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [u]);
}
const cards = (pre, pid, golds) => roles.map((_, i) => ({ uid: `${pre}${i}`, playerId: pid, level: 11, received: 0, ...(golds[i] ? { gold: golds[i] } : {}) }));
const team = pre => roles.map((role, i) => ({ uid: `${pre}${i}`, role, ovr: 130, x: 10 + i * 8, y: 50 }));
const save = list => JSON.stringify({ version: '1', inv: '1', balance: 0, cards: list, history: [] });
// Mình: 11 thẻ có CSA gốc 52; 3 thẻ thêm ô 11 = 53, 1 thẻ ô 11 = 52 (trùng gốc), 1 thẻ ô 14 = 54 (chưa đủ +14 → bị lọc), 1 thẻ ô 11 = 57 (CSA thủ môn → bị lọc).
await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, $2), ($3, 1, $4)`,
  [ME, save(cards('m', 10, [{ 11: '53' }, { 11: '53' }, { 11: '53' }, { 11: '52' }, { 14: '54' }, { 11: '57' }])), OPP, save(cards('o', 20, [{ 11: '54' }, { 11: '55' }]))]);
await db.query(`insert into public.fco_ranked(user_id, points, team, team_ovr, formation, updated_at) values ($1, 1000, $2::jsonb, 130, '4-4-2', now())`, [OPP, JSON.stringify(team('o'))]);
const play = async () => {
  await db.query(`delete from public.fco_ranked_pending where user_id = $1`, [ME]);
  await db.query(`update public.fco_ranked set last_match_at = null, last_opp = null where user_id = $1`, [ME]);
  await db.query(`select set_config('test.uid', $1, false)`, [ME]);
  try { return (await db.query(`select public.fco_ranked_play($1::jsonb) r`, [JSON.stringify({ formation: '4-3-3', slots: team('m') })])).rows[0].r; } catch (e) { return { e: e.message }; }
};
let r = await play();
ok(!r.e && !r.opp.bot && r.me.traits === 14 && r.opp.traits === 2 && r.traitShift === 1.8, `Gặp người thật: mình ${r.me?.traits} CSA (11 gốc + 3 ô), đối thủ ${r.opp?.traits} (2 ô, thẻ không có CSA gốc), dời ${r.traitShift} OVR ${r.e ?? ''}`);
ok(!r.e && r.opp.slots.filter(s => Array.isArray(s.gx) && s.gx.length === 1).length === 2 && 'faces' in r.opp && r.me.ovr === 130 && r.opp.ovr === 130 && r.me.slots.every(s => !('gx' in s)),
  'Kịch bản trận giữ gx + faces của đối thủ, OVR hai đội không đổi');
const live = await one(`select public.fco_ranked_state()->'live'`);
ok(live && live.me.traits === 14 && live.opp.traits === 2 && live.traitShift === 1.8, 'Mở lại trận đang diễn (fco_ranked_state.live) vẫn có số CSA');
// Chưa Đồng bộ dữ liệu (cột gold rỗng): chỉ tính các ô tự chọn.
await db.exec(`update public.fco_cat_players set gold = '' where id = 10`);
r = await play();
ok(!r.e && r.me.traits === 4 && r.opp.traits === 2 && r.traitShift === 0.3, `Máy chủ chưa có CSA gốc: chỉ đếm ô tự chọn (mình ${r.me?.traits}, dời ${r.traitShift}) ${r.e ?? ''}`);
await db.exec(`update public.fco_cat_players set gold = '52' where id = 10`);
// Đội máy: không có CSA.
await db.query(`update public.fco_ranked set updated_at = now() - interval '40 days' where user_id = $1`, [OPP]);
r = await play();
ok(!r.e && r.opp.bot && r.me.traits === 14 && r.opp.traits === 0 && r.traitShift === 2, `Gặp đội máy: mình ${r.me?.traits} CSA, máy ${r.opp?.traits}, dời ${r.traitShift} OVR (chặn 2) ${r.e ?? ''}`);
// Tỉ lệ thắng đội máy thực tế qua nhiều trận (bậc Đồng: 60% → 65%).
let w = 0; const M = 400;
for (let i = 0; i < M; i++) { const x = await play(); if (!x.e && x.score[0] > x.score[1]) w++; }
ok(Math.abs(w / M - .65) < .075, `${M} trận thật với đội máy bậc Đồng, đủ CSA: thắng ${pc(w / M)} (đích 65%)`);

console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
if (errs.length) console.log('Migration lỗi khi dựng:', errs.length, errs.slice(0, 6));
process.exit(fails ? 1 : 0);
