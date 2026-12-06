// Trạng thái Gmail + giải phóng tên HLV khi gõ nhầm Gmail (202612050004): node fco-signup-mail.pglite.mjs <thư mục dự án>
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
const MIG = '202612050004_fco_signup_mail.sql';
const files = readdirSync(dir).filter(f => f.endsWith('.sql') && f < MIG).sort();
const strip = (f, text) => f.startsWith('20261122000') ? text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '').replace(/if n > 0 then raise exception/, 'if false then raise exception') : text;
for (const f of files) { try { await db.exec(strip(f, readFileSync(`${dir}/${f}`, 'utf8'))); } catch { try { await db.exec('rollback'); } catch {} } }
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
let err = '';
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); } catch (e) { err = e.message; }
ok(!err, `Migration ${MIG} chạy được, chạy lại được ${err}`);

let n = 0;
const user = async (email, name, { confirmed = false, signedIn = false, password = 'matkhau123', age = '0 minutes', save = false } = {}) => {
  const id = `00000000-0000-0000-0000-${String(++n).padStart(12, '0')}`;
  await db.query(`insert into auth.users(id, email, encrypted_password, raw_user_meta_data, email_confirmed_at, last_sign_in_at, created_at)
    values ($1, $2, extensions.crypt($3, extensions.gen_salt('bf', 4)), jsonb_build_object('display_name', $4::text), case when $5 then now() end, case when $6 then now() end, now() - $7::interval)`,
    [id, email, password, name, confirmed, signedIn, age]);
  if (save) await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"version":"1","cards":[]}')`, [id]);
  return id;
};
const status = async e => (await db.query(`select public.fco_gmail_status($1) s`, [e])).rows[0].s;
const prep = async (name, e, pw) => (await db.query(`select public.fco_signup_prepare($1, $2, $3) r`, [name, e, pw])).rows[0].r;
const exists = async id => (await db.query(`select 1 from auth.users where id = $1`, [id])).rows.length > 0;

await user('xacnhanroi@gmail.com', 'Da Xac Nhan', { confirmed: true, signedIn: true });
await user('dangcho123@gmail.com', 'Dang Cho');
ok(await status('xacnhanroi@gmail.com') === 'confirmed', 'Gmail đã xác nhận → confirmed (game không báo "đã gửi lại mã" sai nữa)');
ok(await status('Dang.Cho123+abc@GMAIL.com') === 'unconfirmed', 'Gmail chờ xác nhận → unconfirmed (chuẩn hoá dấu chấm, +…, chữ hoa)');
ok(await status('chuacotaikhoan@gmail.com') === 'none', 'Gmail chưa có tài khoản → none (Quên mật khẩu báo rõ thay vì im lặng)');
ok(await status('tendangnhap') === 'invalid' && await status('ab@yahoo.com') === 'invalid', 'Không phải Gmail → invalid');

// Gõ nhầm Gmail: tài khoản chờ giữ tên; đăng ký lại bằng Gmail đúng + cùng mật khẩu → lấy lại tên.
const typo = await user('nguyenvanaa@gmail.com', 'Ten Go Nham', { password: 'matkhau-dung' });
ok(await prep('Ten Go Nham', 'nguyenvana@gmail.com', 'sai-mat-khau') === 'FCO_NAME_PENDING' && await exists(typo), 'Mật khẩu khác → FCO_NAME_PENDING, không xoá tài khoản chờ');
ok(await prep('Ten Go Nham', 'nguyenvana@gmail.com', '') === 'FCO_NAME_PENDING', 'Không gửi mật khẩu → FCO_NAME_PENDING');
ok(await prep('Ten Go Nham', 'nguyenvana@gmail.com', 'matkhau-dung') === 'ok' && !(await exists(typo)), 'Cùng mật khẩu → xoá tài khoản gõ nhầm, trả ok');
ok(!(await db.query(`select 1 from public.fco_display_names where user_id = $1`, [typo])).rows.length, 'Tên HLV của tài khoản gõ nhầm được giải phóng');
// Sau khi giải phóng, trigger đăng ký nhận tên này cho Gmail đúng.
let e2 = ''; try { await user('nguyenvana@gmail.com', 'Ten Go Nham', { password: 'matkhau-dung' }); } catch (e) { e2 = e.message; }
ok(!e2, `Đăng ký lại bằng Gmail đúng lấy được tên ${e2}`);

const old = await user('bohoangcu1@gmail.com', 'Bo Hoang', { age: '25 hours' });
ok(await prep('Bo Hoang', 'nguoimoi01@gmail.com', 'gi-cung-duoc') === 'ok' && !(await exists(old)), 'Tài khoản chờ quá 24 giờ → ai cũng lấy được tên');

const conf = await user('nguoithat01@gmail.com', 'Nguoi That', { confirmed: true, password: 'trung-mk' });
ok(await prep('Nguoi That', 'khac12345@gmail.com', 'trung-mk') === 'FCO_NAME_TAKEN' && await exists(conf), 'Tài khoản đã xác nhận: không bao giờ bị xoá dù trùng mật khẩu');
const signed = await user('dadangnhap1@gmail.com', 'Da Dang Nhap', { signedIn: true, age: '3 days' });
ok(await prep('Da Dang Nhap', 'khac12345@gmail.com', 'x') === 'FCO_NAME_TAKEN' && await exists(signed), 'Đã từng đăng nhập: không xoá');
const saved = await user('cobanluu01@gmail.com', 'Co Ban Luu', { age: '3 days', save: true });
ok(await prep('Co Ban Luu', 'khac12345@gmail.com', 'x') === 'FCO_NAME_TAKEN' && await exists(saved), 'Có bản lưu: không xoá');
// Tài khoản tên đăng nhập cũ (tên công khai = tên đăng nhập; trigger chặn email không phải Gmail chỉ áp cho tài khoản mới): tạm tắt trigger để dựng dữ liệu.
await db.exec('alter table auth.users disable trigger fco_auth_email_guard');
const sub = await user('subacc01@players.fco.invalid', 'Acc Phu', { age: '3 days' });
await db.exec('alter table auth.users enable trigger fco_auth_email_guard');
ok(await prep('subacc01', 'khac12345@gmail.com', 'matkhau123') === 'FCO_NAME_TAKEN' && await exists(sub), 'Tài khoản tên đăng nhập / acc phụ: không xoá');
ok(await prep('Dang Cho', 'dangcho123@gmail.com', '') === 'ok', 'Chính Gmail đang chờ đăng ký lại cùng tên → ok (Supabase gửi lại mã)');
ok(await prep('Ten Moi Tinh', 'abcdef12@gmail.com', '') === 'ok', 'Tên chưa ai dùng → ok');
ok(await prep('a', 'abcdef12@gmail.com', '') !== 'ok', 'Tên sai luật vẫn bị chặn');

const priv = (await db.query(`select has_function_privilege('anon', 'public.fco_gmail_status(text)', 'execute') a, has_function_privilege('anon', 'public.fco_signup_prepare(text, text, text)', 'execute') b`)).rows[0];
ok(priv.a && priv.b, 'Màn đăng ký (chưa đăng nhập) gọi được hai hàm');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
