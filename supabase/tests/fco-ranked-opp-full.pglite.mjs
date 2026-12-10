// GLXH: không ghép với đội hình đối thủ đã thiếu người (202611300007_fco_ranked_opp_full_team.sql).
// Chạy: node ranked-opp-full.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
const errs = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
ok(!errs.some(e => e.startsWith('202611300007')), 'Migration 202611300007 chạy được ' + errs.filter(e => e.startsWith('202611300007')).join(' | '));
try { await db.exec(readFileSync(`${dir}/202611300007_fco_ranked_opp_full_team.sql`, 'utf8')); ok(true, 'Chạy lại lần 2 không lỗi'); } catch (e) { ok(false, 'Chạy lại: ' + e.message); try { await db.exec('rollback'); } catch {} }
const def = (await db.query(`select pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure) d`)).rows[0].d;
ok((def.match(/fco_ranked_team_ok\(c\.user_id, c\.team\)/g) ?? []).length === 2 && !/order by random\(\) limit 1;/.test(def), 'fco_ranked_play: cả hai lượt chọn đối thủ đều lọc đội đủ người');
ok(def.includes('public.fco_ranked_score(d_ovr, edge, bot)') && def.includes('if wage_total > 400'), 'giữ các thay đổi trước (tỉ số 202611300006, lương 400 (202612100033))');

const A = 'aaaaaaaa-0000-0000-0000-000000000001', GHOST = 'aaaaaaaa-0000-0000-0000-000000000002', FULL = 'aaaaaaaa-0000-0000-0000-000000000003';
const ovrs = Array.from({ length: 13 }, (_, i) => 120 + i), prices = Array.from({ length: 13 }, (_, i) => 1000000 * (i + 1));
const roles = ['LW', 'ST', 'RW', 'LCM', 'CM', 'RCM', 'LB', 'LCB', 'RCB', 'RB', 'GK'];
const cards = pre => roles.map((_, i) => ({ uid: `${pre}${i}`, playerId: 10, level: 1, received: 0 }));
const team = pre => roles.map((role, i) => ({ uid: `${pre}${i}`, role, ovr: 120, x: 10 + i * 8, y: 50 }));
const save = list => JSON.stringify({ version: '1', inv: '1', balance: 0, cards: list, history: [] });
await db.exec(`
  insert into auth.users(id, email) values ('${A}', 'glxhfulla@gmail.com'), ('${GHOST}', 'glxhghost@gmail.com'), ('${FULL}', 'glxhfull@gmail.com');
  update public.fco_inventory set version = 'v1', enforced = true, rules = '{"marketFee":40,"sellBand":10,"maxLevel":13,"maxBulkSell":99,"flatPrice":0,"priceEpoch":0,"pricePeriodMs":18000000,"priceSwing":0}' where id = 1;
  insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance, grp) values (10, 'Phoi', '{${ovrs}}', '{${prices}}', true, 0, 1);
  insert into public.fco_game_saves(user_id, revision, data) values ('${A}', 1, '${save(cards('a'))}'),
    ('${GHOST}', 1, '${save(cards('g').slice(0, 1))}'), ('${FULL}', 1, '${save(cards('f'))}');
  insert into public.fco_ranked(user_id, points, team, team_ovr, formation, updated_at) values
    ('${GHOST}', 1000, '${JSON.stringify(team('g'))}', 140, '4-1-2-3', now()), ('${FULL}', 1000, '${JSON.stringify(team('f'))}', 120, '4-3-3', now());
`);
const okFn = async (u, pre) => (await db.query(`select public.fco_ranked_team_ok($1, $2::jsonb) b`, [u, JSON.stringify(team(pre))])).rows[0].b;
ok(await okFn(FULL, 'f') === true && await okFn(GHOST, 'g') === false, 'fco_ranked_team_ok: đội đủ 11 thẻ = true, đội chỉ còn 1 thẻ = false');
const play = async () => {
  await db.exec(`delete from public.fco_ranked_pending where user_id = '${A}'; update public.fco_ranked set last_match_at = null where user_id = '${A}'`);
  await db.query(`select set_config('test.uid', $1, false)`, [A]);
  try { return (await db.query(`select public.fco_ranked_play($1::jsonb) r`, [JSON.stringify({ formation: '4-3-3', slots: team('a') })])).rows[0].r; } catch (e) { return { e: e.message }; }
};
// 1) Có 1 đội ma + 1 đội đủ người: 40 trận, không trận nào gặp đội ma.
let ghost = 0, full = 0, bots = 0, err = '';
for (let i = 0; i < 40; i++) {
  const r = await play(); if (r.e) { err = r.e; break; }
  if (r.opp.bot) bots++; else if (r.opp.slots.every(s => s.pid)) full++; else ghost++;
}
ok(!err, 'tìm trận chạy được ' + err);
ok(ghost === 0 && full > 0, `40 trận: gặp đội đủ người ${full}, đội máy ${bots}, đội thiếu người ${ghost}`);
// 2) Chỉ còn đội ma trong khoảng điểm → gặp đội máy.
await db.exec(`delete from public.fco_ranked where user_id = '${FULL}'`);
ghost = 0; bots = 0;
for (let i = 0; i < 15; i++) { const r = await play(); if (r.e) { err = r.e; break; } if (r.opp.bot) bots++; else ghost++; }
ok(!err && ghost === 0 && bots === 15, `chỉ còn đội thiếu người: 15 trận đều gặp đội máy (${bots}) ${err}`);
// 3) Đội ma mua lại đủ thẻ → được ghép lại.
await db.query(`update public.fco_game_saves set data = $2::jsonb where user_id = $1`, [GHOST, save(cards('g'))]);
let back = 0; for (let i = 0; i < 15; i++) { const r = await play(); if (!r.e && !r.opp.bot && r.opp.slots.every(s => s.pid)) back++; }
ok(back > 0, `đội đó có lại đủ 11 thẻ: được ghép lại (${back}/15 trận)`);
console.log(fails ? `CÓ ${fails} LỖI` : 'ALL PASS');
process.exit(fails ? 1 : 0);
