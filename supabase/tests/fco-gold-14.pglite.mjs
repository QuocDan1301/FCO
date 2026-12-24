// Ô CSA vàng +14 cho mọi mùa (202612220008_fco_gold_14.sql). Chạy: node fco-gold-14.pglite.mjs <thư mục dự án>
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
  // Bỏ bước chặn 'chưa đồng bộ gói ctp-*' (máy thử không có dữ liệu kho thẻ).
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const mine = errs.filter(e => e.startsWith('202612220008') || e.startsWith('202612150005'));
ok(!mine.length, 'Migration 202612150005 + 202612220008 chạy được ' + mine.join(' | '));
const cols = (await db.query(`select column_name from information_schema.columns where table_schema='public' and table_name='fco_cat_players'`)).rows.map(r => r.column_name);
console.log('cols', cols.join(','));
const base = { id: 1, season: 'EL', pos: 'ST' };
const ctype = Object.fromEntries((await db.query(`select column_name, data_type from information_schema.columns where table_schema='public' and table_name='fco_cat_players'`)).rows.map(r => [r.column_name, r.data_type]));
const dflt = { 'jsonb': '[]', 'json': '[]', 'text': 'x', 'integer': 1, 'bigint': 1, 'numeric': 1, 'boolean': false, 'ARRAY': '{}', 'smallint': 1, 'double precision': 1 };
const ins = async (id, season, pos) => { const r = Object.fromEntries(cols.map(c => [c, dflt[ctype[c]] ?? null])); Object.assign(r, { id, season, pos, name: 'P' + id }); const ks = cols.filter(c => r[c] !== null); await db.query(`insert into public.fco_cat_players(${ks.join(',')}) values (${ks.map((_, i) => '$' + (i + 1)).join(',')})`, ks.map(k => r[k])); };
await ins(91, 'PXR', 'ST'); await ins(92, 'UC', 'ST'); await ins(93, 'UC', 'GK'); await ins(94, 'MY', 'ST');
const gc = async (pid, lv, gold) => (await db.query(`select public.fco_gold_card($1::jsonb) c`, [JSON.stringify({ uid: 'x', playerId: pid, level: lv, gold })])).rows[0].c.gold ?? null;
const eq = (a, b) => JSON.stringify(Object.keys(a ?? {}).sort().map(k => [k, a[k]])) === JSON.stringify(Object.keys(b ?? {}).sort().map(k => [k, b[k]]));
const all = { 5: '50', 7: '51', 10: '52', 11: '53', 14: '54' };
ok(eq(await gc(92, 14, all), { 11: '53', 14: '54' }), 'UC +14: ô 11 + 14');
ok(eq(await gc(92, 16, all), { 11: '53', 14: '54' }), 'UC +16: ô 11 + 14');
ok(eq(await gc(92, 13, all), { 11: '53' }), 'UC tụt +13: mất ô 14');
ok(eq(await gc(91, 14, all), all), 'PXR +14 đủ 5 ô');
ok(eq(await gc(91, 13, all), { 5: '50', 7: '51', 10: '52', 11: '53' }), 'PXR +13: 4 ô như cũ');
ok(eq(await gc(94, 14, all), { 5: '50', 7: '51', 11: '53', 14: '54' }), 'MY +14: 4 ô, không có ô 10');
ok(eq(await gc(92, 14, { 11: '53', 14: '53' }), { 14: '53' }), 'trùng CSA chỉ giữ 1 ô');
ok(eq(await gc(93, 14, { 11: '57', 14: '60' }), { 11: '57', 14: '60' }) && await gc(93, 14, { 14: '50' }) === null, 'GK chỉ CSA thủ môn');
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0];
const def = () => one(`select pg_get_functiondef('public.fco_inv_gold(text, text, text)'::regprocedure)`);
ok((await def()).includes(`p_slot not in ('5', '7', '10', '11', '14')`), 'fco_inv_gold nhận ô 14');
try { await db.exec(readFileSync(`${dir}/202612220008_fco_gold_14.sql`, 'utf8')); ok((await def()).split(`'14'`).length === 2, 'chạy lại được'); } catch (e) { ok(false, 'chạy lại: ' + e.message); }
// Chọn thật qua RPC fco_inv_gold.
console.log((await def()));
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
