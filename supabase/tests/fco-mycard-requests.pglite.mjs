// Sự kiện Tạo thẻ: mẫu điền thông tin (202612250003_fco_mycard_requests.sql + team color 202612250004): node fco-mycard-requests.pglite.mjs <thư mục dự án>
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
const MIG = '202612250003_fco_mycard_requests.sql';
ok(!errs.some(e => e.startsWith('202612250003')), `Migration chạy được ${errs.filter(e => e.startsWith('202612250003')).join(' ')}`);
ok(!errs.some(e => e.startsWith('202612250004')), 'Migration team color chạy được');
try { for (const f of [MIG, '202612250004_fco_mycard_team_color.sql', '202612260017_fco_mycard_universal_136.sql', '202612260017_fco_mycard_universal_136.sql']) await db.exec(readFileSync(`${dir}/${f}`, 'utf8')); ok(true, 'chạy lại được'); } catch (e) { ok(false, 'chạy lại: ' + e.message); process.exit(1); }
const ADMIN = 'eeeeeeee-0000-0000-0000-0000000000a1', P = 'eeeeeeee-0000-0000-0000-000000000001', Q = 'eeeeeeee-0000-0000-0000-000000000002', L = 'eeeeeeee-0000-0000-0000-000000000003';
for (const [u, e] of [[P, 'mycardplayeronetest@gmail.com'], [Q, 'mycardplayertwotest@gmail.com'], [L, 'mycardluxuryusertest@gmail.com'], [ADMIN, 'mycardadminusertest@gmail.com']]) await db.exec(`
  insert into auth.users(id, email) values ('${u}', '${e}');
  insert into public.fco_wallets(user_id) values ('${u}') on conflict (user_id) do nothing;
  insert into public.fco_verified_accounts(user_id) values ('${u}') on conflict do nothing;`);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
await db.exec(`update public.fco_wallets set account_tier = 'luxury', account_tier_until = null where user_id = '${L}'`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const topup = (uid, fc) => db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, created_at) values ($1, $2, 0, 'admin', now() - interval '1 minute')`, [uid, fc]);
const webp = n => 'data:image/webp;base64,' + Buffer.concat([Buffer.from('RIFF'), Buffer.from([1, 2, 3, 4]), Buffer.from('WEBP'), Buffer.alloc(n, 7)]).toString('base64');
const jpg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), Buffer.alloc(300, 3)]).toString('base64');
const info = { name: 'Bao Bao', ovr: 130, pos: 'ST', season: 'el', gold: '52', note: 'Cờ Việt Nam', club: 'Madrid', nation: 'Việt Nam' };
const send = (u, kind, i, photo) => call(u, 'public.fco_mycard_submit($1, $2::jsonb, $3)', [kind, JSON.stringify(i), photo]);
const later = () => db.exec(`update public.fco_mycard_requests set sent_at = sent_at - interval '1 minute' where true`);
const bad = async (msg, code, p) => { const x = await p; ok((x.e ?? '').includes(code), `${msg} ${x.e ? '' : '— KHÔNG BỊ CHẶN'}${x.e && !x.e.includes(code) ? x.e : ''}`); };

await bad('chưa có lượt thì không gửi được', 'FCO_MYCARD_NO_TURN', send(P, 'normal', info, webp(500)));
await topup(P, 20000);
await bad('không có vé vạn năng', 'FCO_MYCARD_NO_TURN', send(P, 'universal', info, webp(500)));
await bad('OVR vượt mức vé (133 > 132)', 'FCO_MYCARD_OVR', send(P, 'normal', { ...info, ovr: 133 }, webp(500)));
for (const [k, v] of [['name', ''], ['name', 'x'.repeat(25)], ['name', 'a\nb'], ['pos', 'SW'], ['season', "el'; drop"], ['gold', 'abc'], ['ovr', '1e2'], ['ovr', 59], ['note', 'x'.repeat(201)], ['club', 'x'.repeat(61)], ['nation', 'x'.repeat(41)], ['club', 'a\nb']]) await bad(`chặn ${k} = ${JSON.stringify(v).slice(0, 20)}`, 'FCO_MYCARD_INFO', send(P, 'normal', { ...info, [k]: v }, webp(500)));
await bad('thiếu thông tin', 'FCO_MYCARD_INFO', call(P, `public.fco_mycard_submit('normal', null, null)`));
await bad('thiếu ảnh', 'FCO_MYCARD_PHOTO', send(P, 'normal', info, null));
await bad('ảnh svg', 'FCO_MYCARD_PHOTO', send(P, 'normal', info, 'data:image/svg+xml;base64,' + Buffer.from('<svg/>'.repeat(50)).toString('base64')));
await bad('nội dung không phải ảnh', 'FCO_MYCARD_PHOTO', send(P, 'normal', info, 'data:image/png;base64,' + Buffer.alloc(400, 65).toString('base64')));
await bad('base64 hỏng', 'FCO_MYCARD_PHOTO', send(P, 'normal', info, 'data:image/png;base64,@@@@'));
await bad('ảnh quá lớn', 'FCO_MYCARD_PHOTO', send(P, 'normal', info, webp(1500001)));
let r = await send(P, 'normal', info, webp(1200000));
ok(!r.e && r.r.requests.length === 1 && r.r.requests[0].status === 'pending' && r.r.requests[0].photo && r.r.maxOvr === 132, 'gửi được, lượt chưa bị trừ ' + (r.e ?? ''));
ok(r.r?.requests[0].club === 'Madrid' && r.r.requests[0].nation === 'Việt Nam' && r.r.teamColor === true, 'lưu team color CLB + quốc gia');
await bad('gửi liên tục', 'FCO_MYCARD_TOO_FAST', send(P, 'normal', info, null));
await later();
r = await send(P, 'normal', { ...info, ovr: 132, pos: 'GK', gold: '57', club: undefined, nation: undefined }, null);
ok(r.r?.requests[0].club === '', 'bản game cũ không gửi team color vẫn được');
ok(!r.e && r.r.requests.length === 1 && r.r.requests[0].ovr === 132 && r.r.requests[0].photo, 'sửa thông tin, giữ ảnh cũ ' + (r.e ?? ''));
const id = r.r?.requests[0].id;
ok((await call(P, 'public.fco_mycard_photo($1)', [id])).r === webp(1200000), 'xem lại ảnh của mình, đúng từng byte');
ok((await call(L, 'public.fco_mycard_photo($1)', [id])).r === null, 'người khác không xem được ảnh');
for (const f of [`public.fco_admin_mycard_photo(${id})`, 'public.fco_admin_mycard_pending()', `public.fco_admin_mycard_return(${id}, 'x')`]) ok(!!(await call(P, f)).e, 'người chơi không gọi được ' + f);
await db.exec('set role authenticated'); await as(P);
for (const q of ['select * from public.fco_mycard_requests', 'select * from public.fco_mycard_photos', `select public.fco_mycard_photo_url(${id})`]) { let e = ''; try { await db.query(q); } catch (x) { e = x.message; } ok(e.includes('permission denied'), 'chặn đọc thẳng: ' + q); }
await db.exec('reset role');
ok((await call(ADMIN, 'public.fco_admin_mycard_pending()')).r === 1 && (await call(ADMIN, 'public.fco_admin_mycard_photo($1)', [id])).r?.startsWith('data:image/webp;base64,'), 'admin: 1 thông tin chờ, xem được ảnh');
r = await call(ADMIN, `public.fco_admin_mycard_return($1, 'Ảnh mờ')`, [id]);
ok(r.r?.players.find(p => p.id === P)?.requests[0].reason === 'Ảnh mờ' && (await call(ADMIN, 'public.fco_admin_mycard_pending()')).r === 0, 'admin yêu cầu sửa');
await later(); r = await send(P, 'normal', info, jpg);
ok(r.r?.requests[0].status === 'pending' && r.r.requests[0].reason === '', 'gửi lại sau khi sửa ' + (r.e ?? ''));
await bad('vé vạn năng OVR 137', 'FCO_MYCARD_OVR', send(L, 'universal', { ...info, ovr: 137 }, jpg));   // 202612260017: tối đa 136
r = await send(L, 'universal', { ...info, ovr: 136, club: 'Barcelona' }, jpg); ok(r.r?.requests[0].club === 'Barcelona' && r.r.requests[0].ovr === 136 && !r.e, 'vé vạn năng OVR 136 ' + (r.e ?? ''));
// Đã tạo thẻ → đóng; trả vé → mở lại; vé mới → thông tin mới, ảnh cũ bị xoá.
r = await call(ADMIN, `public.fco_admin_mycard_use($1::uuid, 'normal', true, 130, '')`, [P]);
ok(r.r?.players.find(p => p.id === P)?.requests[0].status === 'done', 'Đã tạo thẻ → đóng thông tin ' + (r.e ?? ''));
ok(r.r?.players.find(p => p.id === L)?.requests[0].status === 'pending', 'không đụng thông tin người khác');
await bad('hết lượt', 'FCO_MYCARD_NO_TURN', send(P, 'normal', info, jpg));
await bad('thông tin đã đóng thì không yêu cầu sửa được', 'FCO_MYCARD_CLOSED', call(ADMIN, `public.fco_admin_mycard_return($1, 'x')`, [id]));
r = await call(ADMIN, `public.fco_admin_mycard_use($1::uuid, 'normal', false)`, [P]);
ok(r.r?.players.find(p => p.id === P)?.requests[0].status === 'pending' && r.r.players.find(p => p.id === P).maxOvr === 132, 'trả vé → mở lại thông tin, còn lượt');
await call(ADMIN, `public.fco_admin_mycard_use($1::uuid, 'normal', true, 130, '')`, [P]);
await db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, created_at) values ($1, 10000, 0, 'admin', now() + interval '1 second')`, [P]);
r = await send(P, 'normal', info, jpg);
ok(!r.e && r.r.requests[0].id !== id && (await call(P, 'public.fco_mycard_photo($1)', [id])).r === null, 'lượt mới → thông tin mới, xoá ảnh thẻ cũ ' + (r.e ?? ''));
await call(ADMIN, `public.fco_admin_mycard_use($1::uuid, 'universal', true, 150, '')`, [L]);
await bad('vé vạn năng dùng rồi', 'FCO_MYCARD_NO_TURN', send(L, 'universal', info, jpg));
await db.exec(`delete from auth.users where id = '${P}'`);
ok((await db.query('select count(*)::int n from public.fco_mycard_photos f join public.fco_mycard_requests q on q.id = f.request_id where q.user_id = $1', [P])).rows[0].n === 0, 'xoá tài khoản xoá thông tin + ảnh');
console.log(fails ? `CÓ ${fails} LỖI` : 'TẤT CẢ ĐẠT');
process.exit(fails ? 1 : 0);
