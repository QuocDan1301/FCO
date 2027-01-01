// GLXH: đội OVR cao hơn bớt thua (202612250007_fco_ranked_ovr_favor_2.sql).
// Chạy: node fco-ranked-ovr-favor.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
const MIG = '202612250007_fco_ranked_ovr_favor_2.sql';
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const LATER = /_fco_ranked_ovr_(half|third|sixth|twelfth)\.sql/;  // luật thay bảng này, xem fco-ranked-ovr-weight.pglite.mjs
for (const f of files) if (!LATER.test(f)) await run(f);
let fails = 0;
const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0] ?? {})[0];
const pc = x => (x * 100).toFixed(1) + '%';
const near = (a, b) => Math.abs(a - b) < 1e-9;

const PRICE = '202612240022_fco_ranked_price_shift.sql', GOLD = '202612230007_fco_ranked_gold_traits.sql';
ok(!errs.some(e => e.startsWith(MIG)), `Migration ${MIG} chạy được ${errs.filter(e => e.startsWith(MIG)).join(' | ')}`);
await run(GOLD); await run(MIG);
ok(errs.some(e => e.startsWith(MIG) && e.includes(PRICE)), 'thiếu 202612240022 thì báo tên file, không đổi gì');
errs.length = 0;
await run(PRICE); await run('202612250006_fco_ranked_ovr_favor.sql'); await run(MIG); await run(MIG); await run(PRICE);
ok(!errs.length, 'chạy lại 0022 → 0006 → 0007 → 0007 → 0022 không lỗi ' + errs.join(' | '));
ok(!(await one(`select has_function_privilege('authenticated', 'public.fco_ranked_odds(double precision, double precision, boolean, text, double precision)', 'execute')`)), 'người chơi không gọi thẳng được');
const odds = async (d, edge = 0, tr = 0, bot = false, tier = 'bronze') => (await db.query(`select * from public.fco_ranked_odds($1, $2, $3, $4, $5)`, [d, edge, bot, tier, tr])).rows[0];
let good = true;
for (const [d, w, dr, l] of [[1, .65, .18, .17], [3, .78, .12, .10], [5, .87, .08, .05], [10, .95, .03, .02], [15, .98, .015, .005], [30, .98, .015, .005]]) {
  const a = await odds(d), b = await odds(-d);
  if (![[a.win, w], [a.draw, dr], [a.loss, l], [b.win, l], [b.draw, dr], [b.loss, w]].every(([x, y]) => near(x, y))) { good = false; console.log('  sai', d, a, b); }
}
ok(good, 'bảng tỉ lệ đúng, hai phía đối xứng');
let prev = 0, mono = true;
for (let d = 1; d <= 20; d += .5) { const o = await odds(d); if (o.win < prev - 1e-9 || o.loss < 0 || !near(o.win + o.draw + o.loss, 1)) mono = false; prev = o.win; }
ok(mono, 'hơn càng nhiều OVR thắng càng nhiều, tổng luôn 100%');
const six = await odds(6, -8, -3), five = await odds(5), up = await odds(3, 8, 1), sixLow = await odds(-6, 8, 3), min = await odds(1, -8, -3);
ok(near(six.win, five.win) && near(sixLow.loss, five.win), `hơn 6 OVR, bất lợi tối đa về chỉ số + CSA + giá: vẫn tính như hơn 5 (${pc(six.win)})`);
ok(near(up.win, (await odds(6)).win) && near(min.win, .65), 'có lợi thì cộng đủ; hơn 1 OVR không dưới 65%');
ok((await odds(0)).win === null, 'cùng OVR: giữ cách bốc cũ');
let bot = true;
for (const [t, w] of Object.entries({ bronze: .70, silver: .70, gold: .70, platinum: .65, diamond: .65, elite: .60, legend: .55 })) {
  const o = await odds(2, 0, 0, true, t), m = await odds(2, 0, 3, true, t), n = await odds(2, 0, -3, true, t);
  if (!(near(o.win, w) && near(o.draw, .2) && near(o.loss, .8 - w) && near(m.win, w + .075) && m.loss > 0 && near(n.win, w))) { bot = false; console.log('  sai bậc', t, o, m, n); }
}
ok(bot, 'đội máy theo bậc 70 / 65 / 60 / 55, hoà 20%');
for (const [d, edge, tr, w, l] of [[1, 0, 0, .65, .17], [5, 0, 0, .87, .05], [10, 0, 0, .95, .02], [-5, 0, 0, .05, .87], [6, -8, -3, .87, .05]]) {
  const r = (await db.query(`select avg((s.gm > s.go)::int)::float w, avg((s.gm < s.go)::int)::float l, avg(s.gm + s.go)::float g, max(greatest(s.gm, s.go)) m from generate_series(1, ${N}) g, lateral public.fco_ranked_score($1::double precision + g * 0, $2, false, 'bronze', $3) s`, [d, edge, tr])).rows[0];
  ok(Math.abs(r.w - w) < .02 && Math.abs(r.l - l) < .02, `${N} trận, chênh ${d}, bất lợi ${edge}/${tr}: thắng ${pc(r.w)} · thua ${pc(r.l)} · ${r.g.toFixed(2)} bàn/trận, nhiều nhất ${r.m}`);
}
const probes = readFileSync(`${root}/supabase/queries/kiem-tra-thieu-migration.sql`, 'utf8').split('\n').filter(l => !LATER.test(l) && (l.includes('fco_ranked_odds$q$') || l.includes('fco_ranked_score$q$')));
for (const l of probes) { const q = [...l.matchAll(/\$q\$([\s\S]*?)\$q\$/g)].map(m => m[1]);
  ok(await one(`select exists (select 1 from pg_proc p where p.proname = $1 and strpos(regexp_replace(p.prosrc, '\\s+', ' ', 'g'), $2) > 0)`, [q[1], q[2]]), `kiểm tra thiếu migration vẫn nhận ra ${q[0]}`); }
ok(probes.some(l => l.includes(MIG)), 'danh sách kiểm tra có file mới');

console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
