// Reset mốc KM FC riêng từng người (202612200001_fco_topup_fc_user_reset.sql). Chạy: node supabase/tests/fco-topup-fc-user-reset.pglite.mjs <thư mục dự án>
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
const MIG = '202612200001';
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
const U = '00000000-0000-0000-0000-0000000000e1', V = '00000000-0000-0000-0000-0000000000e2';
await db.query(`insert into auth.users(id, email) values ($1, 'fcresetu@gmail.com'), ($2, 'fcresetv@gmail.com')`, [U, V]);
for (const x of [U, V]) await db.query(`select public.fco_wallet_lock($1)`, [x]);
for (const x of [U, V]) await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [x]);
await db.exec(`delete from public.fco_topup_tiers; insert into public.fco_topup_tiers(min_vnd, bonus_fc) values (100000, 10000), (500000, 60000);
  delete from public.fco_topup_gift_tiers;
  delete from public.fco_topup_rates; insert into public.fco_topup_rates(vnd_per_1000, effective_from) values (5000, '2020-01-01');
  delete from public.fco_topup_events;
  insert into public.fco_topup_events(title, starts_at, ends_at) values ('Đợt FC', now() - interval '1 hour', now() + interval '2 days');`);
const km = async u => Number(await one(`select coalesce(sum(delta), 0) from public.fco_fc_ledger where user_id = $1 and reason = 'topup_bonus'`, [u]));
const me = async u => { await as(u); return one(`select public.fco_topup_tiers_me()`); };
const tick = () => new Promise(r => setTimeout(r, 15));
// Trước bản này: U nạp 600k → vòng 1 đủ + 100k vòng 2.
await db.query(`select public.fco_apply_fc($1, 120000, 'admin', '{}')`, [U]);
ok(await km(U) === 80000, `trước reset: 600k → ${await km(U)}`);
await run(files.find(f => f.startsWith(MIG)));
ok(!errs.some(e => e.startsWith(MIG)), `Migration ${MIG} chạy được ` + errs.filter(e => e.startsWith(MIG)).join(' | '));
await run(files.find(f => f.startsWith(MIG)));
ok(!errs.some(e => e.startsWith(MIG)), 'chạy lại file được');
ok(await km(U) === 80000, 'chạy file không cộng thêm');
let m = await me(U);
ok(m.round === 2 && m.totalVnd === 100000 && m.cumulativeVnd === 600000, `chưa reset: thanh như cũ (${JSON.stringify([m.round, m.totalVnd, m.cumulativeVnd])})`);
// Reset U.
await tick();
const r1 = await one(`select public.fco_topup_fc_reset_user($1)`, [U]);
ok(r1.vnd === 0 && !r1.undo, `reset: tổng về 0 (${JSON.stringify(r1)})`);
m = await me(U);
ok(m.round === 1 && m.totalVnd === 0 && m.cumulativeVnd === 0 && m.tiers.every(t => !t.claimed) && m.recent.length === 0, `sau reset: vòng 1, 0đ, chưa mốc nào (${JSON.stringify([m.round, m.totalVnd, m.tiers.map(t => t.claimed)])})`);
ok(await km(U) === 80000, 'reset không thu hồi KM đã cộng');
await tick();
await db.query(`select public.fco_apply_fc($1, 20000, 'admin', '{}')`, [U]);
ok(await km(U) === 90000, `nạp 100k sau reset: cộng lại mốc 100k (+10.000 → ${await km(U)})`);
m = await me(U);
ok(m.round === 1 && m.totalVnd === 100000 && m.tiers[0].claimed && !m.tiers[1].claimed && m.recent.length === 1 && m.recent[0].round === 1, `thanh sau reset: 100k vòng 1 (${JSON.stringify([m.round, m.totalVnd, m.recent])})`);
await db.query(`select public.fco_apply_fc($1, 80000, 'admin', '{}')`, [U]);
ok(await km(U) === 150000, `tới 500k sau reset: cộng mốc 500k (+60.000 → ${await km(U)})`);
await as(U);
let bad = ''; try { await db.query(`select public.fco_topup_tier_claim(500000)`); } catch (e) { bad = e.message; }
ok(bad.includes('FCO_MILESTONE_CLAIMED'), 'bấm Nhận lại mốc vừa tự cộng bị chặn');
// Người khác không bị ảnh hưởng.
await db.query(`select public.fco_apply_fc($1, 20000, 'admin', '{}')`, [V]);
ok(await km(V) === 10000, `V không reset: 100k → +10.000 (${await km(V)})`);
// Tổng nạp chung (quà mốc / hạng) vẫn tính đủ.
const tot = Number(await one(`select public.fco_topup_event_vnd($1, e) from public.fco_topup_events e limit 1`, [U]));
ok(tot === 1100000, `fco_topup_event_vnd (quà mốc) không đổi: ${tot}`);
// Reset lần 2 rồi hoàn tác.
await tick();
await one(`select public.fco_topup_fc_reset_user($1)`, [U]);
m = await me(U);
ok(m.totalVnd === 0 && m.tiers.every(t => !t.claimed), 'reset lần 2: về 0');
const u1 = await one(`select public.fco_topup_fc_reset_user($1, true)`, [U]);
m = await me(U);
ok(u1.undo && u1.awarded === 0 && m.round === 1 && m.totalVnd === 500000 && m.cumulativeVnd === 500000 && m.tiers.every(t => t.claimed), `hoàn tác: về tiến độ sau reset lần 1 (500k, vòng 1 đủ mốc) (${JSON.stringify([m.round, m.totalVnd, m.cumulativeVnd])})`);
ok(await km(U) === 150000, 'hoàn tác không cộng thêm');
await one(`select public.fco_topup_fc_reset_user($1, true)`, [U]);
m = await me(U);
ok(m.cumulativeVnd === 1100000, `hoàn tác lần nữa: bỏ hẳn reset, tính từ đầu sự kiện (${m.cumulativeVnd})`);
bad = ''; try { await one(`select public.fco_topup_fc_reset_user($1, true)`, [U]); } catch (e) { bad = e.message; }
ok(bad.includes('FCO_TOPUP_NO_RESET'), 'chưa reset thì không hoàn tác được');
// Quyền: người chơi không tự reset / tự cộng.
ok(!(await one(`select has_function_privilege('authenticated', 'public.fco_topup_fc_reset_user(uuid, boolean, uuid)', 'execute')`)), 'người chơi không gọi được hàm reset lõi');
ok(!(await one(`select has_function_privilege('anon', 'public.fco_admin_topup_fc_reset(uuid, boolean)', 'execute')`)), 'khách không gọi được hàm reset admin');
await as(V);
bad = ''; try { await db.query(`select public.fco_admin_topup_fc_reset($1)`, [U]); } catch (e) { bad = e.message; }
ok(bad !== '', `người chơi thường gọi hàm admin bị chặn (${bad.slice(0, 60)})`);
// Hết sự kiện.
await db.exec(`update public.fco_topup_events set ends_at = now() - interval '1 second', starts_at = now() - interval '2 hours'`);
bad = ''; try { await one(`select public.fco_topup_fc_reset_user($1)`, [U]); } catch (e) { bad = e.message; }
ok(bad.includes('FCO_TOPUP_NO_EVENT'), 'không có sự kiện KM FC đang chạy thì báo lỗi');
if (errs.length) console.log('Lỗi migration khác (tham khảo):', errs.filter(e => !e.startsWith(MIG)).length);
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
