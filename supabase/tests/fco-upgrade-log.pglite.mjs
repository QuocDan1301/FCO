// Nhật ký đập thẻ (202612240001_fco_upgrade_log.sql): mỗi lượt đập ghi một dòng vào fco_upgrade_log (mã thẻ, cấp trước → sau, kết quả, bảo vệ,
// BP, phôi). Chạy: node fco-upgrade-log.pglite.mjs <thư mục dự án>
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
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const NAME = '202612240001_fco_upgrade_log.sql', SQL = readFileSync(`${dir}/${NAME}`, 'utf8');
ok(!errs.some(e => e.startsWith(NAME)), 'migration nhật ký đập thẻ chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
await db.exec(SQL); // chạy lại được
const U = '00000000-0000-0000-0000-00000000000b', U2 = '00000000-0000-0000-0000-00000000000c';
await db.query(`insert into auth.users(id, email) values ($1, 'playerlog01@gmail.com'), ($2, 'playerlog02@gmail.com')`, [U, U2]);
await db.query(`insert into public.fco_verified_accounts(user_id) values ($1), ($2) on conflict do nothing`, [U, U2]);
const rules = { maxLevel: 16, chances: [0, 100, 90, 70, 60, 30, 20, 10, 7, 6, 5, 4, 3, 2, 1.5, 1], gaugeStep: .15, gaugeBelow: [1, .7, .45, .43, .41, .2, .02],
  dropWeights: { 12: [[1, 100]], 13: [[1, 100]], 14: [[1, 100]], 15: [[1, 100]] }, protectMin: 5, restoreMin: 2 };
await db.query(`update public.fco_inventory set version = 'v1', rules = $1::jsonb where id = 1`, [JSON.stringify(rules)]);
const cols = (await db.query(`select column_name n, data_type t from information_schema.columns where table_schema='public' and table_name='fco_cat_players'`)).rows;
const dflt = { jsonb: '[]', text: 'x', integer: 1, bigint: 1, numeric: 1, boolean: false, ARRAY: '{}', smallint: 1, 'double precision': 1 };
const ov = Array.from({ length: 16 }, (_, i) => 100 + i);
const row = Object.fromEntries(cols.map(c => [c.n, dflt[c.t]])); Object.assign(row, { id: 91, name: 'P91', pos: 'ST', season: 'UC', ovrs: `{${ov}}`, prices: `{${ov.map(() => 1000)}}` });
const ks = Object.keys(row).filter(k => row[k] !== undefined);
for (const id of [91, 92]) await db.query(`insert into public.fco_cat_players(${ks}) values (${ks.map((_, i) => '$' + (i + 1))})`, ks.map(k => k === 'id' ? id : k === 'name' ? 'P' + id : row[k]));
const as = async (role, id = '') => { await db.exec(`reset role; select set_config('test.uid', '${id}', false); set role ${role}`); };
const err = async f => { try { await f(); return null; } catch (e) { return e.message; } };
const uid = i => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const one = async (sql, args) => { await db.exec('reset role'); return (await db.query(sql, args)).rows[0]; };
// Thẻ chính 91 ở cấp level + 5 phôi: `clones` phôi là cầu thủ 91 (cấp cloneLevel), còn lại là cầu thủ 92 cùng cấp thẻ chính.
const hit = async ({ level = 1, clones = 3, cloneLevel = level, protect = 0, balance = 0, user = U } = {}) => {
  await db.exec('reset role');
  const cards = Array.from({ length: 6 }, (_, i) => ({ uid: uid(i), playerId: i === 0 || i <= clones ? 91 : 92, level: i > 0 && i <= clones ? cloneLevel : level, received: 1 }));
  await db.query(`insert into public.fco_game_saves(user_id, data, revision) values ($1, $2::jsonb, 1) on conflict (user_id) do update set data = excluded.data`,
    [user, JSON.stringify({ version: 1, inv: 1, cards, balance, unopened: {}, history: [], opened: 0, upgrades: 0 })]);
  await as('authenticated', user);
  return (await db.query(`select public.fco_inv_upgrade('v1', $1, $2, $3) r`, [uid(0), [1, 2, 3, 4, 5].map(uid), protect])).rows[0].r;
};
const last = async () => one(`select * from public.fco_upgrade_log order by id desc limit 1`);
const count = async () => +(await one(`select count(*) n from public.fco_upgrade_log`)).n;
const fnDef = async () => (await one(`select pg_get_functiondef(coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'), to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)'))) d`)).d;
let def = await fnDef();
ok(def.split('fco_upgrade_log_add').length === 2 && def.includes('202612240001'), 'thân hàm đập gọi fco_upgrade_log_add đúng một lần (chạy migration hai lần)');
ok(/fco_upgrade_log_add\([^\n]*\n[ \t]*transition\s*:=/.test(def), 'dòng ghi nhật ký nằm ngay trước "transition :="');

// 1. Đập thành công +1 → +2 (hoặc +3 khi nhảy bậc): một dòng nhật ký đủ thông tin.
let r = await hit({ level: 1, clones: 3, cloneLevel: 1 });
let l = await last();
ok(r.success && await count() === 1, 'một lượt đập → một dòng nhật ký');
ok(l.user_id === U && l.player_id === 91 && l.from_level === 1 && l.to_level === r.card.level && l.success === true && !l.shielded && !l.restored
  && l.drop_to === null && l.protect === 0 && +l.cost === 0, `dòng thành công: 91 +1 → +${l.to_level}`);
ok(JSON.stringify(l.materials) === JSON.stringify([[91, 1], [91, 1], [91, 1], [92, 1], [92, 1]]), 'phôi ghi đúng thứ tự [mã thẻ, cấp]: ' + JSON.stringify(l.materials));
ok(Date.now() - new Date(l.at).getTime() < 60000, 'có thời điểm đập');
// Phôi cùng cầu thủ ở cấp khác vẫn ghi đúng cấp của phôi.
await hit({ level: 3, clones: 1, cloneLevel: 1 }); l = await last();
ok(l.from_level === 3 && JSON.stringify(l.materials) === JSON.stringify([[91, 1], [92, 3], [92, 3], [92, 3], [92, 3]]), 'phôi khác cấp ghi đúng cấp: ' + JSON.stringify(l.materials));

// 2. Thất bại rơi cấp: thẻ +13 (tỉ lệ thấp), không bảo vệ.
let fail = null;
for (let i = 0; i < 40 && !fail; i++) { const x = await hit({ level: 13, clones: 0 }); if (!x.success) fail = x; }
l = await last();
ok(fail && l.success === false && l.from_level === 13 && l.drop_to === 1 && l.to_level === fail.card.level && !l.shielded && l.protect === 0,
  `dòng thất bại: +13 rơi về +${l.drop_to}, cấp sau cùng +${l.to_level}${l.restored ? ' (khôi phục)' : ''}`);
ok(l.restored === (l.to_level !== l.drop_to), 'cột restored đúng với cấp sau cùng');

// 3. Thất bại có Bảo vệ 100%: giữ nguyên cấp, ghi % bảo vệ và BP đã trừ.
let kept = null; const before = await count(); let tries = 0;
for (let i = 0; i < 9 && !kept; i++) { tries++; const x = await hit({ level: 13, clones: 0, protect: 100, balance: 5000 }); if (!x.success) kept = x; }
l = await last();
ok(kept && l.success === false && l.shielded === true && l.to_level === 13 && l.from_level === 13 && l.protect === 100 && +l.cost > 0 && l.drop_to === 1 && !l.restored,
  `dòng bảo vệ: giữ +13, bảo vệ ${l.protect}%, trừ ${l.cost} BP`);
ok(await count() === before + tries, 'mỗi lượt đập có bảo vệ cũng đúng một dòng');
const bal = (await one(`select data->>'balance' b, data->'history'->0->>'type' t from public.fco_game_saves where user_id = $1`, [U]));
ok(+bal.b === 5000 - +l.cost && bal.t === 'upgrade', 'BP trừ khớp cột cost; lịch sử trong dữ liệu lưu vẫn ghi như cũ');

// 4. Lượt đập bị từ chối (lỗi) không để lại dòng nào.
const n0 = await count();
await db.exec('reset role'); await as('authenticated', U);
const bad = await err(() => db.query(`select public.fco_inv_upgrade('v1', $1, $2, 0)`, [uid(0), [uid(0)]]));
ok(!!bad && await count() === n0, 'đập sai phôi báo lỗi, không ghi nhật ký: ' + (bad ?? '').slice(0, 40));

// 5. Tài khoản khác ghi riêng; tra theo mã thẻ / theo người.
await hit({ level: 1, user: U2 });
ok(+(await one(`select count(*) n from public.fco_upgrade_log where user_id = $1`, [U2])).n === 1, 'tài khoản thứ hai có dòng riêng');
ok(+(await one(`select count(*) n from public.fco_upgrade_log where player_id = 91`)).n === await count(), 'tra theo mã thẻ ra đủ mọi lượt');

// 6. Người chơi không đọc / ghi / gọi được.
await as('authenticated', U);
ok(!!await err(() => db.query('select * from public.fco_upgrade_log')), 'người chơi không đọc được bảng nhật ký');
ok(!!await err(() => db.query(`insert into public.fco_upgrade_log(user_id, player_id, from_level, to_level, success) values ('${U}', 91, 1, 13, true)`)), 'người chơi không tự ghi được nhật ký');
ok(!!await err(() => db.query(`select public.fco_upgrade_log_add('${U}', 91, 1, 13, true, false, null, null, 0, 0, '{}'::jsonb, array['x'])`)), 'người chơi không gọi được fco_upgrade_log_add');
await as('anon');
ok(!!await err(() => db.query('select * from public.fco_upgrade_log')), 'khách không đọc được bảng nhật ký');
const keys = Object.keys(await hit({ level: 1 })).sort().join();
ok(!/log/i.test(keys), 'kết quả đập không có trường mới: ' + keys);

// 7. Nhật ký hỏng (bảng bị đổi tên) → lượt đập vẫn chạy bình thường.
await db.exec('reset role; alter table public.fco_upgrade_log rename to fco_upgrade_log_x');
const still = await hit({ level: 1 });
ok(still.success === true && still.card.level >= 2, 'bảng nhật ký hỏng: lượt đập vẫn thành công');
await db.exec('reset role; alter table public.fco_upgrade_log_x rename to fco_upgrade_log');

// 8. Chạy lại lần ba: vẫn một lời gọi.
await db.exec('reset role'); await db.exec(SQL);
def = await fnDef();
ok(def.split('fco_upgrade_log_add').length === 2, 'chạy lại lần ba: vẫn một lời gọi');
// Máy chủ chưa có hàm bọc (chỉ có fco_inv_upgrade): gỡ dòng nhật ký, đổi core thành fco_inv_upgrade rồi chạy lại.
const plain = def.replace(/[ \t]*perform public\.fco_upgrade_log_add\([^\n]*\n/, '');
ok(!plain.includes('fco_upgrade_log_add'), 'dựng lại được thân hàm trước khi có nhật ký');
await db.exec(plain); await db.exec(SQL);
def = await fnDef();
ok(def.split('fco_upgrade_log_add').length === 2 && def.includes('202612240001'), 'thân hàm chưa vá → vá lại được');
const c1 = await count(); await hit({ level: 1 });
ok(await count() === c1 + 1, 'sau khi vá lại: lượt đập ghi nhật ký');
// Thân hàm lạ → báo lỗi, không đổi gì.
await db.exec('reset role');
await db.exec(`create or replace function public.fco_inv_upgrade_core(p_catalog text, p_target text, p_materials text[], p_protect integer default 0) returns jsonb language sql as $f$ select '{}'::jsonb $f$`);
const e = await err(() => db.exec(SQL));
try { await db.exec('rollback'); } catch {}
ok(/khác bản mong đợi/.test(e ?? ''), 'thân hàm lạ → migration báo lỗi: ' + (e ?? '').slice(0, 80));
console.log(fails ? `FAIL ${fails}` : 'TẤT CẢ ĐẠT'); process.exitCode = fails ? 1 : 0;
