// Thẻ cơ hội trúng Giải đặc biệt / Giải mini (202612250001) trên PGlite, áp mọi migration.
// Chạy: node fco-tcdc-chance-jackpot.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < '202612250001').sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
console.log('migrations áp xong, migration khác lỗi (bỏ qua):', errs.length);
const bad = errs.filter(x => /tcdc|session_pages/.test(x) && !x.startsWith('202612240028')); // 0028 cần Đồng bộ gói tdt-* trước
assert.deepEqual(bad, []);

const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const U = { A: '00000000-0000-0000-0000-0000000000f1', B: '00000000-0000-0000-0000-0000000000f2', C: '00000000-0000-0000-0000-0000000000f3' };
for (const [k, id] of Object.entries(U)) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, `tcdctest${k.toLowerCase()}@gmail.com`]);
  await db.query(`insert into public.fco_wallets(user_id) values ($1) on conflict do nothing`, [id]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [id]);
  await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"version":"1","cards":[],"balance":0,"unopened":{},"inv":"1"}') on conflict (user_id) do nothing`, [id]);
  await db.query(`select public.fco_apply_fc($1, 100000, 'admin')`, [id]);
}
const as = k => db.query(`select set_config('test.uid', $1, false)`, [U[k]]);
const rpc = async (k, sql, params = []) => { await as(k); return one(sql, params); };
const fails = async (k, sql, code, params = []) => { await as(k); await assert.rejects(db.query(sql, params), e => e.message.includes(code), `phải lỗi ${code}: ${sql}`); };
const fc = async k => Number(await one('select fc from public.fco_wallets where user_id = $1', [U[k]]));
const st = async k => (await rpc(k, 'select public.fco_tcdc_state()')).state;
const bal = async k => Number(await one(`select (data->>'balance')::bigint from public.fco_game_saves where user_id = $1`, [U[k]]));


const FIX = readFileSync(`${dir}/202612250001_fco_tcdc_chance_jackpot.sql`, 'utf8').split('\ncommit;\n');
const pot = async v => v === undefined ? Number(await one('select pot from public.fco_jackpot where id = 1')) : db.query('update public.fco_jackpot set pot = $1 where id = 1', [v]);
const force = (sp, mini) => db.query(`update public.t_rules set r = jsonb_set(jsonb_set(r, '{jackpot,special}', $1::jsonb), '{jackpot,mini}', $2::jsonb) where true`, [String(sp), String(mini)]);
const ready = k => db.query(`update public.fco_tcdc_players set card_chance = 5, jp_at = null, mini_at = null, mini_prev = null, pending = null where user_id = $1`, [U[k]]);
const jps = plays => plays.filter(p => p.jackpot);
const paid = r => fcOf(r.plays) + [...r.stages, ...r.auto].flatMap(x => x.rewards).reduce((a, x) => a + (x.fc ?? 0), 0);
const fcOf = plays => plays.reduce((a, p) => a + (p.reward.fc ?? 0), 0);
await db.exec(`create table t_rules as select public.fco_tcdc_rules() r; create or replace function public.fco_tcdc_rules() returns jsonb language sql stable set search_path = '' as $$ select r from public.t_rules $$;
  create or replace function public.fco_jackpot_tick() returns public.fco_jackpot language sql as $$ select null::public.fco_jackpot $$;`);
for (const k of ['A', 'B', 'C']) await rpc(k, 'select public.fco_tcdc_play(1)');

// 0. Dựng lại lỗi trên bản cũ: bảng ghi 0 FC; B trả thiếu vì quỹ bị ăn trong lúc chọn; A, C để dở rồi mới vá.
await force(1, 0);
for (const k of ['A', 'B']) { await ready(k); await pot(50000); const r = await rpc(k, 'select public.fco_tcdc_play(10, false, true)'); assert.equal(jps(r.pending.sets[0])[0].reward.fc, 0); }
await force(0, 1); await ready('C'); await pot(50000); await rpc('C', 'select public.fco_tcdc_play(10, false, true)');
await pot(2000); let r = await rpc('B', 'select public.fco_tcdc_choose(0)'); assert.equal(jps(r.plays)[0].reward.fc, 2000, 'bản cũ trả thiếu');

// 1. Vá: lượt đang chờ được chốt lại, chạy lại không đổi, danh sách bị thiếu có đúng B.
await pot(30000); await db.exec(FIX[0] + '\ncommit;');
const pend = async k => (await st(k)).pending;
assert.ok((await pend('A')).sets.every(s => s.length === 10 && jps(s).length === 1 && jps(s)[0].reward.fc === 30000));
assert.ok((await pend('C')).sets.every(s => s.length === 10 && jps(s)[0].reward.fc === 3000));
const old = JSON.stringify(await pend('A')); await pot(99999); await db.exec(FIX[0] + '\ncommit;'); assert.equal(JSON.stringify(await pend('A')), old);
const short = (await db.query(FIX[1])).rows; assert.equal(short.length, 1); assert.equal(Number(short[0]['đã nhận (FC)']), 2000); assert.equal(Number(short[0]['thiếu ít nhất (FC)']), 8000);
let b = await fc('A'); r = await rpc('A', 'select public.fco_tcdc_choose(1)'); assert.equal(jps(r.plays)[0].reward.fc, 30000); assert.equal(await fc('A'), b + paid(r));

// 2. Giải đặc biệt: hiện cả quỹ; quỹ tụt còn 2.000 hay tăng lên 80.000 trong lúc chọn vẫn nhận đúng số đã hiện.
for (const after of [2000, 80000]) {
  await force(1, 0); await ready('A'); await pot(50000);
  r = await rpc('A', 'select public.fco_tcdc_play(10, false, true)');
  assert.ok(r.pending.sets.every(s => jps(s).length === 1 && jps(s)[0].reward.fc === 50001 && jps(s)[0].points === 30));
  await pot(after); b = await fc('A');
  r = await rpc('A', 'select public.fco_tcdc_choose(0)');
  assert.deepEqual([jps(r.plays).length, jps(r.plays)[0].reward.fc, jps(r.plays)[0].reward.jackpot], [1, 50001, 'special']);
  assert.equal(await fc('A'), b + paid(r), 'ví cộng đúng số đã hiện'); assert.equal(await pot(), Math.max(2000, after - 50001));
}
// 3. Giải mini: 1/10 quỹ.
await force(0, 1); await ready('A'); await pot(50000);
r = await rpc('A', 'select public.fco_tcdc_play(10, false, true)'); assert.ok(r.pending.sets.every(s => jps(s).length === 1 && jps(s)[0].reward.fc === 5000));
await pot(2000); b = await fc('A'); r = await rpc('A', 'select public.fco_tcdc_choose(1)');
assert.equal(jps(r.plays)[0].reward.fc, 5000); assert.equal(await fc('A'), b + paid(r)); assert.equal(await pot(), 2000);

// 4. Lượt thường không đổi: đặc biệt cả quỹ, mini 1/10, mỗi lần bấm tối đa một giải; giới hạn ngày vẫn tính cho Thẻ cơ hội.
await force(1, 1); await ready('B'); await pot(50000);
r = await rpc('B', 'select public.fco_tcdc_play(10)'); assert.deepEqual(jps(r.plays).map(p => [p.jackpot, p.reward.fc]), [['special', 50001]]); assert.equal(await pot(), 2009);
await force(0, 1); await ready('B'); await pot(50000);
r = await rpc('B', 'select public.fco_tcdc_play(1)'); assert.deepEqual(jps(r.plays).map(p => p.reward.fc), [5000]); assert.equal(await pot(), 45001);
await force(1, 0); await ready('B'); await pot(50000);
await rpc('B', 'select public.fco_tcdc_play(10, false, true)'); await rpc('B', 'select public.fco_tcdc_choose(0)'); await pot(50000);
r = await rpc('B', 'select public.fco_tcdc_play(10)'); assert.equal(jps(r.plays).length, 0, 'đặc biệt 1 lần / ngày');

// 5. Không gọi thẳng được hai hàm nội bộ.
await db.exec('set role authenticated');
for (const q of [`select public.fco_tcdc_settle('${U.A}', '[]', false, 'x')`, `select public.fco_tcdc_roll(1, 0, null, '{}')`]) await assert.rejects(db.query(q), /permission denied/, q);
await db.exec('reset role');

// 6. File kiểm tra thiếu migration thấy cả 0019 lẫn file này.
const miss = JSON.stringify((await db.query(readFileSync(`${root}/supabase/queries/kiem-tra-thieu-migration.sql`, 'utf8'))).rows);
assert.ok(!miss.includes('202612250001') && !miss.includes('202612240019'), miss.slice(0, 600));
console.log('ALL PASS'); process.exit(0);
