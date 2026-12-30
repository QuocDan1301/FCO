// Gắn lá Sổ sưu tầm vào cầu thủ / đội hình (202612300006_fco_album_gear.sql). Chạy: node fco-album-gear.pglite.mjs <thư mục dự án>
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
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const NAME = '202612300006_fco_album_gear.sql', SQL = readFileSync(`${dir}/${NAME}`, 'utf8');
ok(!errs.some(e => e.startsWith(NAME)), 'migration chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
const admin = async (sql, args) => { await db.exec('reset role'); return (await db.query(sql, args)).rows; };
const one = async (sql, args) => Object.values((await admin(sql, args))[0] ?? { x: null })[0];
const defs = async () => (await admin(`select pg_get_functiondef(p.oid) d from pg_proc p where p.proname in ('fco_ranked_play','fco_ranked_opp_eval','fco_album_view') order by 1`)).map(r => r.d).join('\n');
const d1 = await defs(), fits1 = await one(`select string_agg(id || coalesce(fit::text, '-'), ',' order by id) from public.fco_album_cards`);
await db.exec(SQL); ok(await defs() === d1 && await one(`select string_agg(id || coalesce(fit::text, '-'), ',' order by id) from public.fco_album_cards`) === fits1, 'chạy lại không đổi gì');
const json = JSON.parse(readFileSync(`${root}/src/album-fit.generated.json`, 'utf8'));
ok(Object.keys(json).length === Number(await one(`select count(*) from public.fco_album_cards where fit is not null`)) && Number(await one(`select count(*) from public.fco_album_cards where rarity = 6 and fit is not null`)) === 0, `đủ ${Object.keys(json).length} lá gắn được; không ghi gì về lá Secret`);
for (const f of ['fco_album_fit(integer)', 'fco_album_fits(text[],text,text,text[])', 'fco_album_gear_bonus(uuid,jsonb,text[],integer)', 'fco_album_gear_of(uuid)', 'fco_ranked_opp_eval(uuid,jsonb)', 'fco_album_view(uuid)'])
  ok(!(await one(`select has_function_privilege('authenticated', $1, 'execute')`, ['public.' + f])), `người chơi không gọi thẳng được ${f.split('(')[0]}`);
ok(!(await one(`select has_table_privilege('authenticated', 'public.fco_album_attach', 'select, insert, update, delete')`)) && !(await one(`select has_function_privilege('anon', 'public.fco_album_attach(integer,text,integer)', 'execute')`)), 'người chơi không đọc / ghi thẳng bảng, khách không gọi được');

const ME = '00000000-0000-0000-0000-0000000000a1', OPP = '00000000-0000-0000-0000-0000000000a2', X = '00000000-0000-0000-0000-0000000000a3';
for (const [i, u] of [ME, OPP, X].entries()) { await admin(`insert into auth.users(id, email) values ($1, $2)`, [u, `playergear${i}@gmail.com`]); await admin(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [u]); await admin(`select public.fco_wallet_lock($1)`, [u]); }
// 11 người: 1 Ronaldo (Madrid), 2–6 Madrid, 7–11 Arsenal. Bản đồ team color để trống → OVR gốc 120.
const roles = ['LW', 'ST', 'RW', 'LCM', 'CM', 'RCM', 'LB', 'LCB', 'RCB', 'RB', 'GK'], pen = Object.fromEntries(roles.map(r => [r, 0]));
await admin(`update public.fco_inventory set version = 'v1', staging = 'v2', enforced = true, rules = $1::jsonb where id = 1`, [JSON.stringify({ marketFee: 40, sellBand: 10, maxLevel: 16, maxBulkSell: 99, flatPrice: 0, priceEpoch: 0, pricePeriodMs: 18000000, priceSwing: 0, ranked: { penalty: { CM: pen }, labels: {}, identity: {}, upgrade: [], lineupBonus: 0 } })]);
const row = (id, name, clubs, nation) => [id, name, Array(16).fill(120), Array(16).fill(1000), true, 0, 10, 'CM', ['CM'], clubs, nation, '', 1, ''];
await db.query(`select set_config('request.jwt.claims', '{"role":"service_role"}', false)`);
await one(`select public.fco_admin_catalog_players('v2', $1::jsonb)`, [JSON.stringify([row(1, 'Cristiano Ronaldo', ['Madrid', 'Manchester Đỏ'], 'Bồ Đào Nha'), row(12, 'Cristiano Ronaldo', ['Juventus', 'Torino'], 'Bồ Đào Nha'), row(13, 'Ronaldo', ['Madrid'], 'Brazil'), ...[2, 3, 4, 5, 6].map(i => row(i, 'M' + i, ['Madrid'], 'Pháp')), ...[7, 8, 9, 10, 11].map(i => row(i, 'A' + i, ['Arsenal'], 'Anh'))])]);
await db.query(`select set_config('request.jwt.claims', '', false)`);
await admin(`delete from public.fco_cat_players where true`); await admin(`insert into public.fco_cat_players select * from public.fco_cat_players_next`); await admin(`update public.fco_cat_players set season = 'SAFE' where true`);
const cards = (pre, extra = []) => [...roles.map((_, i) => ({ uid: pre + i, playerId: i + 1, level: 11, received: 0 })), ...extra];
const setCards = (u, list) => admin(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, $2) on conflict (user_id) do update set data = excluded.data`, [u, JSON.stringify({ version: '1', inv: '1', balance: 0, cards: list, history: [], lineups: { active: 0 } })]);
await setCards(ME, cards('m', [{ uid: 'm12', playerId: 12, level: 1, received: 0 }, { uid: 'm13', playerId: 13, level: 1, received: 0 }])); await setCards(OPP, cards('o')); await setCards(X, []);
const rpc = async (id, sql, args) => { await db.exec(`reset role; select set_config('test.uid', '${id}', false); set role authenticated`); try { return (await db.query(sql, args)).rows[0].r; } finally { await db.exec('reset role'); } };
const attach = (id, card, uid, set) => rpc(id, `select public.fco_album_attach($1, $2, $3) r`, [card, uid ?? null, set ?? null]);
const detach = (id, card) => rpc(id, `select public.fco_album_detach($1) r`, [card]);
const fail = async (re, f, m) => { let e = null; try { await f(); } catch (x) { e = x.message; } ok(e && re.test(e), `${m}${e && re.test(e) ? '' : ' → ' + e}`); };
const own = (id, c, n = 1) => admin(`insert into public.fco_album_owned(user_id, card_id, n) values ($1, $2, $3) on conflict (user_id, card_id) do update set n = excluded.n`, [id, c, n]);
// Lá thật trong danh mục: tìm theo độ hiếm + người / đội.
const find = (r, token) => one(`select id from public.fco_album_cards where rarity = $1 and $2 = any(fit) order by id limit 1`, [r, token]);
const CR = 'p:Cristiano Ronaldo|Bồ Đào Nha', crs = (await admin(`select id, rarity from public.fco_album_cards where $1 = any(fit) order by rarity, id`, [CR])), cr = crs[0].id, crTop = crs.at(-1).id, madrids = await admin(`select id, rarity from public.fco_album_cards where 'c:Madrid' = any(fit) order by rarity, id`), mad = madrids[0], madTop = madrids.at(-1), ars = await one(`select id from public.fco_album_cards where 'c:Arsenal' = any(fit) and not 'c:Madrid' = any(fit) order by id limit 1`);
const V = [.5, 1, 1.5, 2, 2.5, 3];
for (const c of [cr, crTop, mad.id, madTop.id, ars]) await own(ME, c);
await fail(/FCO_ALBUM_CLOSED/, () => attach(ME, cr, 'm0'), 'sổ chưa mở: không gắn được');
await admin(`update public.fco_album_config set open = true where id = 1`);
await fail(/FCO_ALBUM_NO_CARD/, () => attach(X, cr, 'm0'), 'không có lá thì không gắn được');
await fail(/FCO_ALBUM_GEAR_FIT/, () => attach(ME, cr, 'm1'), 'thẻ riêng Ronaldo không gắn cho người khác');
await fail(/FCO_ALBUM_GEAR_FIT/, () => attach(ME, cr, 'm13'), 'không nhầm Ronaldo người Brazil với Cristiano Ronaldo');
await fail(/FCO_ALBUM_GEAR_FIT/, () => attach(ME, mad.id, 'm1'), 'thẻ chung không gắn vào ô riêng');
await fail(/FCO_ALBUM_GEAR_FIT/, () => attach(ME, cr, null, 0), 'thẻ riêng không gắn vào ô chung');
await fail(/FCO_ALBUM_GEAR_PLAYER/, () => attach(ME, cr, 'o0'), 'không gắn vào thẻ của người khác');
for (const [a, m] of [[[cr, 'm0', 0], 'vừa uid vừa đội hình'], [[cr], 'không chọn chỗ'], [[mad.id, null, 3], 'đội hình thứ 4'], [[null, 'm0'], 'không có lá']]) await fail(/FCO_ALBUM_BAD/, () => attach(ME, ...a), 'chặn: ' + m);
const team = (pre, set) => ({ formation: '4-3-3', board: 'ranked', ...(set === undefined ? {} : { set }), slots: roles.map((role, i) => ({ uid: `${pre}${i}`, role, ovr: 120, x: 10 + i * 8, y: 50 })) });
const play = async (id = ME, pre = 'm', set = 0) => {
  await admin(`delete from public.fco_ranked_pending where user_id = $1`, [id]); await admin(`update public.fco_ranked set last_match_at = null, last_opp = null where user_id = $1`, [id]);
  await admin(`select set_config('test.uid', $1, false)`, [id]);
  return (await db.query(`select public.fco_ranked_play($1::jsonb) r`, [JSON.stringify(team(pre, set))])).rows[0].r;
};
const ovrs = r => r.me.slots.map(s => s.ovr), abs = r => r.me.slots.map(s => s.ab);
let r = await play(); const base = ovrs(r)[0];
ok(ovrs(r).every(v => v === base) && abs(r).every(v => v === 0) && r.me.ovr === base, `chưa gắn: không cộng (OVR ${base})`);
let g = (await attach(ME, cr, 'm0')).gear; r = await play();
ok(g.max === 5 && g.on.length === 1 && g.on[0].uid === 'm0' && g.on[0].ovr === V[crs[0].rarity - 1] && abs(r)[0] === V[crs[0].rarity - 1] && abs(r).slice(1).every(v => v === 0), `thẻ riêng +${abs(r)[0]} chỉ cho đúng cầu thủ, OVR ${ovrs(r)[0]}`);
g = (await attach(ME, cr, 'm12')).gear; ok(g.on.length === 1 && g.on[0].uid === 'm12' && abs(await play()).every(v => v === 0), 'gắn sang mùa thẻ khác của cùng cầu thủ: tự rời chỗ cũ; dự bị không vào OVR đội');
await attach(ME, cr, 'm0'); g = (await attach(ME, crTop, 'm0')).gear;
ok(g.on.length === 1 && g.on[0].card === crTop, 'mỗi cầu thủ 1 thẻ riêng: lá mới thay lá cũ');
g = (await attach(ME, madTop.id, null, 0)).gear; r = await play();
const p = V[crs.at(-1).rarity - 1], t = V[madTop.rarity - 1], both = Math.min(5, p + t);
ok(abs(r)[0] === both && abs(r).slice(1, 6).every(v => v === t) && abs(r).slice(6).every(v => v === 0), `thẻ chung +${t} chỉ cho người Madrid; Ronaldo có cả hai +${both}`);
ok(ovrs(r)[0] === base + Math.round(both) && r.me.ovr === Math.round((base * 11 + both + 5 * t) / 11), `OVR đội tính cả phần lẻ: ${r.me.ovr}`);
ok(abs(await play(ME, 'm', 1)).slice(1).every(v => v === 0) && abs(await play(ME, 'm', undefined))[1] === t, 'thẻ chung chỉ cho đội hình đã gắn; bản game cũ không gửi số đội hình thì lấy đội đang dùng');
g = (await attach(ME, madTop.id, null, 2)).gear; ok(g.on.find(o => o.card === madTop.id).set === 2 && g.on.length === 2, 'chuyển thẻ chung sang đội hình C');
await attach(ME, ars, null, 0); r = await play(); ok(abs(r).slice(1, 6).every(v => v === 0) && abs(r).slice(6).every(v => v > 0), 'thẻ Arsenal chỉ cho 5 người Arsenal');
await attach(ME, madTop.id, null, 0);
await admin(`update public.fco_album_cards set rarity = 5 where id = any($1)`, [[crTop, madTop.id]]); ok(abs(await play())[0] === 5, 'cộng dồn 2,5 + 2,5 = 5');
await admin(`update public.fco_album_config set rules = jsonb_set(rules, '{gear,max}', '4') where id = 1`); ok(abs(await play())[0] === 4, 'không vượt mức tối đa');
await admin(`update public.fco_album_config set rules = jsonb_set(rules, '{gear,max}', '5') where id = 1`);
// Lá Secret: máy chủ lấy theo lá thường cùng tên; Secret 3 + chung 2,5 = 5,5 → 5.
const crName = await one(`select name from public.fco_album_cards where fit = array[$1] order by id limit 1`, [CR]);
await admin(`update public.fco_album_cards set name = 'Biệt danh', note = $1 where id = 3101`, [`Ý nghĩa – ${crName}`]);
await own(ME, 3101); g = (await attach(ME, 3101, 'm0')).gear; ok(g.on.some(o => o.card === 3101 && o.ovr === 3) && abs(await play())[0] === 5, 'lá Secret +3, cộng thẻ chung 2,5 vẫn dừng ở 5');
const st = await rpc(X, `select public.fco_album_state() r`), sec = st.state.pages.flatMap(q => q.cards).find(c => c.id === 3101);
ok(!JSON.stringify(st).includes('Biệt danh') && sec.hidden && !('fit' in sec) && JSON.stringify(st.state.pages.flatMap(q => q.cards).find(c => c.id === cr).fit).includes('Cristiano'), 'chưa sở hữu lá Secret: không lộ tên lẫn người hợp; lá thường có danh sách hợp');
ok((await rpc(ME, `select public.fco_album_state() r`)).state.pages.flatMap(q => q.cards).find(c => c.id === 3101).fit[0] === CR, 'sở hữu rồi thì thấy gắn được cho ai');
// Đối thủ thật: OVR gồm phần đã gắn ở trận gần nhất.
r = await play(); await admin(`insert into public.fco_ranked(user_id, board, points, team, team_ovr, formation, updated_at) values ($1, 'ranked', 1000, $2::jsonb, 120, '4-3-3', now()) on conflict (user_id, board) do update set team = excluded.team`, [ME, JSON.stringify(r.me.slots)]);
let e = await one(`select public.fco_ranked_opp_eval($1, (select team from public.fco_ranked where user_id = $1 and board = 'ranked'))`, [ME]);
ok(e.ovr === r.me.ovr && e.slots[0].ovr === ovrs(r)[0], `gặp làm đối thủ: cùng OVR đội ${e.ovr}, cầu thủ ${e.slots[0].ovr}`);
const all = await admin(`select user_id from public.fco_ranked where user_id = $1`, [ME]); ok(all.length > 0, 'đội có lá gắn được lưu');
await admin(`update public.fco_album_config set open = false where id = 1`); e = await one(`select public.fco_ranked_opp_eval($1, (select team from public.fco_ranked where user_id = $1 and board = 'ranked'))`, [ME]);
ok(abs(await play()).every(v => v === 0) && e.ovr === base, 'đóng sổ: không ai được cộng');
await admin(`update public.fco_album_config set open = true where id = 1`);
const mine = cards('m').slice(1); await setCards(ME, mine); g = (await rpc(ME, `select public.fco_album_gear() r`)).gear;
ok(!g.on.some(o => o.uid === 'm0') && g.on.some(o => o.set === 0), 'bán thẻ cầu thủ: lá tự rời, vẫn còn trong sổ'); await attach(ME, mad.id, null, 1);
ok(Number(await one(`select count(*) from public.fco_album_attach where user_id = $1 and slot like 'uid:%'`, [ME])) === 0 && Number(await one(`select n from public.fco_album_owned where user_id = $1 and card_id = 3101`, [ME])) === 1, 'dọn chỗ gắn cũ, không mất lá');
g = (await detach(ME, madTop.id)).gear; ok(g.on.length === 1 && g.on[0].card === mad.id, 'tháo lá ra'); g = (await detach(ME, madTop.id)).gear; ok(g.on.length === 1, 'tháo lần nữa không lỗi');
ok((await rpc(X, `select public.fco_album_gear() r`)).gear.on.length === 0, 'không thấy lá gắn của người khác');
await setCards(ME, cards('m')); await own(ME, mad.id, 0); ok(!(await rpc(ME, `select public.fco_album_gear() r`)).gear.on.length && abs(await play(ME, 'm', 1)).every(v => v === 0), 'hết lá thì hết cộng');
const probe = readFileSync(`${root}/supabase/queries/kiem-tra-thieu-migration.sql`, 'utf8').split('\n').filter(l => l.includes(NAME));
ok(probe.length > 0, 'có trong file kiểm tra thiếu migration');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
