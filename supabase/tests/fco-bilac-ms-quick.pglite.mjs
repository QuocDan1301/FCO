// Bi Lắc: chọn nhanh quà mốc (202612120002_fco_bilac_ms_quick.sql). Chạy: node fco-bilac-ms-quick.pglite.mjs <thư mục dự án>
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
const MIG = '202612120002';
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  // Chặn "chưa đồng bộ gói" của 202612110004 / 0006: CSDL thử không có danh mục gói.
  if (f.startsWith('202612110004') || f.startsWith('202612110006')) text = text.replace(/do \$\$\ndeclare missing text;[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of files.filter(f => f < MIG)) await run(f);
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith('202612110004')), 'bộ quà mốc 202612110004 đã nạp ' + errs.filter(e => e.startsWith('202612110004')).join(' | '));
const before = errs.length;
await run(files.find(f => f.startsWith(MIG)));
await run(files.find(f => f.startsWith(MIG)));
ok(errs.length === before, `Migration ${MIG} chạy được (2 lần) ` + errs.slice(before).join(' | '));
const U = '00000000-0000-0000-0000-0000000000c1';
await db.query(`insert into auth.users(id, email) values ($1, 'bilacmsquick@gmail.com')`, [U]);
await db.query(`select public.fco_wallet_lock($1::uuid)`, [U]);
await db.query(`insert into public.fco_verified_accounts(user_id) values ($1::uuid)`, [U]);
async function as(sql) {
  await db.exec(`reset role; select set_config('test.uid', '${U}', false); set role authenticated;`);
  try { return Object.values((await db.query(sql)).rows[0])[0]; } finally { await db.exec('reset role'); }
}
async function err(sql) { try { await as(sql); return 'OK'; } catch (e) { return e.message; } }
const setPoints = p => db.query(`update public.fco_wallets set bilac_points = $2, bilac_claimed = '{}' where user_id = $1`, [U, p]);
const claimed = async () => (await db.query(`select bilac_claimed c from public.fco_wallets where user_id = $1`, [U])).rows[0].c ?? [];
const ms = (await db.query(`select idx, points, once, coalesce(jsonb_array_length(options), 1) n, options from public.fco_bilac_milestones order by idx`)).rows;
const at = p => ms.find(m => m.points === p);
const m10 = at(10), m70 = at(70), m1 = ms.find(m => m.once), m1250 = at(1250);
ok(m10 && m10.n === 1 && m70 && m70.n === 3 && m1 && m1250 && m1250.n === 4, `mốc dùng để thử: 10 điểm (1 quà), 70 điểm (3 quà), mốc nhận 1 lần (${m1?.points}), 1.250 (4 quà)`);
await setPoints(2600);
// Mốc 1 phần quà: 3 lượt (1 + (2600 − 10) / 1250) nhận một lần, quà gộp.
let r = await as(`select public.fco_bilac_claim_many(${m10.idx}, array[0,0,0])`);
const o10 = m10.options[0], pk10 = o10.find(x => x.pack), bp10 = o10.find(x => x.bp);
ok(r.count === 3 && r.rewards.some(x => x.pack === pk10.pack && Number(x.count) === 3) && r.rewards.some(x => Number(x.bp) === bp10.bp * 3),
  `mốc 10 điểm nhận nhanh 3 lượt: ${JSON.stringify(r.rewards)}`);
ok((await claimed())[m10.idx] === 3, 'ví ghi đã nhận 3 lượt ở mốc 10');
ok((await err(`select public.fco_bilac_claim_many(${m10.idx}, array[0])`)).includes('FCO_MILESTONE_CLAIMED'), 'hết lượt thì báo đã nhận');
ok((await err(`select public.fco_bilac_claim(${m10.idx}, null)`)).includes('FCO_MILESTONE_CLAIMED'), 'nhận từng lượt cũng thấy đã hết (dùng chung bộ đếm)');
// Mốc 3 phần quà: 2 lượt quà 3 + 1 lượt quà 1.
r = await as(`select public.fco_bilac_claim_many(${m70.idx}, array[0,2,2])`);
const want = {}; for (const [o, c] of [[0, 1], [2, 2]]) for (const x of m70.options[o]) if (x.pack) want[x.pack] = (want[x.pack] ?? 0) + (x.count ?? 1) * c;
const got = Object.fromEntries(r.rewards.filter(x => x.pack).map(x => [x.pack, Number(x.count)]));
const bpWant = [0, 2, 2].reduce((s, o) => s + m70.options[o].filter(x => x.bp).reduce((a, x) => a + x.bp, 0), 0);
ok(JSON.stringify(got) === JSON.stringify(Object.fromEntries(Object.entries(want).sort())) || Object.entries(want).every(([k, v]) => got[k] === v) && Object.keys(got).length === Object.keys(want).length,
  `mốc 70 (quà 1 × 1, quà 3 × 2): gói ${JSON.stringify(got)}`);
ok(r.rewards.filter(x => x.bp).reduce((a, x) => a + Number(x.bp), 0) === bpWant, `BP cộng dồn đúng ${bpWant}`);
// Lô vượt số lượt còn: không nhận lượt nào.
await setPoints(2600);
ok((await err(`select public.fco_bilac_claim_many(${m70.idx}, array[0,1,2,0])`)).includes('FCO_MILESTONE_CLAIMED'), 'đặt 4 lượt khi chỉ còn 3 → báo lỗi');
ok(((await claimed())[m70.idx] ?? 0) === 0, 'lô lỗi không trừ lượt nào');
ok((await err(`select public.fco_bilac_claim_many(${m70.idx}, array[0,3])`)).includes('FCO_MILESTONE_CHOICE'), 'phần quà không tồn tại → báo lỗi');
ok((await err(`select public.fco_bilac_claim_many(${m70.idx}, '{}'::integer[])`)).includes('FCO_MILESTONE_CHOICE'), 'lô rỗng → báo lỗi');
ok((await err(`select public.fco_bilac_claim_many(${m10.idx}, array_fill(0, array[101]))`)).includes('FCO_MILESTONE_CHOICE'), 'quá 100 lượt một lần → báo lỗi');
ok((await err(`select public.fco_bilac_claim_many(${m1.idx}, array[0,0])`)).includes('FCO_MILESTONE_CLAIMED'), 'mốc nhận 1 lần: 2 lượt → báo lỗi');
r = await as(`select public.fco_bilac_claim_many(${m1.idx}, array[0])`);
ok(r.count === 1, 'mốc nhận 1 lần: 1 lượt nhận được');
await db.query(`update public.fco_wallets set bilac_points = 5 where user_id = $1`, [U]);
ok((await err(`select public.fco_bilac_claim_many(${m70.idx}, array[0])`)).includes('FCO_MILESTONE_LOCKED'), 'chưa đủ điểm → khoá');
// Máy chủ giữ kho: quà gộp vào kho, mốc 1.250 trừ đúng số lượt (cũng là lượt đổi Shop).
await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"version":"1","cards":[],"inv":"1","balance":0,"unopened":{}}')`, [U]);
await setPoints(1250 * 6);
r = await as(`select public.fco_bilac_claim_many(${m1250.idx}, array[1,1,3,3,3])`);
const save = (await db.query(`select data from public.fco_game_saves where user_id = $1`, [U])).rows[0].data;
const p1 = m1250.options[1].find(x => x.pack).pack, p3 = m1250.options[3].find(x => x.pack).pack;
ok(r.save && Number(save.unopened[p1]) === 2 && Number(save.unopened[p3]) === 3, `kho máy chủ có ${p1} × ${save.unopened[p1]}, ${p3} × ${save.unopened[p3]}`);
ok(Number(save.balance) === r.rewards.filter(x => x.bp).reduce((a, x) => a + Number(x.bp), 0) && Number(save.balance) > 0, `BP vào kho: ${save.balance}`);
ok(save.history?.[0]?.title?.includes('nhận nhanh 5 lượt'), 'lịch sử kho 1 dòng: ' + save.history?.[0]?.title + ' · ' + save.history?.[0]?.detail);
ok((await claimed())[m1250.idx] === 5, 'mốc 1.250 còn 1 lượt (6 − 5)');
ok((await err(`select public.fco_bilac_claim_many(${m1250.idx}, array[0,0])`)).includes('FCO_MILESTONE_CLAIMED'), 'mốc 1.250: đặt 2 khi còn 1 → báo lỗi');
console.log(fails ? `CÓ ${fails} LỖI` : 'ALL PASS');
process.exit(fails ? 1 : 0);