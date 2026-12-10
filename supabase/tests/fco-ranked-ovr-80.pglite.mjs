// GLXH: thua trừ một nửa + gặp người thật đội OVR cao hơn thắng 80 % (202611300006_fco_ranked_ovr_80.sql).
// Chạy: node ranked-ovr80.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
// 202612050003_fco_ranked_ovr_90.sql đổi 80 % → 90 % (test riêng fco-ranked-ovr-90.pglite.mjs): bỏ qua ở đây.
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < '202612050003').sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
ok(!errs.some(e => e.startsWith('202611300006')), 'Migration 202611300006 chạy được ' + errs.filter(e => e.startsWith('202611300006')).join(' | '));
try { await db.exec(readFileSync(`${dir}/202611300006_fco_ranked_ovr_80.sql`, 'utf8')); ok(true, 'Chạy lại lần 2 không lỗi'); } catch (e) { ok(false, 'Chạy lại: ' + e.message); try { await db.exec('rollback'); } catch {} }
const play = (await db.query(`select pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure) d`)).rows[0].d;
ok(play.includes('public.fco_ranked_score(d_ovr, edge, bot)') && !/gm := public\.fco_ranked_poisson|go := public\.fco_ranked_poisson/.test(play), 'fco_ranked_play gọi fco_ranked_score, không còn tính bàn kiểu cũ');
ok(play.includes('least(4, greatest(0, (me.points - 1000) / 100))') && play.includes("if wage_total > 400"), 'fco_ranked_play giữ các thay đổi trước (OVR đội máy 202611250009, lương 400 (202612100033))');

// 1) Tỷ lệ thắng theo chênh OVR, gặp người thật: đội cao hơn 80 % / hoà 10 % / đội thấp hơn 10 %, bất kể chênh 1 hay 20.
const N = 20000;
const rate = async (d, edge, bot) => (await db.query(`select avg((s.gm > s.go)::int)::float w, avg((s.gm = s.go)::int)::float d, avg((s.gm < s.go)::int)::float l, avg(s.gm + s.go)::float goals, max(greatest(s.gm, s.go)) mx
  from generate_series(1, ${N}) g, lateral public.fco_ranked_score($1::double precision + g * 0, $2, $3) s`, [d, edge, bot])).rows[0];
const pc = x => (x * 100).toFixed(1) + '%';
for (const d of [1, 3, 8, 20]) {
  const a = await rate(d, 0, false), b = await rate(-d, 0, false);
  ok(Math.abs(a.w - .8) < .015 && Math.abs(a.d - .1) < .012 && Math.abs(a.l - .1) < .012, `Mình hơn ${d} OVR: thắng ${pc(a.w)} · hoà ${pc(a.d)} · thua ${pc(a.l)} · ${a.goals.toFixed(2)} bàn/trận`);
  ok(Math.abs(b.l - .8) < .015 && Math.abs(b.d - .1) < .012 && Math.abs(b.w - .1) < .012, `Mình kém ${d} OVR: thắng ${pc(b.w)} · hoà ${pc(b.d)} · thua ${pc(b.l)}`);
}
const e = await rate(3, -8, false);
ok(Math.abs(e.w - .8) < .015, `Hơn 3 OVR nhưng chỉ số kém tối đa (edge −8): vẫn thắng ${pc(e.w)}`);
const eq = await rate(0, 0, false), bot = await rate(3, 0, true);
ok(Math.abs(eq.w - eq.l) < .02 && eq.w > .3 && eq.w < .45, `Cùng OVR: cách tính cũ, cân (thắng ${pc(eq.w)} · hoà ${pc(eq.d)} · thua ${pc(eq.l)})`);
ok(bot.w > .38 && bot.w < .6, `Gặp đội máy (hơn 3 OVR): cách tính cũ, thắng ${pc(bot.w)} · hoà ${pc(bot.d)} · thua ${pc(bot.l)}`);
const far = await rate(40, 0, false);
ok(Math.abs(far.w - .8) < .02 && far.mx <= 10, `Chênh rất xa (40 OVR): vẫn 80 % (thắng ${pc(far.w)} · hoà ${pc(far.d)} · thua ${pc(far.l)}), tỉ số cao nhất ${far.mx} bàn`);

// 2) Điểm: thua trừ một nửa rồi trừ thêm 5 (202612010004_fco_ranked_loss_extra5.sql); thắng / hoà như cũ.
const U = '99999999-0000-0000-0000-000000000001';
await db.query(`insert into auth.users(id, email) values ($1, 'glxh80@gmail.com')`, [U]);
const settle = async (mine, opp, gf, ga) => {
  await db.query(`insert into public.fco_ranked(user_id, points) values ($1, $2) on conflict (user_id) do update set points = $2`, [U, mine]);
  return (await db.query(`select public.fco_ranked_settle($1, $2, $3, 'Thử', $4, null, null, null) r`, [U, gf, ga, opp])).rows[0].r.delta;
};
const cases = [['thua, cùng điểm', 1000, 1000, 0, 1, -13], ['thua đội hơn 200 điểm', 1000, 1200, 0, 2, -9], ['thua đội kém 200 điểm', 1200, 1000, 1, 3, -17], ['thua đội kém 800 điểm', 1800, 1000, 0, 1, -21],
  ['thua đội hơn 800 điểm (nhẹ nhất −8)', 1000, 1800, 0, 1, -8], ['thắng, cùng điểm', 1000, 1000, 2, 1, 16], ['thắng đội kém 800 điểm (ít nhất +5)', 1800, 1000, 1, 0, 5], ['hoà, cùng điểm', 1000, 1000, 1, 1, 0], ['hoà đội hơn 200 điểm', 1000, 1200, 2, 2, 4]];
for (const [name, mine, opp, gf, ga, want] of cases) { const got = await settle(mine, opp, gf, ga); ok(got === want, `${name}: ${got > 0 ? '+' : ''}${got} (mong ${want > 0 ? '+' : ''}${want})`); }
console.log(fails ? `CÓ ${fails} LỖI` : 'ALL PASS');
process.exit(fails ? 1 : 0);
