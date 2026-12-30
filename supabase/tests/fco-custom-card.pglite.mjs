// Thẻ riêng sự kiện Tạo thẻ (202612100023_fco_custom_card_nani.sql): node fco-custom-card.pglite.mjs <thư mục dự án>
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
const MIG = '202612100023_fco_custom_card_nani.sql';
ok(!errs.some(e => e.startsWith('202612100023')), `Migration ${MIG} chạy được ${errs.filter(e => e.startsWith('202612100023')).join(' ')}`);
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); ok(true, 'chạy lại được'); } catch (e) { ok(false, 'chạy lại: ' + e.message); try { await db.exec('rollback'); } catch {} }
const ADMIN = 'eeeeeeee-0000-0000-0000-0000000000a1', P = 'eeeeeeee-0000-0000-0000-000000000001', Q = 'eeeeeeee-0000-0000-0000-000000000002';
for (const [u, e] of [[P, 'customcardplayeronetest@gmail.com'], [Q, 'customcardplayertwotest@gmail.com'], [ADMIN, 'customcardadminusertest@gmail.com']]) await db.exec(`
  insert into auth.users(id, email) values ('${u}', '${e}');
  insert into public.fco_wallets(user_id) values ('${u}') on conflict (user_id) do nothing;
  insert into public.fco_verified_accounts(user_id) values ('${u}') on conflict do nothing;
`);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const ovrs = base => `{${Array.from({ length: 13 }, (_, i) => base + i * 2).join(',')}}`;
await db.exec(`
  insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance) values
    (4836, 'Nani', '${ovrs(133)}', '{0,0,0,0,0,0,0,0,0,0,0,0,0}', false, 0),
    (4139, 'E. Hazard', '${ovrs(133)}', '{1,2,3,4,5,6,7,8,9,10,11,12,13}', false, 0);
  insert into public.fco_game_saves(user_id, revision, data) values
    ('${P}', 1, '{"version":"1","inv":"1","cards":[],"balance":0,"history":[]}'),
    ('${Q}', 1, '{"version":"1","cards":[],"balance":0,"history":[]}');
`);
const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];

// Khoá giao dịch.
ok((await one(`select public.fco_trade_locked(4836) as v`)).v === true && (await one(`select public.fco_trade_locked(4139) as v`)).v === false, 'khoá giao dịch đúng thẻ riêng');
ok((await one(`select public.fco_is_custom_card(4836) as a, public.fco_is_custom_card(4139) as b, public.fco_is_custom_card(null) as c`)).a === true, 'fco_is_custom_card');

// 7 thẻ 5694–5700 (202612300020): đủ bảng, mùa, khoá giao dịch; chạy lại được.
{
  const f = '202612300020_fco_custom_cards_bay_the.sql';
  try { await db.exec(readFileSync(`${dir}/${f}`, 'utf8')); ok(!errs.some(e => e.startsWith('202612300020')), 'bảy thẻ mới: chạy lại được'); } catch (e) { ok(false, 'bảy thẻ mới: ' + e.message); try { await db.exec('rollback'); } catch {} }
  const v = await one(`select bool_and(public.fco_is_custom_card(i) and public.fco_trade_locked(i)) as a, (select string_agg(tier, ',' order by player_id) from public.fco_player_tiers where player_id between 5694 and 5700) as t from generate_series(5694, 5700) i`);
  ok(v.a === true && v.t === 'my,my,pxr,pxr,pxr,pxr,pxr', 'bảy thẻ mới: thẻ riêng, khoá giao dịch, đúng mùa');
}

// BXH đập thẻ OVR.
await db.query(`insert into public.fco_ranks(user_id, best_ovr, best_player, best_level, best_at) values ($1, 150, 4836, 8, now())`, [Q]);
let r = await one(`select best_ovr, best_player from public.fco_ranks where user_id = $1`, [Q]);
ok(r.best_ovr === 0 && r.best_player === null, 'dòng mới bằng thẻ riêng: không ghi kỷ lục');
await db.query(`update public.fco_ranks set best_ovr = 140, best_player = 4139, best_level = 5, best_at = now() where user_id = $1`, [Q]);
await db.query(`update public.fco_ranks set best_ovr = 160, best_player = 4836, best_level = 9, best_at = now() where user_id = $1`, [Q]);
r = await one(`select best_ovr, best_player, best_level from public.fco_ranks where user_id = $1`, [Q]);
ok(r.best_ovr === 140 && r.best_player === 4139 && r.best_level === 5, 'cập nhật bằng thẻ riêng: giữ kỷ lục cũ');
await db.query(`update public.fco_ranks set squad_value = 777 where user_id = $1`, [Q]);
ok(Number((await one(`select squad_value from public.fco_ranks where user_id = $1`, [Q])).squad_value) === 777, 'cột khác vẫn cập nhật bình thường');

// BXH +8 + LIVE.
await db.query(`delete from public.fco_live_feed`);
await db.query(`select public.fco_stp_mission_upgrade($1, 4836, 8)`, [P]);
ok(!(await db.query(`select 1 from public.fco_plus8 where user_id = $1 and player_id = 4836`, [P])).rows.length, 'đập +8 thẻ riêng: không vào BXH +8');
ok(!(await db.query(`select 1 from public.fco_live_feed where text like '%Nani%'`)).rows.length, 'đập thẻ riêng OVR cao: không đăng LIVE');
await db.query(`select public.fco_stp_mission_upgrade($1, 4139, 8)`, [P]);
ok((await db.query(`select 1 from public.fco_plus8 where user_id = $1 and player_id = 4139`, [P])).rows.length === 1, 'thẻ thường vẫn vào BXH +8');
ok((await db.query(`select 1 from public.fco_live_feed where text like '%Hazard%'`)).rows.length === 1, 'thẻ thường vẫn đăng LIVE');

// Admin tặng thẻ.
let res = await call(P, `public.fco_admin_mycard_grant($1, 4836)`, [P]);
ok(res.e && /FCO_NOT_ADMIN|FCO_FORBIDDEN|admin/i.test(res.e), `người thường không tặng được (${res.e})`);
res = await call(ADMIN, `public.fco_admin_mycard_grant($1, 4139)`, [P]);
ok(res.e?.includes('FCO_NOT_CUSTOM_CARD'), 'không tặng thẻ thường');
res = await call(ADMIN, `public.fco_admin_mycard_grant($1, 4836, 14)`, [P]);
ok(res.e?.includes('FCO_BAD_LEVEL'), 'cấp ngoài 1–13 bị chặn');
res = await call(ADMIN, `public.fco_admin_mycard_grant($1, 4836)`, [Q]);
ok(res.e?.includes('FCO_INVENTORY_LOCAL'), 'kho chưa lên máy chủ thì không tặng');
res = await call(ADMIN, `public.fco_admin_mycard_grant($1, 4836, 1, 'Thẻ riêng')`, [P]);
ok(res.r?.id > 0, `admin tặng được ${res.e ?? ''}`);
res = await call(P, `public.fco_inv_claim_gifts()`);
const cards = res.r?.save?.data?.cards ?? [];
ok(cards.length === 1 && cards[0].playerId === 4836 && cards[0].level === 1, `người chơi nhận thẻ vào kho ${res.e ?? JSON.stringify(cards)}`);
ok(JSON.stringify(res.r?.texts) === JSON.stringify(['Thẻ Nani +1']), `thông báo quà: ${JSON.stringify(res.r?.texts)}`);
// fco_inv_grant không cấp thẻ thường dù quà ghi {card}.
await db.query(`select public.fco_inv_grant($1, '[{"card":4139,"level":5},{"bp":10}]', 'gift', 't', 'd')`, [P]);
const d = (await one(`select data from public.fco_game_saves where user_id = $1`, [P])).data;
ok(d.cards.length === 1 && d.balance === 10, 'quà {card} thẻ thường bị bỏ qua, BP vẫn cộng');

console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
