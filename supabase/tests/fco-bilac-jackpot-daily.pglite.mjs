// Bi Lắc: giới hạn Jackpot như Cờ tỷ phú (202612110008_fco_bilac_jackpot_daily.sql). Chạy: node fco-bilac-jackpot-daily.pglite.mjs <thư mục dự án>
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
const MIG = '202612110008';
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of files.filter(f => f < MIG)) await run(f);
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const before = errs.length;
await run(files.find(f => f.startsWith(MIG)));
await run(files.find(f => f.startsWith(MIG)));
ok(errs.length === before, `Migration ${MIG} chạy được (2 lần) ` + errs.slice(before).join(' | '));
const U = '00000000-0000-0000-0000-0000000000b1';
await db.query(`insert into auth.users(id, email) values ($1, 'bilacjackpotdaily@gmail.com')`, [U]);
await db.query(`select public.fco_wallet_lock($1::uuid)`, [U]);
await db.query(`insert into public.fco_verified_accounts(user_id) values ($1::uuid)`, [U]);
await db.query(`select public.fco_apply_fc($1::uuid, 1000000, 'admin', '{}')`, [U]);
async function as(sql) {
  await db.exec(`reset role; select set_config('test.uid', '${U}', false); set role authenticated;`);
  try { return Object.values((await db.query(sql)).rows[0])[0]; } finally { await db.exec('reset role'); }
}
// Bóng Special 60 % để trúng Jackpot liên tục; đóng băng bot (nhịp quỹ ở tương lai) để quỹ chỉ đổi theo người chơi.
await db.exec(`update public.fco_bilac_symbols set weight = case id when 'special' then 60 else 10 end;
  update public.fco_jackpot set pot = 5000, at = now() + interval '1 hour' where id = 1;`);
const sc = p => p.balls.filter(b => b === 'special').length;
const tally = plays => ({ sp: plays.filter(p => p.reward?.jackpot === 'special').length, mini: plays.filter(p => p.reward?.jackpot === 'mini').length,
  bad: plays.filter(p => (sc(p) === 3) !== (p.reward?.jackpot === 'special') || (sc(p) === 2) !== (p.reward?.jackpot === 'mini')).length });
let r = await as(`select public.fco_bilac_play(50, 'fc')`); let t = tally(r.plays);
ok(t.sp === 1 && t.mini === 2 && t.bad === 0, `ngày 1, 50 lượt: Giải Đặc Biệt ${t.sp} lần, Giải Phụ ${t.mini} lần (tối đa 1 / 2)`);
const spWin = r.plays.find(p => p.reward?.jackpot === 'special');
ok(spWin && spWin.reward.fc > 0, 'Giải Đặc Biệt vẫn trả FC từ quỹ: ' + spWin?.reward.fc);
r = await as(`select public.fco_bilac_play(50, 'fc')`); t = tally(r.plays);
ok(t.sp === 0 && t.mini === 0 && r.plays.every(p => sc(p) < 2), `hết lượt: 50 lượt sau không trúng gì, bóng được đá lại (không lượt nào ≥ 2 Special)`);
const w = (await db.query(`select bilac_jp_at, bilac_mini_at, bilac_mini_prev from public.fco_wallets where user_id = $1`, [U])).rows[0];
ok(w.bilac_jp_at && w.bilac_mini_at && w.bilac_mini_prev, 'ví ghi lần trúng gần nhất');
// Giải Phụ: 2 lần / 24 giờ (lần trước đó đã quá 24 giờ thì được thêm 1 lần).
await db.query(`update public.fco_wallets set bilac_mini_at = now() - interval '1 hour', bilac_mini_prev = now() - interval '25 hours' where user_id = $1`, [U]);
r = await as(`select public.fco_bilac_play(50, 'fc')`); t = tally(r.plays);
ok(t.sp === 0 && t.mini === 1 && t.bad === 0, `Giải Phụ còn 1 lần trong 24 giờ: trúng ${t.mini}, Giải Đặc Biệt vẫn khoá (${t.sp})`);
// Sang ngày mới (giờ VN): Giải Đặc Biệt mở lại 1 lần.
await db.query(`update public.fco_wallets set bilac_jp_at = now() - interval '1 day', bilac_mini_at = now() - interval '30 hours', bilac_mini_prev = now() - interval '30 hours' where user_id = $1`, [U]);
r = await as(`select public.fco_bilac_play(50, 'fc')`); t = tally(r.plays);
ok(t.sp === 1 && t.mini === 2 && t.bad === 0, `ngày mới: Giải Đặc Biệt ${t.sp}, Giải Phụ ${t.mini}`);
// Lượt miễn phí cũng theo giới hạn.
r = await as(`select public.fco_bilac_play(1, 'free')`);
ok(r.plays.length === 1 && sc(r.plays[0]) < 2, 'lượt miễn phí cũng bị chặn khi hết lượt trúng');
const sum = Number((await db.query(`select coalesce(sum(delta),0)::bigint s from public.fco_fc_ledger where user_id = $1`, [U])).rows[0].s);
const wf = await as('select public.fco_wallet()');
ok(sum === wf.fc, `sổ cái FC khớp số dư (${sum} / ${wf.fc})`);
await db.exec(`reset role; set role anon;`);
let anonErr = ''; try { await db.query(`select public.fco_bilac_play(1, 'free')`); } catch (e) { anonErr = e.message; } await db.exec('reset role');
ok(/permission denied/.test(anonErr), 'khách (anon) không gọi được');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);