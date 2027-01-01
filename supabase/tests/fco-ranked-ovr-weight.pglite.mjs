// GLXH: phần lợi thế do chênh OVR còn 1/12 bảng gốc (202701010002_fco_ranked_ovr_twelfth.sql; trước đó 1/2 ở 202612280005, 1/3 ở 202612290001, 1/6 ở 202612290002).
// Chạy: node fco-ranked-ovr-weight.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
const MIG = '202701010002_fco_ranked_ovr_twelfth.sql', SHARE = 12, OLDER = ['202612280005_fco_ranked_ovr_half.sql', '202612290001_fco_ranked_ovr_third.sql', '202612290002_fco_ranked_ovr_sixth.sql'], FAVOR = '202612250007_fco_ranked_ovr_favor_2.sql', BONUS = '202612310005_fco_ranked_squad_value_bonus_90.sql';
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
for (const f of files) if (f !== MIG && !OLDER.includes(f)) await run(f);
let fails = 0;
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0] ?? {})[0];
const pc = x => (x * 100).toFixed(1) + '%';
const near = (a, b) => Math.abs(a - b) < 1e-9;

const T = (d, edge = 0, tr = 0, bot = false, tier = 'bronze') => db.query(`select * from public.fco_ranked_odds($1, $2, $3, $4, $5)`, [d, edge, bot, tier, tr]).then(x => x.rows[0]);
const V = (d, b, edge = 0, tr = 0) => db.query(`select * from public.fco_ranked_odds_value($1, $2, false, 'bronze', $3, $4)`, [d, edge, tr, b]).then(x => x.rows[0]);
const show = o => `${pc(o.win)}/${pc(o.draw)}/${pc(o.loss)}`;
const gaps = [-15, -10, -5, -3, -2, -1, 1, 2, 3, 5, 10, 15], was = {}, botWas = {};
for (const d of gaps) was[d] = await T(d);
for (const t of ['bronze', 'platinum', 'elite', 'legend']) botWas[t] = show(await T(5, 0, 1, true, t));
await run(MIG); await run(MIG);
ok(!errs.some(e => e.startsWith(MIG)), 'migration chạy được, chạy lại không lỗi ' + errs.filter(e => e.startsWith(MIG)).join(' | '));
ok(!(await one(`select has_function_privilege('authenticated', 'public.fco_ranked_even_odds(double precision, double precision)', 'execute')`)) && !(await one(`select has_function_privilege('authenticated', 'public.fco_ranked_odds(double precision, double precision, boolean, text, double precision)', 'execute')`)), 'người chơi không gọi thẳng được');
const even = await V(0, 0), now = {};
for (const d of gaps) { now[d] = await T(d); const o = now[d];
  ok(near(o.win + o.draw + o.loss, 1) && Math.abs((o.win - even.win) * SHARE - (was[d].win - even.win)) < 1e-6 && Math.abs((o.loss - even.loss) * SHARE - (was[d].loss - even.loss)) < 1e-6, `chênh ${d} OVR: ${show(was[d])} → ${show(o)} (đúng 1/${SHARE} so với ${show(even)})`); }
ok(gaps.every((d, i) => !i || now[d].win > now[gaps[i - 1]].win) && now[-1].win < even.win && even.win < now[1].win && gaps.every(d => near(now[d].win, now[-d].loss)), 'OVR càng cao vẫn càng dễ thắng, hai phía đối xứng');
let mono = true; for (const e of [-8, 0, 8]) for (const tr of [-2, 0, 2]) for (const b of [-.5, -.2, 0, .2, .5]) { let p = -1; for (let d = -15; d <= 15; d++) { const w = (await V(d, b, e, tr)).win; if (w < p - 1e-9) mono = false; p = w; } }
ok(mono, 'với mọi mức chỉ số, CSA vàng và BP: hơn OVR không bao giờ làm giảm tỉ lệ thắng');
let flip = 0; for (let n = 0; n <= 14 && !flip; n++) { const o = await T(1, 0, -.15 * n); if (o.win < o.loss) flip = n; }
let csa = -1, up = true; for (let n = -14; n <= 14; n++) { const w = (await T(1, 0, .15 * n)).win; if (w <= csa) up = false; csa = w; }
ok(up && flip > 1, `hơn 1 OVR: kém từ ${flip} CSA vàng thì thành cửa dưới; càng nhiều CSA vàng càng dễ thắng`);
for (const t of Object.keys(botWas)) ok(show(await T(5, 0, 1, true, t)) === botWas[t], `đội máy bậc ${t} không đổi: ${botWas[t]}`);
for (const [d, b] of [[1, 0], [3, 0], [-3, 0], [10, 0], [1, .28], [-3, .56], [3, -.42]]) { const o = await V(d, b);
  const s = (await db.query(`select avg((s.gm > s.go)::int)::float win, avg((s.gm = s.go)::int)::float draw, avg((s.gm < s.go)::int)::float loss from generate_series(1, ${N}) g, lateral public.fco_ranked_score_value($1::double precision + g * 0, 0, false, 'bronze', 0, $2) s`, [d, b])).rows[0];
  ok(['win', 'draw', 'loss'].every(k => Math.abs(s[k] - o[k]) < .022), `mô phỏng ${N} trận chênh ${d} OVR, BP ${b}: ${show(s)} (tính ra ${show(o)})`); }
for (const d of [-5, -3, -1, 0, 1, 3, 5]) { const row = []; for (const b of [0, .25, .5, .75, .9]) row.push(await V(d, b)); ok(row.every((x, i) => !i || x.win > row[i - 1].win), `chênh ${d} OVR theo BP (x1 x2 x4 x8 x16): ${row.map(x => pc(x.win)).join(' · ')}`); }
const def = () => one(`select string_agg(pg_get_functiondef(p.oid), '' order by p.oid::regprocedure::text) from pg_proc p where p.proname like 'fco\\_ranked\\_%'`), a = await def();
await run(BONUS); ok(await def() === a && !errs.some(e => e.startsWith(BONUS)), 'chạy lại 202612310005 sau file này không làm mất luật mới');
for (const f of OLDER) { await run(f); const back = await def() !== a; await run(MIG); ok(back && await def() === a, `chạy file này sau ${f.slice(0, 12)} ra đúng luật mới`); }
await run(FAVOR); ok(show(await T(3)) === show(was[3]), 'chạy lại 202612250007 thì về luật cũ'); await run(MIG); ok(await def() === a, 'chạy lại file này là đúng lại');
const probes = readFileSync(`${root}/supabase/queries/kiem-tra-thieu-migration.sql`, 'utf8').split('\n').filter(l => /_fco_ranked_(squad|price|ovr_|gold|v2_ovr)/.test(l) && l.includes("'fn'"));
for (const l of probes) { const q = [...l.matchAll(/\$q\$([\s\S]*?)\$q\$/g)].map(m => m[1]);
  ok(await one(`select exists (select 1 from pg_proc p where p.proname = $1 and strpos(regexp_replace(p.prosrc, '\\s+', ' ', 'g'), $2) > 0)`, [q[1], q[2]]), `kiểm tra thiếu migration vẫn đúng: ${q[0]}`); }

console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
