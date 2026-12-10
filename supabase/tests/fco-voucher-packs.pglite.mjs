// Phiếu giảm thuế admin tạo như gói (202612010001_fco_voucher_packs.sql): đồng bộ dữ liệu, mua, Dùng, bán với phiếu 50 % / 100 %.
// Chạy: node voucher-packs.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
const SKIP = (process.env.SKIP || '').split(',').filter(Boolean);
// Bài này kiểm tra thuế + phiếu trừ LÚC BÁN (cách cũ); từ 202612090005 thuế tính lúc nhận BP (fco-market-tax-at-claim.pglite.mjs) nên dừng trước migration đó.
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < '202612090005' && !SKIP.some(k => f.startsWith(k))).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
ok(!errs.some(e => e.startsWith('202612010001')), 'Migration 202612010001 chạy được ' + errs.filter(e => e.startsWith('202612010001')).join(' | '));
try { await db.exec(readFileSync(`${dir}/202612010001_fco_voucher_packs.sql`, 'utf8')); ok(true, 'Chạy lại lần 2 không lỗi'); } catch (e) { ok(false, 'Chạy lại: ' + e.message); try { await db.exec('rollback'); } catch {} }
const A = 'bbbbbbbb-0000-0000-0000-0000000000a1', P = 'bbbbbbbb-0000-0000-0000-000000000001';
const prices = Array.from({ length: 13 }, (_, i) => Math.round(100000 * 1.5 ** i)), ovrs = Array.from({ length: 13 }, (_, i) => 100 + i);
const card = uid => ({ uid, playerId: 10, level: 1, received: 0 });
await db.exec(`
  insert into auth.users(id, email) values ('${A}', 'vpadmin@gmail.com'), ('${P}', 'vpplayer@gmail.com');
  insert into public.fco_admins(user_id) values ('${A}');
  update public.fco_inventory set version = 'v0', enforced = true where id = 1;
  insert into public.fco_game_saves(user_id, revision, data) values ('${P}', 1, '${JSON.stringify({ version: '1', inv: '1', balance: 0, cards: ['c1', 'c2', 'c3'].map(card), history: [] })}');
  insert into public.fco_wallets(user_id) values ('${P}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 100000 where user_id = '${P}';
`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
// 1) Đồng bộ dữ liệu (đường admin bấm Đồng bộ): gói thường + gói phiếu 50 % + gói phiếu 100 %.
const V = 'a'.repeat(64);
const rules = { marketFee: 40, sellBand: 10, maxLevel: 13, maxBulkSell: 99, maxOpen: 500, flatPrice: 0, priceEpoch: 0, pricePeriodMs: 18000000, priceSwing: 0, membership: { svip: 30, premium: 50 } };
const packRow = (id, extra) => ({ id, name: id, label: id, price: 100, shop: true, choose: false, available: true, players: [], weights: [], levels: [1], levelWeights: [1], draft: [], draftSize: 0, draftLevel: 1, fixedLevels: [], ...extra });
const rows = [packRow('goi-thuong', { players: [10], weights: [1] }), packRow('phieu-thue-50', { voucher: 50 }), packRow('phieu-thue-100', { voucher: 100 })];
const player = [10, 'Phoi', ovrs, prices, true, 0, 1, 'CM', [], [], '', '', 0];
let r = await call(A, `public.fco_admin_catalog_begin($1)`, [V]); ok(!r.e, 'catalog begin ' + (r.e ?? ''));
r = await call(A, `public.fco_admin_catalog_players($1, $2::jsonb)`, [V, JSON.stringify([player])]); ok(!r.e, 'catalog players ' + (r.e ?? ''));
r = await call(A, `public.fco_admin_catalog_packs($1, $2::jsonb)`, [V, JSON.stringify(rows)]); ok(!r.e, 'catalog packs ' + (r.e ?? ''));
r = await call(A, `public.fco_admin_catalog_commit($1, $2::jsonb, 1, 3)`, [V, JSON.stringify(rules)]); ok(!r.e, 'catalog commit ' + (r.e ?? ''));
const cat = (await db.query(`select id, voucher from public.fco_cat_packs order by id`)).rows;
ok(JSON.stringify(cat) === JSON.stringify([{ id: 'goi-thuong', voucher: null }, { id: 'phieu-thue-100', voucher: 100 }, { id: 'phieu-thue-50', voucher: 50 }]), 'đồng bộ lưu đúng mức phiếu: ' + JSON.stringify(cat));
// 2) Mua 3 phiếu 50 % + 1 phiếu 100 % ở Shop.
r = await call(P, `public.fco_inv_shop($1, 'phieu-thue-50', 3)`, [V]); ok(!r.e, 'mua 3 phiếu 50% ' + (r.e ?? ''));
r = await call(P, `public.fco_inv_shop($1, 'phieu-thue-100', 1)`, [V]); ok(!r.e, 'mua 1 phiếu 100% ' + (r.e ?? ''));
const save = async () => (await db.query(`select data from public.fco_game_saves where user_id = $1`, [P])).rows[0].data;
let d = await save();
ok(d.unopened?.['phieu-thue-50'] === 3 && d.unopened?.['phieu-thue-100'] === 1, 'phiếu nằm trong Vật phẩm như gói: ' + JSON.stringify(d.unopened));
// 3) Dùng: cộng phiếu, không có thẻ.
r = await call(P, `public.fco_inv_open($1, $2::text[], null)`, [V, '{phieu-thue-50,phieu-thue-100}']);
ok(!r.e && r.r.cards.length === 0, 'Dùng phiếu: không ra thẻ ' + (r.e ?? ''));
d = await save();
ok(JSON.stringify(d.taxVouchers) === '{"50":3,"100":1}' && !d.unopened?.['phieu-thue-50'] && d.cards.length === 3, 'Dùng xong: taxVouchers ' + JSON.stringify(d.taxVouchers) + ', kho gói ' + JSON.stringify(d.unopened));
// 4) Mở gói thường vẫn ra thẻ.
r = await call(P, `public.fco_inv_shop($1, 'goi-thuong', 1)`, [V]);
r = await call(P, `public.fco_inv_open($1, '{goi-thuong}'::text[], 1)`, [V]);
ok(!r.e && r.r.cards.length === 1, 'gói thường vẫn ra 1 thẻ ' + (r.e ?? ''));
// 5) Bán với phiếu 50 % (thuế 40 → 20) và 100 % (thuế 0); phiếu 37 % chưa có → báo hết phiếu; 0 / 101 → sai mức.
const ref = Number((await db.query(`select public.fco_inv_price(10, 1) r`)).rows[0].r);
const sell = (cu, v) => call(P, `public.fco_mkt_sell($1, $2::jsonb, $3)`, [V, JSON.stringify([{ uid: cu, price: ref }]), v]);
const tax = async () => Number((await db.query(`select tax from public.fco_mkt_orders where user_id = $1 order by id desc limit 1`, [P])).rows[0]?.tax);
r = await sell('c1', 50); ok(!r.e && await tax() === 20, `bán dùng phiếu 50%: thuế ${await tax()}% ${r.e ?? ''}`);
r = await sell('c2', 100); ok(!r.e && await tax() === 0, `bán dùng phiếu 100%: thuế ${await tax()}% ${r.e ?? ''}`);
d = await save(); ok(JSON.stringify(d.taxVouchers) === '{"50":2}', 'trừ đúng 1 phiếu mỗi lần bán: ' + JSON.stringify(d.taxVouchers));
r = await sell('c3', 37); ok(/FCO_NO_VOUCHER/.test(r.e ?? ''), 'phiếu 37% chưa có: ' + (r.e ?? 'không lỗi'));
r = await sell('c3', 101); ok(/FCO_BAD_VOUCHER/.test(r.e ?? ''), 'mức 101%: báo sai mức ' + (r.e ?? 'không lỗi'));
r = await sell('c3', 0); ok(/FCO_BAD_VOUCHER/.test(r.e ?? ''), 'mức 0%: báo sai mức ' + (r.e ?? 'không lỗi'));
console.log(fails ? `CÓ ${fails} LỖI` : 'ALL PASS');
process.exit(fails ? 1 : 0);
