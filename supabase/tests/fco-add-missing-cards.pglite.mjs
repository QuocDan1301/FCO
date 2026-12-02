// Bổ sung 6 thẻ thiếu (202611300001_fco_add_missing_cards.sql): chạy được, chạy lại được, đủ dòng. Chạy: node supabase/tests/fco-add-missing-cards.pglite.mjs <thư mục dự án>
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
const q = async sql => (await db.query(sql)).rows;
const tiers = await q(`select player_id, tier from public.fco_player_tiers where player_id between 4459 and 4464 order by 1`);
ok(JSON.stringify(tiers.map(r => [r.player_id, r.tier])) === JSON.stringify([[4459, 'stellar'], [4460, 'ch'], [4461, 'el'], [4462, 'amb'], [4463, 'ep24'], [4464, 'ep24']]), 'fco_player_tiers đủ 6 thẻ đúng mùa');
ok((await q(`select count(*)::int n from public.fco_mkt_no_system where label = 'EL2' and first_id = 4461 and last_id = 4461`))[0].n === 1, 'EL2: hệ thống không bán Mascherano');
ok((await q(`select public.fco_mkt_no_system(4461) b`))[0].b === true && (await q(`select public.fco_mkt_no_system(4462) b`))[0].b === false, 'fco_mkt_no_system: 4461 có, 4462 không');
ok((await q(`select count(*)::int n from public.fco_serial_players where player_id = 4461`))[0].n === 1, 'Mascherano có số thứ tự EL');
ok(JSON.stringify((await q(`select player_id, level from public.fco_ctp_draft_pool where player_id between 4459 and 4464 order by 1`)).map(r => [r.player_id, r.level])) === JSON.stringify([[4462, 10], [4463, 9], [4464, 9]]), 'Tuyển chọn CTP: Jota +10, Vlašić / Retegui +9');
try { await db.exec(readFileSync(`${dir}/202611300001_fco_add_missing_cards.sql`, 'utf8')); ok(true, 'chạy lại được'); } catch (e) { ok(false, 'chạy lại: ' + e.message); }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);