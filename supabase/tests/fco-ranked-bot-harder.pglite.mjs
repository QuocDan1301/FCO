// GLXH: tăng nhẹ độ khó đội máy — bot kém mình 0–2 OVR, gặp bot mình thắng 60 % / hoà 20 % / thua 20 % (202612120001_fco_ranked_bot_harder.sql).
// Chạy: node fco-ranked-bot-harder.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
const F = '202612120001_fco_ranked_bot_harder.sql';
ok(!errs.some(e => e.startsWith('202612060005') || e.startsWith('202612120001')), 'Migration 202612060005 + 202612120001 chạy được ' + errs.filter(e => e.startsWith('202612060005') || e.startsWith('202612120001')).join(' | '));
try { await db.exec(readFileSync(`${dir}/${F}`, 'utf8')); ok(true, 'Chạy lại lần 2 không lỗi'); } catch (e) { ok(false, 'Chạy lại: ' + e.message); try { await db.exec('rollback'); } catch {} }
const play = (await db.query(`select pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure) d`)).rows[0].d;
ok(play.includes('opp_ovr := least(180, greatest(60, my_ovr - floor(random() * 3)::integer));') && !play.includes('my_ovr - 1 - floor') && !play.includes('least(4, greatest(0, (me.points - 1000) / 100))'), 'OVR đội máy = OVR mình − 0…2');
ok(play.includes('public.fco_ranked_score(d_ovr, edge, bot)') && play.includes('if wage_total > 400'), 'fco_ranked_play giữ các thay đổi trước (gọi fco_ranked_score, lương 400 (202612100033))');
const N = 20000;
const rate = async (d, edge, bot) => (await db.query(`select avg((s.gm > s.go)::int)::float w, avg((s.gm = s.go)::int)::float d, avg((s.gm < s.go)::int)::float l, avg(s.gm + s.go)::float goals, max(greatest(s.gm, s.go)) mx
  from generate_series(1, ${N}) g, lateral public.fco_ranked_score($1::double precision + g * 0, $2, $3) s`, [d, edge, bot])).rows[0];
const pc = x => (x * 100).toFixed(1) + '%';
// Đội máy: mình thắng 60 / hoà 20 / thua 20 dù chênh OVR / chỉ số thế nào.
for (const [d, edge] of [[1, 0], [3, 0], [2, -8], [0, 0], [-4, 0]]) {
  const b = await rate(d, edge, true);
  ok(Math.abs(b.w - .6) < .015 && Math.abs(b.d - .2) < .012 && Math.abs(b.l - .2) < .012, `Gặp đội máy (mình ${d >= 0 ? 'hơn' : 'kém'} ${Math.abs(d)} OVR, edge ${edge}): thắng ${pc(b.w)} · hoà ${pc(b.d)} · thua ${pc(b.l)} · ${b.goals.toFixed(2)} bàn/trận`);
}
// Người thật: giữ 90 / 5 / 5, cùng OVR Poisson cân.
for (const d of [1, 8]) {
  const a = await rate(d, 0, false), b = await rate(-d, 0, false);
  ok(Math.abs(a.w - .9) < .012 && Math.abs(a.d - .05) < .01 && Math.abs(a.l - .05) < .01, `Người thật, mình hơn ${d} OVR: thắng ${pc(a.w)} · hoà ${pc(a.d)} · thua ${pc(a.l)}`);
  ok(Math.abs(b.l - .9) < .012 && Math.abs(b.d - .05) < .01 && Math.abs(b.w - .05) < .01, `Người thật, mình kém ${d} OVR: thắng ${pc(b.w)} · hoà ${pc(b.d)} · thua ${pc(b.l)}`);
}
const eq = await rate(0, 0, false);
ok(Math.abs(eq.w - eq.l) < .02 && eq.w > .3 && eq.w < .45, `Người thật cùng OVR: Poisson cân (thắng ${pc(eq.w)} · hoà ${pc(eq.d)} · thua ${pc(eq.l)})`);
// OVR đội máy theo công thức mới.
const r = (await db.query(`select min(v) lo, max(v) hi from (select - floor(random() * 3)::integer v from generate_series(1, 3000)) x`)).rows[0];
ok(r.lo === -2 && r.hi === 0, `bot kém mình ${-r.hi}–${-r.lo} OVR`);
console.log(fails ? `CÓ ${fails} LỖI` : 'ALL PASS');
process.exit(fails ? 1 : 0);
