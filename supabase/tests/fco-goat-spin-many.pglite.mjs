// Sự kiện G.O.A.T — quay 10 lần (202612100007_fco_goat_spin_many.sql): node fco-goat-spin-many.pglite.mjs <thư mục dự án>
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
const MIG = '202612100007_fco_goat_spin_many.sql';
const strip = (f, text) => { if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, ''); return text; };
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < MIG).sort()) { try { await db.exec(strip(f, readFileSync(`${dir}/${f}`, 'utf8'))); } catch { try { await db.exec('rollback'); } catch {} } }
let err = '';
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); } catch (e) { err = e.message; try { await db.exec('rollback'); } catch {} }
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
ok(!err, `Migration ${MIG} chạy được, chạy lại được ${err}`);
const P = 'eeeeeeee-0000-0000-0000-000000000001';
await db.exec(`
  insert into auth.users(id, email) values ('${P}', 'goatspinmanytenstester@gmail.com');
  insert into public.fco_wallets(user_id) values ('${P}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 99000000 where user_id = '${P}';
  insert into public.fco_game_saves(user_id, revision, data) values ('${P}', 1, '{"version":"1","cards":[],"balance":0,"inv":"1"}');
  update public.fco_goat_state set open = true where id = 1;
`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`)).rows[0].r }; } catch (e) { return { e: e.message } } };
const save = async () => (await db.query(`select data from public.fco_game_saves where user_id = $1`, [P])).rows[0].data;
const B = 1e9;
const WANT = [{ pack: 'goat-itm-ronaldo', count: 1 }, { bp: 50 * B }, { bp: 150 * B }, { pack: 'goat-prm-all-8', count: 1 }, { bp: 150 * B }, { pack: 'goat-itm-messi', count: 1 }, { bp: 50 * B }, { pack: 'goat-itm-all-7-8', count: 1 }, { pack: 'goat-db-all', count: 1 }, { bp: 1000 * B }];

const B9 = 1e9;
const ledger = async () => (await db.query(`select coalesce(sum(delta), 0)::int s, count(*)::int n from public.fco_fc_ledger where user_id = $1 and reason = 'goat'`, [P])).rows[0];
let r = await call(P, `public.fco_goat_spin_many(10)`);
ok(!r.e && r.r.cells.length === 10 && r.r.rewards.length === 10 && r.r.paid === 2000, `quay 10 lần: 10 ô, 10 quà, 2.000 FC ${r.e ?? ''} ${JSON.stringify(r.r?.cells)}`);
ok(r.r.rewards.every((x, i) => JSON.stringify(x) === JSON.stringify(WANT[r.r.cells[i]])), 'quà từng lượt đúng ô');
let L = await ledger();
ok(L.s === -2000 && L.n === 1, `sổ FC: 1 dòng −2.000: ${L.s} / ${L.n}`);
const d = await save();
const bpWant = r.r.rewards.reduce((a, x) => a + (x && 'bp' in x ? x.bp : 0), 0);
ok(Number(d.balance) === bpWant, `BP cộng đủ 10 lượt: ${d.balance} = ${bpWant}`);
const packsWant = {}; for (const x of r.r.rewards) if (x && 'pack' in x) packsWant[x.pack] = (packsWant[x.pack] ?? 0) + 1;
ok(Object.entries(packsWant).every(([k, v]) => Number(d.unopened?.[k]) === v), `gói cộng đủ: ${JSON.stringify(packsWant)} → ${JSON.stringify(d.unopened)}`);
ok(r.r.state.spins === 10 && r.r.state.round === 2 && r.r.state.hits.length === 0, `trạng thái sau 10 lượt: ${JSON.stringify(r.r.state)}`);

// Nhiều lần quay 10: ô 1 / ô 6 tổng cộng tối đa 1 lần mỗi ô (kể cả trong cùng 10 lượt).
const all = [...r.r.cells];
for (let k = 0; k < 120; k++) { r = await call(P, `public.fco_goat_spin_many(10)`); if (r.e) { ok(false, r.e); break; } all.push(...r.r.cells); }
const c0 = all.filter(c => c === 0).length, c5 = all.filter(c => c === 5).length;
ok(c0 === 1 && c5 === 1, `1.210 lượt (121 lần quay 10): ô 1 ra ${c0}, ô 6 ra ${c5}`);
ok(JSON.stringify([...r.r.state.claimed].sort()) === '[0,5]', `claimed ${JSON.stringify(r.r.state.claimed)}`);
L = await ledger();
ok(L.s === -2000 * 121, `FC tổng −${2000 * 121}: ${L.s}`);

// Không đủ FC: không quay lượt nào, không trừ.
await db.exec(`update public.fco_wallets set fc = 1999 where user_id = '${P}'`);
const before = (await db.query(`select spins from public.fco_goat_players where user_id = $1`, [P])).rows[0].spins;
r = await call(P, `public.fco_goat_spin_many(10)`);
const after = (await db.query(`select spins from public.fco_goat_players where user_id = $1`, [P])).rows[0].spins;
const fcNow = Number((await db.query(`select fc from public.fco_wallets where user_id = $1`, [P])).rows[0].fc);
ok(/FCO_NOT_ENOUGH_FC/.test(r.e ?? '') && after === before && fcNow === 1999, `thiếu FC: báo lỗi, không quay, không trừ (${r.e})`);
r = await call(P, `public.fco_goat_spin_many(11)`);
ok(/FCO_BAD_COUNT/.test(r.e ?? ''), `quá 10 lượt bị chặn: ${r.e}`);
// Quay 1 lượt vẫn chạy như cũ.
await db.exec(`update public.fco_wallets set fc = 5000 where user_id = '${P}'`);
r = await call(P, `public.fco_goat_spin()`);
ok(!r.e && r.r.paid === 200 && r.r.cell !== 0 && r.r.cell !== 5, `quay 1 lượt vẫn chạy: ô ${r.r?.cell + 1}`);
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
