// Đổi bài Sổ sưu tầm: chỉ lá dư, hai bên xác nhận, nhiều lá, lịch sử (202612270012_fco_album_trade_confirm.sql, 5 lần / ngày từ 202612300016). Chạy: node fco-album-trade.pglite.mjs <thư mục dự án>
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2];
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text unique, created_at timestamptz not null default now(), banned_until timestamptz, encrypted_password text, updated_at timestamptz, email_change text default '', raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz, last_sign_in_at timestamptz);
  create schema storage; create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (bucket_id text references storage.buckets(id), name text); alter table storage.objects enable row level security;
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
const NAME = '202612270012_fco_album_trade_confirm.sql', OLD = readFileSync(`${dir}/202612270011_fco_album.sql`, 'utf8'), SQL = readFileSync(`${dir}/${NAME}`, 'utf8');
ok(!errs.some(e => e.startsWith(NAME)), 'migration đổi bài mới chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
const U = '00000000-0000-0000-0000-00000000000b', V = '00000000-0000-0000-0000-00000000000c', S = '00000000-0000-0000-0000-00000000000d', W = '00000000-0000-0000-0000-00000000000e';
const all = [U, V, S, W];
for (const [i, id] of all.entries()) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, `playerlog0${i + 1}@gmail.com`]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [id]);
}
await db.query(`insert into public.fco_sub_accounts(user_id) values ($1)`, [S]);
const as = async (role, id = '') => { await db.exec(`reset role; select set_config('test.uid', '${id}', false); set role ${role}`); };
const admin = async (sql, args) => { await db.exec('reset role'); return (await db.query(sql, args)).rows; };
const rpc = async (id, fn, ...args) => { await as('authenticated', id); return (await db.query(`select public.${fn}(${args.map((_, i) => '$' + (i + 1))}) r`, args)).rows[0].r; };
const fail = async (re, f, m) => { let e = null; try { await f(); } catch (x) { e = x.message; } ok(e && re.test(e), `${m}${e && re.test(e) ? '' : ' → ' + e}`); };
const owned = async id => Object.fromEntries((await admin(`select card_id, n from public.fco_album_owned where user_id = $1`, [id])).map(r => [r.card_id, r.n]));
const setOwned = async (id, map) => { await admin(`delete from public.fco_album_owned where user_id = $1`, [id]); for (const [c, n] of Object.entries(map)) await admin(`insert into public.fco_album_owned(user_id, card_id, n) values ($1, $2, $3)`, [id, +c, n]); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Thẻ 1–4 Common, 5–6 Rare, 9 ở trang ẩn
await admin(`insert into public.fco_album_pages(id, name, sort, active) values ('a', 'Trang A', 1, true), ('c', 'Trang C', 3, false)`);
for (const [id, r] of [[1, 1], [2, 1], [3, 1], [4, 1], [5, 3], [6, 3]]) await admin(`insert into public.fco_album_cards(id, page_id, name, rarity, sort) values ($1, 'a', $2, $3, $1)`, [id, 'A' + id, r]);
await admin(`insert into public.fco_album_cards(id, page_id, name, rarity) values (9, 'c', 'C9', 1)`);

// Máy chủ đã chạy bản cũ và đang giữ bài: nâng cấp thì trả lại
await db.exec('reset role'); await db.exec(OLD); await setOwned(U, { 1: 2 });
await admin(`insert into public.fco_album_trades(user_id, give_card, want_card, expires_at) values ($1, 1, 2, now() + interval '1 day'), ($1, 1, 3, now() + interval '1 day')`, [U]);
await db.exec(SQL); ok((await owned(U))[1] === 4, 'nâng từ bản cũ: trả lại bài đang bị giữ');
await db.exec(SQL); ok((await owned(U))[1] === 4, 'chạy lại không trả hai lần');
await db.exec(readFileSync(`${dir}/202612300016_fco_album_trade_5.sql`, 'utf8'));   // chạy lại 0011 / 0012 thì phải chạy lại 0016
ok((await admin(`select to_regclass('public.fco_album_trades') t`))[0].t === null, 'bỏ bảng đổi bài cũ');
await admin(`update public.fco_album_config set open = true where id = 1`);
for (const t of ['posts', 'offers', 'trade_log']) { await as('authenticated', U); await fail(/permission denied/, () => db.query(`select * from public.fco_album_${t}`), `không đọc thẳng bảng ${t}`); }
await as('authenticated', U); await fail(/permission denied/, () => db.query(`select public.fco_album_pool(null)`), 'không gọi hàm nội bộ');

// Đăng tin
await setOwned(U, { 1: 2, 5: 3, 2: 1 }); await setOwned(V, { 3: 2, 4: 3, 6: 2, 2: 1 }); await setOwned(W, { 3: 2 });
await fail(/FCO_ALBUM_SPARE/, () => rpc(U, 'fco_album_post', [3], [2]), 'tin ghi lá đưa không dư: chặn');
await fail(/FCO_ALBUM_BAD/, () => rpc(U, 'fco_album_post', [9], []), 'tìm lá trang ẩn');
await fail(/FCO_ALBUM_BAD/, () => rpc(U, 'fco_album_post', [], []), 'tin không có lá cần');
await fail(/FCO_ALBUM_BAD/, () => rpc(U, 'fco_album_post', [3, 3], []), 'lá trùng');
await fail(/FCO_ALBUM_BAD/, () => rpc(U, 'fco_album_post', [1, 2, 3, 4, 5, 6], []), 'quá 5 lá');
await fail(/FCO_ALBUM_BAD/, () => rpc(U, 'fco_album_post', [1], [1]), 'vừa cần vừa đưa một lá');
await fail(/FCO_ALBUM_RARITY/, () => rpc(U, 'fco_album_post', [3], [5]), 'lá đưa khác hẳn độ hiếm');
await fail(/FCO_SUB_ACCOUNT/, () => rpc(S, 'fco_album_post', [3], []), 'acc phụ không đăng tin');
let r = await rpc(U, 'fco_album_post', [3, 4, 6], []); const post = r.mine[0].id;
ok(r.mine[0].any && eq(r.mine[0].pool, [5, 1]) && eq(await owned(U), { 1: 2, 5: 3, 2: 1 }), 'đăng tin tìm 3 lá: không giữ bài, lá đưa lấy theo lá dư');
r = await rpc(V, 'fco_album_trades', true); ok(r.others.length === 1 && r.others[0].id === post && r.others[0].offers.length === 0 && !JSON.stringify(r).includes('@'), 'người khác thấy tin, không lộ email');

// Đề nghị (xác nhận lần 1)
await fail(/FCO_ALBUM_TRADE_SELF/, () => rpc(U, 'fco_album_offer', post, [3], [1]), 'không đề nghị với tin của mình');
await fail(/FCO_ALBUM_RARITY/, () => rpc(V, 'fco_album_offer', post, [3], [5]), 'Common đổi Rare: chặn');
await fail(/FCO_ALBUM_RARITY/, () => rpc(V, 'fco_album_offer', post, [3, 4], [1]), 'số lá lệch: chặn');
await fail(/FCO_ALBUM_OFFER_STALE/, () => rpc(V, 'fco_album_offer', post, [3], [2]), 'xin lá chủ tin không dư');
await fail(/FCO_ALBUM_BAD/, () => rpc(V, 'fco_album_offer', post, [2], [1]), 'đưa lá không có trong tin');
await fail(/FCO_ALBUM_SPARE/, () => rpc(W, 'fco_album_offer', post, [4], [1]), 'người gửi không có lá dư');
await fail(/FCO_SUB_ACCOUNT/, () => rpc(S, 'fco_album_offer', post, [3], [1]), 'acc phụ không gửi đề nghị');
r = await rpc(V, 'fco_album_offer', post, [3, 6], [1, 5]); const of1 = r.sent[0].id;
ok(r.sent[0].status === 'pending' && r.sent[0].ok && eq(await owned(V), { 3: 2, 4: 3, 6: 2, 2: 1 }), 'gửi đề nghị 2 lá đổi 2 lá: chưa đổi gì');
await fail(/FCO_ALBUM_OFFER_SENT/, () => rpc(V, 'fco_album_offer', post, [4], [1]), 'mỗi tin một đề nghị đang chờ');
r = await rpc(W, 'fco_album_offer', post, [3], [1]); const of2 = r.sent[0].id;
ok((await rpc(U, 'fco_album_state')).state.news === 2, 'chủ tin thấy 2 đề nghị chờ');
await fail(/FCO_ALBUM_TRADE_GONE/, () => rpc(V, 'fco_album_offer_answer', of1, true), 'người gửi không tự xác nhận thay chủ tin');
await fail(/FCO_ALBUM_TRADE_GONE/, () => rpc(W, 'fco_album_offer_answer', of1, true), 'người thứ ba không xác nhận được');

// Xác nhận lần 2
r = await rpc(U, 'fco_album_offer_answer', of1, true);
ok(eq(await owned(U), { 1: 1, 2: 1, 3: 1, 5: 2, 6: 1 }) && eq(await owned(V), { 1: 1, 2: 1, 3: 1, 4: 3, 5: 1, 6: 1 }), 'chủ tin xác nhận: hai bên nhận đúng 2 lá');
ok(eq(r.mine[0].want, [4]) && r.state.day.trades === 1, 'tin còn lại lá chưa tìm được');
ok(r.history.length === 1 && eq(r.history[0].gave, [1, 5]) && eq(r.history[0].got, [3, 6]), 'lịch sử của chủ tin');
r = await rpc(V, 'fco_album_trades', true); ok(eq(r.history[0].gave, [3, 6]) && r.sent[0].status === 'done' && r.sent[0].fresh && r.state.day.trades === 1 && r.state.news === 0, 'lịch sử + kết quả của người gửi');
await fail(/FCO_ALBUM_TRADE_GONE/, () => rpc(U, 'fco_album_offer_answer', of1, true), 'không xác nhận hai lần');
await fail(/FCO_ALBUM_OFFER_STALE/, () => rpc(U, 'fco_album_offer_answer', of2, true), 'lá không còn dư / không còn cần: không đổi');
ok((await owned(W))[3] === 2, 'đề nghị lỗi giữ nguyên bài');
r = await rpc(U, 'fco_album_offer_answer', of2, false); ok(r.mine[0].offers.length === 0, 'từ chối');
ok((await rpc(W, 'fco_album_state')).state.news === 1, 'người gửi được báo bị từ chối');

// Người gửi tiêu mất lá dư sau khi gửi
await setOwned(U, { 1: 5 }); await setOwned(V, { 4: 2 });
r = await rpc(V, 'fco_album_offer', post, [4], [1]); const of3 = r.sent[0].id; await setOwned(V, { 4: 1 });
ok((await rpc(U, 'fco_album_trades', true)).mine[0].offers[0].ok === false, 'đề nghị hết hiệu lực được đánh dấu');
await fail(/FCO_ALBUM_OFFER_STALE/, () => rpc(U, 'fco_album_offer_answer', of3, true), 'người gửi hết lá dư: không đổi'); await setOwned(V, { 4: 2 });
await admin(`update public.fco_album_days set trades = 4 where user_id in ($1, $2)`, [U, V]); ok((await rpc(U, 'fco_album_state')).state.day.trades === 4 && (await rpc(U, 'fco_album_state')).state.rules.trade.daily === 5, 'giới hạn 5 lần / ngày');
await admin(`update public.fco_album_days set trades = 0 where user_id = $1`, [U]);
await admin(`update public.fco_album_days set trades = 5 where user_id = $1`, [V]); await fail(/FCO_ALBUM_TRADE_OTHER/, () => rpc(U, 'fco_album_offer_answer', of3, true), 'người gửi đã đủ 5 giao dịch / ngày');
await admin(`update public.fco_album_days set trades = 0 where user_id = $1`, [V]); await admin(`update public.fco_album_days set trades = 5 where user_id = $1`, [U]);
await fail(/FCO_ALBUM_TRADE_DAILY/, () => rpc(U, 'fco_album_offer_answer', of3, true), 'chủ tin đã đủ 5 giao dịch / ngày'); await admin(`update public.fco_album_days set trades = 0 where user_id = $1`, [U]);
r = await rpc(U, 'fco_album_offer_answer', of3, true); ok(r.mine.length === 0 && r.history.length === 2, 'tìm đủ lá thì tin tự đóng');

// Tin ghi sẵn lá đưa, huỷ, hết hạn, giới hạn
await setOwned(U, { 1: 5, 2: 5 }); await setOwned(V, { 3: 5, 4: 5 });
r = await rpc(U, 'fco_album_post', [3, 4], [1]); const p2 = r.mine[0].id; ok(eq(r.mine[0].pool, [1]) && !r.mine[0].any, 'tin ghi sẵn lá đưa');
await fail(/FCO_ALBUM_OFFER_STALE/, () => rpc(V, 'fco_album_offer', p2, [3], [2]), 'chỉ xin được lá đã ghi trong tin');
r = await rpc(V, 'fco_album_offer', p2, [3], [1]); r = await rpc(V, 'fco_album_offer_cancel', r.sent[0].id); ok(r.sent[0].status === 'cancelled', 'người gửi rút đề nghị');
await rpc(V, 'fco_album_offer', p2, [4], [1]);
await fail(/FCO_ALBUM_TRADE_GONE/, () => rpc(V, 'fco_album_post_cancel', p2), 'không huỷ tin của người khác');
r = await rpc(U, 'fco_album_post_cancel', p2); ok(r.mine.length === 0 && (await rpc(V, 'fco_album_trades', true)).sent[0].status === 'closed', 'huỷ tin: đề nghị đang chờ đóng theo');
for (let i = 0; i < 3; i++) await rpc(U, 'fco_album_post', [3], []);
await fail(/FCO_ALBUM_TRADE_OPEN/, () => rpc(U, 'fco_album_post', [4], []), 'tối đa 3 tin');
const p3 = (await rpc(V, 'fco_album_trades', true)).others[0].id; const of4 = (await rpc(V, 'fco_album_offer', p3, [3], [1])).sent[0].id;
await admin(`update public.fco_album_posts set expires_at = now() - interval '1 minute' where status = 'open'`);
r = await rpc(V, 'fco_album_trades', true); ok(r.others.length === 0 && r.sent[0].status === 'closed', 'tin hết hạn không hiện nữa');
await fail(/FCO_ALBUM_TRADE_GONE/, () => rpc(U, 'fco_album_offer_answer', of4, true), 'tin hết hạn không xác nhận được');
ok((await rpc(U, 'fco_album_post', [3], [])).mine.length === 1, 'hết hạn thì đăng tin mới được');

// Tổng số bài không đổi, tra cứu của admin
const Q = readFileSync(`${root}/supabase/queries/doi-bai-suu-tam.sql`, 'utf8');
await admin(`insert into public.fco_devices(user_id, device) values ($1, 'may-1'), ($2, 'may-1')`, [U, V]);
let q = await admin(Q); ok(q.length === 2 && q[1]['chủ tin đưa'].includes('A5 [Rare]') && q[0]['cần xem'].includes('chung thiết bị'), 'admin tra được lịch sử + dấu hiệu chung thiết bị');
await admin(`delete from auth.users where id = $1`, [V]); q = await admin(Q);
ok(q.length === 2 && q[0]['người gửi đề nghị'] === 'đã xoá tài khoản' && (await rpc(U, 'fco_album_trades', true)).history.length === 2, 'xoá tài khoản vẫn còn lịch sử');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
