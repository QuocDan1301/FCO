// Đường chuyền siêu sao · Vòng Quay Đặc Biệt (202612040006_fco_dcss_wheel.sql). Chạy: node supabase/tests/fco-dcss-wheel.pglite.mjs <thư mục dự án>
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
const P = '00000000-0000-0000-0000-0000000000c1', Q = '00000000-0000-0000-0000-0000000000c2';
let ran0006 = false;
for (const f of files) {
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006')) text = strip(text);
  if (f.startsWith('202612040006') && !ran0006) {
    // Trước 0006: Q đã trả FC 10 + 1 + 1 lượt (sổ cái 'dcss') và 1 lượt đặc biệt → sau 0006 paid_plays = 12.
    await db.query(`insert into auth.users(id, email) values ($1, 'dcsswh1@gmail.com'), ($2, 'dcsswh2@gmail.com')`, [P, Q]);
    await db.query(`select set_config('test.uid', $1, false)`, [Q]);
    await db.query(`select public.fco_wallet_lock(auth.uid())`);
    await db.query(`update public.fco_wallets set fc = 100000000 where user_id = $1`, [Q]);
    await db.query(`update public.fco_dcss_state set open = true where id = 1`);
    for (const n of [10, 1, 1]) await db.query(`select public.fco_dcss_play($1)`, [n]);
    await db.query(`update public.fco_dcss_players set special = 1 where user_id = $1`, [Q]);
    await db.query(`select public.fco_dcss_play_ex(1, null, true)`);
    ran0006 = true;
  }
  // Máy thử không có gói dcssm-* / thẻ NARUTO, TSUBASA: bỏ bước chặn của 202612040009 / 202612040011.
  if (f.startsWith('202612040009')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then');
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then'); // máy thử không có G. Bale ML
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then'); // máy thử không có gói dcssm-* / thẻ EL của quà mốc
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then'); // máy thử không có gói dcsst-tkl-c5-13
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then"); // máy thử không có gói dcsst-ty26-all-12 / c4-11
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith('20261204')), `Migration DCSS chạy được ${errs.filter(e => e.startsWith('20261204')).join(' ')}`);
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const fcOf = async uid => Number((await db.query(`select fc from public.fco_wallets where user_id = $1`, [uid])).rows[0].fc);
const wheel = async uid => (await call(uid, `public.fco_dcss_config()`)).r.state.wheel;

ok((await wheel(Q)).plays === 12, `Lượt trả FC trước migration tính lại từ sổ cái: 12 (không tính lượt đặc biệt) — được ${(await wheel(Q)).plays}`);
// Chạy lại 0006: không đổi số lượt (không cộng lặp).
await db.exec(strip(readFileSync(`${dir}/202612040006_fco_dcss_wheel.sql`, 'utf8').replace(/\r\n/g, '\n')));
ok((await wheel(Q)).plays === 12, 'Chạy lại migration: số lượt giữ nguyên 12');
const cfg = (await call(Q, `public.fco_dcss_config()`)).r;
ok(JSON.stringify(cfg.wheel.goals) === '[5,10,15,20,25,30,35,40,45,50]' && cfg.wheel.bonusAt === 50, 'Cấu hình gửi luật vòng quay');

await call(P, `public.fco_wallet_lock(auth.uid())`);
await db.query(`update public.fco_wallets set fc = 100000000 where user_id = $1`, [P]);
let w = await wheel(P), r;
ok(w.plays === 0 && w.tickets === 0 && w.claimed.length === 0 && w.spins === 0, 'Tài khoản mới: 0 lượt, 0 vé');
ok((await call(P, `public.fco_dcss_wheel_claim(null)`)).e?.includes('FCO_DCSS_WHEEL_LOCKED'), 'Chưa đủ 5 lượt: không nhận được');
ok((await call(P, `public.fco_dcss_wheel_spin(1)`)).e?.includes('FCO_DCSS_NO_TICKET'), 'Không có lượt quay: không quay được');
for (const n of [0, 2, 12, null]) ok((await call(P, `public.fco_dcss_wheel_spin($1)`, [n])).e?.includes('FCO_BAD_COUNT'), `Quay ${n} lần không hợp lệ`);
for (const g of [0, 7, 55]) ok((await call(P, `public.fco_dcss_wheel_claim($1)`, [g])).e?.includes('FCO_BAD_COUNT'), `Mốc ${g} không hợp lệ`);

// Lượt đặc biệt không tính; lượt dùng thẻ giảm giá có tính.
await db.query(`insert into public.fco_dcss_players (user_id) values ($1) on conflict do nothing`, [P]);
await db.query(`update public.fco_dcss_players set special = 20, coupons = '{25}' where user_id = $1`, [P]);
r = await call(P, `public.fco_dcss_play_ex(10, null, true)`);
ok(r.r && (await wheel(P)).plays === 0, 'Lượt chơi đặc biệt không tính vào Tích Lũy Vé');
r = await call(P, `public.fco_dcss_play_ex(10, 25, false)`);
ok(r.r && (await wheel(P)).plays === 10, 'Lượt trả FC có thẻ giảm giá vẫn tính');
ok((await call(P, `public.fco_dcss_wheel_claim(15)`)).e?.includes('FCO_DCSS_WHEEL_LOCKED'), 'Mốc 15 chưa đạt (10 lượt)');
r = await call(P, `public.fco_dcss_wheel_claim(10)`);
ok(r.r && JSON.stringify(r.r.claimed) === '[10]' && r.r.tickets === 1 && r.r.state.wheel.tickets === 1, 'Nhận riêng mốc 10: +1 lượt quay');
ok((await call(P, `public.fco_dcss_wheel_claim(10)`)).e?.includes('FCO_DCSS_WHEEL_LOCKED'), 'Mốc đã nhận: không nhận lại');
r = await call(P, `public.fco_dcss_wheel_claim(null)`);
ok(r.r && JSON.stringify(r.r.claimed) === '[5]' && r.r.state.wheel.tickets === 2 && JSON.stringify(r.r.state.wheel.claimed) === '[5,10]', 'Nhận tất cả: mốc 5 còn lại → 2 lượt');

// Chơi tới 100 lượt trả FC: mốc tối đa 50, mốc 50 cho 2 lượt → tổng 11.
await call(P, `public.fco_dcss_play(100)`);
r = await call(P, `public.fco_dcss_wheel_claim(null)`);
ok(r.r && r.r.claimed.length === 8 && r.r.tickets === 9 && r.r.state.wheel.tickets === 11 && r.r.state.wheel.plays === 110, 'Mốc 15 → 50 (mốc 50 = 2 lượt): tổng 11 lượt quay, không có mốc sau 50');
ok((await call(P, `public.fco_dcss_wheel_claim(null)`)).e?.includes('FCO_DCSS_WHEEL_LOCKED'), 'Đã nhận hết 10 mốc: không còn gì để nhận');

// Quay 11 lần: dùng hết 11 lượt, quà FC vào ví đúng tổng, gói trong bảng.
const fc0 = await fcOf(P);
r = await call(P, `public.fco_dcss_wheel_spin(11)`);
const sp = r.r?.spins ?? [];
const fcSum = sp.reduce((s, x) => s + (x.reward.fc ?? 0), 0);
ok(sp.length === 11 && r.r.state.wheel.tickets === 0 && r.r.state.wheel.spins === 11, 'Quay 11 lần: hết lượt, đã quay 11 ' + (r.e ?? ''));
const table = (await db.query(`select idx, reward, weight from public.fco_dcss_wheel order by idx`)).rows;
ok(sp.every(x => x.slot >= 0 && x.slot < 10 && (x.reward.fc ? x.reward.fc === table[x.slot].reward.fc : x.reward.pack === table[x.slot].reward.pack && x.reward.count === 1)), 'Mỗi lần quay trả đúng ô trong bảng quà');
ok(await fcOf(P) === fc0 + fcSum, `Quà FC vào ví đúng tổng (${fcSum} FC)`);
ok((await call(P, `public.fco_dcss_wheel_spin(1)`)).e?.includes('FCO_DCSS_NO_TICKET'), 'Hết lượt: không quay thêm');

// Phân bố: 20.000 lần chọn ô theo weight.
const ws = table.map(t => t.weight);
const N = 20000;
const counts = (await db.query(`select s, count(*)::int n from (select public.fco_bilac_pick(10, $1::integer[]) s from generate_series(1, ${N})) x group by s order by s`, [ws])).rows;
const tot = ws.reduce((a, b) => a + b, 0);
ok(tot === 10000 && counts.every(c => Math.abs(c.n / N - ws[c.s] / tot) < 0.012), 'Tỷ lệ ô theo weight (tổng 10.000 phần vạn): ' + counts.map(c => `${c.s}:${(c.n / N * 100).toFixed(1)}%`).join(' '));

// Sự kiện đóng: người thường không nhận / quay được.
await db.query(`update public.fco_dcss_state set open = false where id = 1`);
await db.query(`delete from public.fco_admins where user_id = $1`, [P]).catch(() => {});
ok((await call(P, `public.fco_dcss_wheel_spin(1)`)).e?.includes('FCO_EVENT_CLOSED') || (await db.query(`select exists(select 1 from public.fco_admins where user_id = $1) a`, [P])).rows[0].a, 'Sự kiện đóng: không quay được');
const anon = (await db.query(`select has_function_privilege('anon', 'public.fco_dcss_wheel_spin(integer)', 'execute') a, has_function_privilege('authenticated', 'public.fco_dcss_wheel_spin(integer)', 'execute') b, has_function_privilege('authenticated', 'public.fco_dcss_view(uuid)', 'execute') c`)).rows[0];
ok(!anon.a && anon.b && !anon.c, 'Quyền: anon không gọi được, authenticated gọi được spin, view nội bộ');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);