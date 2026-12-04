// Đường chuyền siêu sao · Giải đặc biệt + Giải mini đặc biệt dùng quỹ Jackpot chung (202612040017_fco_dcss_jackpot.sql). Chạy: node supabase/tests/fco-dcss-jackpot.pglite.mjs <thư mục dự án>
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009')) text = strip(text);
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then');
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then');
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then');
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then'); // máy thử không có gói dcsst-tkl-c5-13
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then"); // máy thử không có gói dcsst-ty26-all-12 / c4-11
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith('20261204')), `Migration DCSS chạy được ${errs.filter(e => e.startsWith('20261204')).join(' ')}`);
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const mk = async (id, mail) => {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, mail]);
  await as(id); await db.query(`select public.fco_wallet_lock(auth.uid())`);
  await db.query(`update public.fco_wallets set fc = 100000000 where user_id = $1`, [id]);
  await db.query(`insert into public.fco_dcss_players (user_id, first_done) values ($1, true) on conflict do nothing`, [id]);
};
const fcOf = async id => Number((await db.query(`select fc from public.fco_wallets where user_id = $1`, [id])).rows[0].fc);
const row = async id => (await db.query(`select * from public.fco_dcss_players where user_id = $1`, [id])).rows[0];
const pot = async () => Number((await db.query(`select pot from public.fco_jackpot where id = 1`)).rows[0].pot);
const feed = async () => (await db.query(`select feed from public.fco_jackpot where id = 1`)).rows[0].feed;
const setPot = n => db.query(`update public.fco_jackpot set pot = $1, at = now(), speed = 0 where id = 1`, [n]); // at = now(): không có nhịp bot chen vào
const odds = (sp, mi) => db.exec(`create or replace function public.fco_dcss_jp_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('potPerPlay', 1, 'jackpotMin', 10000, 'reset', 2000, 'specialChance', ${sp}, 'miniChance', ${mi}) $$;`);
const shotFc = r => r.plays.reduce((s, p) => s + Number(p.reward?.fc ?? 0), 0);
await db.query(`update public.fco_dcss_state set open = true where id = 1`);

const rules = (await db.query(`select public.fco_dcss_jp_rules() r`)).rows[0].r;
ok(rules.potPerPlay === 1 && rules.jackpotMin === 10000 && rules.reset === 2000 && rules.specialChance === 0.0003 && rules.miniChance === 0.002,
  'Luật: góp 1 FC / lượt, nổ từ 10.000, về 2.000; tỷ lệ mỗi lượt 0,03 % (đặc biệt) / 0,2 % (mini) = Cờ tỷ phú ÷ 28');

const A = '00000000-0000-0000-0000-0000000000e1'; await mk(A, 'dcssjpa@gmail.com');
// 1. Quỹ dưới 10.000: không nổ dù tỷ lệ 100 %, mỗi lượt góp 1 FC.
await odds(1, 1); await setPot(5000);
let r = (await call(A, `public.fco_dcss_play_cards(10)`)).r;
ok(r && !r.plays.some(p => p.jackpot) && await pot() === 5010 && r.jackpot?.pot === 5010, `Quỹ 5.000: 10 lượt không nổ, quỹ +10 FC (${await pot()}), trả quỹ mới cho máy khách`);

// 2. Giải đặc biệt: nhận cả quỹ (tính cả 1 FC lượt này), quỹ về 2.000, lên bảng tin, FC cộng ví.
await setPot(20000);
let fc0 = await fcOf(A);
r = (await call(A, `public.fco_dcss_play_cards(1)`)).r;
const jp = r?.plays[0]?.jackpot;
ok(jp?.kind === 'special' && jp.fc === 20001 && await pot() === 2000, `Trúng Giải đặc biệt 20.001 FC, quỹ về 2.000 (${JSON.stringify(jp)} · ${await pot()})`);
ok(await fcOf(A) - fc0 === 20001 + shotFc(r) - 20, `Ví: +20.001 FC giải + FC quà ô − 20 FC giá lượt (${await fcOf(A) - fc0})`);
let fd = await feed();
ok(fd[0]?.kind === 'special' && fd[0].amount === 20001 && fd[0].uid === A && r.jackpot.feed[0]?.mine === true, 'Bảng tin jackpot chung có tên HLV, đánh dấu "của tôi"');
ok((await row(A)).jp_at != null, 'Ghi giờ trúng Giải đặc biệt');

const C = '00000000-0000-0000-0000-0000000000e4'; await mk(C, 'dcssjpc@gmail.com');
await odds(1, 0); await setPot(20000);
r = (await call(C, `public.fco_dcss_play_cards(10)`)).r;
ok(r.plays[0].jackpot?.fc === 20001 && r.plays.filter(p => p.jackpot).length === 1 && await pot() === 2009, `10 lượt, trúng ở lượt 1: 9 lượt sau vẫn góp quỹ → 2.009 (${await pot()})`);
await odds(1, 1);
// 3. Đã trúng đặc biệt hôm nay → không trúng lại; Giải mini 2 lần / 24 giờ.
await setPot(20000);
r = (await call(A, `public.fco_dcss_play_cards(1)`)).r;
ok(r.plays[0].jackpot?.kind === 'mini' && r.plays[0].jackpot.fc === 2000 && await pot() === 18001, `Đã trúng đặc biệt hôm nay: lượt sau chỉ trúng mini 1/10 quỹ (${JSON.stringify(r.plays[0].jackpot)} · ${await pot()})`);
r = (await call(A, `public.fco_dcss_play_cards(10)`)).r;
const minis = r.plays.filter(p => p.jackpot?.kind === 'mini').length;
ok(minis === 1 && !r.plays.some(p => p.jackpot?.kind === 'special'), `24 giờ tối đa 2 lần mini: 10 lượt tiếp chỉ thêm 1 lần (${minis})`);
r = (await call(A, `public.fco_dcss_play_cards(10)`)).r;
ok(!r.plays.some(p => p.jackpot), 'Đủ 2 mini + 1 đặc biệt: hết lượt trúng');
await db.query(`update public.fco_dcss_players set jp_at = now() - interval '2 days', mini_at = now() - interval '25 hours', mini_prev = now() - interval '26 hours' where user_id = $1`, [A]);
await setPot(15000);
r = (await call(A, `public.fco_dcss_play_cards(1)`)).r;
ok(r.plays[0].jackpot?.kind === 'special', 'Sang ngày mới: trúng Giải đặc biệt lại được');

// 4. Thẻ Cơ Hội: 2 bộ quay cùng quỹ; lúc chơi quỹ chỉ +số lượt, chọn bộ có giải mới trả đúng số đã hiện.
const B = '00000000-0000-0000-0000-0000000000e2'; await mk(B, 'dcssjpb@gmail.com');
await db.query(`update public.fco_dcss_players set card_chance = 2 where user_id = $1`, [B]);
await setPot(30000);
r = (await call(B, `public.fco_dcss_play_cards(1, null, false, true, null)`)).r;
ok(r?.pending && r.pending.sets.every(s => s[0].jackpot?.kind === 'special' && s[0].jackpot.fc === 30001) && await pot() === 30001,
  `Thẻ Cơ Hội: 2 bộ đều hiện Giải đặc biệt 30.001 FC, quỹ lúc chờ = 30.001 (${await pot()})`);
await setPot(12000); // người khác vừa làm quỹ đổi trong lúc chờ chọn
fc0 = await fcOf(B);
r = (await call(B, `public.fco_dcss_choose(1)`)).r;
ok(r && await fcOf(B) - fc0 === 30001 + shotFc(r) && await pot() === 2000 && r.jackpot?.pot === 2000, `Chọn bộ 2: nhận đúng 30.001 FC đã hiện, quỹ về 2.000 (${await fcOf(B) - fc0})`);
ok((await row(B)).jp_at != null && (await feed())[0]?.uid === B, 'Chọn bộ: ghi giờ trúng + bảng tin');
await setPot(30000);
r = (await call(B, `public.fco_dcss_play_cards(1, null, false, true, null)`)).r;
ok(r.pending.sets.every(s => s[0].jackpot?.kind === 'mini'), 'Thẻ Cơ Hội lần 2 (đã trúng đặc biệt hôm nay): chỉ còn mini');
fc0 = await fcOf(B);
r = (await call(B, `public.fco_dcss_choose(0)`)).r;
ok(r && await fcOf(B) - fc0 === 3000 + shotFc(r) && await pot() === 27001, `Chọn bộ mini: +3.000 FC, quỹ 30.001 − 3.000 (${await pot()})`);

// 5. Acc phụ: không góp quỹ, không trúng, không lên bảng tin.
const S = '00000000-0000-0000-0000-0000000000e3'; await mk(S, 'dcssjps@gmail.com');
await db.query(`insert into public.fco_sub_accounts (user_id) values ($1)`, [S]);
await setPot(20000);
r = (await call(S, `public.fco_dcss_play_cards(10)`)).r;
ok(r && !r.plays.some(p => p.jackpot) && await pot() === 20000 && (await feed())[0]?.uid !== S, 'Acc phụ: 10 lượt không góp quỹ, không trúng');

// 6. Tỷ lệ thật: 20.000 lượt mô phỏng (quỹ luôn đủ, không giới hạn ngày) ~6 lần đặc biệt, ~40 lần mini.
await odds(0.0003, 0.002);
const sim = (await db.query(`select count(*) filter (where x.k = 'special') sp, count(*) filter (where x.k = 'mini') mi from (
  select public.fco_dcss_jp_roll('[{}]'::jsonb, 50000, false, null, null, null, null)->'shots'->0->'jackpot'->>'kind' k from generate_series(1, 20000)) x`)).rows[0];
ok(Number(sim.sp) <= 20 && Number(sim.mi) >= 15 && Number(sim.mi) <= 75, `Mô phỏng 20.000 lượt: ${sim.sp} đặc biệt (kỳ vọng ~6), ${sim.mi} mini (kỳ vọng ~40)`);

// 7. Quyền: người chơi không gọi thẳng hàm nội bộ.
const priv = (await db.query(`select has_function_privilege('authenticated', 'public.fco_dcss_jp_pay(uuid, jsonb, bigint, jsonb, boolean)', 'execute') a,
  has_function_privilege('authenticated', 'public.fco_dcss_jp_roll(jsonb, bigint, boolean, timestamptz, timestamptz, timestamptz, timestamptz)', 'execute') b`)).rows[0];
ok(!priv.a && !priv.b, 'Hàm nội bộ jackpot không cho người chơi gọi');

console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);