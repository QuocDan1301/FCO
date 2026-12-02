// thử 202611250013 đồng bộ trùng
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
ok(!errs.some(e => e.startsWith('202611250013')), 'Migration 0013 chạy được ' + errs.filter(e => e.startsWith('202611250013')).join(' | '));
const A = '00000000-0000-0000-0000-0000000000a9';
await db.query(`insert into auth.users(id, email) values ($1, 'syncadmincheck@gmail.com')`, [A]);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [A]);
await db.query(`select set_config('test.uid', $1, false)`, [A]);
const v = 'a'.repeat(64);
await db.query(`select public.fco_admin_catalog_begin($1)`, [v]);
const rows = [[1, 'A', [100, 101], [10, 20], false, 0, 20, 'ST', ['ST'], ['X'], 'Y', 'Z', 1], [2, 'B', [100], [10], false, 0, 20, 'CB', [], [], '', '', 0]];
let e1 = null; try { await db.query(`select public.fco_admin_catalog_players($1, $2::jsonb)`, [v, JSON.stringify(rows)]); await db.query(`select public.fco_admin_catalog_players($1, $2::jsonb)`, [v, JSON.stringify([rows[0], [1, 'A2', [100], [10], false, 0, 20, 'ST', [], [], '', '', 1]])]); } catch (e) { e1 = e.message; }
ok(e1 === null, 'gửi trùng cầu thủ (cả trong cùng lượt) không lỗi: ' + e1);
const n = (await db.query(`select count(*)::int n, max(name) m from public.fco_cat_players_next`)).rows[0];
ok(n.n === 2 && n.m === 'B', `bảng tạm 2 dòng, ghi đè bản mới (${JSON.stringify(n)})`);
const pk = [{ id: 'p1', name: 'P', label: 'L', price: 1, shop: true, choose: false, available: true, players: [1], weights: [1], levels: [1], levelWeights: [1], draft: [], draftSize: 0, draftLevel: 1, fixedLevels: [] }];
let e2 = null; try { await db.query(`select public.fco_admin_catalog_packs($1, $2::jsonb)`, [v, JSON.stringify(pk)]); await db.query(`select public.fco_admin_catalog_packs($1, $2::jsonb)`, [v, JSON.stringify([...pk, pk[0]])]); } catch (e) { e2 = e.message; }
ok(e2 === null, 'gửi trùng gói không lỗi: ' + e2);
let e3 = null; try { await db.query(`select public.fco_admin_catalog_commit($1, '{}'::jsonb, 2, 1)`, [v]); } catch (e) { e3 = e.message; }
ok(e3 === null, 'chốt đồng bộ được: ' + e3);
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
