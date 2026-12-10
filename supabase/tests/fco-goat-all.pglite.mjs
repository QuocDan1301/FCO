// Sự kiện G.O.A.T — FILE GỘP (202612100019_fco_goat_all.sql): node fco-goat-all.pglite.mjs <thư mục dự án>
// Máy A chạy đủ các file G.O.A.T cũ, máy B bỏ hết các file đó và chỉ chạy file gộp → bảng, hàm, quyền, luật phải y hệt.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2];
const dir = `${root}/supabase/migrations`;
const ALL = '202612100019_fco_goat_all.sql';
const OLD = ['202612090006', '202612090007', '202612090008', '202612100001', '202612100002', '202612100003', '202612100004', '202612100005', '202612100006',
  '202612100007', '202612100008', '202612100009', '202612100010', '202612100011', '202612100012', '202612100013', '202612100014', '202612100015', '202612100016'];
const strip = text => text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
async function build(skip) {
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
  const errs = [];
  for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && !skip(f)).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009') || f.startsWith('202612040011')) text = strip(text);
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then'); // máy thử không có thẻ NARUTO / TSUBASA
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then'); // máy thử không có G. Bale ML
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then'); // máy thử không có gói dcssm-* / thẻ EL của quà mốc
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then'); // máy thử không có gói dcsst-tkl-c5-13
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then"); // máy thử không có gói dcsst-ty26-all-12 / c4-11
    try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
  }
  return { db, errs };
}
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
const A = await build(f => f === ALL);                                   // các file cũ
const B = await build(f => OLD.some(p => f.startsWith(p)));              // chỉ file gộp
const goatErr = e => OLD.some(p => e.startsWith(p)) || e.startsWith('202612100019') || e.startsWith('202612100014') || e.startsWith('202612100017') || e.startsWith('202612100018');
ok(!A.errs.some(goatErr), 'máy A chạy đủ file cũ ' + A.errs.filter(goatErr).join(' | '));
ok(!B.errs.some(e => e.startsWith('202612100019') || e.startsWith('202612100017') || e.startsWith('202612100018')), 'máy B chạy file gộp ' + B.errs.filter(e => e.startsWith('2026121000')).join(' | '));

const snap = async db => {
  const fns = (await db.query(`select p.oid::regprocedure::text sig, pg_get_functiondef(p.oid) def, coalesce(p.proacl::text, '') acl from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and (p.proname like 'fco_goat%' or p.proname = 'fco_admin_account_reset') order by 1`)).rows;
  const cols = (await db.query(`select table_name, column_name, data_type, column_default, is_nullable from information_schema.columns
    where table_schema = 'public' and table_name like 'fco_goat%' order by table_name, ordinal_position`)).rows;
  const cons = (await db.query(`select conrelid::regclass::text t, pg_get_constraintdef(oid) d from pg_constraint where conrelid::regclass::text like '%fco_goat%' order by 1, 2`)).rows;
  const idx = (await db.query(`select indexdef from pg_indexes where schemaname = 'public' and tablename like 'fco_goat%' order by 1`)).rows;
  const tacl = (await db.query(`select relname, coalesce(relacl::text, '') acl, relrowsecurity rls from pg_class where relname like 'fco_goat%' order by 1`)).rows;
  const rules = (await db.query(`select public.fco_goat_rules() r`)).rows[0].r;
  const state = (await db.query(`select open from public.fco_goat_state`)).rows;
  return { fns, cols, cons, idx, tacl, rules, state };
};
const sa = await snap(A.db), sb = await snap(B.db);
ok(sa.fns.length >= 9, `có ${sa.fns.length} hàm G.O.A.T + reset tài khoản: ${sa.fns.map(f => f.sig).join(', ')}`);
for (const k of ['fns', 'cols', 'cons', 'idx', 'tacl', 'rules', 'state']) {
  const same = JSON.stringify(sa[k]) === JSON.stringify(sb[k]);
  if (!same && k === 'fns') for (const f of sa.fns) { const g = sb.fns.find(x => x.sig === f.sig); if (!g || g.def !== f.def || g.acl !== f.acl) console.log('  khác:', f.sig, g ? (g.def !== f.def ? 'thân hàm' : 'quyền ' + f.acl + ' / ' + g.acl) : 'thiếu ở máy B'); }
  ok(same, `máy A = máy B: ${k}`);
}
ok(JSON.stringify(sa.rules.weights) === '[10,50,15,15,20,15,50,15,5,1]' && sa.rules.prizes[1].bp === 15000000000 && sa.rules.prizes[9].bp === 1000000000000, 'luật hiện hành: trọng số + 15B + 1000B');

// Máy đã chạy đủ file cũ: chạy file gộp (2 lần) không đổi gì, không xoá tiến trình.
await A.db.exec(`insert into auth.users(id, email) values ('eeeeeeee-0000-0000-0000-0000000000c1', 'goatallkeepprogressuser@gmail.com');
  insert into public.fco_goat_players(user_id, round, hits, spins, spent, claimed) values ('eeeeeeee-0000-0000-0000-0000000000c1', 3, '{1,2}', 22, 4400, '{0}')`);
for (const n of [1, 2]) { try { await A.db.exec(readFileSync(`${dir}/${ALL}`, 'utf8')); ok(true, `máy A chạy file gộp lần ${n}`); } catch (e) { ok(false, `máy A chạy file gộp lần ${n}: ` + e.message); try { await A.db.exec('rollback'); } catch {} } }
const sa2 = await snap(A.db);
ok(JSON.stringify(sa2) === JSON.stringify(sa), 'chạy file gộp trên máy đã có: hàm / bảng / luật không đổi');
const kept = (await A.db.query(`select round, spins, claimed from public.fco_goat_players where user_id = 'eeeeeeee-0000-0000-0000-0000000000c1'`)).rows[0];
ok(kept && kept.round === 3 && kept.spins === 22 && JSON.stringify(kept.claimed) === '[0]', 'không xoá tiến trình người chơi (không gồm reset_all)');

// Máy B (chỉ file gộp) chơi được: quay 1 / 100 lượt, lịch sử, ô 1 lần, reset tài khoản.
const db = B.db;
const ADMIN = 'eeeeeeee-0000-0000-0000-0000000000a1', P = 'eeeeeeee-0000-0000-0000-000000000001';
for (const [u, e] of [[P, 'goatallplayeronetest@gmail.com'], [ADMIN, 'goatalladminusertest@gmail.com']]) await db.exec(`
  insert into auth.users(id, email) values ('${u}', '${e}');
  insert into public.fco_wallets(user_id) values ('${u}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 1000000 where user_id = '${u}';
  insert into public.fco_game_saves(user_id, revision, data) values ('${u}', 1, '{"version":"1","cards":[],"balance":0,"inv":"1"}');
`);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
await db.exec(`update public.fco_goat_state set open = true where id = 1`);
const call = async (uid, sql) => { await db.query(`select set_config('test.uid', $1, false)`, [uid]); try { return { r: (await db.query(`select ${sql} as r`)).rows[0].r }; } catch (e) { return { e: e.message } } };
const s1 = await call(P, `public.fco_goat_spin()`), s100 = await call(P, `public.fco_goat_spin_many(100)`);
ok(!s1.e && !s100.e && s1.r.paid === 200 && s100.r.paid === 20000 && s100.r.cells.length === 100, 'quay 1 lượt 200 FC, 100 lượt 20.000 FC ' + (s1.e ?? s100.e ?? ''));
const fc = (await db.query(`select fc from public.fco_wallets where user_id = $1`, [P])).rows[0].fc;
ok(Number(fc) === 1000000 - 20200, 'ví trừ đúng 20.200 FC');
const cells = [s1.r.cell, ...s100.r.cells];
ok(cells.filter(c => c === 0).length <= 1 && cells.filter(c => c === 5).length <= 1, 'ô C.Ronaldo / L.Messi trúng tối đa 1 lần');
const h = await call(P, `public.fco_goat_history()`);
ok(!h.e && h.r.length === 2 && h.r[0].count === 100 && h.r[1].count === 1, 'lịch sử 2 lần quay (100, 1) ' + (h.e ?? ''));
const rs = await call(ADMIN, `public.fco_admin_account_reset('${P}'::uuid, false)`);
const left = (await db.query(`select (select count(*) from public.fco_goat_players where user_id = $1) p, (select count(*) from public.fco_goat_log where user_id = $1) l`, [P])).rows[0];
ok(!rs.e && Number(left.p) === 0 && Number(left.l) === 0, 'reset tài khoản xoá tiến trình + lịch sử G.O.A.T ' + (rs.e ?? ''));

console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
