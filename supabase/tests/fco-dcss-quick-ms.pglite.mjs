// Đường chuyền siêu sao · mốc nhanh tự nhận (202612040009_fco_dcss_quick_ms_auto.sql). Chạy: node supabase/tests/fco-dcss-quick-ms.pglite.mjs <thư mục dự án>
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
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009')) text = strip(text);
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
await db.exec(`update public.fco_inventory set version = 'v1', enforced = true,
  rules = '{"marketFee":40,"sellBand":10,"maxLevel":13,"maxBulkSell":99,"flatPrice":0,"priceEpoch":0,"pricePeriodMs":18000000,"priceSwing":0}' where id = 1;`);
const mk = async (id, mail) => {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, mail]);
  await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"version":"1","inv":"1","balance":0,"cards":[],"history":[]}')`, [id]);
  await db.query(`select set_config('test.uid', $1, false)`, [id]); await db.query(`select public.fco_wallet_lock(auth.uid())`);
  await db.query(`update public.fco_wallets set fc = 1000000 where user_id = $1`, [id]);
  await db.query(`insert into public.fco_dcss_players (user_id, first_done) values ($1, true) on conflict do nothing`, [id]);
};
const inv = async id => {
  const d = (await db.query(`select data from public.fco_game_saves where user_id = $1`, [id])).rows[0].data;
  const st = async p => Number((await db.query(`select public.fco_inv_stock($1::jsonb, $2) s`, [d, p])).rows[0].s);
  const v30 = Number((await db.query(`select public.fco_inv_voucher($1::jsonb, 30) s`, [d])).rows[0].s);
  return { bp: Number(d.balance), v30, m1: await st('dcssm-1'), m10: await st('dcssm-10'), m25: await st('dcssm-25'), m50: await st('dcssm-50'), m75: await st('dcssm-75'), hist: (d.history ?? []).map(h => h.title ?? JSON.stringify(h)) };
};
const setP = (id, sets) => db.query(`update public.fco_dcss_players set ${sets} where user_id = $1`, [id]);
await db.query(`update public.fco_dcss_state set open = true where id = 1`);

// 1. Chỉ lượt miễn phí (chưa trả FC): điểm 30 → nhận 10 / 25, KHÔNG nhận mốc 1.
const A = '00000000-0000-0000-0000-0000000000f1'; await mk(A, 'dcssmsa@gmail.com');
await setP(A, 'points = 30');
let s = await inv(A);
ok(s.m1 === 0 && s.v30 === 0 && s.m10 === 1 && s.m25 === 1 && s.m50 === 0 && s.bp === 3_600_000, `Chưa trả FC: tới 30 điểm nhận mốc 10 + 25 (3,6M BP), không nhận mốc 1 ${JSON.stringify(s)}`);
// 2. Có lượt trả FC → mốc 1 (1 lần duy nhất).
await setP(A, 'paid_plays = 1');
s = await inv(A);
ok(s.m1 === 1 && s.v30 === 1 && s.m10 === 1, `Lượt trả FC đầu tiên: nhận mốc 1 (gói + phiếu 30 %) ${JSON.stringify(s)}`);
await setP(A, 'paid_plays = 5, points = 80');
s = await inv(A);
ok(s.m1 === 1 && s.v30 === 1 && s.m50 === 1 && s.m75 === 1 && s.bp === 13_600_000, `Lên 80 điểm: thêm mốc 50 + 75, mốc 1 không nhận lại ${JSON.stringify(s)}`);
await setP(A, 'points = 80, paid_plays = 6');
ok((await inv(A)).bp === 13_600_000, 'Không đổi điểm: không phát gì thêm');
// 3. Sang vòng 2 (1.500 + …): nhận lại 10 / 25 / 50 / 75; 1 lần chơi vượt 2 vòng nhận 2 lần.
await setP(A, 'points = 1500 + 30');
s = await inv(A);
ok(s.m10 === 2 && s.m25 === 2 && s.m50 === 1 && s.m1 === 1, `Vòng 2 tới 30 điểm: mốc 10 / 25 nhận lần 2 ${JSON.stringify(s)}`);
await setP(A, 'points = 4500 + 75');
s = await inv(A);
ok(s.m10 === 4 && s.m25 === 4 && s.m50 === 4 && s.m75 === 4 && s.m1 === 1 && s.v30 === 1, `Nhảy tới vòng 4 + 75 điểm: mỗi mốc 10–75 đủ 4 lần ${JSON.stringify(s)}`);
ok(s.bp === 4 * 13_600_000, `BP mốc đúng 4 × 13,6M = ${s.bp}`);
ok(s.hist.some(h => /Quà mốc 10 × 2, 25 × 2, 50 × 3, 75 × 3 điểm/.test(h)), 'Lịch sử ghi số lần từng mốc ' + s.hist.filter(h => /Quà mốc/.test(h)).join(' | '));
await setP(A, 'points = 0, paid_plays = 0');
ok((await inv(A)).bp === 4 * 13_600_000, 'Điểm giảm (admin đặt lại): không phát quà');

// 4. Chơi thật: 100 lượt trả FC từ 0 điểm → bản kho trả về đã có quà mốc.
const B = '00000000-0000-0000-0000-0000000000f2'; await mk(B, 'dcssmsb@gmail.com');
await db.query(`select set_config('test.uid', $1, false)`, [B]);
const r = (await db.query(`select public.fco_dcss_play_ex(100, null, false) r`)).rows[0].r;
const pts = r.state.points;
s = await inv(B);
ok(pts >= 100 && s.m1 === 1 && s.v30 === 1 && s.m10 === 1 && s.m75 === 1, `Chơi 100 lượt (${pts} điểm): nhận đủ 5 mốc ${JSON.stringify(s)}`);
ok(public_stock(r.save, 'dcssm-75') === 1, 'Bản kho (save) trả về cho game đã có gói mốc 75');
function public_stock(save, id) { const p = (save?.stock ?? save?.packs ?? {}); return typeof p[id] === 'number' ? p[id] : (Array.isArray(p) ? p.filter(x => x === id || x?.id === id).reduce((a, x) => a + (x.count ?? 1), 0) : JSON.stringify(save ?? {}).includes('"dcssm-75"') ? 1 : 0); }
// 5. Thẻ Cơ Hội: điểm cộng lúc chọn bộ → mốc nhận lúc chọn.
const C = '00000000-0000-0000-0000-0000000000f3'; await mk(C, 'dcssmsc@gmail.com');
await setP(C, 'card_chance = 1');
await db.query(`select set_config('test.uid', $1, false)`, [C]);
await db.query(`select public.fco_dcss_play_cards(10, null, false, true, null)`);
s = await inv(C);
ok(s.m10 === 0, `Thẻ Cơ Hội chưa chọn bộ: chưa có điểm → chưa nhận mốc 10 (mốc 1 tuỳ điểm = ${s.m1})`);
await db.query(`select public.fco_dcss_choose(0)`);
const pc = Number((await db.query(`select points from public.fco_dcss_players where user_id = $1`, [C])).rows[0].points);
s = await inv(C);
ok(s.m1 === 1 && s.m10 === (pc >= 10 ? 1 : 0), `Chọn bộ quà (${pc} điểm): nhận mốc 1${pc >= 10 ? ' + 10' : ''}`);
// 6. Chạy lại migration không phát trùng.
await db.exec(readFileSync(`${dir}/202612040009_fco_dcss_quick_ms_auto.sql`, 'utf8').replace(/\r\n/g, '\n').replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, ''));
ok((await db.query(`select count(*)::int n from pg_trigger where tgname = 'fco_dcss_ms_quick'`)).rows[0].n === 1, 'Chạy lại migration: vẫn 1 trigger');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);