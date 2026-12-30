// Bỏ GLXH 2.0 (202612310001_fco_ranked_weekly_close.sql): không nhận trận mới; trận dở vẫn tính, đợt đang chạy vẫn phát quà; GLXH thường không đổi.
// Chạy: node fco-ranked-weekly-close.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
const MIG = '202612310001_fco_ranked_weekly_close.sql';
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
for (const f of files) if (f !== MIG) await run(f);
let fails = 0;
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0] ?? {})[0];
const pc = x => (x * 100).toFixed(1) + '%';
const near = (a, b) => Math.abs(a - b) < 1e-9;

const ME = 'bbbbbbbb-0000-0000-0000-000000000001', OPP = 'bbbbbbbb-0000-0000-0000-000000000002';
const roles = ['LW', 'ST', 'RW', 'LCM', 'CM', 'RCM', 'LB', 'LCB', 'RCB', 'RB', 'GK'];
const pen = Object.fromEntries(roles.map(r => [r, 0]));
const rules = { marketFee: 40, sellBand: 10, maxLevel: 16, maxBulkSell: 99, flatPrice: 0, priceEpoch: 0, pricePeriodMs: 18000000, priceSwing: 0,
  ranked: { penalty: { CM: pen }, labels: {}, identity: {}, upgrade: [], lineupBonus: 0 } };
const arr = (b, step = 1) => Array.from({ length: 16 }, (_, i) => b + i * step);
await db.query(`update public.fco_inventory set version = 'v1', staging = 'v2', enforced = true, rules = $1::jsonb where id = 1`, [JSON.stringify(rules)]);
await db.query(`select set_config('request.jwt.claims', '{"role":"service_role"}', false)`);
await db.query(`select set_config('request.jwt.claims', '{"role":"service_role"}', false)`);
const row = o => [1000 + o, 'P' + o, arr(o, 0), arr(1000, 0), true, 0, 10, 'CM', ['CM'], [], '', 'SAFE', 1, 'SAFE'];
await one(`select public.fco_admin_catalog_players('v2', $1::jsonb)`, [JSON.stringify(Array.from({ length: 61 }, (_, i) => row(100 + i)))]);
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
const N = 40;
await db.exec(`update public.fco_cat_players set season = 'SAFE' where true;
  insert into public.fco_ranked_bans(week_start, seasons) values (public.fco_ranked_week(), (select array_agg('B' || i) from generate_series(1, 20) i))
  on conflict (week_start) do update set seasons = excluded.seasons`);
const week = await one(`select to_char(public.fco_ranked_week(), 'YYYY-MM-DD')`);
const rate = async (o, pts = 1000, stored = o) => { await setCards(OPP, cards('o', 1000 + o));
  for (const b of ['ranked', 'weekly']) await db.query(`insert into public.fco_ranked(user_id, board, points, team, team_ovr, formation, updated_at) values ($1, $2, $3, $4::jsonb, $5, '4-4-2', now())
    on conflict (user_id, board) do update set points = excluded.points, team_ovr = excluded.team_ovr, updated_at = now()`, [OPP, b, pts, JSON.stringify(team('o')), stored]); };
const play = async board => {
  await db.query(`delete from public.fco_ranked_pending where user_id = $1`, [ME]);
  await db.query(`update public.fco_ranked set last_match_at = null, last_opp = null, points = 1000 where user_id = $1`, [ME]);
  await db.query(`select set_config('test.uid', $1, false)`, [ME]);
  try { return (await db.query(`select public.fco_ranked_play($1::jsonb) r`, [JSON.stringify({ formation: '4-3-3', slots: team('m'), board, week })])).rows[0].r; } catch (e) { return { e: e.message }; }
};
await setCards(ME, cards('m', 1130));
await rate(130);
const defOf = () => one(`select pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure)`);
const open = await play('weekly');
ok(!open.e, 'trước migration: GLXH 2.0 tìm trận được ' + (open.e ?? ''));
const def0 = await defOf(); await run(MIG); const def1 = await defOf(); await run(MIG); const def2 = await defOf();
ok(!errs.some(e => e.startsWith(MIG)) && def1 !== def0 && def1 === def2, 'migration chạy được, chạy lại không đổi thêm ' + errs.filter(e => e.startsWith(MIG)).join(' | '));
ok(def1.length - def0.length < 250 && ['fco_ranked_eligible', 'FCO_RANKED_WAGE', '202612270022', 'fco_album_gear_bonus'].every(x => def1.includes(x)), 'chỉ thêm một dòng chặn, giữ các bản vá trước');

// Trận 2.0 mở trước khi đóng vẫn đá nốt và tính điểm.
await db.query(`update public.fco_ranked_pending set started_at = now() - interval '5 minutes', goals_for = 3, goals_against = 1 where user_id = $1`, [ME]);
await db.query(`select set_config('test.uid', $1, false)`, [ME]);
const fin = await one(`select public.fco_weekly_finish()`);
ok(fin.score?.join('-') === '3-1' && fin.points > 1000, 'trận dở vẫn kết thúc và cộng điểm');
ok((await one(`select public.fco_ranked_state()`)).activeBoard === null, 'xong trận dở thì không còn bị đưa về bảng 2.0');

const closed = await play('weekly');
ok(/FCO_RANKED_WEEKLY_CLOSED/.test(closed.e ?? ''), 'trận 2.0 mới bị từ chối');
ok(await one(`select count(*)::int from public.fco_ranked_pending where user_id = $1`, [ME]) === 0, 'bị từ chối thì không để lại trận treo');
const normal = await play('ranked');
ok(!normal.e && normal.me && normal.opp, 'GLXH thường vẫn tìm trận được ' + (normal.e ?? ''));
await db.query(`delete from public.fco_ranked_pending where user_id = $1`, [ME]);

// Hết đợt đang chạy: vẫn phát quà cho BXH 2.0; đợt sau không ai đá thì không phát.
const tick = async () => { await db.exec(`update public.fco_rank_round set ends_at = now() - interval '1 second' where true`); await db.query(`select set_config('test.uid', $1, false)`, [ME]); return one(`select public.fco_rank_round_state()`); };
const r1 = await tick();
ok(r1.last.weekly?.some(w => w.mine && w.fc > 0), 'đợt đang chạy: vẫn chốt và phát quà BXH GLXH 2.0');
const r2 = await tick();
ok(!r2.last.weekly?.length, 'đợt sau: không còn ai nhận quà GLXH 2.0');
ok(await one(`select count(*)::int from public.fco_ranked_matches where user_id = $1 and board = 'weekly'`, [ME]) === 1, 'lịch sử trận 2.0 còn nguyên');
ok(!(await one(`select has_function_privilege('authenticated', 'public.fco_ranked_weekly_open()', 'execute')`)), 'người chơi không gọi được hàm bật/tắt');

console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
