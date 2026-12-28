// GLXH: giá cầu thủ cao hơn thì tỉ lệ thắng nhỉnh hơn (202612240022_fco_ranked_price_shift.sql).
// Chạy: node fco-ranked-price-shift.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2];
const N = Number(process.env.GLXH_N || 8000);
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
const MIG = '202612240022_fco_ranked_price_shift.sql';
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
for (const f of files) if (f < '202612280002') await run(f);  // luật gặp người thật từ file này xem fco-ranked-squad-value.pglite.mjs
let fails = 0;
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0] ?? {})[0];
const pc = x => (x * 100).toFixed(1) + '%';
const near = (a, b) => Math.abs(a - b) < 1e-9;

ok(!errs.some(e => e.startsWith(MIG)), `Migration ${MIG} chạy được ${errs.filter(e => e.startsWith(MIG)).join(' | ')}`);
await run(MIG);
ok(!errs.some(e => e.startsWith(MIG)), 'chạy lại không lỗi');
const def = await one(`select pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure)`);
ok(def.split('fco_ranked_price_shift(').length === 2 && ['fco_ranked_trait_shift', 'fco_ranked_eligible', 'FCO_RANKED_WAGE', 'fco_ranked_opp_eval', "'faces'"].every(x => def.includes(x)), 'fco_ranked_play vá đúng một lần, giữ CSA vàng, mùa cấm, lương, ghép trận');
for (const fn of ['fco_ranked_team_value(jsonb)', 'fco_ranked_bot_value(jsonb, double precision)', 'fco_ranked_price_shift(double precision, double precision)', 'fco_ranked_odds(double precision, double precision, boolean, text, double precision)', 'fco_ranked_score(double precision, double precision, boolean, text, double precision)'])
  ok(!(await one(`select has_function_privilege('authenticated', $1, 'execute')`, ['public.' + fn])), `người chơi không gọi thẳng được ${fn.split('(')[0]}`);
const sh = (a, b) => one(`select public.fco_ranked_price_shift($1::double precision, $2::double precision)`, [a, b]);
ok(near(await sh(2, 1), .5) && near(await sh(1, 2), -.5) && near(await sh(1, 1), 0) && near(await sh(99, 1), 1) && near(await sh(1, 99), -1) && near(await sh(null, 5), 0) && near(await sh(5, 0), 0), 'gấp đôi = 0,5 OVR, chặn ±1, thiếu giá = 0');
const odds = async (d, bot, tr) => (await db.query(`select * from public.fco_ranked_odds($1, 0, $2, 'bronze', $3)`, [d, bot, tr])).rows[0];
const o0 = await odds(3, false, 0), o1 = await odds(3, false, 1), o2 = await odds(3, false, 3), o3 = await odds(3, false, 9), lo = await odds(1, false, -3), b1 = await odds(3, true, .79), b9 = await odds(3, true, 9);
ok(near(o0.win, .78) && near(o1.win, .825) && near(o2.win, .886) && near(o3.win, .886) && near(lo.win, .65), `hơn 3 OVR: ${pc(o0.win)} → giá tối đa ${pc(o1.win)} → cả CSA ${pc(o2.win)}; cửa trên không dưới 65% (số của 202612250007)`);
ok(near(b1.win, .71975) && near(b9.win, .775) && near(b9.draw, .2), `đội máy: 70% → toàn thẻ nhóm 3 ${pc(b1.win)}, trần chung ${pc(b9.win)}`);
const sim = async tr => (await db.query(`select avg((s.gm > s.go)::int)::float w, avg((s.gm = s.go)::int)::float d, avg((s.gm < s.go)::int)::float l from generate_series(1, ${N}) g, lateral public.fco_ranked_score(0::double precision + g * 0, 0, false, 'bronze', $1) s`, [tr])).rows[0];
const s0 = await sim(0), s1 = await sim(1);
ok(s1.w > s0.w + .03 && s1.w < s0.w + .13 && Math.abs(s0.w - s0.l) < .05, `cùng OVR, ${N} trận: ${pc(s0.w)}/${pc(s0.d)}/${pc(s0.l)} → giá tối đa ${pc(s1.w)}/${pc(s1.d)}/${pc(s1.l)}`);
const ME = 'bbbbbbbb-0000-0000-0000-000000000001', OPP = 'bbbbbbbb-0000-0000-0000-000000000002';
const roles = ['LW', 'ST', 'RW', 'LCM', 'CM', 'RCM', 'LB', 'LCB', 'RCB', 'RB', 'GK'];
const pen = Object.fromEntries(roles.map(r => [r, 0]));
const rules = { marketFee: 40, sellBand: 10, maxLevel: 16, maxBulkSell: 99, flatPrice: 0, priceEpoch: 0, pricePeriodMs: 18000000, priceSwing: 0,
  ranked: { penalty: { CM: pen }, labels: {}, identity: {}, upgrade: [], lineupBonus: 0 } };
const arr = (b, step = 1) => Array.from({ length: 16 }, (_, i) => b + i * step);
await db.query(`update public.fco_inventory set version = 'v1', staging = 'v2', enforced = true, rules = $1::jsonb where id = 1`, [JSON.stringify(rules)]);
await db.query(`select set_config('request.jwt.claims', '{"role":"service_role"}', false)`);
await db.query(`select set_config('request.jwt.claims', '{"role":"service_role"}', false)`);
rules.protectPrices = { 4917: Array.from({ length: 16 }, () => 4000) };
await db.query(`update public.fco_inventory set rules = $1::jsonb where id = 1`, [JSON.stringify(rules)]);
const row = (id, name, price, grp) => [id, name, arr(120), arr(price, 0), true, 0, 10, 'CM', ['CM'], [], '', '', grp, ''];
await one(`select public.fco_admin_catalog_players('v2', $1::jsonb)`, [JSON.stringify([row(10, 'Dat', 2000, 2), row(20, 'Re', 1000, 1), row(30, 'Rat dat', 9000, 3), row(4917, 'Rieng', 0, 0)])]);
await db.query(`select set_config('request.jwt.claims', '', false)`);
await db.exec(`delete from public.fco_cat_players where true; insert into public.fco_cat_players select * from public.fco_cat_players_next; delete from public.fco_cat_players_next where true;`);
for (const [u, e] of [[ME, 'goldtraitme'], [OPP, 'goldtraitopp']]) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [u, `${e}@gmail.com`]);
  await db.query(`select public.fco_wallet_lock($1)`, [u]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [u]);
}
const cards = (pre, pid) => roles.map((_, i) => ({ uid: `${pre}${i}`, playerId: Array.isArray(pid) ? pid[i] : pid, level: 11, received: 0 }));
const team = pre => roles.map((role, i) => ({ uid: `${pre}${i}`, role, ovr: 130, x: 10 + i * 8, y: 50 }));
const save = list => JSON.stringify({ version: '1', inv: '1', balance: 0, cards: list, history: [] });
const setCards = async (u, list) => { await db.exec('reset role'); await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, $2) on conflict (user_id) do update set data = excluded.data`, [u, save(list)]); };
await setCards(ME, cards('m', 10)); await setCards(OPP, cards('o', 20));
await db.query(`insert into public.fco_ranked(user_id, points, team, team_ovr, formation, updated_at) values ($1, 1000, $2::jsonb, 130, '4-4-2', now())`, [OPP, JSON.stringify(team('o'))]);
const play = async () => {
  await db.query(`delete from public.fco_ranked_pending where user_id = $1`, [ME]);
  await db.query(`update public.fco_ranked set last_match_at = null, last_opp = null where user_id = $1`, [ME]);
  await db.query(`select set_config('test.uid', $1, false)`, [ME]);
  try { return (await db.query(`select public.fco_ranked_play($1::jsonb) r`, [JSON.stringify({ formation: '4-3-3', slots: team('m') })])).rows[0].r; } catch (e) { return { e: e.message }; }
};
let r = await play();
ok(!r.e && !r.opp.bot && r.me.value === 2000 && r.opp.value === 1000 && r.priceShift === .5 && r.traitShift === 0 && r.me.ovr === r.opp.ovr, `gặp người thật, cùng OVR, đắt gấp đôi: ${r.me?.value} / ${r.opp?.value}, +${r.priceShift} OVR ${r.e ?? ''}`);
await setCards(ME, cards('m', 20)); await setCards(OPP, cards('o', 30)); r = await play();
ok(!r.e && r.priceShift === -1, `đội rẻ hơn 9 lần: ${r.priceShift} (chặn −1)`);
await setCards(ME, cards('m', [4917, ...Array(10).fill(20)])); r = await play();
ok(!r.e && Math.abs(r.me.value - Math.round(1000 * 4 ** (1 / 11))) <= 1, `thẻ riêng giá 0 tính theo giá tham chiếu (${r.me?.value}) ${r.e ?? ''}`);
await db.query(`update public.fco_inventory set rules = rules - 'protectPrices' where id = 1`); r = await play();
ok(!r.e && r.me.value === 1000, 'thẻ riêng chưa có giá tham chiếu: bỏ qua, không bị trừ');
await setCards(ME, cards('m', 4917)); r = await play();
ok(!r.e && (r.me.value ?? null) === null && r.priceShift === 0, `cả đội không có giá: không cộng trừ ${r.e ?? ''}`);
await db.query(`update public.fco_ranked set updated_at = now() - interval '40 days' where user_id = $1`, [OPP]);
await setCards(ME, cards('m', 30)); r = await play();
ok(!r.e && r.opp.bot && r.priceShift === .79 && r.me.value === 9000 && r.opp.value === 3000, `gặp đội máy, toàn nhóm 3: +${r.priceShift} OVR ${r.e ?? ''}`);
await setCards(ME, cards('m', 20)); r = await play();
ok(!r.e && r.opp.bot && r.priceShift === 0, 'gặp đội máy, toàn nhóm 1: không đổi');
const live = await one(`select public.fco_ranked_state()->'live'`);
ok(live && live.priceShift === 0 && live.me.value === 1000, 'mở lại trận đang diễn vẫn có giá trị đội');

console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
