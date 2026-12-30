// GLXH + GLXH 2.0: đội hình chính nhiều BP hơn được cộng tỉ lệ thắng (202612280002, 20% ở 0003, 50% ở 0004, 70% ở 202612290003_fco_ranked_squad_value_bonus_70.sql).
// Chạy: node fco-ranked-squad-value.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
const MIG = '202612290003_fco_ranked_squad_value_bonus_70.sql', OLDS = ['202612280002_fco_ranked_squad_value_bonus.sql', '202612280003_fco_ranked_squad_value_bonus_20.sql', '202612280004_fco_ranked_squad_value_bonus_50.sql'];
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
const files = readdirSync(dir).filter(f => f.endsWith('.sql') && f !== '202612310001_fco_ranked_weekly_close.sql').sort();   // file đó đóng GLXH 2.0; ở đây vẫn kiểm tra luật 2.0
for (const f of files) if (f !== MIG && !OLDS.includes(f) && !/_fco_ranked_ovr_(half|third|sixth)\.sql/.test(f)) await run(f);  // OVR giảm còn 1/6: xem fco-ranked-ovr-weight.pglite.mjs
let fails = 0;
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0] ?? {})[0];
const pc = x => (x * 100).toFixed(1) + '%';
const near = (a, b) => Math.abs(a - b) < 1e-9;

const def0 = await one(`select pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure)`);
const fnDef = async n => await one(`select pg_get_functiondef(p.oid) from pg_proc p where p.proname = $1 and p.pronargs - 0 = 5`, [n]);
const oddsDef = await fnDef('fco_ranked_odds'), scoreDef = await fnDef('fco_ranked_score');
await run(MIG); const def = await one(`select pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure)`);
await run(MIG); const again = await one(`select pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure)`);
ok(!errs.some(e => e.startsWith(MIG)) && def !== def0 && def === again, 'migration chạy được, chạy lại không đổi thêm ' + errs.filter(e => e.startsWith(MIG)).join(' | '));
ok(['fco_ranked_trait_shift', 'fco_ranked_price_shift', 'fco_ranked_eligible', 'FCO_RANKED_WAGE', '202612270022'].every(x => def.includes(x)), 'giữ CSA vàng, mùa cấm, lương, giới hạn 3 OVR của GLXH 2.0');
const bonusDef = async () => (await db.query(`select pg_get_functiondef(p.oid) d from pg_proc p where p.proname in ('fco_ranked_team_total', 'fco_ranked_value_bonus', 'fco_ranked_odds_value', 'fco_ranked_score_value') order by p.proname`)).rows.map(x => x.d).join();
const alone = await bonusDef(); const olds = []; for (const f of OLDS) { await run(f); olds.push(await bonusDef()); await run(MIG); olds.push(await bonusDef() === alone); }
ok(olds.every((x, i) => i % 2 ? x === true : x !== alone) && !errs.some(e => e.startsWith('20261228000') && !e.startsWith('202612280001')), 'chạy một mình hay chạy sau 0002 / 0003 / 0004 đều ra cùng một luật');
for (const f of ['202612240022_fco_ranked_price_shift.sql', '202612250007_fco_ranked_ovr_favor_2.sql']) await run(f);
ok(await one(`select pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure)`) === def && await fnDef('fco_ranked_odds') === oddsDef && await fnDef('fco_ranked_score') === scoreDef, 'chạy lại hai file cũ không làm mất luật mới');
for (const fn of ['fco_ranked_team_total(jsonb)', 'fco_ranked_value_bonus(double precision, double precision)', 'fco_ranked_odds_value(double precision, double precision, boolean, text, double precision, double precision)', 'fco_ranked_score_value(double precision, double precision, boolean, text, double precision, double precision)'])
  ok(!(await one(`select has_function_privilege('authenticated', $1, 'execute')`, ['public.' + fn])), `người chơi không gọi thẳng được ${fn.split('(')[0]}`);
const bo = (a, b) => one(`select public.fco_ranked_value_bonus($1::double precision, $2::double precision)`, [a, b]);
ok(near(await bo(2, 1), .14) && near(await bo(1, 2), -.14) && near(await bo(4, 1), .28) && near(await bo(8, 1), .42) && near(await bo(32, 1), .7) && near(await bo(99, 1), .7) && near(await bo(1, 99), -.7) && near(await bo(3, 3), 0) && near(await bo(null, 5), 0) && near(await bo(5, 0), 0), 'mỗi lần gấp đôi = +14%, từ gấp 32 = +70%, bằng nhau hoặc thiếu giá = 0');
const old = async (d, tr = 0, bot = false) => (await db.query(`select * from public.fco_ranked_odds($1, 0, $2, 'bronze', $3)`, [d, bot, tr])).rows[0];
const odds = async (d, b, tr = 0, bot = false) => (await db.query(`select * from public.fco_ranked_odds_value($1, 0, $2, 'bronze', $3, $4)`, [d, bot, tr, b])).rows[0];
const show = o => `${pc(o.win)}/${pc(o.draw)}/${pc(o.loss)}`;
const sim = async (d, b, tr = 0) => (await db.query(`select avg((s.gm > s.go)::int)::float win, avg((s.gm = s.go)::int)::float draw, avg((s.gm < s.go)::int)::float loss from generate_series(1, ${N}) g, lateral public.fco_ranked_score_value($1::double precision + g * 0, 0, false, 'bronze', $2, $3) s`, [d, tr, b])).rows[0];
for (const d of [-10, -5, -3, -1, 0, 1, 3, 5, 10]) {
  const steps = [0, .07, .14, .28, .42, .56, .7], up = [], down = []; for (const b of steps) { up.push(await odds(d, b)); down.push(await odds(-d, -b)); }
  const base = await old(d), s2 = await sim(d, .28), s5 = await sim(d, .7), m5 = await sim(-d, -.7);
  ok(up.every((x, i) => near(x.win + x.draw + x.loss, 1) && Math.min(x.win, x.draw, x.loss) > 0 && (!i || (x.win > up[i - 1].win + .0005 && x.loss < up[i - 1].loss && x.draw < up[i - 1].draw))) && (d === 0 || near(up[0].win, base.win)),
    `chênh ${d} OVR, càng nhiều BP càng dễ thắng: ngang ${show(up[0])} · x2 ${show(up[2])} · x4 ${show(up[3])} · x8 ${show(up[4])} · x16 ${show(up[5])} · x32 ${show(up[6])}`);
  ok(up.every((x, i) => near(x.win, down[i].loss) && near(x.draw, down[i].draw)), `chênh ${d}: nhìn từ phía đối thủ ra đúng số đối xứng`);
  const close = (a, b) => ['win', 'draw', 'loss'].every(k => Math.abs(a[k] - b[k]) < .022);
  ok(close(s2, up[3]) && close(s5, up[6]) && close(m5, down[6]), `chênh ${d}: mô phỏng khớp, x4 ${show(s2)} · x32 ${show(s5)}`);
  ok(near(up[6].moved, Math.min(.7, .9 * (1 - up[0].win))) && (d >= 0 || near(up[6].moved, .7)), d >= 0 ? `chênh ${d}: cộng tối đa ${pc(up[6].moved)}` : `chênh ${d}: từ gấp 32 được đủ +70%`);
}
const n0 = await sim(0, 0), n1 = await odds(0, 0), g0 = await sim(0, 0, 2), g1 = await odds(0, 0, 2);
ok(Math.abs(n0.win - n1.win) < .02 && Math.abs(n0.draw - n1.draw) < .02 && Math.abs(g0.win - g1.win) < .02, `cùng OVR, tỉ lệ tính ra khớp mô phỏng cách cũ: ${show(n1)} / ${show(n0)}; có CSA vàng ${show(g1)} / ${show(g0)}`);
const goals = await one(`select max(greatest(s.gm, s.go)) from generate_series(1, 4000) g, lateral public.fco_ranked_score_value(0::double precision + g * 0, 0, false, 'bronze', 0, .7) s`);
ok(goals <= 14, `tỉ số vẫn bình thường, nhiều nhất ${goals} bàn`);
const b0 = await old(3, .79, true), b1 = await odds(3, .7, .79, true);
ok(near(b0.win, b1.win) && near(b0.loss, b1.loss), 'đội máy không đổi');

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
await one(`select public.fco_admin_catalog_players('v2', $1::jsonb)`, [JSON.stringify([row(10, 'Dat', 2000, 2), row(40, 'Gap 4', 4000, 3), row(50, 'Gan bang', 1000, 1), row(20, 'Re', 1000, 1), row(30, 'Rat dat', 9000, 3), row(4917, 'Rieng', 0, 0)])]);
await db.query(`select set_config('request.jwt.claims', '', false)`);
await db.exec(`delete from public.fco_cat_players where true; insert into public.fco_cat_players select * from public.fco_cat_players_next; delete from public.fco_cat_players_next where true;`);
for (const [u, e] of [[ME, 'goldtraitme'], [OPP, 'goldtraitopp']]) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [u, `${e}@gmail.com`]);
  await db.query(`select public.fco_wallet_lock($1)`, [u]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [u]);
}
const cards = (pre, pid) => roles.map((_, i) => ({ uid: `${pre}${i}`, playerId: Array.isArray(pid) ? pid[i] : pid, level: 11, received: 0 }));
const team = pre => roles.map((role, i) => ({ uid: `${pre}${i}`, role, ovr: 130, x: 10 + i * 8, y: 50 }));
await db.exec(`update public.fco_cat_players set season = 'SAFE' where true;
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
for (const board of ['ranked', 'weekly']) {
  await db.query(`insert into public.fco_ranked(user_id, board, points, team, team_ovr, formation, updated_at) values ($1, $2, 1000, $3::jsonb, 130, '4-4-2', now()) on conflict (user_id, board) do update set updated_at = now()`, [OPP, board, JSON.stringify(team('o'))]);
  await setCards(ME, cards('m', 10)); await setCards(OPP, cards('o', 20)); let r = await play(board);
  ok(!r.e && !r.opp.bot && r.me.value === 22000 && r.opp.value === 11000 && r.valueBonus === .14 && r.priceShift === 0, `${board}: tổng ${r.me?.value} gặp ${r.opp?.value} BP → +${r.valueBonus} ${r.e ?? ''}`);
  await setCards(ME, cards('m', 20)); await setCards(OPP, cards('o', 30)); r = await play(board);
  ok(!r.e && Math.abs(r.valueBonus + .4438) < .0001, `${board}: đối thủ nhiều hơn 9 lần → ${r.valueBonus}`);
}
await setCards(OPP, cards('o', 20)); await setCards(ME, cards('m', [4917, ...Array(10).fill(20)])); let r = await play();
ok(!r.e && r.me.value === 14000, `thẻ riêng 0 BP tính theo giá tham chiếu: ${r.me?.value}`);
await db.query(`update public.fco_inventory set rules = rules - 'protectPrices' where id = 1`); r = await play();
ok(!r.e && r.me.value === 11000 && r.valueBonus === 0, 'thẻ chưa có giá: tính bằng trung bình đội, không bị trừ');
await setCards(ME, cards('m', 4917)); r = await play();
ok(!r.e && (r.me.value ?? null) === null && r.valueBonus === 0, `cả đội không có giá: không cộng trừ ${r.e ?? ''}`);
await db.query(`update public.fco_ranked set updated_at = now() - interval '40 days' where user_id = $1`, [OPP]);
await setCards(ME, cards('m', 30)); r = await play();
ok(!r.e && r.opp.bot && r.priceShift === .79 && r.valueBonus === 0 && r.me.value === 9000, `đội máy giữ cách cũ: +${r.priceShift} OVR ${r.e ?? ''}`);
const probes = readFileSync(`${root}/supabase/queries/kiem-tra-thieu-migration.sql`, 'utf8').split('\n').filter(l => /_fco_ranked_(squad|price|ovr_favor_2|gold|v2_ovr)/.test(l) && l.includes("'fn'"));
for (const l of probes) { const q = [...l.matchAll(/\$q\$([\s\S]*?)\$q\$/g)].map(m => m[1]);
  ok(await one(`select exists (select 1 from pg_proc p where p.proname = $1 and strpos(regexp_replace(p.prosrc, '\\s+', ' ', 'g'), $2) > 0)`, [q[1], q[2]]), `kiểm tra thiếu migration vẫn đúng: ${q[0]}`); }

console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
