// Sự kiện G.O.A.T — quay 100 lần (202612100012_fco_goat_spin_100.sql): node fco-goat-spin-100.pglite.mjs <thư mục dự án>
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
const MIG = '202612100012_fco_goat_spin_100.sql';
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
  insert into auth.users(id, email) values ('${P}', 'goatspinhundredtimestester@gmail.com');
  insert into public.fco_wallets(user_id) values ('${P}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 99000000 where user_id = '${P}';
  insert into public.fco_game_saves(user_id, revision, data) values ('${P}', 1, '{"version":"1","cards":[],"balance":0,"inv":"1"}');
  update public.fco_goat_state set open = true where id = 1;
`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`)).rows[0].r }; } catch (e) { return { e: e.message } } };
const save = async () => (await db.query(`select data from public.fco_game_saves where user_id = $1`, [P])).rows[0].data;
const ledger = async () => (await db.query(`select coalesce(sum(delta), 0)::int s, count(*)::int n from public.fco_fc_ledger where user_id = $1 and reason = 'goat'`, [P])).rows[0];
const rules = (await db.query(`select public.fco_goat_rules() r`)).rows[0].r;

let r = await call(P, `public.fco_goat_spin_many(100)`);
ok(!r.e && r.r.cells.length === 100 && r.r.rewards.length === 100 && r.r.paid === 20000, `quay 100 lần: 100 ô, 100 quà, 20.000 FC ${r.e ?? ''}`);
ok(r.r.rewards.every((x, i) => JSON.stringify(x) === JSON.stringify(rules.prizes[r.r.cells[i]])), 'quà từng lượt đúng ô (theo fco_goat_rules hiện hành)');
let L = await ledger();
ok(L.s === -20000 && L.n === 1, `sổ FC: 1 dòng −20.000: ${L.s} / ${L.n}`);
const d = await save();
const bpWant = r.r.rewards.reduce((a, x) => a + (x && 'bp' in x ? x.bp : 0), 0);
ok(Number(d.balance) === bpWant, `BP cộng đủ 100 lượt: ${d.balance} = ${bpWant}`);
const packsWant = {}; for (const x of r.r.rewards) if (x && 'pack' in x) packsWant[x.pack] = (packsWant[x.pack] ?? 0) + 1;
ok(Object.entries(packsWant).every(([k, v]) => Number(d.unopened?.[k]) === v), `gói cộng đủ: ${JSON.stringify(packsWant)} → ${JSON.stringify(d.unopened)}`);
ok(r.r.cells.filter(c => c === 0).length <= 1 && r.r.cells.filter(c => c === 5).length <= 1, 'trong 100 lượt ô Ronaldo / Messi ra tối đa 1 lần');
ok(r.r.state.spins === 100 && r.r.state.round === 11, `trạng thái: ${JSON.stringify({ spins: r.r.state.spins, round: r.r.state.round })}`);
const hist = (d.history ?? []).find(h => /G\.O\.A\.T · quay 100 lần/.test(h.title ?? ''));
ok(!!hist, `lịch sử 1 dòng "G.O.A.T · quay 100 lần": ${JSON.stringify(hist)}`);

// Thêm 20 lần quay 100: tổng 2.100 lượt, ô 1 / ô 6 mỗi ô tối đa 1 lần.
const all = [...r.r.cells];
for (let k = 0; k < 20; k++) { r = await call(P, `public.fco_goat_spin_many(100)`); if (r.e) { ok(false, r.e); break; } all.push(...r.r.cells); }
ok(all.filter(c => c === 0).length === 1 && all.filter(c => c === 5).length === 1, `2.100 lượt: ô 1 ra ${all.filter(c => c === 0).length}, ô 6 ra ${all.filter(c => c === 5).length}`);

await db.exec(`update public.fco_wallets set fc = 19999 where user_id = '${P}'`);
const before = (await db.query(`select spins from public.fco_goat_players where user_id = $1`, [P])).rows[0].spins;
r = await call(P, `public.fco_goat_spin_many(100)`);
const after = (await db.query(`select spins from public.fco_goat_players where user_id = $1`, [P])).rows[0].spins;
const fcNow = Number((await db.query(`select fc from public.fco_wallets where user_id = $1`, [P])).rows[0].fc);
ok(/FCO_NOT_ENOUGH_FC/.test(r.e ?? '') && after === before && fcNow === 19999, `thiếu FC (19.999 < 20.000): báo lỗi, không quay, không trừ (${r.e})`);
r = await call(P, `public.fco_goat_spin_many(10)`);
ok(!r.e && r.r.paid === 2000, `quay 10 lần vẫn chạy: ${r.e ?? r.r.paid}`);
r = await call(P, `public.fco_goat_spin_many(101)`);
ok(/FCO_BAD_COUNT/.test(r.e ?? ''), `quá 100 lượt bị chặn: ${r.e}`);
r = await call(P, `public.fco_goat_spin_many(0)`);
ok(/FCO_BAD_COUNT/.test(r.e ?? ''), `0 lượt bị chặn: ${r.e}`);
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
