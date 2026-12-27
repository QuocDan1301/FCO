// Mùa kỷ niệm TFC VIP: nhập tên cầu thủ (202612250008_fco_anniv_names.sql): node fco-anniv-names.pglite.mjs <thư mục dự án>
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
const strip = text => text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
for (const f of files) {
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
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
const MIG = '202612250008_fco_anniv_names.sql';
ok(!errs.some(e => e.startsWith(MIG)), `Migration chạy được ${errs.filter(e => e.startsWith(MIG)).join(' ')}`);
const ADMIN = 'eeeeeeee-0000-0000-0000-0000000000a1', P = 'eeeeeeee-0000-0000-0000-000000000001', Q = 'eeeeeeee-0000-0000-0000-000000000002', N = 'eeeeeeee-0000-0000-0000-000000000003';
await db.exec(`set session_replication_role = replica`);   // tài khoản tên đăng nhập có từ trước luật chỉ nhận Gmail
for (const [u, e] of [[P, 'annivplayerone@gmail.com'], [Q, 'annivold@players.fco.invalid'], [N, 'annivunverified@gmail.com'], [ADMIN, 'annivadminuser@gmail.com']]) await db.exec(`
  insert into auth.users(id, email) values ('${u}', '${e}'); insert into public.fco_wallets(user_id) values ('${u}') on conflict (user_id) do nothing;`);
await db.exec(`set session_replication_role = origin`);
for (const u of [P, Q, ADMIN]) await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [u]);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
await db.query(`insert into public.fco_display_names(user_id, name, name_key) values ($1, 'HLV Nguyễn Một', 'hlv nguyễn một')`, [P]);
const call = async (uid, sql, params = []) => { await db.query(`select set_config('test.uid', $1, false)`, [uid]); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message }; } };
const later = () => db.exec(`update public.fco_anniv_names set sent_at = sent_at - interval '1 minute' where true`);
const send = async (u, name) => { await later(); return call(u, 'public.fco_anniv_send($1)', [name]); };
const list = (q = null, l = 100, o = 0, u = ADMIN) => call(u, 'public.fco_admin_anniv_list($1, $2, $3)', [q, l, o]);
const bad = async (msg, code, p) => { const x = await p; ok((x.e ?? '').includes(code), `${msg} ${x.e ? '' : '— KHÔNG BỊ CHẶN'}${x.e && !x.e.includes(code) ? x.e : ''}`); };

ok((await call(P, 'public.fco_anniv_me()')).r?.enabled === false, 'mặc định đang tắt');
await bad('đang tắt thì không gửi được', 'FCO_ANNIV_CLOSED', send(P, 'Messi'));
await bad('người chơi không bật được', 'FCO_ADMIN_ONLY', call(P, 'public.fco_admin_anniv_toggle(true)'));
await bad('người chơi không xem được danh sách có Gmail', 'FCO_ADMIN_ONLY', list(null, 100, 0, P));
ok((await call(ADMIN, 'public.fco_admin_anniv_toggle(true)')).r === true && (await call(P, 'public.fco_anniv_me()')).r.enabled, 'admin bật');
await bad('tài khoản chưa xác nhận bị chặn', 'FCO_NOT_VERIFIED', send(N, 'Messi'));
let r = (await send(P, '  Nguyễn   Quang Hải ')).r;
ok(r?.total === 1 && r.names[0].name === 'Nguyễn Quang Hải', 'gửi 1 người, tên được dọn khoảng trắng');
await bad('gửi liền tay trong 1 giây', 'FCO_ANNIV_TOO_FAST', call(P, 'public.fco_anniv_send($1)', ['Pelé']));
await bad('trùng tên của chính mình (dạng dấu tách rời)', 'FCO_ANNIV_DUP', send(P, 'Nguyễn Quang Hải'.normalize('NFD')));
await bad('trùng tên khác hoa thường', 'FCO_ANNIV_DUP', (await send(P, 'Son Heung-min'), send(P, 'SON HEUNG-MIN')));
for (const n of ['Messi, Ronaldo', 'Messi/Ronaldo', 'Messi; Ronaldo', 'Messi\nRonaldo']) await bad(`nhiều người một lần: ${JSON.stringify(n)}`, 'FCO_ANNIV_ONE', send(P, n));
for (const n of [null, '', '  ', 'A', '12345', '???', 'x'.repeat(41), 'x'.repeat(500), '<b>Messi</b>'.replace('/', ''), '\u200b\u200b\u200b']) await bad(`tên không hợp lệ: ${JSON.stringify(n)?.slice(0, 30)}`, 'FCO_ANNIV_NAME', send(P, n));
for (const n of ["N'Golo Kanté", 'Đỗ Duy Mạnh', '손흥민', 'R. Lewandowski']) ok((await send(P, n)).r?.names[0].name === n, `nhận tên ${n}`);
for (let i = 0; i < 130; i++) await send(P, `Cầu thủ ${i}`);
r = (await call(P, 'public.fco_anniv_me()')).r;
ok(r.total === 136 && r.names.length === 100 && r.names[0].name === 'Cầu thủ 129', `không giới hạn: đã gửi ${r.total}, trả 100 tên mới nhất`);
ok((await send(Q, 'nguyễn quang hải')).r?.total === 1, 'người khác vẫn gửi được cùng tên');
const mine = JSON.stringify((await call(Q, 'public.fco_anniv_me()')).r);
ok(!mine.includes('Cầu thủ') && !mine.includes('@'), 'người chơi chỉ thấy tên mình gửi, không có Gmail');
let a = (await list()).r;
ok(a.total === 137 && a.people === 2 && a.players === 136 && a.matched === 137 && a.rows.length === 100, `admin: ${a.total} lượt, ${a.players} cầu thủ khác nhau, ${a.people} tài khoản`);
ok(a.rows[0].coach === null && a.rows[0].login === 'annivold' && a.rows[0].email === null && a.rows[0].same === 2, 'tài khoản tên đăng nhập cũ: có tên, không có Gmail; đếm 2 người cùng gửi');
ok(a.rows[1].coach === 'HLV Nguyễn Một' && a.rows[1].email === 'annivplayerone@gmail.com', 'hiện đủ tên HLV và Gmail');
const page2 = (await list(null, 100, 100)).r;
ok(page2.rows.length === 37 && new Set([...a.rows, ...page2.rows].map(x => x.id)).size === 137, 'trang 2 nối đủ, không sót');
ok((await list('quang hải')).r.matched === 2 && (await list('PLAYERONE@gmail')).r.matched === 136 && (await list('hlv nguyễn')).r.matched === 136 && (await list('%')).r.matched === 0, 'tìm theo cầu thủ / Gmail / HLV');
await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8'));
a = (await list()).r; ok(a.enabled && a.total === 137, 'chạy lại migration: giữ trạng thái bật và tên đã nhận');
ok((await call(ADMIN, 'public.fco_admin_anniv_toggle(false)')).r === false, 'admin tắt');
await bad('tắt rồi thì không gửi được', 'FCO_ANNIV_CLOSED', send(P, 'Pelé'));
ok((await list()).r.total === 137, 'tắt vẫn giữ tên đã nhận');
for (const t of ['fco_anniv_names', 'fco_anniv_config']) for (const who of ['anon', 'authenticated']) ok(!(await db.query(`select has_table_privilege('${who}', 'public.${t}', 'select, insert, update, delete') x`)).rows[0].x, `${who} không đọc / ghi thẳng ${t}`);
for (const f of ['fco_anniv_me()', 'fco_anniv_send(text)', 'fco_admin_anniv_list(text, integer, integer)', 'fco_admin_anniv_toggle(boolean)']) ok(!(await db.query(`select has_function_privilege('anon', 'public.${f}', 'execute') x`)).rows[0].x, `khách không gọi được ${f}`);
await db.query(`delete from auth.users where id = $1`, [Q]);
ok((await list()).r.total === 136, 'xoá tài khoản thì xoá tên đã gửi');

console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
