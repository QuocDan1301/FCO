// BXH ĐẬP THẺ — bản thay 202612130012_fco_special_upgrade_board_v2.sql. Hai chế độ (env MODE):
//   prod: giống máy chủ thật — KHÔNG chạy 0011, fco_inv_upgrade + fco_view_lineup bị viết lại xuống dòng CRLF (chỗ 0011 tìm không còn khớp).
//   repo: chạy đủ chuỗi (0011 rồi 0012) — 0012 phải gỡ dòng vá 0011 trong fco_inv_upgrade.
// Chuẩn bị: npx tsx scripts/inventory-fixture.ts <fixture.json>   Chạy: node fco-special-upgrade-board.pglite.mjs <thư mục dự án> <fixture.json>
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2], fixturePath = process.argv[3];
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
const strip = text => text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const PROD = process.env.MODE !== 'repo';
const crlf = fn => `do $x$ declare d text; begin d := pg_get_functiondef('${fn}'::regprocedure); execute replace(d, E'\\n', E'\\r\\n'); end $x$;`;
for (const f of files) {
  if (PROD && f.startsWith('202612130011')) continue;
  if (PROD && f.startsWith('202612130012')) { await db.exec(crlf('public.fco_inv_upgrade(text, text, text[], integer)')); await db.exec(crlf('public.fco_view_lineup(text, integer)')); }
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009') || f.startsWith('202612040011')) text = strip(text);
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then'); // máy thử không có thẻ NARUTO / TSUBASA
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then'); // máy thử không có G. Bale ML
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then'); // máy thử không có gói dcssm-* / thẻ EL của quà mốc
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then'); // máy thử không có gói dcsst-tkl-c5-13
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then"); // máy thử không có gói dcsst-ty26-all-12 / c4-11
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
// Nhảy bậc (202612230008 + 0009) có 5% lên 2 cấp ở +1…+5: tắt trong test này để các phép so cấp chính xác không lúc đạt lúc trượt.
await db.exec(`do $$ begin if to_regprocedure('public.fco_upgrade_leap(integer, boolean)') is not null then execute 'create or replace function public.fco_upgrade_leap(p_level integer, p_clone boolean) returns integer language sql as ''select 1'''; end if; end $$`);
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
const MIG = '202612130012';
console.log('MODE', PROD ? 'prod' : 'repo');
ok(!errs.some(e => e.startsWith(MIG)), `Migration ${MIG} chạy được ${errs.filter(e => e.startsWith(MIG)).join(' ')}`);
const { catalog, version } = JSON.parse(readFileSync(fixturePath, 'utf8'));
const A = 'dddddddd-0000-0000-0000-0000000000a1', B = 'dddddddd-0000-0000-0000-000000000001', C = 'dddddddd-0000-0000-0000-000000000002', D = 'dddddddd-0000-0000-0000-000000000003', E = 'dddddddd-0000-0000-0000-000000000004';
await db.query(`insert into auth.users(id, email) values ($1, 'specialboardadmin@gmail.com'), ($2, 'specialboardb@gmail.com'), ($3, 'specialboardc@gmail.com'), ($4, 'specialboardd@gmail.com'), ($5, 'specialboarde@gmail.com')`, [A, B, C, D, E]);
await db.query(`insert into public.fco_admins(user_id) values ($1) on conflict do nothing`, [A]);
await db.exec(`update public.fco_verify_config set required = false`).catch(() => {});
await db.query(`insert into public.fco_sub_accounts(user_id) values ($1) on conflict do nothing`, [C]).catch(e => console.log('sub:', e.message));
async function as(uid, sql, params = []) {
  await db.exec(`reset role; select set_config('test.uid', '${uid ?? ''}', false); set role ${uid ? 'authenticated' : 'anon'};`);
  try { const r = await db.query(sql, params); return r.rows[0] ? Object.values(r.rows[0])[0] : undefined; } finally { await db.exec('reset role'); }
}
const one = async (sql, params = []) => { const r = await db.query(sql, params); return r.rows[0] ? Object.values(r.rows[0])[0] : undefined; };
const fails0 = async p => { try { await p; return ''; } catch (e) { return e.message; } };
// Đồng bộ catalog như Quản trị → Đồng bộ dữ liệu.
await as(A, `select public.fco_admin_catalog_begin($1)`, [version]);
for (let i = 0; i < catalog.players.length; i += 1000) await as(A, `select public.fco_admin_catalog_players($1, $2::jsonb)`, [version, JSON.stringify(catalog.players.slice(i, i + 1000))]);
for (let i = 0; i < catalog.packs.length; i += 20) await as(A, `select public.fco_admin_catalog_packs($1, $2::jsonb)`, [version, JSON.stringify(catalog.packs.slice(i, i + 20))]);
await as(A, `select public.fco_admin_catalog_commit($1, $2::jsonb, $3, $4)`, [version, JSON.stringify(catalog.rules), catalog.players.length, catalog.packs.length]);
const initial = extra => JSON.stringify({ version: 1, balance: 0, cards: [], history: [], daily: '', opened: 0, upgrades: 0, sound: false, reduced: false, inv: 1, ...extra });
const setSave = (uid, data) => db.query(`update public.fco_game_saves set data = data || $2::jsonb where user_id = $1`, [uid, JSON.stringify(data)]);
for (const u of [B, C, D]) await as(u, `select public.fco_commit_save($1::jsonb, 0, true)`, [initial({})]);
// 5 phôi cùng thẻ, cùng cấp (như test kho thẻ) → +1 lên +2 chắc chắn thành công (năng lượng theo OVR phôi so với thẻ chính).
const rich = catalog.players.find(x => x[3][7] !== null && x[3][7] > 1000);
const EVRA = 4842, ovrOf = (id, lv) => catalog.players.find(x => x[0] === id)[2][lv - 1];
const mats = (k, playerId, level) => Array.from({ length: 5 }, (_, j) => ({ uid: `m${k}${j}`, playerId, level, received: 0 }));
const upgrade = async (uid, playerId, level, k) => {
  await setSave(uid, { cards: [{ uid: `t${k}`, playerId, level, received: 0 }, ...mats(k, playerId, level)], locked: [], balance: 0 });
  return as(uid, `select public.fco_inv_upgrade($1, $2, array(select jsonb_array_elements_text($3::jsonb)), 0)`, [version, `t${k}`, JSON.stringify(mats(k, playerId, level).map(m => m.uid))]);
};
// 1) Đập thẻ đặc biệt thành công → lên bảng thẻ đặc biệt, không lên bảng thường.
let r = await upgrade(B, EVRA, 1, 'b');
ok(r.success === true && r.card.level === 2, `đập Evra +1 → +2 thành công (${r.success}, +${r.card.level})`);
ok(await one(`select best_ovr from public.fco_custom_ranks where user_id = $1`, [B]) === ovrOf(EVRA, 2), `BXH thẻ đặc biệt ghi OVR ${ovrOf(EVRA, 2)}`);
ok(!(await one(`select best_ovr from public.fco_ranks where user_id = $1`, [B])), 'BXH đập thẻ thường không ghi thẻ đặc biệt');
// 2) Thẻ thường → chỉ bảng thường.
r = await upgrade(D, rich[0], 1, 'd');
ok(r.success === true && await one(`select best_ovr from public.fco_ranks where user_id = $1`, [D]) === rich[2][1], 'đập thẻ thường vẫn lên BXH đập thẻ thường');
ok(!(await one(`select count(*)::int from public.fco_custom_ranks where user_id = $1`, [D])), 'thẻ thường không vào BXH thẻ đặc biệt');
// 3) Kỷ lục thấp hơn không ghi đè; cao hơn thì ghi.
r = await upgrade(B, EVRA, 1, 'b2');
ok(await one(`select best_level from public.fco_custom_ranks where user_id = $1`, [B]) === 2, 'đập lại bằng kỷ lục: giữ nguyên');
r = await upgrade(B, EVRA, 2, 'b3');
ok(r.success === false || await one(`select best_ovr from public.fco_custom_ranks where user_id = $1`, [B]) === ovrOf(EVRA, 3), `+2 → +3: ${r.success ? 'lên ' + ovrOf(EVRA, 3) : 'thất bại, giữ kỷ lục'}`);
// 4) Acc phụ không ghi.
r = await upgrade(C, EVRA, 1, 'c');
ok(r.success === true && !(await one(`select count(*)::int from public.fco_custom_ranks where user_id = $1`, [C])), 'acc phụ đập thẻ đặc biệt: không lên bảng');
// 5) Người chơi không tự gọi hàm ghi.
ok(/permission denied/i.test(await fails0(as(B, `select public.fco_custom_rank_record($1, 4842, 13)`, [B]))), 'người chơi không gọi được fco_custom_rank_record');
// 6) BXH + hạng của người xem.
const lbB = await as(B, `select public.fco_custom_leaderboard()`), lbD = await as(D, `select public.fco_custom_leaderboard()`);
ok(lbB.top.length === 1 && lbB.top[0].playerId === EVRA && lbB.top[0].mine === true && lbB.me?.rank === 1, `BXH thẻ đặc biệt: ${JSON.stringify(lbB)}`);
ok(lbD.me === null && lbD.top[0].mine === false, 'người chưa có kỷ lục: me = null');
ok(/permission denied/i.test(await fails0(as(null, `select public.fco_custom_leaderboard()`))), 'khách (anon) không gọi được');
// 7) Xem đội hình từ bảng 'special'.
const view = await as(D, `select public.fco_view_lineup('special', 1)`);
ok(view && view.mine === false && typeof view.name === 'string', `fco_view_lineup('special', 1) trả HLV hạng 1 ${JSON.stringify(view)?.slice(0, 80)}`);
ok(await as(D, `select public.fco_view_lineup('special', 2)`) === null, 'hạng chưa có người → null');
ok(/FCO_BAD_BOARD/.test(await fails0(as(D, `select public.fco_view_lineup('xyz', 1)`))), 'bảng lạ vẫn báo FCO_BAD_BOARD');
ok((await as(D, `select public.fco_view_lineup('ovr', 1)`))?.name, 'bảng ovr cũ vẫn chạy');
// 8) Chạy lại: kỷ lục từ kho (thẻ đặc biệt từ +2), không vá trùng.
await as(E, `select public.fco_commit_save($1::jsonb, 0, true)`, [initial({})]).catch(() => {});
await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, $2::jsonb) on conflict (user_id) do update set data = excluded.data`, [E, initial({ cards: [{ uid: 'x1', playerId: 4843, level: 5, received: 0 }, { uid: 'x2', playerId: 4845, level: 1, received: 0 }, { uid: 'x3', playerId: rich[0], level: 9, received: 0 }] })]);
await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, $2::jsonb) on conflict (user_id) do update set data = excluded.data`, [D, initial({ cards: [{ uid: 'y1', playerId: 4845, level: 1, received: 0 }] })]);
const again = await fails0(db.exec(readFileSync(`${dir}/202612130012_fco_special_upgrade_board_v2.sql`, 'utf8')));
ok(again === '', 'chạy lại migration không lỗi ' + again);
ok(await one(`select best_ovr from public.fco_custom_ranks where user_id = $1`, [E]) === ovrOf(4843, 5) && await one(`select best_player from public.fco_custom_ranks where user_id = $1`, [E]) === 4843, `kỷ lục từ kho: thẻ đặc biệt +5 cao nhất (${ovrOf(4843, 5)})`);
ok(!(await one(`select count(*)::int from public.fco_custom_ranks where user_id = $1`, [D])), 'thẻ đặc biệt +1 trong kho không tính');
ok(await one(`select best_level from public.fco_custom_ranks where user_id = $1`, [B]) >= 2, 'chạy lại không làm mất kỷ lục đã có');
const defU = await one(`select pg_get_functiondef('public.fco_inv_upgrade(text, text, text[], integer)'::regprocedure)`);
const defV = await one(`select pg_get_functiondef('public.fco_view_lineup(text, integer)'::regprocedure)`);
const defT = await one(`select pg_get_functiondef('public.fco_ranks_skip_custom()'::regprocedure)`);
ok(!defU.includes('fco_custom_rank_record'), 'fco_inv_upgrade không còn gọi trực tiếp (không ghi 2 lần)');
ok(defT.split('fco_custom_rank_record').length === 2, 'trigger fco_ranks_skip_custom ghi bảng đặc biệt đúng 1 chỗ');
ok(defV.split("p_board = 'special'").length === 2, 'fco_view_lineup có bảng special đúng 1 lần');
if (PROD) ok(defU.includes('\r\n') && defV.includes('\r\n'), 'mô phỏng máy chủ: hàm vẫn giữ xuống dòng CRLF');
ok(defU.includes('fco_upgrade_boost') && defU.includes("keep := greatest(keep, (mat->>'level')::integer)"), 'giữ các thay đổi trước của fco_inv_upgrade');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);