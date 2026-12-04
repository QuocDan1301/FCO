// Đường chuyền siêu sao · Thẻ Cơ Hội / Thẻ Khí Vận (202612040007_fco_dcss_cards.sql). Chạy: node supabase/tests/fco-dcss-cards.pglite.mjs <thư mục dự án>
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
const P = '00000000-0000-0000-0000-0000000000d1';
for (const f of files) {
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
await db.query(`insert into auth.users(id, email) values ($1, 'dcsscard@gmail.com')`, [P]);
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (sql, params = []) => { await as(P); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const fcOf = async () => Number((await db.query(`select fc from public.fco_wallets where user_id = $1`, [P])).rows[0].fc);
const row = async () => (await db.query(`select * from public.fco_dcss_players where user_id = $1`, [P])).rows[0];
const setRow = sets => db.query(`update public.fco_dcss_players set ${sets} where user_id = $1`, [P]);
await call(`public.fco_wallet_lock(auth.uid())`);
await db.query(`update public.fco_wallets set fc = 100000000 where user_id = $1`, [P]);
await db.query(`update public.fco_dcss_state set open = true where id = 1`);
await db.query(`insert into public.fco_dcss_players (user_id, first_done) values ($1, true) on conflict do nothing`, [P]);

// Thẻ Khí Vận
for (const bad of [['blue'], ['blue', 'blue'], ['blue', 'nope'], ['blue', 'pink', 'red']]) ok((await call(`public.fco_dcss_play_cards(10, null, false, false, $1::text[])`, [bad])).e?.includes('FCO_BAD_COUNT'), `Khí Vận chọn xu sai ${JSON.stringify(bad)}: từ chối`);
ok((await call(`public.fco_dcss_play_cards(10, null, false, false, '{blue,pink}')`)).e?.includes('FCO_DCSS_NO_CARD'), 'Không có Thẻ Khí Vận: từ chối');
ok((await call(`public.fco_dcss_play_cards(10, null, false, true, null)`)).e?.includes('FCO_DCSS_NO_CARD'), 'Không có Thẻ Cơ Hội: từ chối');
await setRow(`card_luck = 1, card_chance = 0`);
let fc0 = await fcOf();
let r = await call(`public.fco_dcss_play_cards(100, null, false, false, '{blue,pink}')`);
const shots = r.r?.plays ?? [];
ok(shots.length === 100 && shots.every(s => s.disc !== 'blue' && s.disc !== 'pink'), 'Khí Vận bỏ xu xanh tím + hồng (2 xu hay sút nhất): 100 lượt không cú nào ở 2 xu đó ' + (r.e ?? ''));
ok(r.r?.state.cards.luck === 0 && r.r?.pending === null, 'Một thẻ Khí Vận cho cả lần bấm 100 lượt, chơi xong còn 0 thẻ');
const win = shots.reduce((s, x) => s + (x.reward.fc ?? 0), 0);
ok(await fcOf() === fc0 - 1800 + win, 'Trả FC 100 lượt + nhận quà FC như thường');
ok((await call(`public.fco_dcss_play_cards(1, null, false, false, '{blue,pink}')`)).e?.includes('FCO_DCSS_NO_CARD'), 'Hết thẻ Khí Vận: không dùng tiếp');

// Thẻ Cơ Hội
await setRow(`card_chance = 1, missions = '[{"tier":"pro","need":15,"done":10,"packs":["dcssq-cuut-all-10"]}]'::jsonb`);
let before = await row(); fc0 = await fcOf();
r = await call(`public.fco_dcss_play_cards(10, null, false, true, null)`);
const pend = r.r?.pending;
ok(pend && pend.sets.length === 2 && pend.sets.every(s => s.length === 10) && r.r.plays.length === 0, 'Cơ Hội: 2 bộ quà, mỗi bộ 10 món; chưa nhận quà ' + (r.e ?? ''));
ok(pend && pend.pts.every((p, i) => p === pend.sets[i].reduce((a, s) => a + s.points, 0)), 'Điểm mỗi bộ = tổng điểm các cú sút');
let after = await row();
ok(after.points === before.points && after.plays === before.plays + 10 && after.paid_plays === before.paid_plays + 10 && after.card_chance === 0, 'Lúc bấm: chưa cộng điểm; lượt chơi, Tích Lũy Vé, thẻ đã tính');
ok(await fcOf() === fc0 - 190, 'Lúc bấm: trừ 190 FC, chưa có quà FC');
ok(r.r?.missions.length === 1 && after.missions.length === 0, 'Nhiệm vụ chiến thuật tính lượt ngay lúc bấm (xong nhiệm vụ 15 lượt)');
ok(r.r?.state.pending?.sets?.length === 2, 'Bộ quà chờ chọn hiện trong trạng thái (mở lại trang vẫn chọn được)');
ok((await call(`public.fco_dcss_play_cards(1, null, false, false, null)`)).e?.includes('FCO_DCSS_PENDING'), 'Còn bộ quà chưa chọn: không chơi tiếp được');
ok((await call(`public.fco_dcss_choose(2)`)).e?.includes('FCO_BAD_COUNT'), 'Chọn bộ 3: không hợp lệ');
fc0 = await fcOf();
r = await call(`public.fco_dcss_choose(1)`);
const got = r.r?.plays ?? [];
ok(JSON.stringify(got) === JSON.stringify(pend.sets[1]) && r.r.state.points === before.points + pend.pts[1] && r.r.state.pending === null, 'Chọn bộ 2: nhận đúng quà + điểm bộ 2 ' + (r.e ?? ''));
ok(await fcOf() === fc0 + got.reduce((s, x) => s + (x.reward.fc ?? 0), 0), 'Quà FC của bộ đã chọn vào ví');
ok((await call(`public.fco_dcss_choose(0)`)).e?.includes('FCO_DCSS_NO_PENDING'), 'Đã chọn rồi: không chọn lại');

// Cả hai thẻ + lượt đặc biệt + nhân đôi
await setRow(`card_chance = 1, card_luck = 1, special = 5, x2 = 2`);
r = await call(`public.fco_dcss_play_cards(5, null, true, true, '{green,orange}')`);
ok(r.r?.pending?.sets.every(s => s.every(x => x.disc !== 'green' && x.disc !== 'orange') && s.filter(x => x.x2).length === 2), 'Dùng cùng lúc 2 thẻ (lượt đặc biệt, 2 lượt nhân đôi): cả 2 bộ đều bỏ 2 xu, cùng nhân đôi ' + (r.e ?? ''));
after = await row();
ok(after.card_chance === 0 && after.card_luck === 0 && after.special === 0 && after.x2 === 0, 'Trừ 2 thẻ, 5 lượt đặc biệt, 2 lượt nhân đôi');
ok((await call(`public.fco_dcss_choose(0)`)).r?.plays.length === 5, 'Chọn bộ 1');

// Cách gọi cũ vẫn chạy, không đụng thẻ.
await setRow(`card_chance = 3, card_luck = 3`);
r = await call(`public.fco_dcss_play(10)`);
after = await row();
ok(r.r?.plays.length === 10 && after.card_chance === 3 && after.card_luck === 3 && after.pending === null, 'fco_dcss_play / play_ex cũ không dùng thẻ');
// Phân bố khi bỏ 2 xu: 6 xu còn lại theo đúng tương quan disc_weight.
const roll = (await db.query(`select public.fco_dcss_roll(4000, 0, '{blue,pink}') r`)).rows[0].r;
const discs = (await db.query(`select id, disc_weight from public.fco_dcss_discs where id not in ('blue','pink')`)).rows;
const tot = discs.reduce((a, d) => a + d.disc_weight, 0);
ok(discs.every(d => Math.abs(roll.shots.filter(s => s.disc === d.id).length / 4000 - d.disc_weight / tot) < 0.03), 'Tỷ lệ 6 xu còn lại giữ tương quan: ' + discs.map(d => `${d.id} ${(roll.shots.filter(s => s.disc === d.id).length / 40).toFixed(1)}% (≈${(d.disc_weight / tot * 100).toFixed(1)})`).join(' · '));
const priv = (await db.query(`select has_function_privilege('authenticated', 'public.fco_dcss_play_cards(integer, integer, boolean, boolean, text[])', 'execute') a, has_function_privilege('anon', 'public.fco_dcss_choose(integer)', 'execute') b, has_function_privilege('authenticated', 'public.fco_dcss_roll(integer, integer, text[])', 'execute') c`)).rows[0];
ok(priv.a && !priv.b && !priv.c, 'Quyền: authenticated chơi được, anon không chọn được, hàm quay nội bộ khoá');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);