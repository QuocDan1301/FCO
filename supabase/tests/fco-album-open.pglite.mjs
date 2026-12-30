// Mở Sổ sưu tầm (202612300014_fco_album_open.sql). Chạy: node fco-album-open.pglite.mjs <thư mục dự án>
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2];
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text unique, created_at timestamptz not null default now(), banned_until timestamptz, encrypted_password text, updated_at timestamptz, email_change text default '', raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz, last_sign_in_at timestamptz);
  create schema storage; create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (bucket_id text references storage.buckets(id), name text); alter table storage.objects enable row level security;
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  if (f.startsWith('2026123000') && f > '202612300008') continue; // chạy tay ở dưới
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const file = f => db.exec(readFileSync(`${dir}/${f}`, 'utf8'));
const NAME = '202612300014_fco_album_open.sql', isOpen = async () => (await db.query(`select open from public.fco_album_config where id = 1`)).rows[0].open;
const run = async () => { try { await file(NAME); return ''; } catch (e) { return e.message; } };
const U = '00000000-0000-0000-0000-00000000000b';
await db.query(`insert into auth.users(id, email) values ($1, 'playerlog01@gmail.com')`, [U]); await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [U]);
const state = async () => { await db.exec(`reset role; select set_config('test.uid', '${U}', false); set role authenticated`); try { return (await db.query(`select public.fco_album_state() r`)).rows[0].r; } catch (e) { return e.message; } finally { await db.exec('reset role'); } };
let e = await run(); ok(e.includes('202612300009_fco_album_mission_ranked.sql') && !e.includes('gear') && !await isOpen(), 'thiếu 0009: báo tên, không mở'); ok(/FCO_ALBUM_CLOSED/.test(await state()), 'chưa mở: người chơi bị chặn');
await file('202612300009_fco_album_mission_ranked.sql');
e = await run(); ok(['private/album-secret/so-suu-tam-secret.sql', '202612300011', '202612300012', '202612300010'].every(x => e.includes(x)) && !e.includes('catalog') && !await isOpen(), 'thiếu dữ liệu: báo đủ 4 file ' + e.slice(0, 60));
for (const f of ['202612300010_fco_album_rewards_secret_50k.sql', '202612300011_fco_album_mission_ranked_5.sql', '202612300012_fco_album_odds_secret.sql']) await file(f);
await db.exec(`update public.fco_album_cards set image = '/storage/album-secret/thu-' || id || '.webp' where rarity = 6`);
e = await run(); ok(!e && await isOpen(), 'đủ file: mở ' + e); e = await run(); ok(!e, 'chạy lại được ' + e);
const s = await state(); ok(s?.state?.pages?.length === 32 && s.state.pages.flatMap(p => p.cards).length === 470 && s.state.open, 'người chơi vào sổ được: 32 chủ đề, 470 lá');
ok(s.state.pages.flatMap(p => p.cards).filter(c => c.rarity === 6).every(c => c.hidden) && !JSON.stringify(s).includes('/storage/album-secret/'), 'lá Secret vẫn che danh tính');
const probe = readFileSync(`${root}/supabase/queries/kiem-tra-thieu-migration.sql`, 'utf8').split('\n').filter(l => l.includes(NAME));
ok(probe.length === 1 && (await db.query([...probe[0].matchAll(/\$q\$([\s\S]*?)\$q\$/g)][2][1])).rows[0].c === true, 'file kiểm tra thiếu migration nhận ra');
// Chạy lại 0011–0013 sau 0006 rồi làm theo 0014: sổ mở nhưng mất danh sách gắn thẻ (lỗi người dùng gặp 2026-12-30) → 0015 sửa.
const FIX = '202612300015_fco_album_gear_repair.sql', def = async () => (await db.query(`select pg_get_functiondef('public.fco_album_view(uuid)'::regprocedure) d, coalesce(p.proacl::text, '') a from pg_proc p where p.oid = 'public.fco_album_view(uuid)'::regprocedure`)).rows[0];
const canFit = async () => (await state()).state.pages.flatMap(p => p.cards).filter(c => c.fit?.length).length, good = await def(), before = await canFit();
for (const f of ['202612270011_fco_album.sql', '202612270012_fco_album_trade_confirm.sql', '202612270013_fco_album_secret.sql', '202612300002_fco_album_tfc.sql', '202612300009_fco_album_mission_ranked.sql', '202612300012_fco_album_odds_secret.sql']) await file(f);
e = await run(); ok(!e && before > 390 && await canFit() === 0, `tái hiện lỗi: 0014 không báo gì nhưng 0 lá gắn được (trước ${before}) ${e}`);
await file(FIX); const now = await def(); ok(await canFit() === before && now.d === good.d && now.a === good.a, 'chạy 0015: đủ lá gắn được, hàm và quyền đúng bản chuẩn');
await file(FIX); ok(await canFit() === before, '0015 chạy lại được');
await file('202612270012_fco_album_trade_confirm.sql'); await file(FIX); ok(await canFit() === before, 'chỉ chạy lại 0012 cũng sửa được');
const p2 = readFileSync(`${root}/supabase/queries/kiem-tra-thieu-migration.sql`, 'utf8').split('\n').filter(l => l.includes(FIX)).map(l => [...l.matchAll(/\$q\$([\s\S]*?)\$q\$/g)].map(m => m[1]));
ok(p2.length === 1 && now.d.includes(p2[0][2]), 'file kiểm tra thiếu migration nhận ra 0015');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
