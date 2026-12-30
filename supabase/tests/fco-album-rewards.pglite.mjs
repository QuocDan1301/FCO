// Quà đủ bộ của Sổ sưu tầm (202612300005_fco_album_catalog.sql). Chạy: node fco-album-rewards.pglite.mjs <thư mục dự án>
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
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
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const NAME = '202612300005_fco_album_catalog.sql', SQL = readFileSync(`${dir}/${NAME}`, 'utf8');
ok(!errs.some(e => e.startsWith(NAME)), 'migration quà chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
await db.exec(SQL);
// Mức quà mới 202612300010: chạy sau danh mục, chạy lại được.
const UP = '202612300010_fco_album_rewards_secret_50k.sql', UPSQL = readFileSync(`${dir}/${UP}`, 'utf8'); await db.exec(UPSQL); await db.exec(UPSQL);
ok(!errs.some(e => e.startsWith(UP)), 'chạy lại được, có mức quà mới');
const U = '00000000-0000-0000-0000-00000000000b', V = '00000000-0000-0000-0000-00000000000c';
for (const [i, id] of [U, V].entries()) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, `playerlog0${i + 1}@gmail.com`]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [id]);
}
const as = async (role, id = '') => { await db.exec(`reset role; select set_config('test.uid', '${id}', false); set role ${role}`); };
const admin = async (sql, args) => { await db.exec('reset role'); return (await db.query(sql, args)).rows; };
const rpc = async (id, fn, ...args) => { await as('authenticated', id); return (await db.query(`select public.${fn}(${args.map((_, i) => '$' + (i + 1))}) r`, args)).rows[0].r; };
const fail = async (re, f, m) => { let e = null; try { await f(); } catch (x) { e = x.message; } ok(e && re.test(e), `${m}${e && re.test(e) ? '' : ' → ' + e}`); };
const own = (id, c, n) => admin(`insert into public.fco_album_owned(user_id, card_id, n) values ($1, $2, $3) on conflict (user_id, card_id) do update set n = excluded.n`, [id, c, n]);
await admin(`update public.fco_album_config set open = true where id = 1`);
const pages = await admin(`select id, secret, reward, active from public.fco_album_pages order by sort`);
ok(pages.length === 32 && pages.every(p => p.reward[0].fc === (p.secret ? 50000 : 10000) && p.active) && pages.filter(p => p.secret).length === 1, '32 chủ đề: 10.000 FC, bí mật 50.000 FC');
let r;
const ids = async page => (await admin(`select id from public.fco_album_cards where page_id = $1 order by id`, [page])).map(c => c.id);
const wc = await ids('world-champions'), bl = await ids('beyond-legends'); ok(wc.length === 15 && bl.length === 5, 'chủ đề thường 15 lá, bí mật 5 lá');
await admin(`insert into public.fco_game_saves(user_id, data, revision) values ($1, $2::jsonb, 1) on conflict (user_id) do update set data = excluded.data`,
  [U, JSON.stringify({ version: 1, inv: 1, cards: [], balance: 120000000, unopened: {}, history: [], opened: 0, upgrades: 0 })]);
await admin(`select public.fco_wallet_lock($1)`, [U]); await admin(`update public.fco_wallets set fc = 100 where user_id = $1`, [U]);
for (const id of wc.slice(1)) await own(U, id, 1);
await fail(/FCO_ALBUM_NOT_FULL/, () => rpc(U, 'fco_album_claim_page', 'world-champions'), 'thiếu lá: chưa nhận được');
await own(U, wc[0], 1); r = await rpc(U, 'fco_album_claim_page', 'world-champions');
ok(Number(r.wallet.fc) === 10100 && r.state.pages[0].rewardText === '10.000 FC', 'đủ chủ đề thường: +10.000 FC, chữ hiện "' + r.state.pages[0].rewardText + '"');
await fail(/FCO_ALBUM_CLAIMED/, () => rpc(U, 'fco_album_claim_page', 'world-champions'), 'mỗi chủ đề 1 lần');
for (const id of bl) await own(U, id, 1); r = await rpc(U, 'fco_album_claim_page', 'beyond-legends');
ok(Number(r.wallet.fc) === 60100 && r.state.pages[31].rewardText === '50.000 FC', 'đủ chủ đề bí mật: +50.000 FC');
// Danh tính lá Secret: migration công khai chỉ có mã; file riêng trên máy điền sau khi đã tải ảnh + phim lên bucket album-secret.
const snap = async () => JSON.stringify([await admin(`select * from public.fco_album_owned order by user_id, card_id`), await admin(`select * from public.fco_album_pages order by id`)]);
const cardsOf = async () => admin(`select id, name, rarity, image, note from public.fco_album_cards order by id`);
let cards = await cardsOf(); const before = await snap();
ok(cards.length === 470 && cards.filter(c => c.rarity < 6).every(c => c.image.endsWith('.webp') && existsSync(`${root}/public${c.image}`)), '465 lá thường dùng ảnh .webp có thật');
ok(cards.filter(c => c.rarity === 6).every(c => !c.image && !c.note && /^Lá bí mật \d$/.test(c.name)), 'migration công khai không có tên, ảnh, ý nghĩa lá Secret');
const [bucket] = await admin(`select * from storage.buckets where id = 'album-secret'`);
ok(bucket?.public && Number(bucket.file_size_limit) === 10485760, 'có bucket album-secret');
await as('authenticated', U); let up = null; try { await db.query(`insert into storage.objects values ('album-secret', 'x.webp')`); } catch (e) { up = e.message; } ok(up, 'người chơi không tải lên bucket được');
const own5 = `${root}/private/album-secret/so-suu-tam-secret.sql`;
if (existsSync(own5)) {
  const secretSql = readFileSync(own5, 'utf8'), names = [...new Set(secretSql.match(/(?:card|film)-[0-9a-f]{10}\.(?:webp|mp4)/g))];
  await db.exec('reset role'); await fail(/Chưa tải đủ file/, async () => { try { await db.exec(secretSql); } catch (e) { await db.exec('rollback'); throw e; } }, 'chưa tải file lên thì file riêng dừng');
  for (const n of names) await admin(`insert into storage.objects values ('album-secret', $1)`, [n]);
  await db.exec('reset role'); await db.exec(secretSql); await db.exec(secretSql); await db.exec(SQL); await db.exec(UPSQL); cards = await cardsOf();
  ok(names.length === 10 && cards.filter(c => c.rarity === 6).every(c => /^\/storage\/album-secret\/card-[0-9a-f]{10}\.webp$/.test(c.image) && c.note && existsSync(`${root}/private/album-secret/tai-len/${c.image.split('/').pop()}`)), 'file riêng điền đủ 5 lá, chạy lại migration công khai không xoá');
  ok(await snap() === before, 'giữ nguyên lá đang sở hữu và quà từng chủ đề');
  const first = cards.find(c => c.id === 3101); await admin(`delete from public.fco_album_owned where card_id = 3101`); r = await rpc(U, 'fco_album_state'); r = r.state ?? r;
  ok(r.pages[31].cards[0].hidden && !JSON.stringify(r).includes(first.image) && !JSON.stringify(r).includes(first.name) && r.pages[31].cards[1].image, 'máy chủ chỉ gửi tên + ảnh Secret khi đã sở hữu');
}
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
