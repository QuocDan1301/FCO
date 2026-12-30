// Độ hiếm Secret của Sổ sưu tầm (202612270013_fco_album_secret.sql). Chạy: node fco-album-secret.pglite.mjs <thư mục dự án>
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
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
// Bỏ danh mục thật (202612300005_fco_album_catalog.sql): test này tự dựng trang + lá riêng.
await db.exec(`delete from public.fco_album_cards where true; delete from public.fco_album_pages where true`);
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const NAME = '202612270013_fco_album_secret.sql', SQL = readFileSync(`${dir}/${NAME}`, 'utf8');
ok(!errs.some(e => e.startsWith(NAME)), 'migration Secret chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
await db.exec(SQL); ok(true, 'chạy lại được');
const ODDS = '202612300012_fco_album_odds_secret.sql', live = () => db.query(`select rules from public.fco_album_config where id = 1`).then(r => r.rows[0].rules);
const before = await live(); await db.exec(readFileSync(`${dir}/${ODDS}`, 'utf8')); const cut = await live(), total = a => Math.round(a.reduce((x, y) => x + y, 0) * 100);
ok(!errs.some(e => e.startsWith(ODDS)) && cut.odds[5] === .02 && cut.lastOdds[5] === .02 && total(cut.odds) === 10000 && total(cut.lastOdds) === 10000 && [3, 4, 5].every(i => cut.odds[i] < before.odds[i] && cut.lastOdds[i] < before.lastOdds[i]) && JSON.stringify({ ...cut, odds: 0, lastOdds: 0 }) === JSON.stringify({ ...before, odds: 0, lastOdds: 0 }), 'giảm Epic / Legendary / Secret (0,02%), tổng 100%, không đụng luật khác');
await db.exec(SQL);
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
const rules = (await admin(`select rules from public.fco_album_config`))[0].rules, sum = a => Math.round(a.reduce((x, y) => x + y, 0) * 1e6) / 1e6;
ok(sum(rules.odds) === 100 && sum(rules.lastOdds) === 100 && rules.odds[5] === .05 && rules.lastOdds[5] === .05 && rules.trade.cards === 5, 'Secret 0,05% mỗi lá, tổng 100%, giữ luật đổi bài');
await admin(`insert into public.fco_album_pages(id, name, sort, secret) values ('a', 'Trang A', 1, false), ('z', 'Vượt ngoài huyền thoại', 31, true)`);
for (let r = 1; r <= 5; r++) await admin(`insert into public.fco_album_cards(id, page_id, name, rarity) values ($1, 'a', $2, $1)`, [r, 'A' + r]);
await admin(`update public.fco_album_players set packs = 0 where false`); await rpc(U, 'fco_album_state');
const open = async n => { await admin(`update public.fco_album_players set packs = 1000 where user_id = $1`, [U]); const c = []; for (let i = 0; i < n; i++) c.push(...(await rpc(U, 'fco_album_open', 10)).cards); return c; };
ok((await open(3)).every(c => c.id <= 5), 'chưa có lá Secret nào: mở pack bình thường');
for (let i = 1; i <= 5; i++) await admin(`insert into public.fco_album_cards(id, page_id, name, rarity, sort, image, note) values ($1, 'z', $2, 6, $1, $3, $4)`, [100 + i, 'TenThat' + i, `/assets/album/anh-that-${i}.webp`, 'YNghia' + i]);
let r = await rpc(U, 'fco_album_state'), text = JSON.stringify(r);
ok(!/TenThat|anh-that|YNghia/.test(text) && r.state.pages[1].secret && r.state.pages[1].cards.length === 5 && r.state.pages[1].cards.every(c => c.hidden && c.rarity === 6), 'chưa sở hữu: không gửi tên, ảnh, ý nghĩa');
await own(U, 103, 1); r = await rpc(U, 'fco_album_state'); text = JSON.stringify(r);
const c3 = r.state.pages[1].cards[2]; ok(c3.name === 'TenThat3' && c3.note === 'YNghia3' && c3.image && !c3.hidden && !/TenThat[1245]/.test(text), 'sở hữu rồi: chỉ lộ đúng lá đó');
await admin(`update public.fco_album_config set rules = rules || '{"odds": [0,0,0,0,50,50], "lastOdds": [0,0,0,0,50,50]}'`);
const got = await open(4); ok(got.some(c => c.id > 100) && got.some(c => c.id === 5), 'bốc được lá Secret theo trọng số'); await db.exec('reset role'); await db.exec(SQL);
ok((await admin(`select rules from public.fco_album_config`))[0].rules.odds[5] === .05, 'chạy lại đưa tỉ lệ về đúng');
// Đổi bài
await admin(`delete from public.fco_album_owned where true`); await own(U, 101, 2); await own(V, 102, 2); await own(V, 5, 2);
let p = (await rpc(U, 'fco_album_post', [102, 5], [])).mine[0].id;
r = await rpc(V, 'fco_album_trades', true); ok(r.others[0].pool.includes(101) && !/TenThat1/.test(JSON.stringify(r)), 'tin đổi bài không lộ tên lá Secret');
await fail(/FCO_ALBUM_RARITY/, () => rpc(V, 'fco_album_offer', p, [5], [101]), 'Legendary không đổi được Secret');
const o = (await rpc(V, 'fco_album_offer', p, [102], [101])).sent[0].id; r = await rpc(U, 'fco_album_offer_answer', o, true);
ok(r.state.owned['102'] === 1 && r.state.owned['101'] === 1 && r.state.pages[1].cards[1].name === 'TenThat2', 'Secret đổi Secret: nhận xong mới lộ danh tính');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
