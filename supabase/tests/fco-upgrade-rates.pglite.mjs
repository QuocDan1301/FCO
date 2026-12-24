// Tỷ lệ đập thẻ +14 trở lên admin chỉnh (202612220005_fco_upgrade_rates.sql). Chạy: node fco-upgrade-rates.pglite.mjs <thư mục dự án>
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
const NAME = '202612220005_fco_upgrade_rates.sql';
ok(!errs.some(e => e.startsWith(NAME)), 'migration chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
await db.exec(readFileSync(`${dir}/${NAME}`, 'utf8')); // chạy lại được
const ADMIN = '00000000-0000-0000-0000-00000000000a', U = '00000000-0000-0000-0000-00000000000b';
await db.query(`insert into auth.users(id, email) values ($1, 'adminrate01@gmail.com'), ($2, 'playerrate01@gmail.com')`, [ADMIN, U]);
await db.query(`insert into public.fco_admins(user_id) values ($1) on conflict do nothing`, [ADMIN]);
await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [U]);
// Luật như src/game.ts; một cầu thủ thử OVR tăng dần theo cấp.
const rules = { maxLevel: 16, chances: [0, 100, 90, 70, 60, 30, 20, 10, 7, 6, 5, 4, 3, 2, 1.5, 1], gaugeStep: .15, gaugeBelow: [1, .7, .45, .43, .41, .2, .02],
  dropWeights: { 12: [[1, 100]], 13: [[1, 100]], 14: [[1, 100]], 15: [[1, 100]] }, protectMin: 5, restoreMin: 2 };
await db.query(`update public.fco_inventory set version = 'v1', rules = $1::jsonb where id = 1`, [JSON.stringify(rules)]);
const cols = (await db.query(`select column_name n, data_type t from information_schema.columns where table_schema='public' and table_name='fco_cat_players'`)).rows;
const dflt = { jsonb: '[]', text: 'x', integer: 1, bigint: 1, numeric: 1, boolean: false, ARRAY: '{}', smallint: 1, 'double precision': 1 };
const ov = Array.from({ length: 16 }, (_, i) => 100 + i);
const row = Object.fromEntries(cols.map(c => [c.n, dflt[c.t]])); Object.assign(row, { id: 91, name: 'P91', pos: 'ST', season: 'UC', ovrs: `{${ov}}`, prices: `{${ov.map(() => 1000)}}` });
const ks = Object.keys(row).filter(k => row[k] !== undefined);
await db.query(`insert into public.fco_cat_players(${ks}) values (${ks.map((_, i) => '$' + (i + 1))})`, ks.map(k => row[k]));
const as = async (role, id = '') => { await db.exec(`reset role; select set_config('test.uid', '${id}', false); set role ${role}`); };
const err = async f => { try { await f(); return null; } catch (e) { return e.message; } };
const rates = async v => (await db.query(`select public.fco_admin_upgrade_rates($1::jsonb) r`, [v === undefined ? null : JSON.stringify(v)])).rows[0].r;
const pub = async () => (await db.query('select public.fco_upgrade_rates() r')).rows[0].r;
const uid = i => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const hit = async level => {
  await db.exec('reset role');
  const cards = Array.from({ length: 6 }, (_, i) => ({ uid: uid(i), playerId: 91, level, received: 1 }));
  await db.query(`insert into public.fco_game_saves(user_id, data, revision) values ($1, $2::jsonb, 1) on conflict (user_id) do update set data = excluded.data`,
    [U, JSON.stringify({ version: 1, inv: 1, cards, balance: 0, unopened: {}, history: [], opened: 0, upgrades: 0 })]);
  await as('authenticated', U);
  return (await db.query(`select public.fco_inv_upgrade('v1', $1, $2, 0) r`, [uid(0), [1, 2, 3, 4, 5].map(uid)])).rows[0].r;
};
await as('authenticated', ADMIN);
let r = await rates();
ok(r.length === 3 && r.map(x => `${x.level}:${x.base}:${x.chance}`).join() === '14:2:null,15:1.5:null,16:1:null', 'đọc: +14/+15/+16 theo gốc 2/1,5/1');
ok((await hit(13)).rate === 2, 'chưa chỉnh: đập +13 → +14 rate 2');
await as('authenticated', ADMIN);
r = await rates({ 14: 100, 15: 0, 16: 2.55 });
ok(r.map(x => x.chance).join() === '100,0,2.55', 'đặt 100 / 0 / 2,55');
let win = 0, lose = 0;
for (let i = 0; i < 8; i++) { const a = await hit(13), b = await hit(14); if (a.success && a.rate === 100 && a.card.level === 14) win++; if (!b.success && b.rate === 0) lose++; }
ok(win === 8, 'đập +13 → +14 với 100%: thành công 8/8'); ok(lose === 8, 'đập +14 → +15 với 0%: thất bại 8/8');
ok((await hit(15)).rate === 2.55, 'đập +15 → +16 rate 2,55');
ok((await hit(12)).rate === 3, 'đập +12 → +13 không đổi (3)');
ok(JSON.stringify(await pub()) === '{"14":100,"15":0,"16":2.55}', 'người chơi đọc đúng tỷ lệ đang áp dụng');
ok((await err(() => rates({ 14: 50 })))?.includes('FCO_ADMIN_ONLY'), 'người chơi không đặt được');
ok(!!await err(() => db.query('select * from public.fco_upgrade_rates')) && !!await err(() => db.query(`select public.fco_inv_check('v1')`)), 'người chơi không chạm bảng / fco_inv_check');
await as('anon'); ok(!!await err(pub) && !!await err(() => rates()), 'khách không gọi được');
await as('authenticated', ADMIN);
for (const bad of [{ 13: 50 }, { 17: 5 }, { 14: 101 }, { 14: -1 }, { 14: 1.234 }, { 14: '5' }, { x: 1 }, [1]]) ok((await err(() => rates(bad))) === 'FCO_BAD_UPGRADE_RATE', 'từ chối ' + JSON.stringify(bad));
ok((await err(() => rates({ 14: 9, 99: 1 }))) === 'FCO_BAD_UPGRADE_RATE' && (await rates())[0].chance === 100, 'một cấp sai thì không cấp nào đổi');
// Đồng bộ dữ liệu ghi lại rules: tỷ lệ đã chỉnh vẫn giữ.
await db.exec('reset role'); await db.query(`update public.fco_inventory set version = 'v1', rules = $1::jsonb where id = 1`, [JSON.stringify(rules)]);
ok((await hit(15)).rate === 2.55, 'đồng bộ lại dữ liệu không mất tỷ lệ đã chỉnh');
await as('authenticated', ADMIN);
r = await rates({ 14: null, 15: null, 16: null });
ok(r.every(x => x.chance === null && x.at === null) && (await hit(13)).rate === 2, 'về tỷ lệ gốc');
// Hệ số riêng tới ×100 (202612220006_fco_upgrade_boost_100.sql).
const M6 = '202612220006_fco_upgrade_boost_100.sql';
await db.exec('reset role'); await db.exec(readFileSync(`${dir}/${M6}`, 'utf8'));
ok(!errs.some(e => e.startsWith(M6)), 'migration 0006 chạy được, chạy lại được');
const boost = async f => (await db.query('select public.fco_admin_upgrade_boost($1, $2) r', [U, f])).rows[0].r;
await as('authenticated', ADMIN);
ok((await boost(100)).factor === 100, 'đặt được ×100');
let top = 0; for (let i = 0; i < 20; i++) { const x = await hit(15); if (x.success && x.card.level === 16 && x.rate === 1) top++; }
ok(top === 20, '×100: +15 → +16 thành công 20/20, rate hiện ra vẫn 1');
ok(!!await err(() => boost(50)), 'người chơi không đặt được hệ số');
await as('authenticated', ADMIN); ok((await err(() => boost(101))) === 'FCO_BAD_AMOUNT', 'từ chối ×101'); await boost(1);
console.log(fails ? `FAIL ${fails}` : 'TẤT CẢ ĐẠT'); process.exitCode = fails ? 1 : 0;
