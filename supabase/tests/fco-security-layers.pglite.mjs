// Lớp bảo mật 202612020003_fco_security_layers.sql: nhật ký admin, nhật ký xoá acc, chuyển thẻ giữa acc chung máy, đặc quyền cần aal2.
// Chạy: node fco-security-layers.pglite.mjs <thư mục dự án>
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
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('test.jwt', true), ''), '{}')::jsonb $$;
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
const mine = errs.filter(e => /^20261202000[23]/.test(e));
ok(!mine.length, 'Migration 202612020002 + 0003 chạy được ' + mine.join(' | '));
await db.exec(readFileSync(`${dir}/202612020003_fco_security_layers.sql`, 'utf8')); // chạy lại được
const one = async (sql, p = []) => { const r = await db.query(sql, p); return r.rows[0] ? Object.values(r.rows[0])[0] : undefined; };
const err = async (sql, p = []) => { try { await db.query(sql, p); return ''; } catch (e) { return e.message; } };
const as = async (uid, jwt = {}) => { const j = JSON.stringify(jwt); await db.query(`select set_config('test.uid', $1, false), set_config('test.jwt', $2, false), set_config('request.jwt.claims', $2, false), set_config('request.headers', $3, false)`, [uid, j, JSON.stringify({ 'cf-connecting-ip': '1.2.3.4' })]); };

const A = '00000000-0000-0000-0000-0000000000a1', P = '00000000-0000-0000-0000-0000000000b1', Q = '00000000-0000-0000-0000-0000000000b2', R = '00000000-0000-0000-0000-0000000000b3', S = '00000000-0000-0000-0000-0000000000b4', T = '00000000-0000-0000-0000-0000000000b5';
await db.query(`insert into auth.users(id, email) values ($1, 'secadminxx@gmail.com'), ($2, 'secplayerp@gmail.com'), ($3, 'secplayerq@gmail.com'), ($4, 'secplayerr@gmail.com'), ($5, 'secplayers@gmail.com'), ($6, 'secplayert@gmail.com')`, [A, P, Q, R, S, T]);
await db.query('insert into public.fco_admins(user_id) values ($1)', [A]);
for (const x of [A, P, Q, R, S, T]) await db.query(`select public.fco_wallet_lock($1)`, [x]);

// 1. Nhật ký admin
await as(A, { aal: 'aal2' });
await db.query(`select public.fco_admin_security_log(10)`);
await db.query(`select public.fco_admin_security_log(10)`);
let n = Number(await one(`select count(*) from public.fco_admin_audit where fn = 'fco_admin_security_log'`));
ok(n === 1, `lệnh admin được ghi, gọi lặp trong 1 phút chỉ 1 dòng (${n})`);
const row = (await db.query(`select admin_email, aal, ip from public.fco_admin_audit where fn = 'fco_admin_security_log'`)).rows[0];
ok(row?.admin_email === 'secadminxx@gmail.com' && row.aal === 'aal2' && row.ip === '1.2.3.4', 'ghi đúng email admin, mức xác thực, IP ' + JSON.stringify(row));
ok((await err(`select public.fco_admin_cheat_flags(true)`)) === '', 'hàm admin STABLE vẫn chạy khi fco_require_admin ghi nhật ký');
await db.exec('begin read only');
const ro = await err(`select public.fco_admin_stats()`);
await db.exec('rollback');
ok(ro === '', 'giao dịch chỉ đọc: không ghi được nhật ký nhưng lệnh admin vẫn chạy ' + ro);
await as(A, { aal: 'aal1' });
ok((await err(`select public.fco_admin_security_log(10)`)).includes('FCO_ADMIN_MFA'), 'vẫn bắt mã 2 lớp (aal1 bị chặn)');
await as(P, { aal: 'aal2' });
ok((await err(`select public.fco_admin_security_log(10)`)).includes('FCO_ADMIN_ONLY'), 'người chơi không đọc được nhật ký');
ok(await one(`select has_table_privilege('authenticated', 'public.fco_admin_audit', 'select') or has_table_privilege('authenticated', 'public.fco_deleted_accounts', 'select')`) === false, 'bảng nhật ký không mở cho người chơi');

// 2. Nhật ký xoá acc
await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, $2)`, [P, JSON.stringify({ version: 1, balance: 777, cards: [{ uid: 'c1', playerId: 4092, level: 1, received: 1 }, { uid: 'c2', playerId: 4088, level: 1, received: 1 }], history: [] })]);
await db.query(`update public.fco_wallets set fc = 55 where user_id = $1`, [P]);
await db.query(`insert into public.fco_display_names(user_id, name, name_key) values ($1, 'NguoiBan', 'nguoiban') on conflict (user_id) do update set name = excluded.name, name_key = excluded.name_key`, [P]);
await as(A, { aal: 'aal2' });
const del = await err(`select public.fco_admin_account_delete($1)`, [P]);
ok(del === '', 'admin xoá acc được ' + del);
const d = (await db.query(`select * from public.fco_deleted_accounts where user_id = $1`, [P])).rows[0];
ok(d && d.email === 'secplayerp@gmail.com' && d.name === 'NguoiBan' && d.how === 'Admin xoá' && d.by_email === 'secadminxx@gmail.com' && Number(d.bp) === 777 && Number(d.fc) === 55 && d.cards === 2 && d.cards_data?.[0]?.playerId === 4092,
  'xoá acc: lưu email, tên HLV, ai xoá, BP, FC, toàn bộ thẻ ' + JSON.stringify(d && { ...d, cards_data: undefined }));
await as(Q, { aal: 'aal1' });
await db.query(`delete from auth.users where id = $1`, [Q]);
ok(await one(`select how from public.fco_deleted_accounts where user_id = $1`, [Q]) === 'Tự xoá', 'tự xoá acc được ghi là Tự xoá');
await as('', {});
await db.query(`delete from auth.users where id = $1`, [T]);
ok(await one(`select how from public.fco_deleted_accounts where user_id = $1`, [T]) === 'Dashboard / hệ thống', 'xoá từ Dashboard được ghi');

// 3. Khớp lệnh giữa acc chung thiết bị / IP
const dev = '11111111-2222-3333-4444-555555555555';
await db.query(`insert into public.fco_devices(user_id, device, ip) values ($1, $3, '9.9.9.9'), ($2, $3, '8.8.8.8')`, [R, S, dev]);
const trade = async (seller, buyer, player) => {
  const s = await one(`insert into public.fco_mkt_orders(user_id, side, player_id, level, price) values ($1, 'sell', $2, 1, 100) returning id`, [seller, player]);
  const b = await one(`insert into public.fco_mkt_orders(user_id, side, player_id, level, price) values ($1, 'buy', $2, 1, 100) returning id`, [buyer, player]);
  await db.query(`update public.fco_mkt_orders set status = 'filled', closed_at = now(), fill_price = 100, counterparty = $2 where id = $1`, [s, buyer]);
  await db.query(`update public.fco_mkt_orders set status = 'filled', closed_at = now(), fill_price = 100, counterparty = $2 where id = $1`, [b, seller]);
};
await trade(R, S, 4092);
const flags = (await db.query(`select user_id, hits, detail from public.fco_cheat_flags where kind = 'linked_trade' order by user_id`)).rows;
ok(flags.length === 2 && flags.every(f => f.hits === 1) && flags.find(f => f.user_id === R)?.detail?.side === 'sell' && flags.find(f => f.user_id === S)?.detail?.shared === 'device',
  'bán cho acc chung thiết bị: ghi sổ nghi vấn cả 2 bên ' + JSON.stringify(flags.map(f => f.detail)));
await db.query(`delete from public.fco_cheat_flags`);
await db.query(`delete from public.fco_devices where user_id in ($1, $2)`, [R, S]);
await db.query(`insert into public.fco_devices(user_id, device, ip) values ($1, '41111111-2222-3333-4444-555555555555', '104.28.205.71'), ($2, '51111111-2222-3333-4444-555555555555', '104.28.205.71')`, [R, S]);
await trade(R, S, 4088);
ok(Number(await one(`select count(*) from public.fco_cheat_flags where kind = 'linked_trade'`)) === 0, 'chỉ chung IP Cloudflare WARP (104.28.x): không ghi');
await db.query(`insert into public.fco_devices(user_id, device, ip) values ($1, '61111111-2222-3333-4444-555555555555', '14.224.227.92'), ($2, '71111111-2222-3333-4444-555555555555', '14.224.227.92')`, [R, S]);
await trade(R, S, 4088);
ok(Number(await one(`select count(*) from public.fco_cheat_flags where kind = 'linked_trade'`)) === 2, 'chung IP nhà mạng thường: ghi');

// 4. Đặc quyền xem trước cần aal2
const ctpState = await one(`select to_regclass('public.fco_ctp_state') is not null`);
if (ctpState) {
  await db.query(`update public.fco_ctp_state set open = false where id = 1`);
  await as(A, { aal: 'aal1' }); const c1 = await one(`select public.fco_ctp_open()`);
  await as(A, { aal: 'aal2' }); const c2 = await one(`select public.fco_ctp_open()`);
  ok(c1 === false && c2 === true, `Cờ tỷ phú đang ẩn: admin aal1 không chơi được (${c1}), aal2 được (${c2})`);
}
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);