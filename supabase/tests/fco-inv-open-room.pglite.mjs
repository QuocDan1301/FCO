// Mở nhiều gói: số thẻ tối đa theo chỗ trống của kho (202612260005_fco_inv_open_room.sql): node fco-inv-open-room.pglite.mjs <thư mục dự án>
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const root = process.argv[2], part = process.argv[3] ?? 'all', run = p => part === 'all' || part === p;
const { UNITS, cardKey, compile, defaultRules, dupMultiplier, fromWire, probabilities, toWire } = await import(pathToFileURL(`${root}/src/pack-odds/engine.ts`).href);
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
const dir = `${root}/supabase/migrations`, NAME = '202612260005_fco_inv_open_room.sql', errs = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith(NAME)), 'migration chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
await db.exec(readFileSync(`${dir}/${NAME}`, 'utf8')); ok(true, 'chạy lại lần hai không lỗi');

// Danh mục thử: 60 cầu thủ (mã 1–60), mỗi hai thẻ liền nhau của hai mùa là cùng một người.
const V = 'a'.repeat(64), ADMIN = '00000000-0000-0000-0000-0000000000aa', U = i => `00000000-0000-0000-0000-0000000001${String(i).padStart(2, '0')}`;
const cards = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, key: `p:${i % 30}`, season: i < 30 ? 'uc' : 'my', ovrs: Array.from({ length: 16 }, (_, l) => 100 + i % 30 + l), prices: Array.from({ length: 16 }, (_, l) => (i + 1) * 1000 * 2 ** l) }));
const luat = { marketFee: 40, sellBand: 10, maxLevel: 16, maxBulkSell: 99, maxOpen: 500, flatPrice: 0, priceEpoch: 0, pricePeriodMs: 18000000, priceSwing: 0, membership: {}, chances: Array(16).fill(1) };
const pack = (id, x) => ({ id, name: id, label: id, price: 100, shop: true, choose: false, available: true, players: [1, 2], weights: [1, 3], levels: [1], levelWeights: [1], draft: [], draftSize: 0, draftLevel: 1, fixedLevels: [], ...x });
const packs = [pack('goi-a'), pack('goi-b'), pack('goi-cu'), pack('goi-chon', { choose: true, draft: [1, 2, 3], draftSize: 3 }), pack('phieu', { voucher: 10, players: [], weights: [] })];
await db.query(`insert into auth.users(id, email) values ($1, 'roomadmin01@gmail.com')`, [ADMIN]);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
const as = async (role, id = '') => { await db.exec(`reset role; select set_config('test.uid', '${id}', false); set role ${role}`); };
const rpc = async (id, sql, args = [], role = 'authenticated') => { await as(role, id); try { return (await db.query(`select ${sql} r`, args)).rows[0].r; } finally { await db.exec('reset role'); } };
const err = async f => { try { await f(); return ''; } catch (e) { return e.message; } };
const one = async (sql, args) => (await db.query(sql, args)).rows[0];
await rpc(ADMIN, `public.fco_admin_catalog_begin($1)`, [V]);
await rpc(ADMIN, `public.fco_admin_catalog_players($1, $2::jsonb)`, [V, JSON.stringify(cards.map(c => [c.id, `P${c.id}`, c.ovrs, c.prices, true, 0, 1, 'ST', ['ST'], [], '', c.season, 1, '', [0, 0, 0, 0, 0]]))]);
await rpc(ADMIN, `public.fco_admin_catalog_packs($1, $2::jsonb)`, [V, JSON.stringify(packs)]);
await rpc(ADMIN, `public.fco_admin_catalog_commit($1, $2::jsonb, 60, $3)`, [V, JSON.stringify(luat), packs.length]);
const player = async (i, unopened, extra = {}) => {
  await db.query(`insert into auth.users(id, email) values ($1, $2) on conflict do nothing`, [U(i), `roomplayer${i}@gmail.com`]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [U(i)]);
  await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, $2::jsonb) on conflict (user_id) do update set data = excluded.data`, [U(i), JSON.stringify({ version: 1, inv: 1, cards: [], balance: 0, unopened, history: [], opened: 0, upgrades: 0, ...extra })]);
  return U(i);
};
const save = async id => (await one(`select data from public.fco_game_saves where user_id = $1`, [id])).data;
let req = 0; const reqId = () => `10000000-0000-4000-8000-${String(++req).padStart(12, '0')}`;
const open = (id, list, count, request = reqId()) => rpc(id, `public.fco_inv_open_tx($1, $2::text[], $3, $4)`, [V, `{${list}}`, count, request]);
// ===== Chỗ trống kho =====
const have = (n, tag = 'k') => Array.from({ length: n }, (_, i) => ({ uid: `${tag}${i}`, playerId: 1, level: 1, received: 0 }));
const team = (n, tag = 'k') => ({ lineups: { active: 0, sets: [{ formation: '4-3-3', slots: have(n, tag).map(c => c.uid), subs: [], reserve: [] }] } });
const left = async id => { const d = await save(id); return { cards: d.cards.length, a: d.unopened['goi-a'], b: d.unopened['goi-b'], v: d.taxVouchers?.['10'] ?? 0 }; };
let p = await player(1, { 'goi-a': 300, 'goi-b': 300 }, { cards: have(420) }), r = await open(p, 'goi-a,goi-b', null), s = await left(p);
ok(r.cards.length === 80 && s.cards === 500 && s.a === 220 && s.b === 300, `kho 420/500, chọn 600 gói: mở đúng 80 thẻ, gói còn nguyên ${s.a} + ${s.b}`);
ok(/FCO_INVENTORY_FULL/.test(await err(() => open(p, 'goi-a,goi-b', null))) && (await left(p)).a === 220, 'kho đầy: báo đầy, không mất gói');
p = await player(2, { 'goi-a': 30, 'goi-b': 300 }, { cards: have(450) }); r = await open(p, 'goi-a,goi-b', null); s = await left(p);
ok(r.cards.length === 50 && s.a === 0 && s.b === 280, `lấy lần lượt từng loại gói tới khi hết chỗ (30 + 20, còn ${s.b})`);
p = await player(3, { 'goi-a': 600 }, { cards: have(511), ...team(11) }); r = await err(() => open(p, 'goi-a', null)); ok(/FULL/.test(r), 'đội hình 11 + kho 500: đầy');
p = await player(4, { 'goi-a': 600 }, { cards: have(111), ...team(11) }); r = await open(p, 'goi-a', null); ok(r.cards.length === 400, `đội hình đang dùng không tính vào kho: mở ${r.cards.length} (100/500)`);
p = await player(5, { 'goi-a': 600 }); r = await open(p, 'goi-a', null); ok(r.cards.length === 500, 'kho trống: vẫn tối đa 500 một lượt');
p = await player(6, { 'goi-a': 5, phieu: 40 }, { cards: have(498) }); r = await open(p, 'phieu,goi-a', null); s = await left(p);
ok(r.cards.length === 2 && s.v === 40 && s.a === 3, 'phiếu giảm thuế không chiếm chỗ: 40 phiếu + 2 thẻ');
p = await player(7, { phieu: 4 }, { cards: have(500) }); await open(p, 'phieu', null); ok((await left(p)).v === 4, 'kho đầy vẫn dùng được phiếu');
p = await player(8, { 'goi-a': 10 }, { cards: have(496) }); ok(/FULL/.test(await err(() => open(p, 'goi-a', 10))) && (await open(p, 'goi-a', 4)).cards.length === 4, 'mở đúng số đã nhập: quá chỗ thì báo đầy, vừa chỗ thì mở');
p = await player(9, { 'goi-a': 100 }, { cards: have(490) }); await db.query('insert into public.fco_inv_cap_exempt(user_id, cards) values ($1, 490)', [p]);
ok((await open(p, 'goi-a', null)).cards.length === 100 && await rpc(p, 'public.fco_inv_no_cap()') === true, 'tài khoản miễn giới hạn: mở hết như cũ');
p = await player(10, { 'goi-a': 100 }, { cards: have(490) }); await db.query('insert into public.fco_sub_accounts(user_id) values ($1)', [p]);
ok((await open(p, 'goi-a', null)).cards.length === 100 && await rpc(p, 'public.fco_inv_no_cap()') === true, 'acc phụ: mở hết như cũ');
ok(await rpc(U(8), 'public.fco_inv_no_cap()') === false, 'tài khoản thường: có giới hạn');
p = await player(11, { 'goi-a': 100 }, { cards: have(470) }); const same = reqId(); r = await open(p, 'goi-a', null, same); const twice = await open(p, 'goi-a', null, same);
ok(r.cards.length === 30 && twice.replay && twice.cards.length === 30 && (await left(p)).a === 70, 'gửi lại cùng mã yêu cầu: trả kết quả cũ, không mở thêm');
const pv = await one(`select has_function_privilege('anon', 'public.fco_inv_no_cap()', 'execute') a, has_function_privilege('authenticated', 'public.fco_inv_room(uuid, jsonb)', 'execute') b, has_function_privilege('authenticated', 'public.fco_inv_cap_free(uuid)', 'execute') c`);
ok(!pv.a && !pv.b && !pv.c, 'quyền: khách và người chơi không gọi được hàm nội bộ');
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
