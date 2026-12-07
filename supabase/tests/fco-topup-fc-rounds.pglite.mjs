// KM FC nạp tích luỹ theo vòng (202612070006_fco_topup_fc_rounds.sql). Chạy: node supabase/tests/fco-topup-fc-rounds.pglite.mjs <thư mục dự án>
// Sự kiện quà riêng (202612010003, kind = 'gift') + theo vòng (202612010005: vòng dài bằng mốc cao nhất, qua hết mốc thì nhận lại từ đầu).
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
const MIG = '202612070006';
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of files.filter(f => f < MIG)) await run(f);
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0];
const U = '00000000-0000-0000-0000-0000000000d1', V = '00000000-0000-0000-0000-0000000000d2', W = '00000000-0000-0000-0000-0000000000d3';
await db.query(`insert into auth.users(id, email) values ($1, 'fcroundu@gmail.com'), ($2, 'fcroundv@gmail.com'), ($3, 'fcroundw@gmail.com')`, [U, V, W]);
for (const x of [U, V, W]) await db.query(`select public.fco_wallet_lock($1)`, [x]);
await db.exec(`delete from public.fco_topup_tiers; insert into public.fco_topup_tiers(min_vnd, bonus_fc) values (100000, 10000), (500000, 60000);
  delete from public.fco_topup_gift_tiers;
  delete from public.fco_topup_rates; insert into public.fco_topup_rates(vnd_per_1000, effective_from) values (5000, '2020-01-01');
  delete from public.fco_topup_events;
  insert into public.fco_topup_events(title, starts_at, ends_at) values ('Đợt FC', now() - interval '1 hour', now() + interval '2 days');`);
const km = async u => Number(await one(`select coalesce(sum(delta), 0) from public.fco_fc_ledger where user_id = $1 and reason = 'topup_bonus'`, [u]));
// Trước bản này: W nạp 600k (120.000 FC) chỉ được 2 mốc vòng 1.
await db.query(`select public.fco_apply_fc($1, 120000, 'admin', '{}')`, [W]);
ok(await km(W) === 70000, `bản cũ: qua hết mốc là thôi (+${await km(W)})`);
await run(files.find(f => f.startsWith(MIG)));
ok(!errs.some(e => e.startsWith(MIG)), `Migration ${MIG} chạy được ` + errs.filter(e => e.startsWith(MIG)).join(' | '));
ok(await km(W) === 80000, `chạy file: cộng bù mốc 100k vòng 2 cho người đã nạp quá mốc cao nhất (+${await km(W)})`);
await run(files.find(f => f.startsWith(MIG)));
ok(await km(W) === 80000, 'chạy lại file không cộng thêm');
// U: nạp 600k → vòng 1 đủ (100k + 500k) + 100k vòng 2.
await db.query(`select public.fco_apply_fc($1, 120000, 'admin', '{}')`, [U]);
ok(await km(U) === 80000, `nạp 600k: 10.000 + 60.000 + 10.000 (vòng 2) = ${await km(U)}`);
ok((await one(`select detail->>'note' from public.fco_fc_ledger where user_id = $1 and reason = 'topup_bonus' order by id desc limit 1`, [U])).includes('100.000đ · vòng 2'), 'sổ FC ghi rõ vòng 2');
await db.query(`select public.fco_apply_fc($1, 1000, 'admin', '{}')`, [U]);
ok(await km(U) === 80000, 'nạp thêm chưa tới mốc kế (500k vòng 2 = 1tr) thì không cộng lặp');
await db.query(`select public.fco_apply_fc($1, 100000, 'admin', '{}')`, [U]);
ok(await km(U) === 150000, `tới 1,105tr: thêm mốc 500k vòng 2 (+60.000) và 100k vòng 3 (+10.000) (${await km(U)})`);
await db.query(`select public.fco_apply_fc($1, 1000, 'admin', '{}')`, [U]);
ok(await km(U) === 150000, `1,11tr: chưa tới mốc kế, không cộng (${await km(U)})`);
await as(U);
const me = await one(`select public.fco_topup_tiers_me()`);
ok(me.round === 3 && me.totalVnd === 110000 && me.cumulativeVnd === 1110000 && me.cycleVnd === 500000, `thanh KM: vòng 3, 110.000đ trong vòng (${JSON.stringify([me.round, me.totalVnd, me.cumulativeVnd])})`);
ok(me.tiers[0].claimed && !me.tiers[1].claimed, 'vòng 3: mốc 100k đã cộng, 500k chưa');
ok(me.recent[0].round === 3 && me.recent[0].vnd === 100000 && me.recent[0].bonus === 10000, 'recent: lần cộng mới nhất là 100k vòng 3');
let bad = ''; try { await db.query(`select public.fco_topup_tier_claim(100000)`); } catch (e) { bad = e.message; }
ok(bad.includes('FCO_MILESTONE_CLAIMED'), 'bấm Nhận lại mốc đã cộng bị chặn');
// Dòng "đợt 0" (KM theo đơn cũ) chỉ chặn vòng 1.
await db.query(`insert into public.fco_topup_tier_claims(user_id, event_id, round, min_vnd, bonus_fc) values ($1, 0, 0, 100000, 10000)`, [V]);
await db.query(`select public.fco_apply_fc($1, 100000, 'admin', '{}')`, [V]);
ok(await km(V) === 60000, `mốc 100k đã nhận theo đơn cũ trong đợt: vòng 1 chỉ cộng mốc 500k (${await km(V)})`);
await db.query(`select public.fco_apply_fc($1, 20000, 'admin', '{}')`, [V]);
ok(await km(V) === 70000, `vòng 1 mốc 500k + vòng 2 mốc 100k vẫn cộng (${await km(V)})`);
// Nạp tròn hết vòng (đúng 500k): thanh vẫn hiện vòng 1 đủ mốc tới khi nạp thêm.
const X = '00000000-0000-0000-0000-0000000000d4';
await db.query(`insert into auth.users(id, email) values ($1, 'fcroundx@gmail.com')`, [X]);
await db.query(`select public.fco_wallet_lock($1)`, [X]);
await db.query(`select public.fco_apply_fc($1, 100000, 'admin', '{}')`, [X]);
await as(X);
const x = await one(`select public.fco_topup_tiers_me()`);
ok(x.round === 1 && x.totalVnd === 500000 && x.tiers.every(t => t.claimed), `nạp tròn 500k: vẫn hiện vòng 1 đủ mốc (${JSON.stringify([x.round, x.totalVnd])})`);
const priv = await one(`select has_function_privilege('authenticated', 'public.fco_topup_fc_grant(uuid, public.fco_topup_events, integer, bigint, bigint, boolean)', 'execute')`);
ok(!priv, 'người chơi không tự gọi hàm cộng KM');
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
