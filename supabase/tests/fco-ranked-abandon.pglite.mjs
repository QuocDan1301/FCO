// GLXH: bấm Bỏ trận rồi có còn kẹt không (2026-11-29). Chạy: node supabase/tests/fco-ranked-abandon.pglite.mjs <thư mục dự án>
//  · Bỏ trận: xoá trận đang diễn, xử thua 0 – 3, fco_ranked_state không còn 'live', được tìm trận mới ngay (không FCO_RANKED_IN_PROGRESS).
//  · Bấm Bỏ trận khi máy chủ đã tự tính trận (mở GLXH ở tab khác sau mốc giờ): FCO_RANKED_NO_MATCH → fco_ranked_finish trả kết quả đã lưu.
//  · Bấm Bỏ trận 2 lần (mạng chậm, bấm lại): lần 2 không trừ điểm thêm.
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch { try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const uid = '00000000-0000-0000-0000-0000000000a1';
await db.exec(`insert into auth.users(id, email) values ('${uid}', 'glxhtest01@gmail.com')`);
const as = async sql => { await db.exec(`set test.uid = '${uid}'; set role authenticated;`); try { return (await db.query(sql)).rows[0]; } finally { await db.exec('reset role'); } };
const err = async sql => { try { await as(sql); return ''; } catch (e) { return e.message; } };
const pending = async (ago = 30) => db.exec(`insert into public.fco_ranked(user_id) values ('${uid}') on conflict do nothing;
  insert into public.fco_ranked_pending(user_id, started_at, goals_for, goals_against, opponent, opp_points, match)
  values ('${uid}', now() - interval '${ago} seconds', 2, 1, 'FC Sấm Sét', 1000, '{"seed": 1}')`);
const pts = async () => (await db.query(`select points, losses from public.fco_ranked where user_id = '${uid}'`)).rows[0];

// 1. Đang đá (30 giây) → bấm Bỏ trận.
await pending(30);
const live0 = (await as('select public.fco_ranked_state() s')).s;
ok(live0.live && live0.live.seed === 1, 'trước khi bỏ: có trận đang diễn');
const before = await pts();
const r1 = (await as('select public.fco_ranked_abandon() r')).r;
ok(r1 && r1.score[0] === 0 && r1.score[1] === 3 && r1.delta < 0, `bỏ trận: thua 0 – 3, ${r1?.delta} điểm`);
const after = await pts();
ok(after.losses === before.losses + 1, 'ghi 1 trận thua');
ok((await db.query(`select count(*)::int n from public.fco_ranked_pending where user_id = '${uid}'`)).rows[0].n === 0, 'không còn trận đang diễn');
const s1 = (await as('select public.fco_ranked_state() s')).s;
ok(s1.live === null, 'fco_ranked_state: hết live → mở lại GLXH không bị kéo vào trận cũ');
ok(s1.history[0]?.opponent === 'FC Sấm Sét (bỏ trận)', 'lịch sử ghi "(bỏ trận)"');
const res = (await as(`select public.fco_ranked_resolve('${uid}') b`).catch(() => null));
const inProgress = (await db.query(`select public.fco_ranked_resolve('${uid}') b`)).rows[0].b;
ok(inProgress === false, 'tìm trận mới: không còn chặn FCO_RANKED_IN_PROGRESS');
const playErr = await err(`select public.fco_ranked_play('{"formation":"4-3-3","slots":[]}'::jsonb)`);
ok(!/IN_PROGRESS/.test(playErr), `fco_ranked_play không báo trận cũ (lỗi đội hình rỗng là đúng: ${playErr.slice(0, 40)})`);

// 2. Bấm lại lần 2 (mạng chậm): báo NO_MATCH, không trừ thêm điểm; game lấy kết quả bằng fco_ranked_finish.
const p2 = await pts();
ok(/FCO_RANKED_NO_MATCH/.test(await err('select public.fco_ranked_abandon()')), 'bỏ lần 2: FCO_RANKED_NO_MATCH');
ok((await pts()).points === p2.points, 'bỏ lần 2: không trừ thêm điểm');
const f2 = (await as('select public.fco_ranked_finish() r')).r;
ok(f2 && f2.score[0] === 0 && f2.score[1] === 3 && f2.delta === r1.delta, 'fco_ranked_finish trả đúng kết quả bỏ trận đã lưu');

// 3. Máy chủ đã tự tính trận (quá 200 giây, mở GLXH ở tab khác) rồi mới bấm Bỏ trận.
await pending(205);
await as('select public.fco_ranked_state()');
const p3 = await pts();
ok(/FCO_RANKED_NO_MATCH/.test(await err('select public.fco_ranked_abandon()')), 'trận đã tự tính: bỏ trận báo NO_MATCH');
const f3 = (await as('select public.fco_ranked_finish() r')).r;
ok(f3 && f3.score[0] === 2 && f3.score[1] === 1, 'game lấy kết quả thật 2 – 1 thay vì kẹt');
ok((await pts()).points === p3.points, 'không tính trận 2 lần');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);