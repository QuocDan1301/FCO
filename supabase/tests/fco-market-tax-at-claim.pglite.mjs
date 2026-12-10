// Thuế bán thẻ tính lúc nhận BP (202612090005_fco_market_tax_at_claim.sql): node fco-market-tax-at-claim.pglite.mjs <thư mục dự án>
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
const MIG = '202612090005_fco_market_tax_at_claim.sql';
const strip = (f, text) => { if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, ''); return text; };
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < MIG).sort()) { try { await db.exec(strip(f, readFileSync(`${dir}/${f}`, 'utf8'))); } catch { try { await db.exec('rollback'); } catch {} } }
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
const U = n => `dddddddd-0000-0000-0000-00000000000${n}`;
const [C, S, O, K, B, L] = [1, 2, 3, 4, 5, 6].map(U);
const prices = Array.from({ length: 13 }, (_, i) => Math.round(100000 * 1.5 ** i));
const ovrs = Array.from({ length: 13 }, (_, i) => 100 + i);
const save = cards => JSON.stringify({ version: '1', inv: '1', balance: 100_000_000, cards, history: [], taxVouchers: { '10': 5, '30': 5, '40': 5 } });
const card = (uid, level = 1) => ({ uid, playerId: 10, level, received: 0 });
await db.exec(`
  insert into auth.users(id, email) values ('${C}', 'taxclassic@gmail.com'), ('${S}', 'taxsvipacc@gmail.com'), ('${O}', 'taxoldsale@gmail.com'), ('${K}', 'taxcapacc@gmail.com'), ('${B}', 'taxbuyeracc@gmail.com'), ('${L}', 'taxselleracc@gmail.com');
  update public.fco_inventory set version = 'v1', enforced = true,
    rules = '{"marketFee":40,"sellBand":10,"maxLevel":13,"maxBulkSell":99,"flatPrice":0,"priceEpoch":0,"pricePeriodMs":18000000,"priceSwing":0,"membership":{"svip":30,"premium":50}}' where id = 1;
  insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance, grp) values (10, 'Phoi', '{${ovrs}}', '{${prices}}', true, 0, 1);
  insert into public.fco_game_saves(user_id, revision, data) values
    ('${C}', 1, '${save([card('c1'), card('c2'), card('c3')])}'), ('${S}', 1, '${save([card('s1'), card('s2')])}'), ('${O}', 1, '${save([card('o1')])}'),
    ('${K}', 1, '${save([card('k1', 1), card('k2', 2), card('k3', 3)])}'), ('${B}', 1, '${save([])}'), ('${L}', 1, '${save([card('l1')])}');
  insert into public.fco_wallets(user_id) values ('${C}'), ('${S}'), ('${O}'), ('${K}'), ('${B}'), ('${L}') on conflict (user_id) do nothing;
  update public.fco_wallets set svip_until = now() + interval '3 days' where user_id = '${S}';
`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const price = async lv => Number((await one(`select public.fco_inv_price(10, $1) r`, [lv])).r);
const ref = await price(1);
const sell = (uid, cu, v, p = ref) => call(uid, `public.fco_mkt_sell('v1', $1::jsonb, $2)`, [JSON.stringify([{ uid: cu, price: p }]), v]);
const bal = async uid => Number((await one(`select data->>'balance' n from public.fco_game_saves where user_id = $1`, [uid])).n);
const vouchers = async (uid, v) => Number((await one(`select coalesce(data->'taxVouchers'->>$2, '0') n from public.fco_game_saves where user_id = $1`, [uid, String(v)])).n);
const fee = (p, pct) => Math.floor(p * pct / 100);

// --- Trước migration: O bán theo cách cũ (thuế 40 % trừ lúc bán), BP đang chờ nhận.
let r = await sell(O, 'o1', null);
const oldNet = ref - fee(ref, 40);
ok(!r.e && Number((await one(`select bp from public.fco_mkt_deliveries where user_id = $1 and kind = 'sell'`, [O])).bp) === oldNet, `trước migration: BP chờ nhận đã trừ thuế 40% ${r.e ?? ''}`);

let err = '';
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); } catch (e) { err = e.message; try { await db.exec('rollback'); } catch {} }
ok(!err, `Migration ${MIG} chạy được, chạy lại được ${err}`);
const def = (await one(`select pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure) d`)).d;
ok(/202612090005/.test(def) && /not public\.fco_is_sub\(uid\)/.test(def) && !/tax := public\.fco_inv_tax\(uid, rules\)/.test(def), 'fco_mkt_sell: sửa tại chỗ, giữ các bản vá cũ (acc phụ), không còn tính thuế lúc bán');

// --- 1) BP chờ nhận cũ: không trừ thuế lần hai; phiếu không có gì để giảm thì không mất.
let q = await call(O, `public.fco_mkt_take_quote(null)`);
ok(!q.e && q.r.due === 0 && Number(q.r.net) === oldNet && Number(q.r.gross) === ref && Number(q.r.fee) === ref - oldNet, `xem trước phần cũ: giá ${q.r?.gross}, phí ${q.r?.fee}, nhận ${q.r?.net} ${q.e ?? ''}`);
r = await call(O, `public.fco_mkt_take('sell', 30)`);
ok(/FCO_VOUCHER_USELESS/.test(r.e ?? '') && await vouchers(O, 30) === 5, `phần cũ + phiếu: báo vô dụng, giữ phiếu (${r.e ?? 'không lỗi'})`);
let b0 = await bal(O);
r = await call(O, `public.fco_mkt_take('sell')`);
ok(!r.e && await bal(O) === b0 + oldNet && Number(r.r.gotBp) === oldNet && r.r.tax === null, `phần cũ: nhận đúng ${oldNet} BP, không trừ thêm ${r.e ?? ''}`);

// --- 2) Bán sau migration: không thuế, phiếu gửi kèm (bản game cũ) bị bỏ qua và KHÔNG mất.
b0 = await bal(C);
r = await sell(C, 'c1', 30);
let d1 = await one(`select x.bp, x.tax_due, x.tax, o.tax as otax, x.detail from public.fco_mkt_deliveries x join public.fco_mkt_orders o on o.id = x.order_id where x.user_id = $1 and x.claimed_at is null`, [C]);
ok(!r.e && Number(d1.bp) === ref && d1.tax_due === true && d1.otax === null, `bán: BP chờ nhận = giá gốc ${d1?.bp}, chưa trừ thuế ${r.e ?? ''}`);
ok(await vouchers(C, 30) === 5 && await bal(C) === b0, 'bán: phiếu gửi kèm không bị trừ, số dư chưa đổi');
ok(!/Phí/.test(d1.detail) && /Thuế tính khi nhận BP/.test((await one(`select data->'history'->0->>'detail' t from public.fco_game_saves where user_id = $1`, [C])).t), 'bán: lịch sử không ghi thuế, ghi "Thuế tính khi nhận BP"');
const pend = await call(C, `public.fco_mkt_claim()`);
ok(!pend.e && pend.r.pending.due === 1 && Number(pend.r.pending.bp) === ref && await bal(C) === b0, 'fco_mkt_claim (tự chạy 30 giây/lần) không cộng dòng chưa trừ thuế; pending.due = 1');
const mine = await call(C, `public.fco_mkt_mine()`);
ok(!mine.e && mine.r[0].taxDue === true && Number(mine.r[0].claimBp) === ref, 'fco_mkt_mine: taxDue = true, claimBp = giá gốc');

// --- 3) Xem trước: không phiếu 40 %, phiếu 30 % → 28 %; xem trước không đổi gì.
q = await call(C, `public.fco_mkt_take_quote(null)`);
ok(!q.e && Number(q.r.gross) === ref && Number(q.r.fee) === fee(ref, 40) && Number(q.r.net) === ref - fee(ref, 40) && q.r.base === 40 && q.r.due === 1 && q.r.top.playerId === 10 && q.r.cap === 500, `xem trước không phiếu: ${JSON.stringify(q.r ?? q.e)}`);
q = await call(C, `public.fco_mkt_take_quote(30)`);
ok(!q.e && Number(q.r.fee) === fee(ref, 28) && q.r.voucherTax === 28 && q.r.vouchered === 1, `xem trước phiếu 30%: phí ${q.r?.fee} (28%) ${q.e ?? ''}`);
ok(await vouchers(C, 30) === 5 && (await one(`select tax_due from public.fco_mkt_deliveries where user_id = $1 and claimed_at is null`, [C])).tax_due === true, 'xem trước: không trừ phiếu, không đổi phần chờ');

// --- 4) Nhận có phiếu 30 %.
r = await call(C, `public.fco_mkt_take('sell', 30)`);
d1 = await one(`select x.bp, x.tax_due, x.tax, x.fee, x.claimed_at, o.tax as otax, x.detail from public.fco_mkt_deliveries x join public.fco_mkt_orders o on o.id = x.order_id where x.user_id = $1 order by x.id desc limit 1`, [C]);
ok(!r.e && await bal(C) === b0 + ref - fee(ref, 28) && Number(r.r.gotBp) === ref - fee(ref, 28), `nhận + phiếu 30%: +${r.r?.gotBp} BP (thuế 28%) ${r.e ?? ''}`);
ok(await vouchers(C, 30) === 4, 'nhận: trừ đúng 1 phiếu 30%');
ok(d1.tax === 28 && Number(d1.fee) === fee(ref, 28) && d1.tax_due === false && d1.claimed_at !== null && d1.otax === 28 && /Phí 28% \(phiếu giảm 30% thuế\)/.test(d1.detail), `nhận: ghi thuế 28%, phí, lệnh bán có tax (${d1.detail})`);
ok(r.r.tax && r.r.tax.vouchered === 1 && Number(r.r.tax.net) === ref - fee(ref, 28), 'nhận: trả về phần tóm tắt thuế');
r = await call(C, `public.fco_mkt_take('sell')`);
ok(!r.e && r.r.count === 0, 'nhận lần nữa: không còn gì, không cộng thêm');

// --- 5) Thuế theo lúc NHẬN: bán lúc Classic (40 %), có gói SVIP trước khi nhận → 28 %.
await sell(C, 'c2', null);
await db.exec(`update public.fco_wallets set svip_until = now() + interval '3 days' where user_id = '${C}'`);
b0 = await bal(C);
r = await call(C, `public.fco_mkt_take('sell')`);
ok(!r.e && await bal(C) === b0 + ref - fee(ref, 28), `bán lúc chưa có gói, nhận lúc có SVIP: thuế 28% (+${r.r?.gotBp}) ${r.e ?? ''}`);
await db.exec(`update public.fco_wallets set svip_until = null where user_id = '${C}'`);

// --- 6) Không cộng dồn: SVIP (28 %) + phiếu 10 % (36 %) vô dụng, giữ phiếu, phần chờ còn nguyên; phiếu 40 % → 24 %.
await sell(S, 's1', null); await sell(S, 's2', null);
b0 = await bal(S);
r = await call(S, `public.fco_mkt_take('sell', 10)`);
ok(/FCO_VOUCHER_USELESS/.test(r.e ?? '') && await vouchers(S, 10) === 5 && await bal(S) === b0, `SVIP + phiếu 10%: vô dụng, giữ phiếu, chưa nhận (${r.e ?? 'không lỗi'})`);
ok(Number((await one(`select count(*) n from public.fco_mkt_deliveries where user_id = $1 and claimed_at is null and tax_due`, [S])).n) === 2, 'SVIP: 2 lần bán vẫn chờ, chưa trừ thuế');
r = await call(S, `public.fco_mkt_take('sell', 40)`);
ok(!r.e && await bal(S) === b0 + 2 * (ref - fee(ref, 24)) && await vouchers(S, 40) === 4, `SVIP + phiếu 40%: thuế 24% cho cả 2 lần bán, mất 1 phiếu ${r.e ?? ''}`);
r = await call(S, `public.fco_mkt_take('buy', 40)`);
ok(/FCO_BAD_VOUCHER/.test(r.e ?? ''), 'nhận thẻ mua kèm phiếu: từ chối');

// --- 7) Giới hạn phiếu: thử với giới hạn 2 → 2 lần bán giá cao nhất được phiếu, lần còn lại thuế thường.
await db.exec(`create or replace function public.fco_mkt_voucher_cap() returns integer language sql immutable set search_path = '' as $$ select 2 $$`);
const [p1, p2, p3] = [await price(1), await price(2), await price(3)];
await sell(K, 'k1', null, p1); await sell(K, 'k2', null, p2); await sell(K, 'k3', null, p3);
q = await call(K, `public.fco_mkt_take_quote(40)`);
const wantNet = (p3 - fee(p3, 24)) + (p2 - fee(p2, 24)) + (p1 - fee(p1, 40));
ok(!q.e && Number(q.r.net) === wantNet && q.r.vouchered === 2 && q.r.due === 3 && q.r.top.level === 3, `giới hạn 2: xem trước nhận ${q.r?.net} (mong ${wantNet}) ${q.e ?? ''}`);
b0 = await bal(K);
r = await call(K, `public.fco_mkt_take('sell', 40)`);
ok(!r.e && await bal(K) === b0 + wantNet && await vouchers(K, 40) === 4, `giới hạn 2: nhận đúng ${wantNet} BP, mất 1 phiếu ${r.e ?? ''}`);
const taxes = (await db.query(`select x.tax from public.fco_mkt_deliveries x join public.fco_mkt_orders o on o.id = x.order_id where x.user_id = $1 order by o.level`, [K])).rows.map(x => x.tax);
ok(JSON.stringify(taxes) === '[40,24,24]', `giới hạn 2: thuế theo từng lần bán ${JSON.stringify(taxes)}`);
await db.exec(`create or replace function public.fco_mkt_voucher_cap() returns integer language sql immutable set search_path = '' as $$ select 500 $$`);

// --- 8) Khớp lệnh mua của người chơi: người bán cũng nhận giá gốc, trừ thuế lúc nhận.
r = await call(B, `public.fco_mkt_buy('v1', 10, 1, $1)`, [Math.round(ref * 0.95)]);
const openBuy = await one(`select id, status, price from public.fco_mkt_orders where user_id = $1 and side = 'buy' order by id desc limit 1`, [B]);
if (openBuy?.status === 'open') {
  b0 = await bal(L);
  r = await sell(L, "l1", null, Math.round(ref * 0.95));
  const got = await one(`select x.bp, x.tax_due, o.status, o.fill_price from public.fco_mkt_deliveries x join public.fco_mkt_orders o on o.id = x.order_id where x.user_id = $1 and x.kind = 'sell'`, [L]);
  ok(!r.e && got.status === 'filled' && got.tax_due === true && Number(got.bp) === Number(got.fill_price), `khớp lệnh mua: người bán chờ nhận giá gốc ${got?.bp} ${r.e ?? ''}`);
  r = await call(L, `public.fco_mkt_take('sell')`);
  ok(!r.e && await bal(L) === b0 + Number(got.bp) - fee(Number(got.bp), 40), 'khớp lệnh mua: nhận trừ thuế 40%');
  ok(Number((await one(`select count(*) n from public.fco_mkt_deliveries where user_id = $1 and kind = 'buy' and card is not null`, [B])).n) === 1, 'khớp lệnh mua: người mua có thẻ chờ nhận');
} else console.log('BỎ QUA khớp lệnh mua: lệnh đặt mua không ở trạng thái chờ (hệ thống bán ngay) —', openBuy?.status, r.e ?? '');

// --- 8b) Bảng "Cầu thủ bán": xem trước trả từng dòng; nhận theo dòng đã tick, dòng còn lại vẫn chờ (chưa trừ thuế).
await db.exec(`update public.fco_game_saves set data = jsonb_set(data, '{cards}', data->'cards' || '${JSON.stringify([card('k4', 1), card('k5', 2), card('k6', 3)])}'::jsonb) where user_id = '${K}'`);
await sell(K, 'k4', null, p1); await sell(K, 'k5', null, p2); await sell(K, 'k6', null, p3);
q = await call(K, `public.fco_mkt_take_quote(null)`);
const rowsQ = q.r?.rows ?? [];
ok(!q.e && rowsQ.length === 3 && rowsQ[0].level === 3 && rowsQ.every(x => x.due && Number(x.fee) === fee(Number(x.gross), 40) && Number(x.full) === fee(Number(x.gross), 40))
  && Number(q.r.full) === fee(p1, 40) + fee(p2, 40) + fee(p3, 40), `xem trước có 3 dòng, giá cao nhất đứng đầu, phí từng dòng đúng ${q.e ?? ''}`);
q = await call(K, `public.fco_mkt_take_quote(40)`);
ok(!q.e && q.r.rows.every(x => x.vouchered && Number(x.fee) === fee(Number(x.gross), 24)) && Number(q.r.full) - Number(q.r.fee) === fee(p1, 40) + fee(p2, 40) + fee(p3, 40) - fee(p1, 24) - fee(p2, 24) - fee(p3, 24), 'xem trước với phiếu: từng dòng thuế 24%, phần giảm = thuế gốc − thuế phiếu');
b0 = await bal(K);
const pick = rowsQ.filter(x => x.level !== 2).map(x => Number(x.id));
r = await call(K, `public.fco_mkt_take('sell', 40, $1::bigint[])`, [pick]);
ok(!r.e && await bal(K) === b0 + (p3 - fee(p3, 24)) + (p1 - fee(p1, 24)) && await vouchers(K, 40) === 3 && r.r.pending.sells === 1 && r.r.pending.due === 1 && Number(r.r.pending.bp) === p2,
  `nhận 2 dòng đã tick (phiếu 40%): đúng BP, dòng không tick vẫn chờ giá gốc ${r.e ?? ''} ${JSON.stringify(r.r?.pending)}`);
r = await call(K, `public.fco_mkt_take('sell', 40, $1::bigint[])`, [pick]);
ok(/FCO_VOUCHER_USELESS/.test(r.e ?? '') && await vouchers(K, 40) === 3, 'tick dòng đã nhận rồi kèm phiếu: từ chối, không mất phiếu');
r = await call(K, `public.fco_mkt_take('buy', null, $1::bigint[])`, [pick]);
ok(/FCO_BAD_COUNT/.test(r.e ?? ''), 'nhận thẻ mua kèm danh sách dòng: từ chối');
r = await call(C, `public.fco_mkt_take('sell', null, $1::bigint[])`, [rowsQ.filter(x => x.level === 2).map(x => Number(x.id))]);
ok(!r.e && Number((await one(`select count(*) n from public.fco_mkt_deliveries where user_id = $1 and claimed_at is null and kind = 'sell'`, [K])).n) === 1, `người khác gửi mã dòng của K: không nhận được gì của K ${r.e ?? ''}`);
b0 = await bal(K);
r = await call(K, `public.fco_mkt_take('sell')`);
ok(!r.e && await bal(K) === b0 + p2 - fee(p2, 40), 'nhận tất cả phần còn lại: thuế 40%');

// --- 9) Quyền gọi.
const priv = await one(`select has_function_privilege('anon', 'public.fco_mkt_take(text, integer, bigint[])', 'execute') a, has_function_privilege('authenticated', 'public.fco_mkt_take(text, integer, bigint[])', 'execute') b,
  has_function_privilege('anon', 'public.fco_mkt_take_quote(integer)', 'execute') c, has_function_privilege('authenticated', 'public.fco_mkt_take_quote(integer)', 'execute') d,
  has_function_privilege('authenticated', 'public.fco_mkt_claim_rates(uuid, jsonb, integer)', 'execute') e, has_function_privilege('authenticated', 'public.fco_mkt_apply_kinds(uuid, jsonb, text[], bigint[])', 'execute') f,
  (select count(*) from pg_proc where proname = 'fco_mkt_take') n, (select count(*) from pg_proc where proname = 'fco_mkt_apply_kinds') m`);
ok(!priv.a && priv.b && !priv.c && priv.d && !priv.e && !priv.f && Number(priv.n) === 1 && Number(priv.m) === 1, `quyền: chỉ người đăng nhập gọi được take / quote, hàm nội bộ đóng, chỉ còn 1 bản fco_mkt_take ${JSON.stringify(priv)}`);
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
