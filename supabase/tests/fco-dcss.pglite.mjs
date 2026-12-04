// Đường chuyền siêu sao · lượt chơi (202612040002_fco_dcss.sql). Chạy: node supabase/tests/fco-dcss.pglite.mjs <thư mục dự án>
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
const FILE = '202612040002_fco_dcss.sql';
const errs = [];
// Bỏ bước chặn 'chưa đồng bộ gói' (máy thử không có dữ liệu kho thẻ).
const strip = text => text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000') || f === FILE) text = strip(text);
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith(FILE)), `Migration ${FILE} chạy được ${errs.filter(e => e.startsWith(FILE)).join(' ')}`);
const ADMIN = '00000000-0000-0000-0000-0000000000a1', P = '00000000-0000-0000-0000-0000000000b1';
await db.query(`insert into auth.users(id, email) values ($1, 'dcssadmin@gmail.com'), ($2, 'dcssplayer@gmail.com')`, [ADMIN, P]);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const fcOf = async uid => Number((await db.query(`select fc from public.fco_wallets where user_id = $1`, [uid])).rows[0].fc);
await call(P, `public.fco_wallet_lock(auth.uid())`); await call(ADMIN, `public.fco_wallet_lock(auth.uid())`);
await db.query(`update public.fco_wallets set fc = 10000000 where user_id in ($1, $2)`, [ADMIN, P]);

const discs = (await db.query(`select idx, id, rewards, weights, disc_weight from public.fco_dcss_discs order by idx`)).rows;
ok(discs.length === 8 && discs.reduce((s, d) => s + d.disc_weight, 0) === 100, 'Bảng 8 xu, tổng tỷ lệ xu sút 100 %');
ok(discs.every(d => d.weights.reduce((s, x) => s + x, 0) === 1000000 && d.weights.every((x, i) => i === 0 || x < d.weights[i - 1])), 'Mỗi xu: tổng 1.000.000, điểm càng cao trọng số càng nhỏ');

ok((await call(P, `public.fco_dcss_play(1)`)).e?.includes('FCO_EVENT_CLOSED'), 'Sự kiện đóng: người chơi không chơi được');
const cfg0 = (await call(P, `public.fco_dcss_config()`)).r;
ok(cfg0 && cfg0.open === false && cfg0.state.points === 0 && cfg0.state.plays === 0 && cfg0.state.firstDone === false && cfg0.rules.firstPrice === 10, 'Cấu hình cho người chơi: đóng, chưa có điểm ' + JSON.stringify(cfg0?.state));
const a0 = await fcOf(ADMIN);
const firstCall = await call(ADMIN, `public.fco_dcss_play(1)`), first = firstCall.r;
ok(first && first.paid === 10 && first.plays.length === 1 && first.state.firstDone === true && first.state.plays === 1, 'Admin (aal2) chơi thử khi đóng; lượt đầu tiên 10 FC ' + JSON.stringify(first?.plays ?? firstCall.e));
if (!first) process.exit(1);
const second = (await call(ADMIN, `public.fco_dcss_play(1)`)).r;
ok(second?.paid === 20, 'Lượt sau 20 FC');
const ten = (await call(ADMIN, `public.fco_dcss_play(10)`)).r;
ok(ten?.paid === 190 && ten.plays.length === 10, '10 lượt = 190 FC');
const fifty = (await call(ADMIN, `public.fco_dcss_play(50)`)).r, hundred = (await call(ADMIN, `public.fco_dcss_play(100)`)).r;
ok(fifty?.paid === 900 && fifty.plays.length === 50 && hundred?.paid === 1800 && hundred.plays.length === 100, '50 lượt = 900 FC, 100 lượt = 1.800 FC');
for (const n of [0, 2, 5, 20, 1000, -1]) ok((await call(ADMIN, `public.fco_dcss_play($1)`, [n])).e?.includes('FCO_BAD_COUNT'), `${n} lượt không có trong bảng giá`);
ok((await call(ADMIN, `public.fco_dcss_play(null)`)).e?.includes('FCO_BAD_COUNT'), 'null không hợp lệ');
const wonA = [first, second, ten, fifty, hundred].flatMap(r => r.plays).reduce((s, p) => s + (p.reward.fc ?? 0), 0);
ok(await fcOf(ADMIN) === a0 - 10 - 20 - 190 - 900 - 1800 + wonA, 'FC admin: trừ 2.920, cộng quà FC ' + wonA);
ok(hundred.wallet.fc === await fcOf(ADMIN), 'Ví trả về đúng số FC mới');

await db.query(`update public.fco_dcss_state set open = true where id = 1`);
const p0 = await fcOf(P);
const tenP = (await call(P, `public.fco_dcss_play(10)`)).r;
ok(tenP?.paid === 190 && tenP.state.firstDone === true, 'Mở sự kiện: người chơi mua 10 lượt trước = 190 FC (giá lượt đầu chỉ áp cho mua 1 lượt)');
ok((await call(P, `public.fco_dcss_play(1)`)).r?.paid === 20, 'Sau đó 1 lượt = 20 FC (đã hết giá lượt đầu)');

// Phân bố + đúng quà: 3.000 lần × 10 lượt.
const PTS = [1, 2, 3, 5, 10, 20];
let all = [], paid = 190 + 20, okReward = true, okPts = true, fcWon = 0;
const before = (await call(P, `public.fco_dcss_config()`)).r.state;
for (let k = 0; k < 3000; k++) {
  const r = (await call(P, `public.fco_dcss_play(10)`)).r;
  paid += r.paid; all.push(...r.plays);
}
for (const p of all) {
  const d = discs.find(x => x.id === p.disc);
  if (!d || JSON.stringify(d.rewards[p.slot]) !== JSON.stringify(p.reward)) okReward = false;
  if (p.points !== PTS[p.slot]) okPts = false;
  fcWon += p.reward.fc ?? 0;
}
const after = (await call(P, `public.fco_dcss_config()`)).r.state;
ok(okReward, 'Quà đúng ô (xu, mức điểm) trên bảng');
ok(okPts && after.points - before.points === all.reduce((s, p) => s + p.points, 0) && after.plays - before.plays === all.length, `Điểm theo mức 1/2/3/5/10/20, cộng dồn đúng: +${after.points - before.points} điểm / ${all.length} lượt (TB ${((after.points - before.points) / all.length).toFixed(3)})`);
const share = i => all.filter(p => p.slot === i).length / all.length;
console.log('tỷ lệ theo điểm:', PTS.map((p, i) => `${p}đ ${(share(i) * 100).toFixed(3)}%`).join(' · '));
console.log('tỷ lệ theo xu  :', discs.map(d => `${d.id} ${(all.filter(p => p.disc === d.id).length / all.length * 100).toFixed(2)}%`).join(' · '));
ok(Math.abs(share(0) - .7498) < .012 && Math.abs(share(1) - .1155) < .008 && Math.abs(share(2) - .0834) < .007 && Math.abs(share(3) - .0506) < .006 && share(4) < .003 && share(5) < .003, 'Phân bố mức điểm gần bảng (75 / 11,5 / 8,3 / 5,1 %, 10 và 20 điểm rất hiếm)');
ok(discs.every(d => Math.abs(all.filter(p => p.disc === d.id).length / all.length - d.disc_weight / 100) < .012), 'Phân bố xu sút gần disc_weight');
const tenP_fc = tenP.plays.reduce((s, p) => s + (p.reward.fc ?? 0), 0);
const fcNow = await fcOf(P);
const led = (await db.query(`select reason, sum(delta)::bigint s, count(*)::int n from public.fco_fc_ledger where user_id = $1 and reason in ('dcss', 'dcss_win') group by reason`, [P])).rows;
const spent = -Number(led.find(l => l.reason === 'dcss')?.s ?? 0), wonLed = Number(led.find(l => l.reason === 'dcss_win')?.s ?? 0);
ok(spent === paid && fcNow === p0 - spent + wonLed, `Sổ FC: trả ${spent} FC (lý do dcss), quà FC ${wonLed} (lý do dcss_win), số dư khớp`);
ok(wonLed >= fcWon + tenP_fc, 'Quà FC đã vào ví: ' + wonLed);

await db.query(`update public.fco_wallets set fc = 15 where user_id = $1`, [P]);
const poor = await call(P, `public.fco_dcss_play(1)`);
ok(poor.e?.includes('FCO_NOT_ENOUGH_FC') && (await call(P, `public.fco_dcss_config()`)).r.state.plays === after.plays && await fcOf(P) === 15, 'Không đủ FC: báo lỗi, không cộng lượt, không trừ FC');
await as('');
ok((await call('', `public.fco_dcss_config()`)).e != null, 'Chưa đăng nhập: không gọi được');
const priv = (await db.query(`select has_function_privilege('anon', 'public.fco_dcss_play(integer)', 'execute') a, has_function_privilege('authenticated', 'public.fco_dcss_play(integer)', 'execute') b, has_function_privilege('authenticated', 'public.fco_dcss_view(uuid)', 'execute') c, has_table_privilege('authenticated', 'public.fco_dcss_players', 'select') d`)).rows[0];
ok(!priv.a && priv.b && !priv.c && !priv.d, 'Quyền: anon không chơi được, authenticated chỉ gọi play / config, không đọc thẳng bảng ' + JSON.stringify(priv));
try { await db.exec(strip(readFileSync(`${dir}/${FILE}`, 'utf8').replace(/\r\n/g, '\n'))); ok((await call(ADMIN, `public.fco_dcss_config()`)).r.state.plays === 162, 'Chạy lại được, giữ tiến trình người chơi'); } catch (e) { ok(false, 'chạy lại: ' + e.message); }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);