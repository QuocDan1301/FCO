// Hệ thống mua mùa vừa nâng OVR theo giá trước khi nâng (202612230001_fco_mkt_sys_buy_old_price.sql): node fco-mkt-sys-buy-old-price.pglite.mjs <thư mục dự án> [treo]
// Có "treo": chạy thêm 202612230002 (treo bán) trước 202612230003; không có: bỏ qua file đó. Cả hai cách đều phải chặn được thẻ cũ.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2], withHold = process.argv[3] === 'treo';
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
const dir = `${root}/supabase/migrations`, MIG = '202612230001_fco_mkt_sys_buy_old_price.sql', DIV = '202612220002_fco_bp_div32.sql';
const strip = (f, text) => { if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, ''); return text; };
// Chỉ nạp các migration cần cho chợ (bỏ sự kiện / mùa thẻ) thì dễ sót hàm: nạp hết, trừ div32 để thử chốt chặn.
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < MIG && f !== DIV).sort()) { try { await db.exec(strip(f, readFileSync(`${dir}/${f}`, 'utf8'))); } catch { try { await db.exec('rollback'); } catch {} } }
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const run = async () => { try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); return ''; } catch (e) { try { await db.exec('rollback'); } catch {} return e.message; } };
await db.exec('drop table if exists public.fco_bp_rescales');
ok(/202612220002/.test(await run()), 'chưa chia BP cho 32 thì migration tự dừng');
await db.exec('create table public.fco_bp_rescales (key text primary key)');
const e1 = await run(), e2 = await run(); ok(!e1 && !e2, `migration chạy được, chạy lại được ${e1}${e2}`);
const one = async (q, p = []) => (await db.query(q, p)).rows[0];
ok(Number((await one('select count(*) n from public.fco_mkt_sys_buy')).n) === 2985, 'bảng giá cũ đủ 2.985 thẻ');
const A = 'dddddddd-0000-0000-0000-000000000001', B = 'dddddddd-0000-0000-0000-000000000002';
const now = JSON.parse(readFileSync(`${root}/src/player-prices.json`, 'utf8')).players, ids = [3502, 5000];
const save = cards => JSON.stringify({ version: '1', inv: '1', balance: 1_000_000, cards, history: [] });
const card = (uid, playerId, level) => ({ uid, playerId, level, received: 0 });
await db.exec(`insert into auth.users(id, email) values ('${A}', 'selleracc@gmail.com'), ('${B}', 'buyeracc@gmail.com');
  update public.fco_inventory set version = 'v1', enforced = true, rules = '{"marketFee":40,"sellBand":10,"maxLevel":16,"maxBulkSell":99,"flatPrice":0,"priceEpoch":0,"pricePeriodMs":7200000,"priceSwing":0,"membership":{"svip":30,"premium":50}}' where id = 1;
  ${ids.map(i => `insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance, grp) values (${i}, 'P${i}', '{${Array.from({ length: 16 }, (_, k) => 100 + k)}}', '{${now[i]}}', false, 0, 1);`).join('\n')}
  insert into public.fco_game_saves(user_id, revision, data) values ('${A}', 1, '${save([card('a1', 3502, 1), card('a8', 3502, 8), card('b8', 3502, 8), card('n1', 5000, 1), card('h1', 3502, 1), card('h2', 3502, 1), card('h3', 3502, 1), card('n2', 5000, 1), card('q1', 3502, 1), card('q2', 3502, 1)])}'), ('${B}', 1, '${save([])}');
  insert into public.fco_wallets(user_id) values ('${A}'), ('${B}') on conflict (user_id) do nothing;
  insert into public.fco_verified_accounts(user_id) values ('${A}'), ('${B}') on conflict (user_id) do nothing;`);
await db.query(`select set_config('test.uid', $1, false)`, [A]);
const sell = async (uid, price) => { try { const r = (await db.query(`select public.fco_mkt_sell('v1', $1::jsonb, null) r`, [JSON.stringify([{ uid, price }])])).rows[0].r;
  return { ...r, o: await one(`select o.status, o.price, o.fill_price, d.bp, d.detail, d.tax_due from public.fco_mkt_orders o join public.fco_mkt_deliveries d on d.order_id = o.id and d.user_id = o.user_id where o.user_id = $1 order by o.id desc limit 1`, [A]) }; } catch (e) { return { e: e.message }; } };
let r = await sell('a1', now[3502][0]);
ok(r.o?.status === 'system' && Number(r.o.fill_price) === 281 && Number(r.o.bp) === 281 && r.o.tax_due, `BOE21 +1 treo ${now[3502][0]}: hệ thống trả 281, thuế trừ lúc nhận ${r.e ?? r.o?.detail}`);
r = await sell('a8', now[3502][7]);
ok(Number(r.o?.fill_price) === 184737 && /giá trước khi nâng OVR/.test(r.o.detail), `BOE21 +8: hệ thống trả 184737 ${r.e ?? r.o?.detail}`);
await db.exec(`insert into public.fco_mkt_orders (user_id, side, player_id, level, price) values ('${B}', 'buy', 3502, 8, ${now[3502][7]})`);
r = await sell('b8', now[3502][7]);
ok(r.matched === 1 && r.o.status === 'filled' && Number(r.o.fill_price) === now[3502][7], `có người chơi đặt mua: khớp giá mới ${r.o?.fill_price} ${r.e ?? ''}`);
r = await sell('n1', Math.floor(now[5000][0] * 1.1));
ok(Number(r.o?.fill_price) === now[5000][0], `mùa không nâng (25UCL): vẫn mua theo giá tham chiếu ${r.o?.fill_price} ${r.e ?? ''}`);
const def = (await one(`select pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure) d`)).d;
ok(!/đúng giá bán/.test(def) && /fco_is_sub/.test(def), 'fco_mkt_sell giữ bản vá acc phụ, bỏ chữ "đúng giá bán"');
// ===== 202612230002: treo bán cho mùa vừa nâng OVR =====
const MIG2 = '202612230002_fco_mkt_hold_sell.sql', run2 = async () => { try { await db.exec(readFileSync(`${dir}/${MIG2}`, 'utf8')); return ''; } catch (e) { try { await db.exec('rollback'); } catch {} return e.message; } };
const as = u => db.query(`select set_config('test.uid', $1, false)`, [u]);
const call = async (u, q, p = []) => { await as(u); try { return (await db.query(`select ${q} r`, p)).rows[0].r; } catch (e) { return { e: e.message }; } };
const hang = (uid, price) => call(A, `public.fco_mkt_sell('v1', $1::jsonb, null)`, [JSON.stringify([{ uid, price, hang: true }])]);
const bal = async u => Number((await one(`select data->>'balance' n from public.fco_game_saves where user_id = $1`, [u])).n), has = async (u, id) => (await one(`select data->'cards' @> $2::jsonb h from public.fco_game_saves where user_id = $1`, [u, JSON.stringify([{ uid: id }])])).h;
const low = Math.ceil(now[3502][0] * .9);
if (withHold) {
const h1 = await run2(), h2 = await run2(); ok(!h1 && !h2, `${MIG2} chạy được, chạy lại được ${h1}${h2}`);
r = await hang('h1', low); ok(r.hung === 1 && r.system === 0 && !await has(A, 'h1'), `treo bán: thẻ rời kho, hệ thống không mua ${r.e ?? ''}`);
r = await hang('h2', now[3502][0]); ok(r.hung === 1, `treo thẻ thứ hai giá niêm yết ${r.e ?? ''}`);
r = await sell('h3', now[3502][0]); ok(Number(r.o?.fill_price) === 281 && r.system === 1, `không gửi hang: hệ thống vẫn mua ngay 281 ${r.e ?? ''}`);
ok(Number((await one(`select count(*) n from public.fco_mkt_orders where user_id = $1 and status = 'open' and hold`, [A])).n) === 2, 'lượt bán sau (fco_mkt_settle) không đụng 2 lệnh đang treo');
const b0 = await bal(B); r = await call(B, `public.fco_mkt_buy('v1', 3502, 1, $1::bigint, false)`, [now[3502][0]]);
ok(r.matched && !r.system && Number(r.price) === low && b0 - await bal(B) <= now[3502][0], `người chơi mua: được thẻ treo rẻ hơn giá hệ thống (${r.price} / ${now[3502][0]}) ${r.e ?? ''}`);
const got = await one(`select d.bp, d.tax_due from public.fco_mkt_orders o join public.fco_mkt_deliveries d on d.order_id = o.id and d.user_id = o.user_id where o.user_id = $1 and o.price = $2 and o.side = 'sell'`, [A, low]);
ok(Number(got.bp) === low && got.tax_due, `người bán chờ nhận ${got.bp} BP theo giá mới, thuế lúc nhận`);
r = await call(B, `public.fco_mkt_buy('v1', 3502, 1, $1::bigint, false)`, [now[3502][0]]);
ok(r.matched && !r.system, `bằng giá hệ thống: mua của người chơi trước ${r.e ?? ''}`);
await db.exec(`update public.fco_game_saves set data = jsonb_set(data, '{cards}', data->'cards' || '[{"uid":"h4","playerId":3502,"level":1,"received":0}]') where user_id = '${A}'`);
r = await hang('h4', now[3502][0]); const oid = (await one(`select id from public.fco_mkt_orders where user_id = $1 and status = 'open' and hold`, [A]))?.id;
r = await call(A, `public.fco_mkt_cancel($1::bigint)`, [oid]); ok(!r.e && await has(A, 'h4'), `huỷ treo bán: thẻ về kho ${r.e ?? ''}`);
r = await hang('n2', now[5000][0]); ok(r.system === 1 && r.hung === 0, `mùa không nâng gửi hang: vẫn bán xong ngay ${r.e ?? ''}`);
const bidP = Math.floor(now[3502][0] * .95);
await db.exec(`insert into public.fco_mkt_orders (user_id, side, player_id, level, price) values ('${B}', 'buy', 3502, 1, ${bidP})`);
r = await call(A, `public.fco_mkt_sell('v1', $1::jsonb, null)`, [JSON.stringify([{ uid: 'q1', price: bidP, hang: true }, { uid: 'q2', price: bidP, hang: true }])]);
ok(r.matched === 1 && r.hung === 1 && r.system === 0, `một người đặt mua ${bidP}, bán hai thẻ: một thẻ khớp, thẻ dư treo lại, không thẻ nào vào giá cũ ${r.e ?? ''}`);
await db.exec(`insert into public.fco_sub_accounts(user_id) values ('${A}') on conflict do nothing`);
r = await hang('h4', now[3502][0]); ok(/FCO_SUB_MARKET/.test(r.e ?? '') && await has(A, 'h4'), `acc phụ không treo được, thẻ còn nguyên (${r.e})`);
await db.exec('delete from public.fco_sub_accounts');
r = await hang('h4', now[3502][0]); ok(r.hung === 1, `còn thẻ đang treo trước khi chạy 202612230003 ${r.e ?? ''}`);
}
// ===== 202612230003: thẻ có từ trước khi nâng OVR chỉ bán cho hệ thống =====
const MIG3 = '202612230003_fco_mkt_old_cards_system_only.sql', run3 = async () => { try { await db.exec(readFileSync(`${dir}/${MIG3}`, 'utf8')); return ''; } catch (e) { try { await db.exec('rollback'); } catch {} return e.message; } };
const k1 = await run3(), cut1 = (await one('select public.fco_mkt_old_cut() c')).c; await new Promise(done => setTimeout(done, 20)); const k2 = await run3(), cut2 = (await one('select public.fco_mkt_old_cut() c')).c;
ok(!k1 && !k2 && Number(cut1) > 0 && Number(cut1) === Number(cut2), `${MIG3} chạy được, chạy lại giữ nguyên mốc ${k1}${k2}`);
if (withHold) ok(Number((await one(`select count(*) n from public.fco_mkt_orders where status = 'open' and side = 'sell'`)).n) === 0
  && Number((await one(`select count(*) n from public.fco_mkt_deliveries where user_id = $1 and kind = 'refund' and card->>'uid' = 'h4'`, [A])).n) === 1, 'thẻ đang treo được trả về chủ, đúng một lần');
const give = (uid, received, level = 1) => db.query(`update public.fco_game_saves set data = jsonb_set(data, '{cards}', data->'cards' || $2::jsonb) where user_id = $1`, [A, JSON.stringify([{ uid, playerId: 3502, level, received }])]);
const later = Number(cut1) + 1000;
await give('o1', 5); await give('o2', 5); await give('f1', later); await give('f2', later);
await db.exec(`delete from public.fco_mkt_orders where status = 'open';
  insert into public.fco_mkt_orders (user_id, side, player_id, level, price) values ('${B}', 'buy', 3502, 1, ${now[3502][0]})`);
r = await sell('o1', now[3502][0]);
ok(r.matched === 0 && r.system === 1 && Number(r.o.fill_price) === 281, `thẻ cũ, có người đặt mua giá mới: không khớp, hệ thống mua 281 ${r.e ?? r.o?.fill_price}`);
r = await hang('o2', low);
ok(r.matched === 0 && r.system === 1 && Number((await one(`select count(*) n from public.fco_mkt_orders where status = 'open' and side = 'sell'`)).n) === 0, `thẻ cũ tự gửi hang: vẫn không treo được ${r.e ?? ''}`);
r = await sell('f1', now[3502][0]);
ok(r.matched === 1 && Number(r.o.fill_price) === now[3502][0], `thẻ nhận sau mốc: khớp người đặt mua giá mới ${r.e ?? r.o?.fill_price}`);
r = await sell('f2', now[3502][0]);
ok(r.system === 1 && Number(r.o.fill_price) === now[3502][0] && !/trước khi nâng/.test(r.o.detail), `thẻ nhận sau mốc, không ai đặt mua: hệ thống mua giá mới ${r.e ?? r.o?.fill_price}`);
const priv = await one(`select has_function_privilege('authenticated', 'public.fco_mkt_old_cut()', 'execute') a, has_function_privilege('anon', 'public.fco_mkt_old_cut()', 'execute') b, has_function_privilege('authenticated', 'public.fco_mkt_old_card(jsonb)', 'execute') c, has_table_privilege('authenticated', 'public.fco_mkt_old_cut_at', 'select') d`);
ok(priv.a && !priv.b && !priv.c && !priv.d, 'quyền: chỉ người đăng nhập đọc được mốc');
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
