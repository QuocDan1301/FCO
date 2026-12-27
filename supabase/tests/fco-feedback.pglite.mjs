// Góp ý của người chơi (202612260002_fco_feedback.sql): node fco-feedback.pglite.mjs <thư mục dự án>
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
const errs = [], MIG = '202612260002_fco_feedback.sql';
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
ok(!errs.some(e => e.startsWith(MIG)), `Migration chạy được ${errs.filter(e => e.startsWith(MIG)).join(' ')}`);
const ADMIN = 'eeeeeeee-0000-0000-0000-0000000000a1', P = 'eeeeeeee-0000-0000-0000-000000000001', Q = 'eeeeeeee-0000-0000-0000-000000000002', N = 'eeeeeeee-0000-0000-0000-000000000003';
await db.exec(`set session_replication_role = replica`);
for (const [u, e] of [[P, 'gopyone@gmail.com'], [Q, 'gopyold@players.fco.invalid'], [N, 'gopyunverified@gmail.com'], [ADMIN, 'gopyadminuser@gmail.com']]) await db.exec(`
  insert into auth.users(id, email) values ('${u}', '${e}'); insert into public.fco_wallets(user_id) values ('${u}') on conflict (user_id) do nothing;`);
await db.exec(`set session_replication_role = origin`);
for (const u of [P, Q, ADMIN]) await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [u]);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
await db.query(`insert into public.fco_display_names(user_id, name, name_key) values ($1, 'HLV Góp Ý', 'hlv góp ý')`, [P]);
const call = async (uid, sql, params = []) => { await db.query(`select set_config('test.uid', $1, false)`, [uid]); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message }; } };
const later = (t = '1 minute') => db.exec(`update public.fco_feedback set sent_at = sent_at - interval '${t}' where true`);
const send = async (u, body, kind = 'idea', page = 'market') => { await later(); return call(u, 'public.fco_feedback_send($1, $2, $3)', [kind, body, page]); };
const list = (o = {}, u = ADMIN) => call(u, 'public.fco_admin_feedback_list($1, $2, $3, $4, $5)', [o.fresh ?? true, o.kind ?? null, o.q ?? null, o.limit ?? 50, o.before ?? null]);
const bad = async (msg, code, p) => { const x = await p; ok((x.e ?? '').includes(code), `${msg} ${x.e ? '' : '— KHÔNG BỊ CHẶN'}${x.e && !x.e.includes(code) ? x.e : ''}`); };

ok(JSON.stringify((await call(P, 'public.fco_feedback_me()')).r) === '{"left":10,"items":[]}', 'chưa gửi gì: còn 10 lượt');
let r = (await send(P, '  Thêm mùa mới\r\n\r\n\r\n\r\nvà chế độ 3v3\u200b  ', 'idea', 'upgrade-ranks')).r;
ok(r?.left === 9 && r.items[0].body === 'Thêm mùa mới\n\nvà chế độ 3v3' && r.items[0].seen === false, `gửi được, nội dung được dọn, còn ${r?.left} lượt`);
await bad('gửi liền tay', 'FCO_FEEDBACK_TOO_FAST', call(P, 'public.fco_feedback_send($1, $2, null)', ['idea', 'Nội dung thứ hai đây']));
for (const b of [null, '', '         ', 'ngắn', '\u200b'.repeat(20), 'x'.repeat(1001), 'x'.repeat(9000)]) await bad(`nội dung sai: ${JSON.stringify(b)?.slice(0, 24)}`, 'FCO_FEEDBACK_BODY', send(P, b));
for (const k of [null, 'x']) await bad(`loại sai: ${k}`, 'Invalid option', send(P, 'Nội dung hợp lệ', k));
await bad('tài khoản chưa xác nhận', 'FCO_NOT_VERIFIED', send(N, 'Nội dung hợp lệ'));
const html = '<img src=x onerror=alert(1)> \'; drop table public.fco_feedback; --';
ok((await send(Q, html, 'bug', '<script>')).r?.items[0].body === html, 'ký tự lạ lưu nguyên văn, không chạy');
ok((await call(Q, 'public.fco_feedback_me()')).r.items.length === 1, 'chỉ thấy góp ý của mình');
r = (await list()).r;
ok(r.new === 2 && r.total === 2 && r.matched === 2 && r.rows[0].page === null && r.rows[0].email === null && r.rows[0].login === 'gopyold', 'admin: tài khoản cũ hiện tên đăng nhập, tên màn lạ bị bỏ');
ok(r.rows[1].coach === 'HLV Góp Ý' && r.rows[1].email === 'gopyone@gmail.com' && r.rows[1].page === 'upgrade-ranks', 'admin: thấy tên HLV, Gmail, màn hình');
ok((await list({ kind: 'bug' })).r.rows.length === 1 && (await list({ q: 'GÓP Ý' })).r.rows.length === 1 && (await list({ q: '3V3' })).r.rows.length === 1 && (await list({ q: '%' })).r.rows.length === 0, 'lọc theo loại, tìm theo tên HLV và nội dung');
const id = r.rows[1].id;
ok(Number((await call(ADMIN, 'public.fco_admin_feedback_seen($1, true)', [id])).r) === 1 && (await call(P, 'public.fco_feedback_me()')).r.items[0].seen, 'đánh dấu đã xem, người gửi thấy');
ok((await list()).r.rows.length === 1 && (await list({ fresh: false })).r.rows.length === 2, 'lọc chưa xem / tất cả');
ok(Number((await call(ADMIN, 'public.fco_admin_feedback_seen($1, false)', [id])).r) === 2 && Number((await call(ADMIN, 'public.fco_admin_feedback_new()')).r) === 2, 'bỏ đánh dấu');
await bad('đánh dấu góp ý không có', 'FCO_FEEDBACK_GONE', call(ADMIN, 'public.fco_admin_feedback_seen(999999, true)'));
for (const [n, p] of [['xem danh sách', list({}, P)], ['đánh dấu', call(P, 'public.fco_admin_feedback_seen($1, true)', [id])], ['đếm', call(P, 'public.fco_admin_feedback_new()')]]) await bad(`người chơi không được ${n}`, 'FCO_ADMIN_ONLY', p);
for (let i = 0; i < 9; i++) r = (await send(P, `Góp ý số ${i} của tôi`)).r;
ok(r?.left === 0, 'gửi đủ 10 lần'); await bad('lần thứ 11 trong 24 giờ', 'FCO_FEEDBACK_LIMIT', send(P, 'Góp ý thứ mười một'));
await later('25 hours'); ok((await send(P, 'Hôm sau gửi tiếp được')).r?.left === 9, 'qua 24 giờ gửi lại được');
const p1 = (await list({ limit: 5 })).r, p2 = (await list({ limit: 200, before: p1.rows.at(-1).id })).r;
ok(p1.rows.length === 5 && p1.matched === 12 && p2.rows.length === 7 && p2.matched === 7 && new Set([...p1.rows, ...p2.rows].map(x => x.id)).size === 12, 'chia trang không trùng, không sót');
const acl = (await db.query(`select has_table_privilege('authenticated', 'public.fco_feedback', 'select') a, has_function_privilege('anon', 'public.fco_feedback_send(text,text,text)', 'execute') b`)).rows[0];
ok(!acl.a && !acl.b, 'không đọc thẳng bảng được, khách không gọi được');
await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); ok(Number((await db.query('select count(*) c from public.fco_feedback')).rows[0].c) === 12, 'chạy lại migration không mất góp ý');
console.log(fails ? `${fails} LỖI` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
