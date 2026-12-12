// Bi Lắc: thưởng Jackpot của người chơi tính theo quỹ trên màn hình, bot chạy sau (202612130001_fco_bilac_jp_player_first.sql).
// Chạy: node fco-bilac-jp-player-first.pglite.mjs <thư mục dự án>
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
const MIG = '202612130001';
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of files.filter(f => f < MIG)) await run(f);
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const U = '00000000-0000-0000-0000-0000000000b2';
await db.query(`insert into auth.users(id, email) values ($1, 'bilacjpfirst@gmail.com')`, [U]);
await db.query(`select public.fco_wallet_lock($1::uuid)`, [U]);
await db.query(`insert into public.fco_verified_accounts(user_id) values ($1::uuid)`, [U]);
await db.query(`select public.fco_apply_fc($1::uuid, 1000000, 'admin', '{}')`, [U]);
async function as(sql) {
  await db.exec(`reset role; select set_config('test.uid', '${U}', false); set role authenticated;`);
  try { return Object.values((await db.query(sql)).rows[0])[0]; } finally { await db.exec('reset role'); }
}
// Bóng Special 60 %; Giải Đặc Biệt hôm nay đã trúng (3 Special bị đá lại) → lượt trúng Jackpot nào cũng là Giải Phụ.
await db.exec(`update public.fco_bilac_symbols set weight = case id when 'special' then 60 else 10 end;`);
// Quỹ 22.990, nhịp quỹ trễ 10 giây: khi bot chạy bù, quỹ vượt 23.000 → chắc chắn có bot nổ Giải Đặc Biệt.
const POT = 22990;
async function miniCase() {
  for (let k = 0; k < 60; k++) {
    await db.query(`update public.fco_wallets set bilac_jp_at = now(), bilac_mini_at = null, bilac_mini_prev = null where user_id = $1`, [U]);
    await db.query(`update public.fco_jackpot set pot = ${POT}, at = now() - interval '10 seconds', speed = 0,
      feed = '[{"kind":"mini","name":"bot","amount":1,"time":1}]'::jsonb where id = 1`);
    const r = await as(`select public.fco_bilac_play(1, 'fc')`);
    if (r.plays[0].reward?.jackpot === 'mini') return r;
  }
  return null;
}
const old = await miniCase();
console.log('Bản cũ (202612110008): quỹ trên màn hình', POT, '→ Giải Phụ', old?.plays[0].reward.fc, 'FC');
const before = errs.length;
await run(files.find(f => f.startsWith(MIG)));
await run(files.find(f => f.startsWith(MIG)));
ok(errs.length === before, `Migration ${MIG} chạy được (2 lần) ` + errs.slice(before).join(' | '));
const def = (await db.query(`select pg_get_functiondef('public.fco_bilac_play(integer,text)'::regprocedure) d`)).rows[0].d;
ok((def.match(/202612130001: bot chạy sau lượt đá/g) ?? []).length === 1 && (def.match(/fco_jackpot_tick\(\)/g) ?? []).length === 1, 'vá đúng 1 lần (chạy lại không vá chồng)');
ok(old && old.plays[0].reward.fc < 1000, 'bản cũ đúng là lỗi: bot nổ trước, Giải Phụ chỉ ' + old?.plays[0].reward.fc);
const r = await miniCase();
const want = Math.floor((POT + 20) / 10);
ok(r && r.plays[0].reward.fc === want, `Giải Phụ = 10% quỹ trên màn hình + phần FC lượt đá: ${r?.plays[0].reward.fc} (mong ${want})`);
const feed = r.jackpot.feed;
const mine = feed.findIndex(f => f.kind === 'mini' && f.mine), botSp = feed.findIndex(f => f.kind === 'special');
ok(mine >= 0 && botSp >= 0, 'bot vẫn chạy bù sau lượt đá (có bot nổ Giải Đặc Biệt)');
const jp = (await db.query(`select pot, at from public.fco_jackpot where id = 1`)).rows[0];
ok(r.jackpot.pot === Number(jp.pot) && Number(jp.pot) < 23000 - want, `bảng quỹ trả về là bản sau khi bot chạy (${r.jackpot.pot})`);
ok(Date.now() - new Date(jp.at).getTime() < 4000, 'nhịp quỹ được đưa tới hiện tại');
// Quỹ đã cập nhật đúng lúc (bot không cần chạy bù): như cũ.
await db.query(`update public.fco_wallets set bilac_jp_at = null, bilac_mini_at = null, bilac_mini_prev = null where user_id = $1`, [U]);
await db.query(`update public.fco_jackpot set pot = 5000, at = now() + interval '1 hour' where id = 1`);
const r2 = await as(`select public.fco_bilac_play(50, 'fc')`);
const sp = r2.plays.filter(p => p.reward?.jackpot === 'special').length, mi = r2.plays.filter(p => p.reward?.jackpot === 'mini').length;
ok(sp === 1 && mi === 2, `giới hạn trúng giữ nguyên: Đặc Biệt ${sp}, Giải Phụ ${mi}`);
const sum = Number((await db.query(`select coalesce(sum(delta),0)::bigint s from public.fco_fc_ledger where user_id = $1`, [U])).rows[0].s);
const wf = await as('select public.fco_wallet()');
ok(sum === wf.fc, `sổ cái FC khớp số dư (${sum} / ${wf.fc})`);
await db.exec(`reset role; set role anon;`);
let anonErr = ''; try { await db.query(`select public.fco_bilac_play(1, 'free')`); } catch (e) { anonErr = e.message; } await db.exec('reset role');
ok(/permission denied/.test(anonErr), 'khách (anon) không gọi được');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
