// Chỉ số ẩn tự chọn xám (+5) / bạc (+8) (202612210001_fco_trait_picks.sql). Chạy: node fco-trait-picks.pglite.mjs <thư mục dự án> (từ PowerShell với $PWD.Path)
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
ok(!errs.some(e => e.startsWith('202612210001')), 'Migration 202612210001 chạy được ' + errs.filter(e => e.startsWith('202612210001')).join(' | '));
const cols = (await db.query(`select column_name from information_schema.columns where table_schema='public' and table_name='fco_cat_players'`)).rows.map(r => r.column_name);
const ctype = Object.fromEntries((await db.query(`select column_name, data_type from information_schema.columns where table_schema='public' and table_name='fco_cat_players'`)).rows.map(r => [r.column_name, r.data_type]));
const dflt = { 'jsonb': '[]', 'json': '[]', 'text': 'x', 'integer': 1, 'bigint': 1, 'numeric': 1, 'boolean': false, 'ARRAY': '{}', 'smallint': 1, 'double precision': 1 };
const ins = async (id, season, pos) => { const r = Object.fromEntries(cols.map(c => [c, dflt[ctype[c]] ?? null])); Object.assign(r, { id, season, pos, name: 'P' + id }); const ks = cols.filter(c => r[c] !== null); await db.query(`insert into public.fco_cat_players(${ks.join(',')}) values (${ks.map((_, i) => '$' + (i + 1)).join(',')})`, ks.map(k => r[k])); };
try { await ins(91, 'EL', 'ST'); await ins(92, 'UC', 'GK'); } catch (e) { console.log('insert err', e.message); }
const pc = async (pid, lv, pick) => (await db.query(`select public.fco_pick_card($1::jsonb) c`, [JSON.stringify({ uid: 'x', playerId: pid, level: lv, pick })])).rows[0].c.pick ?? null;
const eq = (a, b) => JSON.stringify(Object.keys(a ?? {}).sort().map(k => [k, a[k]])) === JSON.stringify(Object.keys(b ?? {}).sort().map(k => [k, b[k]]));
ok(eq(await pc(91, 8, { n: 13, s: 33 }), { n: 13, s: 33 }), '+8 giữ cả ô xám + bạc');
ok(eq(await pc(91, 7, { n: 13, s: 33 }), { n: 13 }), '+7 mất ô bạc');
ok(await pc(91, 4, { n: 13 }) === null, '+4 mất ô xám');
ok(await pc(91, 9, { n: 3 }) === null, 'không chọn chỉ số xấu (Ăn vạ)');
ok(await pc(91, 9, { n: 20 }) === null, 'cầu thủ thường không chọn chỉ số thủ môn');
ok(eq(await pc(92, 9, { n: 20, s: 7 }), { n: 20, s: 7 }) && await pc(92, 9, { n: 13 }) === null, 'GK chỉ chỉ số thủ môn');
ok(await pc(91, 9, { s: 999 }) === null && await pc(91, 9, { n: '13' }) === null, 'mã lạ / sai kiểu bị bỏ');
// Trigger trên bản lưu: tụt cấp thì mất ô.
const u = '00000000-0000-0000-0000-000000000001';
await db.query(`insert into auth.users(id, email) values ($1, 'traitpick01@gmail.com')`, [u]);
const saveCols = (await db.query(`select column_name from information_schema.columns where table_schema='public' and table_name='fco_game_saves'`)).rows.map(r => r.column_name);
console.log('save cols', saveCols.join(','));
try {
  await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, $2::jsonb)`, [u, JSON.stringify({ cards: [{ uid: 'a', playerId: 91, level: 7, pick: { n: 13, s: 33 } }] })]);
  const d = (await db.query(`select data from public.fco_game_saves where user_id = $1`, [u])).rows[0].data;
  ok(eq(d.cards[0].pick, { n: 13 }), 'trigger bản lưu bỏ ô bạc khi +7');
} catch (e) { ok(false, 'trigger: ' + e.message); }
const again = readFileSync(`${dir}/202612210001_fco_trait_picks.sql`, 'utf8');
try { await db.exec(again); ok(true, 'chạy lại được'); } catch (e) { ok(false, 'chạy lại: ' + e.message); }
const grants = (await db.query(`select has_function_privilege('authenticated', 'public.fco_inv_pick(text, text, integer)', 'execute') a, has_function_privilege('anon', 'public.fco_inv_pick(text, text, integer)', 'execute') b, has_function_privilege('authenticated', 'public.fco_pick_card(jsonb)', 'execute') c`)).rows[0];
ok(grants.a && !grants.b && !grants.c, 'quyền: chỉ authenticated gọi fco_inv_pick, không ai gọi fco_pick_card trực tiếp');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
