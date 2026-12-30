// Sổ sưu tầm (202612270011_fco_album.sql); phần đổi bài ở fco-album-trade.pglite.mjs. Chạy: node fco-album.pglite.mjs <thư mục dự án>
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
const NAME = '202612270011_fco_album.sql', SQL = readFileSync(`${dir}/${NAME}`, 'utf8');
ok(!errs.some(e => e.startsWith(NAME)), 'migration Sổ sưu tầm chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
await db.exec(SQL); await db.exec(readFileSync(`${dir}/202612270012_fco_album_trade_confirm.sql`, 'utf8')); await db.exec(readFileSync(`${dir}/202612270013_fco_album_secret.sql`, 'utf8')); for (let i = 0; i < 2; i++) await db.exec(readFileSync(`${dir}/202612300002_fco_album_tfc.sql`, 'utf8')); // chạy lại được, bản đổi bài mới chạy sau
const U = '00000000-0000-0000-0000-00000000000b', V = '00000000-0000-0000-0000-00000000000c', S = '00000000-0000-0000-0000-00000000000d';
await db.query(`insert into auth.users(id, email) values ($1, 'playerlog01@gmail.com'), ($2, 'playerlog02@gmail.com'), ($3, 'playerlog03@gmail.com')`, [U, V, S]);
await db.query(`insert into public.fco_verified_accounts(user_id) values ($1), ($2), ($3) on conflict do nothing`, [U, V, S]);
for (const id of [U, V, S]) await db.query(`insert into public.fco_game_saves(user_id, data, revision) values ($1, $2::jsonb, 1) on conflict (user_id) do update set data = excluded.data`,
  [id, JSON.stringify({ version: 1, inv: 1, cards: [], balance: 120000000, unopened: {}, history: [], opened: 0, upgrades: 0 })]);
const as = async (role, id = '') => { await db.exec(`reset role; select set_config('test.uid', '${id}', false); set role ${role}`); };
const admin = async (sql, args) => { await db.exec('reset role'); return (await db.query(sql, args)).rows; };
const rpc = async (id, fn, ...args) => { await as('authenticated', id); return (await db.query(`select public.${fn}(${args.map((_, i) => '$' + (i + 1))}) r`, args)).rows[0].r; };
const fail = async (re, f, m) => { let e = null; try { await f(); } catch (x) { e = x.message; } ok(e && re.test(e), `${m}${e && re.test(e) ? '' : ' → ' + e}`); };
const owned = async id => Object.fromEntries((await admin(`select card_id, n from public.fco_album_owned where user_id = $1`, [id])).map(r => [r.card_id, r.n]));
const setOwned = async (id, map) => { await admin(`delete from public.fco_album_owned where user_id = $1`, [id]); for (const [c, n] of Object.entries(map)) await admin(`insert into public.fco_album_owned(user_id, card_id, n) values ($1, $2, $3)`, [id, +c, n]); };

await fail(/FCO_ALBUM_CLOSED/, () => rpc(U, 'fco_album_state'), 'đang tắt: người chơi không dùng được');
await admin(`insert into public.fco_admins(user_id) values ($1)`, [U]);
ok((await rpc(U, 'fco_album_state')).state.open === false, 'đang tắt: admin xem thử được');
await admin(`delete from public.fco_admins where user_id = $1`, [U]);
await admin(`update public.fco_album_config set open = true where id = 1`);
await as('anon'); await fail(/permission denied/, () => db.query(`select public.fco_album_state()`), 'chưa đăng nhập: không gọi được');
for (const t of ['owned', 'offers', 'trade_log', 'players', 'config']) { await as('authenticated', U); await fail(/permission denied/, () => db.query(`select * from public.fco_album_${t}`), `không đọc thẳng bảng ${t}`); }
await as('authenticated', U); await fail(/permission denied/, () => db.query(`select public.fco_album_add($1, 1, 5)`, [U]), 'không tự cộng bài được');

// Nhận pack
let r = await rpc(U, 'fco_album_claim_pack', 'free');
ok(r.got === 1 && r.state.packs === 1 && r.state.day.free === 1, 'nhận pack miễn phí');
await fail(/FCO_ALBUM_CLAIMED/, () => rpc(U, 'fco_album_claim_pack', 'free'), 'mỗi ngày 1 lần');
await fail(/FCO_ALBUM_EMPTY/, () => rpc(U, 'fco_album_open', 1), 'chưa có lá bài nào: không mở, không mất pack');
ok((await rpc(U, 'fco_album_state')).state.packs === 1, 'pack vẫn còn');
await fail(/FCO_ALBUM_MISSION/, () => rpc(U, 'fco_album_claim_pack', 'win3'), 'chưa thắng đủ 3 trận GLXH');
await admin(`insert into public.fco_grind_progress(user_id, kind, period, pkey, n) values ($1, 'ranked_win', 'day', public.fco_today(), 3), ($1, 'upgrade_ok', 'week', public.fco_today(), 50)`, [U]);
r = await rpc(U, 'fco_album_claim_pack', 'win3'); ok(r.state.packs === 2 && r.state.progress.ranked_win === 3, 'đủ 3 trận: nhận pack');
await fail(/FCO_ALBUM_CLAIMED/, () => rpc(U, 'fco_album_claim_pack', 'win3'), 'nhiệm vụ nhận 1 lần / ngày');
await fail(/FCO_ALBUM_MISSION/, () => rpc(U, 'fco_album_claim_pack', 'up10'), 'tiến độ tuần không tính cho nhiệm vụ ngày');
await fail(/FCO_ALBUM_BAD/, () => rpc(U, 'fco_album_claim_pack', 'xyz'), 'mã nhiệm vụ lạ');

// Mua
for (const k of ['fc', 'bp', null]) await fail(/FCO_ALBUM_BAD/, () => rpc(U, 'fco_album_buy', k, 1), 'không mua bằng ' + k + ' được nữa');
await admin(`select public.fco_wallet_lock($1)`, [U]); await admin(`update public.fco_wallets set fc = 10000, tfc = 1250 where user_id = $1`, [U]);
r = await rpc(U, 'fco_album_buy', 'tfc', 12); ok(Number(r.wallet.tfc) === 50 && Number(r.wallet.fc) === 10000 && r.state.packs === 14 && r.state.day.tfc === 12 && r.save.data.history.length === 1, 'mua 12 pack: trừ 1.200 TFC, FC giữ nguyên, có lịch sử "' + r.save.data.history[0].title + ' ' + r.save.data.history[0].detail + '"');
await fail(/FCO_NOT_ENOUGH_TFC/, () => rpc(U, 'fco_album_buy', 'tfc', 1), 'còn 50 TFC: không đủ mua 1 pack');
await fail(/FCO_ALBUM_LIMIT/, () => rpc(U, 'fco_album_buy', 'tfc', 39), 'quá 50 pack / ngày');
for (const n of [0, -1, 51, null]) await fail(/FCO_BAD_COUNT/, () => rpc(U, 'fco_album_buy', 'tfc', n), `số lượng sai ${n}`);
ok((await rpc(U, 'fco_album_state')).state.packs === 14, 'mua hỏng không cộng pack');
const lg = await admin(`select delta, reason from public.fco_tfc_ledger where user_id = $1`, [U]); ok(lg.length === 1 && Number(lg[0].delta) === -1200 && lg[0].reason === 'album', 'sổ TFC ghi −1.200');

// Dữ liệu bài: 2 trang; trang a đủ 5 độ hiếm × 2, trang b chưa có quà, trang c đang ẩn
await admin(`insert into public.fco_album_pages(id, name, sort, reward, active) values ('a', 'Trang A', 1, '[{"fc":500},{"bp":1000}]', true), ('b', 'Trang B', 2, null, true), ('c', 'Trang C', 3, null, false)`);
for (let i = 1; i <= 10; i++) await admin(`insert into public.fco_album_cards(id, page_id, name, rarity, sort) values ($1, 'a', $2, $3, $1)`, [i, 'A' + i, Math.ceil(i / 2)]);
await admin(`insert into public.fco_album_cards(id, page_id, name, rarity, sort) values (11, 'b', 'B1', 1, 1), (12, 'b', 'B2', 1, 2), (21, 'c', 'C1', 5, 1)`);
r = await rpc(U, 'fco_album_open', 1);
ok(r.cards.length === 10 && r.state.packs === 13 && r.state.opened === 1, 'mở 1 pack = 10 lá');
ok(r.cards[9].id >= 5 && r.cards[9].id <= 10, 'lá cuối từ Rare trở lên');
const seen = new Set(); ok(r.cards.every(c => { const e = c.isNew === !seen.has(c.id); seen.add(c.id); return e; }), 'đánh dấu lá mới đúng');
ok(Object.values(await owned(U)).reduce((a, b) => a + b, 0) === 10, 'sổ cộng đủ 10 lá');
await fail(/FCO_BAD_COUNT/, () => rpc(U, 'fco_album_open', 11), 'mỗi lần tối đa 10 pack');
await admin(`update public.fco_album_players set packs = 400 where user_id = $1`, [U]);
const cnt = [0, 0, 0, 0, 0, 0], last = [0, 0, 0, 0, 0, 0]; const rar = id => id > 10 ? (id === 21 ? 99 : 1) : Math.ceil(id / 2); let hidden = 0;
for (let k = 0; k < 40; k++) (await rpc(U, 'fco_album_open', 10)).cards.forEach((c, i) => { const q = rar(c.id); if (q === 99) return hidden++; (i % 10 === 9 ? last : cnt)[q]++; });
const pc = cnt.map(n => n / 36), pl = last.map(n => n / 4); console.log('9 lá đầu %', pc.slice(1).map(x => x.toFixed(1)).join(' / '), '· lá cuối %', pl.slice(1).map(x => x.toFixed(1)).join(' / '));
ok(Math.abs(pc[1] - 60) < 4 && Math.abs(pc[2] - 25) < 4 && Math.abs(pc[3] - 10.5) < 3 && Math.abs(pc[4] - 3.5) < 1.6 && pc[5] < 2.2, 'tỉ lệ 9 lá đầu đúng');
ok(pl[1] + pl[2] === 0 && Math.abs(pl[3] - 80) < 9, 'tỉ lệ lá cuối đúng'); ok(hidden === 0, 'trang đang ẩn không ra bài');
await fail(/FCO_ALBUM_NO_PACK/, () => rpc(U, 'fco_album_open', 1), 'hết pack');

// Quà trang
await setOwned(U, { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1 });
await fail(/FCO_ALBUM_NOT_FULL/, () => rpc(U, 'fco_album_claim_page', 'a'), 'thiếu 1 lá: chưa nhận được quà');
await setOwned(U, { 1: 3, 2: 1, 3: 2, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 2, 11: 1, 12: 1 });
r = await rpc(U, 'fco_album_claim_page', 'a');
ok(Number(r.wallet.fc) === 10500 && Number(r.save.data.balance) === 120001000 && r.state.pages[0].claimed && r.state.pages[0].rewardText.includes('500 FC'), 'đủ bài: nhận 500 FC + 1.000 BP');
await fail(/FCO_ALBUM_CLAIMED/, () => rpc(U, 'fco_album_claim_page', 'a'), 'mỗi trang 1 lần');
await fail(/FCO_ALBUM_NO_REWARD/, () => rpc(U, 'fco_album_claim_page', 'b'), 'trang chưa có quà');
await fail(/FCO_ALBUM_BAD/, () => rpc(U, 'fco_album_claim_page', 'c'), 'trang ẩn');
ok(r.state.pages.length === 2, 'sổ không hiện trang ẩn');

// Nhiệm vụ treo GLXH: 10 trận = 1 pack, tối đa 5 pack / ngày (202612300009 + 202612300011).
const PLAY = '202612300009_fco_album_mission_ranked.sql', W = '00000000-0000-0000-0000-0000000000f9'; await db.exec('reset role');
ok(!errs.some(e => e.startsWith(PLAY)), 'migration treo GLXH chạy được ' + errs.filter(e => e.startsWith(PLAY)).join(' | '));
await db.exec(readFileSync(`${dir}/${PLAY}`, 'utf8')); const FIVE = '202612300011_fco_album_mission_ranked_5.sql', fiveSql = readFileSync(`${dir}/${FIVE}`, 'utf8'), ms = async () => (await admin(`select rules from public.fco_album_config where id = 1`))[0].rules.missions;
ok(!errs.some(e => e.startsWith(FIVE)), 'migration 5 pack chạy được'); const m1 = await ms(); await db.exec(fiveSql); await db.exec(fiveSql);
ok(JSON.stringify(m1) === JSON.stringify(await ms()) && m1.map(m => m.id).join() === 'win3,pen20,up10,play10' && m1[3].max === 5 && m1.slice(0, 3).every(m => !('max' in m)), 'chạy lại hai file không thêm nhiệm vụ, chỉ đổi mức của treo GLXH');
await admin(`insert into auth.users(id, email) values ($1, 'playergrind9@gmail.com')`, [W]); await admin(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [W]);
const match = (n, gf = 1, ga = 1, opp = 'Đội máy', board = 'ranked') => admin(`insert into public.fco_ranked_matches(user_id, board, opponent, goals_for, goals_against, delta, points) select $1::uuid, $2, $3, $4, $5, 0, 1000 from generate_series(1, $6::int)`, [W, board, opp, gf, ga, n]);
const played = async () => (await rpc(W, 'fco_album_state')).state.progress.ranked_match ?? 0;
await match(3); await match(3, 0, 3); await match(3, 2, 1, 'Đội máy', 'weekly'); ok(await played() === 9, 'hoà, thua 0–3 thật, GLXH 2.0 đều tính');
await match(5, 0, 3, 'Đội máy (bỏ trận)'); await match(2, 0, 3, 'Đội máy (bỏ trận) · vòng 7 đã chốt'); ok(await played() === 9, 'bỏ trận không tính');
await fail(/FCO_ALBUM_MISSION/, () => rpc(W, 'fco_album_claim_pack', 'play10'), '9 trận: chưa nhận được');
await match(1); let w = await rpc(W, 'fco_album_claim_pack', 'play10'); ok(w.got === 1 && w.state.packs === 1, '10 trận: 1 pack');
await fail(/FCO_ALBUM_MISSION/, () => rpc(W, 'fco_album_claim_pack', 'play10'), 'chưa đủ 10 trận nữa thì không nhận lại');
await match(25); w = await rpc(W, 'fco_album_claim_pack', 'play10'); ok(w.got === 2 && w.state.packs === 3, '35 trận: nhận gộp 2 pack nữa');
await match(200); w = await rpc(W, 'fco_album_claim_pack', 'play10'); ok(w.got === 2 && w.state.packs === 5 && w.state.day.missions.length === 5, '235 trận: dừng ở 5 pack một ngày');
await match(50); await fail(/FCO_ALBUM_CLAIMED/, () => rpc(W, 'fco_album_claim_pack', 'play10'), 'hết 5 pack thì không nhận thêm');
await admin(`update public.fco_album_days set day = day - 1 where user_id = $1`, [W]); await admin(`update public.fco_grind_progress set pkey = pkey - 1 where user_id = $1`, [W]);
await match(10); w = await rpc(W, 'fco_album_claim_pack', 'play10'); ok(w.got === 1 && w.state.packs === 6, 'sang ngày mới: đếm lại từ đầu');
await admin(`insert into public.fco_grind_progress(user_id, kind, period, pkey, n) values ($1, 'ranked_win', 'day', public.fco_today(), 9) on conflict (user_id, kind, period, pkey) do update set n = 9`, [W]);
w = await rpc(W, 'fco_album_claim_pack', 'win3'); ok(w.got === 1, 'nhiệm vụ thường vẫn 1 pack dù thắng 9 trận'); await fail(/FCO_ALBUM_CLAIMED/, () => rpc(W, 'fco_album_claim_pack', 'win3'), 'nhiệm vụ thường vẫn 1 lần một ngày');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
