// Đường chuyền siêu sao · Chọn nhanh Bảng chiến thuật (202612040005_fco_dcss_quick_pick.sql). Chạy: node supabase/tests/fco-dcss-quick.pglite.mjs <thư mục dự án>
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
const FILE = '202612040005_fco_dcss_quick_pick.sql';
const errs = [];
// Bỏ bước chặn 'chưa đồng bộ gói' (máy thử không có dữ liệu kho thẻ).
const strip = text => text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006')) text = strip(text);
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
const P = '00000000-0000-0000-0000-0000000000b1', Q = '00000000-0000-0000-0000-0000000000b2';
await db.query(`insert into auth.users(id, email) values ($1, 'dcsstac1@gmail.com'), ($2, 'dcsstac2@gmail.com')`, [P, Q]);
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const fcOf = async uid => Number((await db.query(`select fc from public.fco_wallets where user_id = $1`, [uid])).rows[0].fc);
for (const u of [P, Q]) await call(u, `public.fco_wallet_lock(auth.uid())`);
await db.query(`update public.fco_wallets set fc = 100000000 where user_id in ($1, $2)`, [P, Q]);
const setRow = (sets, uid = P) => db.query(`update public.fco_dcss_players set ${sets} where user_id = $1`, [uid]);
const state = async (uid = P) => (await call(uid, `public.fco_dcss_config()`)).r.state;
await db.query(`update public.fco_dcss_state set open = true where id = 1`);
await call(P, `public.fco_dcss_config()`); await call(Q, `public.fco_dcss_config()`);
await db.query(`insert into public.fco_dcss_players (user_id) values ($1) on conflict do nothing`, [P]);
const auto = async (cards, order) => (await db.query(`select public.fco_dcss_tactic_auto($1::jsonb, $2::text[]) r`, [JSON.stringify(cards), order])).rows[0].r;
const C = (tier, kind) => ({ tier, kind });
ok(await auto([C('legend', 'coupon'), C('world', 'x2'), C('pro', 'turns')], ['x2', 'turns']) === 0, 'Chỉ một thẻ Huyền Thoại: chọn thẻ đó dù ưu tiên khác');
ok(await auto([C('legend', 'gift'), C('pro', 'mission'), C('legend', 'mission')], ['mission', 'gift']) === 2, '2 thẻ Huyền Thoại: theo ưu tiên (nhiệm vụ trước quà)');
ok(await auto([C('world', 'mission'), C('legend', 'gift'), C('pro', 'coupon')], ['mission', 'coupon']) === 1, 'Thẻ bậc thấp hơn không được xét dù ưu tiên 1');
ok(await auto([C('pro', 'gift'), C('pro', 'item'), C('pro', 'coupon')], []) === 0, 'Chưa cài ưu tiên, cùng bậc: thẻ đứng trước');
ok(await auto([C('world', 'gift'), C('world', 'item'), C('pro', 'coupon')], ['coupon', 'item']) === 1, 'Loại chưa cài xếp sau loại đã cài');

ok((await call(P, `public.fco_dcss_tactic_quick(10, '{}')`)).e?.includes('FCO_DCSS_NO_BOARD'), 'Không có Bảng: báo lỗi');
for (const o of [['abc'], ['x2', 'x2'], ['x2', 'gift', 'item', 'turns', 'coupon', 'mission', 'x2'], [null]]) ok((await call(P, `public.fco_dcss_tactic_quick(10, $1::text[])`, [o])).e?.includes('FCO_BAD_COUNT'), `Ưu tiên không hợp lệ ${JSON.stringify(o)}`);
for (const n of [0, 101, null]) ok((await call(P, `public.fco_dcss_tactic_quick($1, '{}')`, [n])).e?.includes('FCO_BAD_COUNT'), `${n} Bảng không hợp lệ`);

// 5 Bảng chưa mở (points 430) + 1 Bảng đang mở dở → chọn nhanh 10 xử lý 6 Bảng, Bảng dở trước.
const pending = [C('pro', 'coupon'), C('world', 'turns'), C('world', 'x2')];
await setRow(`points = 430, boards_used = 0, board = '${JSON.stringify(pending)}'::jsonb, special = 0, x2 = 0, coupons = '{}', missions = '[]', card_chance = 0, card_luck = 0`);
const ORDER = ['x2', 'turns', 'gift', 'mission', 'coupon', 'item'];
let r = (await call(P, `public.fco_dcss_tactic_quick(10, $1::text[])`, [ORDER]));
const q = r.r;
ok(q && q.picks.length === 6 && q.picks[0].cards.every((c, i) => c.tier === pending[i].tier && c.kind === pending[i].kind) && q.picks[0].index === 2, 'Chọn nhanh 10: xử lý Bảng dở trước (chọn Thế Giới nhân đôi theo ưu tiên) + 5 Bảng còn lại = 6 Bảng ' + (r.e ?? ''));
let ruleOk = true;
for (const p of q?.picks ?? []) if (await auto(p.cards, ORDER) !== p.index) ruleOk = false;
ok(ruleOk && q.state.boards === 0 && q.state.board === null, 'Mỗi Bảng chọn đúng luật, hết Bảng, không còn Bảng dở');
const rules = (await call(P, `public.fco_dcss_config()`)).r.tactics;
const want = { coupons: [], special: 0, x2: 0, chance: 0, luck: 0, missions: 0, gifts: 0 };
for (const p of q.picks) {
  const c = p.cards[p.index], spec = rules.cards[c.tier][c.kind];
  if (c.kind === 'coupon') want.coupons.push(spec); if (c.kind === 'turns') want.special += spec; if (c.kind === 'x2') want.x2 += spec;
  if (c.kind === 'item') { want.chance += spec.chance; want.luck += spec.luck; } if (c.kind === 'mission') want.missions++; if (c.kind === 'gift') want.gifts += 2;
}
const s = q.state;
ok(JSON.stringify(s.coupons) === JSON.stringify(want.coupons) && s.special === want.special && s.x2 === want.x2 && s.cards.chance === want.chance && s.cards.luck === want.luck
  && s.missions.length === want.missions && q.prizes.length === want.gifts, 'Hiệu ứng của 6 thẻ đã chọn cộng đúng ' + JSON.stringify(want));

// 300 Bảng, chọn nhanh 100 hai lần.
await setRow(`points = 30030, boards_used = 0, board = null`);
const fc0 = await fcOf(P);
const a = (await call(P, `public.fco_dcss_tactic_quick(100, $1::text[])`, [ORDER])).r;
const b = (await call(P, `public.fco_dcss_tactic_quick(100, '{}')`)).r;
const fcWon = [...a.prizes, ...b.prizes].reduce((t, p) => t + (p.reward.fc ?? 0), 0);
ok(a.picks.length === 100 && b.picks.length === 100 && b.state.boards === 301 - 200, 'Chọn nhanh 100 lần hai lượt: 200 Bảng, còn 101');
ok(await fcOf(P) === fc0 + fcWon, `Quà FC Thẻ quà tặng vào ví (+${fcWon})`);
let allRule = true;
for (const p of a.picks) if (await auto(p.cards, ORDER) !== p.index) allRule = false;
for (const p of b.picks) if (await auto(p.cards, []) !== p.index) allRule = false;
ok(allRule, '200 Bảng đều chọn đúng luật (bậc trước, rồi ưu tiên)');
const tiers = a.picks.map(p => p.cards[p.index].tier);
console.log('  bậc thẻ được chọn (100 Bảng):', ['legend', 'world', 'pro'].map(t => `${t} ${tiers.filter(x => x === t).length}`).join(' · '));

// draw / pick viết lại vẫn chạy như cũ.
await setRow(`board = null`);
const d1 = (await call(P, `public.fco_dcss_tactic_draw()`)).r;
const pk = (await call(P, `public.fco_dcss_tactic_pick(1)`)).r;
ok(d1?.state.board?.length === 3 && pk && JSON.stringify(pk.card) === JSON.stringify(d1.state.board[1]) && pk.state.board === null, 'Mở Bảng + chọn tay vẫn chạy');

await as('');
const priv = (await db.query(`select has_function_privilege('authenticated', 'public.fco_dcss_tactic_quick(integer, text[])', 'execute') a, has_function_privilege('anon', 'public.fco_dcss_tactic_quick(integer, text[])', 'execute') b,
  has_function_privilege('authenticated', 'public.fco_dcss_tactic_effect(uuid, jsonb)', 'execute') c, has_function_privilege('authenticated', 'public.fco_dcss_tactic_grant(uuid, jsonb, text)', 'execute') d,
  has_function_privilege('authenticated', 'public.fco_dcss_tactic_deal()', 'execute') e`)).rows[0];
ok(priv.a && !priv.b && !priv.c && !priv.d && !priv.e, 'Quyền: authenticated chỉ gọi chọn nhanh, hàm nội bộ khoá ' + JSON.stringify(priv));
const before = await state();
try { await db.exec(readFileSync(`${dir}/${FILE}`, 'utf8').replace(/\r\n/g, '\n')); ok(JSON.stringify(await state()) === JSON.stringify(before), 'Chạy lại được, giữ tiến trình'); } catch (e) { ok(false, 'chạy lại: ' + e.message); }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);