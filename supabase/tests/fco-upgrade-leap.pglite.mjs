// Nhảy bậc khi đập thẻ (202612230008_fco_upgrade_leap.sql + 202612230009_fco_upgrade_leap_clone.sql): 5% trên lượt đập thành công,
// chỉ thẻ +1…+5, và trong phôi phải có ít nhất 1 thẻ cùng mã cầu thủ. Chạy: node fco-upgrade-leap.pglite.mjs <thư mục dự án>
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
const NAME = '202612230009_fco_upgrade_leap_clone.sql', FIRST = '202612230008_fco_upgrade_leap.sql';
ok(!errs.some(e => e.startsWith(NAME) || e.startsWith(FIRST)), 'hai migration nhảy bậc chạy được ' + errs.filter(e => e.startsWith(NAME) || e.startsWith(FIRST)).join(' | '));
await db.exec(readFileSync(`${dir}/${NAME}`, 'utf8')); // chạy lại được
const ADMIN = '00000000-0000-0000-0000-00000000000a', U = '00000000-0000-0000-0000-00000000000b';
await db.query(`insert into auth.users(id, email) values ($1, 'adminleap01@gmail.com'), ($2, 'playerleap01@gmail.com')`, [ADMIN, U]);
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
const uid = i => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
// Cầu thủ 92: phôi KHÁC cầu thủ (cùng OVR với 91 để năng lượng như nhau).
await db.exec('reset role');
await db.query(`insert into public.fco_cat_players(${ks}) values (${ks.map((_, i) => '$' + (i + 1))})`, ks.map(k => k === 'id' ? 92 : k === 'name' ? 'P92' : row[k]));
// Thẻ chính 91 ở cấp level + 5 phôi cùng cấp, trong đó `clones` phôi là chính cầu thủ 91 (cloneLevel: cấp của phôi cùng cầu thủ).
const hit = async (level, clones = 5, cloneLevel = level) => {
  await db.exec('reset role');
  const cards = Array.from({ length: 6 }, (_, i) => ({ uid: uid(i), playerId: i === 0 || i <= clones ? 91 : 92, level: i > 0 && i <= clones ? cloneLevel : level, received: 1 }));
  await db.query(`insert into public.fco_game_saves(user_id, data, revision) values ($1, $2::jsonb, 1) on conflict (user_id) do update set data = excluded.data`,
    [U, JSON.stringify({ version: 1, inv: 1, cards, balance: 0, unopened: {}, history: [], opened: 0, upgrades: 0 })]);
  await as('authenticated', U);
  return (await db.query(`select public.fco_inv_upgrade('v1', $1, $2, 0) r`, [uid(0), [1, 2, 3, 4, 5].map(uid)])).rows[0].r;
};
const one = async sql => (await db.query(sql)).rows[0];
const CORE = `'public.fco_inv_upgrade_core(text, text, text[], integer)'::regprocedure`;
const coreDef = async () => (await one(`select pg_get_functiondef(${CORE}) d`)).d;
await db.exec('reset role');
let def = await coreDef();
ok(def.includes('202612230009') && def.split('fco_upgrade_leap').length === 2, 'thân hàm đập (core) gọi fco_upgrade_leap đúng một lần, bản có điều kiện phôi');
ok(!(await one(`select position('fco_upgrade_leap' in pg_get_functiondef('public.fco_inv_upgrade(text, text, text[], integer)'::regprocedure)) > 0 as v`)).v, 'hàm bọc (đếm lượt bảo vệ) không bị vá');
ok((await one(`select to_regprocedure('public.fco_upgrade_leap(integer)') is null as v`)).v, 'bản một tham số của 0008 đã gỡ');
// Phân bố của hàm quyết định: có phôi cùng cầu thủ → +1…+5 khoảng 5%; không có → 0%; từ +6 không bao giờ.
for (const lv of [1, 3, 5]) {
  const n = +(await one(`select count(*) filter (where public.fco_upgrade_leap(${lv}, true) = 2) n from generate_series(1, 40000)`)).n;
  ok(n > 1700 && n < 2300, `+${lv}, có phôi cùng cầu thủ: ${n}/40000 lượt nhảy bậc (≈ 5%)`);
  const z = +(await one(`select count(*) filter (where public.fco_upgrade_leap(${lv}, false) <> 1 or public.fco_upgrade_leap(${lv}, null) <> 1) n from generate_series(1, 5000)`)).n;
  ok(z === 0, `+${lv}, không có phôi cùng cầu thủ: không bao giờ nhảy bậc`);
}
for (const lv of [0, 6, 7, 10, 15]) {
  const r = await one(`select count(*) filter (where public.fco_upgrade_leap(${lv}, true) <> 1) n from generate_series(1, 5000)`);
  ok(+r.n === 0, `+${lv}: không bao giờ nhảy bậc`);
}
// Đập thật +1 → +2 (tỉ lệ gốc 100%).
const run = async (n, clones, cloneLevel) => {
  let plus1 = 0, plus2 = 0, bad = 0, history = false;
  for (let i = 0; i < n; i++) {
    const r = await hit(1, clones, cloneLevel);
    if (!r.success || r.before !== 1) bad++;
    else if (r.card.level === 2) plus1++;
    else if (r.card.level === 3) {
      plus2++;
      const save = r.save?.data ?? r.save, saved = (save?.cards ?? []).find(c => c.uid === uid(0)), top = (save?.history ?? [])[0];
      if (saved?.level === 3 && /\+1 → \+3/.test(top?.detail ?? '')) history = true; else bad++;
    } else bad++;
  }
  return { plus1, plus2, bad, history };
};
let a = await run(400, 5);
ok(a.bad === 0 && a.plus2 >= 5 && a.plus2 <= 45 && a.history, `5 phôi cùng cầu thủ, 400 lượt: ${a.plus2} lượt nhảy lên +3 (kỳ vọng ≈ 20), lịch sử ghi "+1 → +3"`);
a = await run(400, 1);
ok(a.bad === 0 && a.plus2 >= 5 && a.plus2 <= 45, `chỉ 1 phôi cùng cầu thủ trong 5 phôi, 400 lượt: ${a.plus2} lượt nhảy bậc (kỳ vọng ≈ 20)`);
a = await run(400, 0);
ok(a.bad === 0 && a.plus2 === 0 && a.plus1 === 400, `5 phôi khác cầu thủ, 400 lượt: không lượt nào nhảy bậc (${a.plus1} lượt lên +2)`);
// Phôi cùng cầu thủ ở cấp khác thẻ chính vẫn đủ điều kiện: thẻ chính +5, một phôi 91 ở +1.
let five = { 6: 0, 7: 0, other: 0 }, wins = 0;
for (let i = 0; i < 4000 && five[7] < 2; i++) { const r = await hit(5, 1, 1); if (!r.success) continue; wins++; five[r.card.level] !== undefined ? five[r.card.level]++ : five.other++; }
ok(five[7] >= 1 && five.other === 0, `đập +5 với 1 phôi cùng cầu thủ ở +1: ${wins} lượt thành công, ${five[6]} lên +6, ${five[7]} nhảy lên +7`);
let six = 0, over = 0;
for (let i = 0; i < 500; i++) { const r = await hit(6); if (r.success) { six++; if (r.card.level !== 7) over++; } }
ok(six > 30 && over === 0, `đập +6 (5 phôi cùng cầu thủ): ${six} lượt thành công, tất cả chỉ lên +7`);
// Không lộ tỉ lệ: người chơi không gọi được hàm, kết quả đập không có trường mới.
await as('authenticated', U);
ok(!!await err(() => db.query('select public.fco_upgrade_leap(1, true)')), 'người chơi không gọi được fco_upgrade_leap');
const keys = Object.keys(await hit(1)).sort().join();
ok(!/leap/i.test(keys), 'kết quả đập không có trường nào về nhảy bậc: ' + keys);
// Chạy lại: vẫn chỉ vá một lần. Chạy lại 0008 sau 0009 cũng không làm hỏng (0008 thấy đã có nhảy bậc thì bỏ qua).
await db.exec('reset role');
await db.exec(readFileSync(`${dir}/${NAME}`, 'utf8')); await db.exec(readFileSync(`${dir}/${FIRST}`, 'utf8')); await db.exec(readFileSync(`${dir}/${NAME}`, 'utf8'));
def = await coreDef();
ok(def.split('fco_upgrade_leap').length === 2 && def.includes('202612230009'), 'chạy lại 0009 / 0008 / 0009: vẫn một lời gọi, bản có điều kiện phôi');
// Máy chủ CHƯA chạy 0008: đưa thân hàm về dòng gốc "t_level + 1", gỡ các hàm nhảy bậc, rồi chạy thẳng 0009.
const plain = def.replace(/t_level \+ public\.fco_upgrade_leap\([\s\S]*?\*\/ when shielded/, 't_level + 1 when shielded');
ok(!plain.includes('fco_upgrade_leap'), 'dựng lại được thân hàm trước khi có nhảy bậc');
await db.exec(plain); await db.exec('drop function if exists public.fco_upgrade_leap(integer); drop function if exists public.fco_upgrade_leap(integer, boolean);');
await db.exec(readFileSync(`${dir}/${NAME}`, 'utf8'));
def = await coreDef();
ok(def.includes('202612230009') && def.split('fco_upgrade_leap').length === 2, 'chưa chạy 0008 mà chạy thẳng 0009: vá được');
a = await run(300, 5); const b = await run(300, 0);
ok(a.bad === 0 && a.plus2 >= 3 && b.plus2 === 0 && b.bad === 0, `sau khi vá thẳng 0009: có phôi cùng cầu thủ ${a.plus2}/300 lượt nhảy, không có 0/300`);
// Thân hàm lạ (không có dòng cần vá) → báo lỗi, không đổi gì.
await db.exec('reset role');
await db.exec(`create or replace function public.fco_inv_upgrade_core(p_catalog text, p_target text, p_materials text[], p_protect integer default 0) returns jsonb language sql as $f$ select '{}'::jsonb $f$`);
const e = await err(() => db.exec(readFileSync(`${dir}/${NAME}`, 'utf8')));
try { await db.exec('rollback'); } catch {}
ok(/khác bản mong đợi/.test(e ?? ''), 'thân hàm lạ → migration báo lỗi: ' + (e ?? '').slice(0, 80));
console.log(fails ? `FAIL ${fails}` : 'TẤT CẢ ĐẠT'); process.exitCode = fails ? 1 : 0;
