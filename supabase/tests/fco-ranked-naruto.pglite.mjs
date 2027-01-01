// GLXH: thẻ NARUTO chỉ tính 25% giá BP (202701010014_fco_ranked_naruto_quarter.sql). Chạy: node supabase/tests/fco-ranked-naruto.pglite.mjs <thư mục dự án>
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
const MIG = '202701010014_fco_ranked_naruto_quarter.sql', OLD = '202701010004_fco_ranked_naruto_half.sql', BONUS = '202612310005_fco_ranked_squad_value_bonus_90.sql';
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < MIG && f !== OLD).sort()) await run(f);
let fails = 0;
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0] ?? {})[0];
const pc = x => (x * 100).toFixed(1) + '%';
const near = (a, b) => Math.abs(a - b) < 1e-9;

const def = () => one(`select pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure)`);
const d0 = await def(); await run(MIG); const d1 = await def(); await run(MIG);
ok(!errs.some(e => e.startsWith(MIG)) && d0 !== d1 && await def() === d1, 'chạy được, chạy lại không đổi thêm ' + errs.filter(e => e.startsWith(MIG)).join(' | '));
await run(BONUS); ok(await def() === d1, 'chạy lại 202612310005 không làm mất');
const weight = () => one(`select public.fco_ranked_card_weight('NARUTO')`);
await run(OLD); const half = await weight(); await run(MIG);
ok(half === .5 && await weight() === .25 && await one(`select public.fco_ranked_card_weight('MY')`) === 1 && await def() === d1, 'máy chủ đã chạy 202701010004: 50% → 25%, mùa khác giữ nguyên');
ok(['fco_ranked_weekly_open', 'fco_ranked_trait_shift', 'fco_ranked_price_shift', 'FCO_RANKED_WAGE'].every(x => d1.includes(x)), 'giữ các luật khác');
const ME = 'bbbbbbbb-0000-0000-0000-000000000001', OPP = 'bbbbbbbb-0000-0000-0000-000000000002';
const roles = ['LW', 'ST', 'RW', 'LCM', 'CM', 'RCM', 'LB', 'LCB', 'RCB', 'RB', 'GK'];
const pen = Object.fromEntries(roles.map(r => [r, 0]));
const rules = { marketFee: 40, sellBand: 10, maxLevel: 16, maxBulkSell: 99, flatPrice: 0, priceEpoch: 0, pricePeriodMs: 18000000, priceSwing: 0,
  ranked: { penalty: { CM: pen }, labels: {}, identity: {}, upgrade: [], lineupBonus: 0 } };
const arr = (b, step = 1) => Array.from({ length: 16 }, (_, i) => b + i * step);
await db.query(`update public.fco_inventory set version = 'v1', staging = 'v2', enforced = true, rules = $1::jsonb where id = 1`, [JSON.stringify(rules)]);
await db.query(`select set_config('request.jwt.claims', '{"role":"service_role"}', false)`);
await db.query(`select set_config('request.jwt.claims', '{"role":"service_role"}', false)`);
rules.protectPrices = { 5682: Array.from({ length: 16 }, () => 1000), 4917: Array.from({ length: 16 }, () => 4000) };
await db.query(`update public.fco_inventory set rules = $1::jsonb where id = 1`, [JSON.stringify(rules)]);
const row = (id, name, price, grp) => [id, name, arr(120), arr(price, 0), true, 0, 10, 'CM', ['CM'], [], '', '', grp, ''];
await one(`select public.fco_admin_catalog_players('v2', $1::jsonb)`, [JSON.stringify([row(10, 'Dat', 2000, 2), row(40, 'Gap 4', 4000, 3), row(50, 'Gan bang', 1000, 1), row(20, 'Re', 1000, 1), row(30, 'Rat dat', 9000, 3), row(4917, 'Rieng', 0, 0), row(4346, 'Naruto', 1000, 3), row(5682, 'Naruto rieng', 0, 0)])]);
await db.query(`select set_config('request.jwt.claims', '', false)`);
await db.exec(`delete from public.fco_cat_players where true; insert into public.fco_cat_players select * from public.fco_cat_players_next; delete from public.fco_cat_players_next where true;`);
for (const [u, e] of [[ME, 'goldtraitme'], [OPP, 'goldtraitopp']]) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [u, `${e}@gmail.com`]);
  await db.query(`select public.fco_wallet_lock($1)`, [u]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [u]);
}
const cards = (pre, pid) => roles.map((_, i) => ({ uid: `${pre}${i}`, playerId: Array.isArray(pid) ? pid[i] : pid, level: 11, received: 0 }));
const team = pre => roles.map((role, i) => ({ uid: `${pre}${i}`, role, ovr: 130, x: 10 + i * 8, y: 50 }));
await db.exec(`update public.fco_cat_players set season = case when id in (4346, 5682) then 'NARUTO' else 'SAFE' end where true;
  insert into public.fco_ranked_bans(week_start, seasons) values (public.fco_ranked_week(), (select array_agg('B' || i) from generate_series(1, 20) i))
  on conflict (week_start) do update set seasons = excluded.seasons`);
const week = await one(`select to_char(public.fco_ranked_week(), 'YYYY-MM-DD')`);
const save = list => JSON.stringify({ version: '1', inv: '1', balance: 0, cards: list, history: [] });
const setCards = async (u, list) => { await db.exec('reset role'); await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, $2) on conflict (user_id) do update set data = excluded.data`, [u, save(list)]); };
await setCards(ME, cards('m', 10)); await setCards(OPP, cards('o', 20));
await db.query(`insert into public.fco_ranked(user_id, points, team, team_ovr, formation, updated_at) values ($1, 1000, $2::jsonb, 130, '4-4-2', now())`, [OPP, JSON.stringify(team('o'))]);
const play = async (board = 'ranked') => {
  await db.query(`delete from public.fco_ranked_pending where user_id = $1`, [ME]);
  await db.query(`update public.fco_ranked set last_match_at = null, last_opp = null where user_id = $1`, [ME]);
  await db.query(`select set_config('test.uid', $1, false)`, [ME]);
  try { return (await db.query(`select public.fco_ranked_play($1::jsonb) r`, [JSON.stringify({ formation: '4-3-3', slots: team('m'), board, week })])).rows[0].r; } catch (e) { return { e: e.message }; }
};
const mix = n => roles.map((_, i) => i < n ? 4346 : 20);   // n thẻ NARUTO, còn lại thẻ thường cùng giá 1.000
const meet = async (mine, opp) => { await setCards(ME, cards('m', mine)); await setCards(OPP, cards('o', opp)); await db.query(`update public.fco_ranked set updated_at = now() where user_id = $1`, [OPP]); return play(); };
let r = await meet(20, 20); ok(!r.e && !r.opp.bot && r.valueBonus === 0, 'không có NARUTO: như cũ ' + (r.e ?? ''));
r = await meet(4346, 20); ok(!r.e && r.me.value === 2750 && r.valueBonus === -.5, `11 thẻ NARUTO gặp đội ngang BP: ${r.me?.value} so với ${r.opp?.value} → ${r.valueBonus}`);
r = await meet(20, 4346); ok(!r.e && r.valueBonus === .5, `đối thủ dùng NARUTO: mình được ${r.valueBonus}`);
r = await meet(4346, 4346); ok(!r.e && r.valueBonus === 0, 'hai đội cùng toàn NARUTO: ngang nhau');
let last = .01; for (const n of [1, 3, 6]) { r = await meet(mix(n), 20); ok(!r.e && r.me.value === 11000 - 750 * n && r.valueBonus < last, `${n} thẻ NARUTO: ${r.valueBonus}`); last = r.valueBonus; }
r = await meet(5682, 20); ok(!r.e && r.me.value === 2750, 'thẻ riêng NARUTO (giá tham chiếu) cũng tính 25%');
const W = async s => (await db.query(`select * from public.fco_ranked_odds_value(0, 0, false, 'bronze', 0::double precision, public.fco_ranked_value_bonus($1::double precision, 1)) o`, [1 - s * .75])).rows[0];
for (const s of [0, .1, .25, .5, 1]) { const o = await W(s); console.log(`   NARUTO chiếm ${s * 100}% BP: ${pc(o.win)}/${pc(o.draw)}/${pc(o.loss)}`); }
ok(Number(await one(`select public.fco_ranked_team_total('[{"pid":4346,"lv":1}]')`)) === 1000, 'giá trị đội hình thường không đổi');
ok(!(await one(`select has_function_privilege('authenticated', 'public.fco_ranked_team_power(jsonb)', 'execute')`)), 'người chơi không gọi thẳng được');
console.log(fails ? `HỎNG ${fails}` : 'fco-ranked-naruto OK'); process.exit(fails ? 1 : 0);
