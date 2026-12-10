// Phiếu giảm thuế nhận ở quà mốc Cờ tỷ phú: nhận → nằm trong kho máy chủ → game gửi bản lưu cũ không làm mất → dùng được khi bán.
// Chạy: node ctp-voucher-e2e.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < '202612090005' /* từ 202612090005 thuế tính lúc nhận BP: bài này thử luật thuế lúc bán của bản trước đó */).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 120)); try { await db.exec('rollback'); } catch {} }
}
console.log('migration lỗi (máy thử thiếu dữ liệu, bỏ qua):', errs.length);
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
const P = 'eeeeeeee-0000-0000-0000-000000000001', S = 'eeeeeeee-0000-0000-0000-000000000002';
const prices = Array.from({ length: 13 }, (_, i) => Math.round(100000 * 1.5 ** i));
const ovrs = Array.from({ length: 13 }, (_, i) => 100 + i);
const card = uid => ({ uid, playerId: 10, level: 1, received: 0 });
const save = cards => JSON.stringify({ version: '1', inv: '1', balance: 100_000_000, cards, history: [] });
await db.exec(`
  insert into auth.users(id, email) values ('${P}', 'ctpvoucher@gmail.com'), ('${S}', 'ctpvouchersvip@gmail.com');
  update public.fco_inventory set version = 'v1', enforced = true,
    rules = '{"marketFee":40,"sellBand":10,"maxLevel":13,"maxBulkSell":99,"flatPrice":0,"priceEpoch":0,"pricePeriodMs":18000000,"priceSwing":0,"membership":{"svip":30,"premium":50}}' where id = 1;
  insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance, grp) values (10, 'Phoi', '{${ovrs}}', '{${prices}}', true, 0, 1);
  insert into public.fco_game_saves(user_id, revision, data) values
    ('${P}', 1, '${save(['a', 'b', 'c', 'd', 'e'].map(card))}'), ('${S}', 1, '${save(['s1', 's2'].map(card))}');
  insert into public.fco_wallets(user_id) values ('${P}'), ('${S}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 100000 where user_id in ('${P}', '${S}');
  update public.fco_wallets set svip_until = now() + interval '3 days' where user_id = '${S}';
  update public.fco_ctp_state set open = true where id = 1;
`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const vouchers = async uid => (await db.query(`select data->'taxVouchers' v, revision, data from public.fco_game_saves where user_id = $1`, [uid])).rows[0];
const ref = Number((await db.query(`select public.fco_inv_price(10, 1) r`)).rows[0].r);
const sell = (uid, cu, v) => call(uid, `public.fco_mkt_sell('v1', $1::jsonb, $2)`, [JSON.stringify([{ uid: cu, price: ref }]), v]);
const tax = async uid => Number((await db.query(`select tax from public.fco_mkt_orders where user_id = $1 order by id desc limit 1`, [uid])).rows[0]?.tax);

// 1) Chơi 1 lượt trả FC rồi nhận mốc 1 điểm (phiếu 30 %), mốc đặc biệt 9.000 (phiếu 35 %), 12.600 huy hiệu (phiếu 40 %).
for (const u of [P, S]) {
  const play = await call(u, `public.fco_ctp_play(1, 'fc')`);
  ok(!play.e, `lắc 1 lượt trả FC ${play.e ?? ''}`);
  await db.query(`update public.fco_wallets set ctp_points = 63000 where user_id = $1`, [u]);
}
const c0 = await call(P, `public.fco_ctp_claim(0, '{0}')`);
ok(!c0.e && c0.r.rewards.some(r => r.voucher === 30), `mốc 1 điểm trả phiếu 30% ${c0.e ?? ''}`);
ok(c0.r?.save != null, 'máy chủ trả bản lưu mới sau khi nhận mốc (kho máy chủ giữ)');
const c24 = await call(P, `public.fco_ctp_claim(24, '{0}')`);
ok(!c24.e && c24.r.rewards.some(r => r.voucher === 35), `mốc 9.000 trả phiếu 35% ${c24.e ?? ''}`);
const c26 = await call(P, `public.fco_ctp_claim(26, '{0}')`);
ok(!c26.e && c26.r.rewards.some(r => r.voucher === 40), `mốc 12.600 (huy hiệu) trả phiếu 40% ${c26.e ?? ''}`);
let row = await vouchers(P);
ok(JSON.stringify(row.v) === JSON.stringify({ '30': 1, '35': 1, '40': 1 }), 'kho máy chủ có đủ 3 phiếu: ' + JSON.stringify(row.v));
ok(JSON.stringify(c26.r.save.data.taxVouchers) === JSON.stringify(row.v), 'bản lưu trả về game cũng có đủ 3 phiếu');

// 2) Game gửi bản lưu KHÔNG có phiếu 35 / 40 (đúng lỗi cũ phía game), không có phiếu nào, hoặc tự thêm phiếu: máy chủ giữ số của mình.
for (const [name, tv] of [['thiếu 35/40', { '30': 1 }], ['không có mục phiếu', undefined], ['mục phiếu rỗng', {}], ['tự thêm 99 phiếu', { '40': 99 }]]) {
  row = await vouchers(P);
  const data = { ...row.data, sound: name.length % 2 === 0, note: name }; if (tv === undefined) delete data.taxVouchers; else data.taxVouchers = tv;
  const r = await call(P, `public.fco_commit_save($1::jsonb, $2)`, [JSON.stringify(data), row.revision]);
  row = await vouchers(P);
  ok(!r.e && JSON.stringify(row.v) === JSON.stringify({ '30': 1, '35': 1, '40': 1 }), `game gửi bản lưu ${name}: máy chủ vẫn giữ ${JSON.stringify(row.v)} ${r.e ?? ''}`);
}

// 3) Dùng phiếu khi bán: thuế gốc 40 % → 35 % còn 26 %, 40 % còn 24 %, 30 % còn 28 %; mỗi lần trừ đúng 1 phiếu.
for (const [cu, v, want] of [['a', 35, 26], ['b', 40, 24], ['c', 30, 28]]) {
  const r = await sell(P, cu, v);
  ok(!r.e && await tax(P) === want, `bán có phiếu ${v}%: thuế ${await tax(P)}% (mong ${want}%) ${r.e ?? ''}`);
}
row = await vouchers(P);
ok(JSON.stringify(row.v ?? {}) === '{}', 'dùng xong cả 3 phiếu: kho còn ' + JSON.stringify(row.v));
let r = await sell(P, 'd', 40);
ok(/FCO_NO_VOUCHER/.test(r.e ?? ''), `hết phiếu thì báo không còn phiếu (${r.e ?? 'không lỗi'})`);

// 4) Có gói SVIP Class (thuế 28 %): phiếu 30 % (28 %) không thấp hơn → báo vô dụng, GIỮ phiếu; phiếu 35 % → 26 %.
await call(S, `public.fco_ctp_claim(0, '{0}')`); await call(S, `public.fco_ctp_claim(24, '{0}')`);
r = await sell(S, 's1', 30);
ok(/FCO_VOUCHER_USELESS/.test(r.e ?? ''), `SVIP + phiếu 30%: báo không giảm thêm (${r.e ?? 'không lỗi'})`);
ok((await vouchers(S)).v?.['30'] === 1, 'SVIP + phiếu 30%: phiếu không bị trừ');
r = await sell(S, 's1', 35);
ok(!r.e && await tax(S) === 26, `SVIP + phiếu 35%: thuế ${await tax(S)}% (mong 26%) ${r.e ?? ''}`);
console.log(fails ? `CÓ ${fails} LỖI` : 'ALL PASS');
process.exit(fails ? 1 : 0);
