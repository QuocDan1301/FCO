// Tuyển chọn siêu sao: F. Rijkaard EL (4106) ngoài trần — 202612200002_fco_tcss_draft_uncapped.sql. Chạy: node <bản sao trong D:/FCOvv-tmp/pg>.mjs . (từ thư mục dự án)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f <= '202612200002_fco_tcss_draft_uncapped.sql' && !f.startsWith('202612180014') && !f.startsWith('202612190006')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
const tcssErr = x => x.startsWith('2026121800') || x.startsWith('2026121900') || x.startsWith('202612200002');
assert.ok(!errs.some(tcssErr), 'migration TCSS lỗi: ' + errs.filter(tcssErr).join(' | '));
console.log('migrations áp xong, migration khác lỗi (bỏ qua):', errs.length);

const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const U = { A: '00000000-0000-0000-0000-0000000000f1', B: '00000000-0000-0000-0000-0000000000f2' };
for (const [k, id] of Object.entries(U)) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, `tcsstest${k.toLowerCase()}@gmail.com`]);
  await db.query(`insert into public.fco_wallets(user_id) values ($1) on conflict do nothing`, [id]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [id]);
  await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"version":"1","cards":[],"balance":0,"unopened":{},"inv":"1"}') on conflict (user_id) do nothing`, [id]);
  await db.query(`select public.fco_apply_fc($1, 100000, 'admin')`, [id]);
}
const as = k => db.query(`select set_config('test.uid', $1, false)`, [U[k]]);
const rpc = async (k, sql, params = []) => { await as(k); return one(sql, params); };
const fails = async (k, sql, code, params = []) => { await as(k); await assert.rejects(db.query(sql, params), e => e.message.includes(code), `phải lỗi ${code}: ${sql}`); };
const fc = async k => Number(await one('select fc from public.fco_wallets where user_id = $1', [U[k]]));
const st = async k => (await rpc(k, 'select public.fco_tcss_state()')).state;
const bal = async k => Number(await one(`select (data->>'balance')::bigint from public.fco_game_saves where user_id = $1`, [U[k]]));


// Giá: 9 thẻ EL 500M, Rijkaard EL 4106 18.400M (> trần 7.000M), 4 thẻ 3.000M.
for (const [id, price] of [...Array.from({ length: 9 }, (_, i) => [4085 + i, 500000000]), [4106, 18400000000], [4097, 3000000000], [4098, 3000000000], [4099, 3000000000]]) {
  await db.query(`insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance) values ($1, $2, $3, $4, false, 0) on conflict (id) do update set prices = excluded.prices`,
    [id, 'EL ' + id, Array(13).fill(130), Array(13).fill(price)]);
}
const pool = (await db.query('select level, uncapped from public.fco_tcss_draft_pool where player_id = 4106')).rows[0];
assert.deepEqual([pool.level, pool.uncapped], [1, true], 'Rijkaard EL trong danh sách, ngoài trần');
assert.equal((await db.query('select count(*)::int n from public.fco_tcss_draft_pool where uncapped')).rows[0].n, 1, 'chỉ 1 thẻ ngoài trần');
await db.query('update public.fco_tcss_players set badges = 5, draft_count = 0 where user_id = $1', [U.A]);
await as('A'); await db.query('select public.fco_tcss_state()');
await db.query('update public.fco_tcss_players set badges = 5, draft_count = 0 where user_id = $1', [U.A]);
const group = [...Array.from({ length: 9 }, (_, i) => 4085 + i), 4106];
let r = await rpc('A', 'select public.fco_tcss_draft($1)', [group]);
assert.equal(r.total, 4500000000, `tổng chỉ tính 9 thẻ 500M (${r.total})`);
const rk = r.chances.find(c => c.playerId === 4106);
assert.ok(rk && rk.chance > 0 && rk.chance < 0.01, `Rijkaard có tỷ lệ nhỏ theo giá thật (${rk?.chance})`);
assert.ok(group.includes(r.playerId));
// Lần 2 (8 người): Rijkaard + 4 thẻ 3.000M + 3 thẻ 500M = 13.500M tính → vẫn vượt trần.
await fails('A', 'select public.fco_tcss_draft($1)', 'FCO_TCSS_DRAFT_CAP', [[4106, 4097, 4098, 4099, 4085, 4086, 4087, 4088]]);
// Thẻ thường không được miễn trần.
const big = (await db.query('select uncapped from public.fco_tcss_draft_pool where player_id = 4097')).rows[0];
assert.equal(big.uncapped, false);
// Chạy lại migration được.
const again = readFileSync(`${dir}/202612200002_fco_tcss_draft_uncapped.sql`, 'utf8');
await db.exec(again);
assert.equal((await db.query('select count(*)::int n from public.fco_tcss_draft_pool where uncapped')).rows[0].n, 1);
console.log('TẤT CẢ ĐẠT');
