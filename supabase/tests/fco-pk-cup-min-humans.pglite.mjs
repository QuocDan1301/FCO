// Giải đấu Penalty cần ít nhất 4 người thật mới có quà vô địch (202612170001_fco_pk_cup_min_humans.sql) trên PGlite, áp mọi migration tới file đó.
// Chạy: node fco-pk-cup-min-humans.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f <= '202612170001_fco_pk_cup_min_humans.sql').sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
assert.ok(!errs.some(x => /^20261207000|^202612080001|^202612170001/.test(x)), 'migration giải đấu lỗi: ' + errs.join(' | '));
console.log('migrations áp xong, migration khác lỗi (bỏ qua):', errs.length);

const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const users = {};
for (let n = 1; n <= 9; n++) {
  users[n] = `00000000-0000-0000-0000-0000000000d${n}`;
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [users[n], `mhtester${n}@gmail.com`]);
  await db.query(`insert into public.fco_wallets(user_id) values ($1) on conflict do nothing`, [users[n]]);
}
await db.query('insert into public.fco_sub_accounts(user_id) values ($1)', [users[9]]);
const fc = async n => Number(await one('select fc from public.fco_wallets where user_id = $1', [users[n]]));
const row = async id => (await db.query('select * from public.fco_pk_cups where id = $1', [id])).rows[0];

assert.equal(await one(`select public.fco_pk_cup_rules()->>'minHumans'`), '4');
assert.deepEqual(await one(`select public.fco_pk_cup_rules()->'sizes'`), [8]);
assert.equal(await one(`select has_function_privilege('authenticated', 'public.fco_pk_cup_pay(bigint)', 'execute')`), false);
assert.equal(await one(`select has_function_privilege('anon', 'public.fco_pk_cup_pay(bigint)', 'execute')`), false);

// Giải 8 đội đã xong: người ở slot 0 vô địch; humans = các người chơi thật trong nhánh, còn lại là máy.
const cup = async (champ, humans) => {
  const id = Number(await one(`insert into public.fco_pk_cups(host, size, status, round, champion, champion_slot, finished_at) values ($1, 8, 'done', 3, $1, 0, now()) returning id`, [users[champ]]));
  const list = [champ, ...humans.filter(h => h !== champ)];
  for (let s = 0; s < 8; s++) await db.query('insert into public.fco_pk_cup_players(cup_id, slot, user_id, bot_no, out_round) values ($1, $2, $3, $4, $5)',
    [id, s, s < list.length ? users[list[s]] : null, s < list.length ? null : s - list.length + 1, s === 0 ? null : 1]);
  await db.query(`insert into public.fco_pk_cup_games(cup_id, round, idx, slot_a, slot_b, winner_slot) values ($1, 3, 0, 0, 1, 0)`, [id]);
  await db.query('select public.fco_pk_cup_pay($1)', [id]);
  return row(id);
};

// 1 người + 7 máy: không có quà.
let before = await fc(1);
let r = await cup(1, []);
assert.equal(r.prize_note, 'few'); assert.equal(Number(r.prize), 0); assert.equal(await fc(1), before, '1 người + 7 máy không nhận 500 FC');
// 3 người thật: vẫn không.
r = await cup(1, [2, 3]);
assert.equal(r.prize_note, 'few'); assert.equal(await fc(1), before);
// 3 người thật + 1 acc phụ: acc phụ không tính.
r = await cup(1, [2, 3, 9]);
assert.equal(r.prize_note, 'few', 'acc phụ không tính là người thật'); assert.equal(await fc(1), before);
// Đủ 4 người thật: nhận 500 FC qua sổ cái.
r = await cup(1, [2, 3, 4]);
assert.equal(r.prize_note, null); assert.equal(Number(r.prize), 500); assert.equal(await fc(1), before + 500);
assert.equal(Number(await one(`select count(*) from public.fco_fc_ledger where reason = 'pk_cup' and user_id = $1`, [users[1]])), 1);
// Giải đủ người lần 2 trong ngày: luật 1 lần / ngày vẫn chặn.
r = await cup(1, [2, 3, 4]);
assert.equal(r.prize_note, 'daily'); assert.equal(await fc(1), before + 500);
// Acc phụ vô địch: vẫn báo 'sub' như cũ.
r = await cup(9, [1, 2, 3, 4]);
assert.equal(r.prize_note, 'sub');
// Vô địch là người khác, đủ 8 người thật: nhận.
before = await fc(5);
r = await cup(5, [1, 2, 3, 4, 6, 7, 8]);
assert.equal(r.prize_note, null); assert.equal(await fc(5), before + 500);
// Chạy lại migration được.
await db.exec(readFileSync(`${dir}/202612170001_fco_pk_cup_min_humans.sql`, 'utf8'));
console.log('PASSED: giải Penalty cần ít nhất 4 người thật mới có quà');
