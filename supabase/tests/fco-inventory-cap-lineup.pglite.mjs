// Giới hạn 500 thẻ không tính bộ đội hình đang dùng (202612050002_fco_inventory_cap_lineup.sql): node fco-inventory-cap-lineup.pglite.mjs <thư mục dự án>
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2];
const CAP = 500; // 202611250012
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
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 120)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
const MIG = '202612050002_fco_inventory_cap_lineup.sql';
// Chỉ xét 2 migration của phần này (máy thử thiếu dữ liệu gói nên vài migration sự kiện khác lỗi sẵn, không liên quan).
const MIG50 = '202612060007_fco_squad_limit_50.sql';
ok(!errs.some(e => e.startsWith(MIG) || e.startsWith(MIG50)), `Migration ${MIG} + ${MIG50} chạy được ` + errs.filter(e => e.startsWith(MIG) || e.startsWith(MIG50)).join(' | '));
let again = null; try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); await db.exec(readFileSync(`${dir}/${MIG50}`, 'utf8')); } catch (e) { again = e.message; }
ok(again === null, 'Chạy lại được ' + (again ?? ''));
const A = 'dddddddd-0000-0000-0000-000000000001', B = 'dddddddd-0000-0000-0000-000000000002', L = 'dddddddd-0000-0000-0000-000000000003', G = 'dddddddd-0000-0000-0000-000000000004';
const cards = (n, tag) => Array.from({ length: n }, (_, i) => ({ uid: `${tag}${i}`, playerId: 10, level: 1, received: 0 }));
const lineup = (uids, active = 0) => ({ active, sets: Array.from({ length: 3 }, (_, i) => i === active
  ? { formation: '4-3-3', slots: [...uids.slice(0, 11), ...Array(Math.max(0, 11 - uids.length)).fill(null)], subs: uids.slice(11, 18), reserve: uids.slice(18) }
  : { formation: '4-3-3', slots: Array(11).fill(null) }) });
const save = (cs, extra = {}) => JSON.stringify({ version: '1', inv: '1', balance: 0, cards: cs, history: [], ...extra });
await db.exec(`insert into auth.users(id, email) values ('${A}', 'lineupcapa@gmail.com'), ('${B}', 'lineupcapb@gmail.com'), ('${L}', 'lineupcapl@gmail.com'), ('${G}', 'lineupcapg@gmail.com')`);
const team = cards(18, 't'), uidsOf = cs => cs.map(c => c.uid);
await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, $2), ($3, 1, $4), ($5, 1, $6), ($7, 1, $8)`, [
  A, save(team, { squad: uidsOf(team), lineups: lineup(uidsOf(team)) }),
  B, save(team, { squad: uidsOf(team), lineups: lineup(uidsOf(team)) }),
  L, save(cards(40, 'x'), { squad: uidsOf(cards(40, 'x')), lineups: lineup(uidsOf(cards(40, 'x'))) }),
  G, save(team, { squad: uidsOf(team) })]);
const err = async (sql, args = []) => { try { await db.query(sql, args); return null; } catch (e) { return e.message; } };
const put = (uid, data) => err(`update public.fco_game_saves set data = $2::jsonb where user_id = $1`, [uid, data]);
const n = async uid => Number((await db.query(`select jsonb_array_length(data->'cards') n from public.fco_game_saves where user_id = $1`, [uid])).rows[0].n);
const cnt = async data => Number((await db.query(`select public.fco_inv_lineup_count($1::jsonb) n`, [data])).rows[0].n);

// Lỗi người dùng báo: bán hết kho, chỉ còn 18 cầu thủ đội hình → mở 500 gói (500 thẻ) phải được.
ok(await put(A, save([...team, ...cards(CAP, 'p')], { squad: uidsOf(team), lineups: lineup(uidsOf(team)) })) === null && await n(A) === CAP + 18, `Kho trống + 18 cầu thủ đội hình: mở ${CAP} gói được (tổng ${CAP + 18})`);
const e1 = await put(A, save([...team, ...cards(CAP + 1, 'p')], { squad: uidsOf(team), lineups: lineup(uidsOf(team)) }));
ok(e1?.includes('FCO_INVENTORY_FULL') && await n(A) === CAP + 18, `Kho ${CAP} (ngoài đội hình) → thêm 1 bị chặn (${e1})`);
// Đội hình ở bộ khác (không đang dùng) thì vẫn tính vào kho.
const e2 = await put(B, save([...team, ...cards(CAP, 'p')], { squad: uidsOf(team), lineups: { ...lineup(uidsOf(team)), active: 1 } }));
ok(e2?.includes('FCO_INVENTORY_FULL'), 'Cầu thủ ở bộ đội hình không đang dùng vẫn tính vào 500');
// Sửa bản lưu nhét 60 thẻ vào đội hình: chỉ trừ tối đa 50 (202612060007_fco_squad_limit_50.sql, trước 28).
ok(await cnt(save(cards(60, 'x'), { lineups: { active: 0, sets: [{ formation: '4-3-3', slots: uidsOf(cards(11, 'x')), subs: uidsOf(cards(60, 'x')).slice(11), reserve: [] }] } })) === 50, 'Đội hình sửa tay 60 người: chỉ trừ 50');
ok((await put(L, save([...cards(60, 'x'), ...cards(CAP - 9, 'p')], { squad: uidsOf(cards(60, 'x')), lineups: lineup(uidsOf(cards(60, 'x'))) })))?.includes('FCO_INVENTORY_FULL'), `60 người "đội hình" + ${CAP - 9} thẻ: 10 người dư tính vào kho → bị chặn`);
// Thẻ không có thật / trùng / null trong đội hình không được trừ.
ok(await cnt(save(cards(3, 'k'), { lineups: { active: 0, sets: [{ formation: '4-3-3', slots: ['k0', 'k0', null, 'ghost', 7], subs: ['k1'], reserve: ['k1'] }] } })) === 2, 'Không trừ thẻ ma / trùng / null');
// Dữ liệu cũ chưa có bộ đội hình: lấy danh sách đăng ký.
ok(await put(G, save([...team, ...cards(CAP, 'p')], { squad: uidsOf(team) })) === null, 'Chưa có bộ đội hình: trừ danh sách đăng ký (squad)');
// Bán / xoá khi đang vượt vẫn được.
ok(await put(A, save([...team, ...cards(CAP - 1, 'p')], { squad: uidsOf(team), lineups: lineup(uidsOf(team)) })) === null, 'Bán bớt luôn được');
const priv = (await db.query(`select has_function_privilege('authenticated', 'public.fco_inv_lineup_count(jsonb)', 'execute') a`)).rows[0];
ok(!priv.a, 'Người chơi không gọi trực tiếp hàm đếm');
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
