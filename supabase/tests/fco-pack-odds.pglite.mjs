// Quản lý tỷ lệ mở thẻ (202612240009_fco_pack_odds.sql) trên máy chủ thử đã chạy MỌI migration. Dùng thẳng lõi tính của game (src/pack-odds/engine.ts).
// Chạy: node fco-pack-odds.pglite.mjs <thư mục dự án> [luong | thongke | kiemtra]   (bỏ trống = cả ba; nên chạy ba phần song song)
//   luong: xuất bản, mở gói, gói giữ theo bản cũ, mã yêu cầu, hoàn tác khi lỗi · thongke: Monte Carlo 100.000 lượt trên SQL · kiemtra: chặn cấu hình sai, quyền
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const root = process.argv[2], part = process.argv[3] ?? 'all', run = p => part === 'all' || part === p;
const { UNITS, cardKey, compile, defaultRules, dupMultiplier, fromWire, probabilities, toWire } = await import(pathToFileURL(`${root}/src/pack-odds/engine.ts`).href);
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
const dir = `${root}/supabase/migrations`, NAME = '202612240009_fco_pack_odds.sql', errs = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith(NAME)), 'migration chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
await db.exec(readFileSync(`${dir}/${NAME}`, 'utf8')); ok(true, 'chạy lại lần hai không lỗi');

// Danh mục thử: 60 cầu thủ (mã 1–60), mỗi hai thẻ liền nhau của hai mùa là cùng một người.
const V = 'a'.repeat(64), ADMIN = '00000000-0000-0000-0000-0000000000aa', U = i => `00000000-0000-0000-0000-0000000001${String(i).padStart(2, '0')}`;
const cards = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, key: `p:${i % 30}`, season: i < 30 ? 'uc' : 'my', ovrs: Array.from({ length: 16 }, (_, l) => 100 + i % 30 + l), prices: Array.from({ length: 16 }, (_, l) => (i + 1) * 1000 * 2 ** l) }));
const luat = { marketFee: 40, sellBand: 10, maxLevel: 16, maxBulkSell: 99, maxOpen: 500, flatPrice: 0, priceEpoch: 0, pricePeriodMs: 18000000, priceSwing: 0, membership: {}, chances: Array(16).fill(1) };
const pack = (id, x) => ({ id, name: id, label: id, price: 100, shop: true, choose: false, available: true, players: [1, 2], weights: [1, 3], levels: [1], levelWeights: [1], draft: [], draftSize: 0, draftLevel: 1, fixedLevels: [], ...x });
const packs = [pack('goi-a'), pack('goi-b'), pack('goi-cu'), pack('goi-chon', { choose: true, draft: [1, 2, 3], draftSize: 3 }), pack('phieu', { voucher: 10, players: [], weights: [] })];
await db.query(`insert into auth.users(id, email) values ($1, 'oddsadmin01@gmail.com')`, [ADMIN]);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
const as = async (role, id = '') => { await db.exec(`reset role; select set_config('test.uid', '${id}', false); set role ${role}`); };
const rpc = async (id, sql, args = [], role = 'authenticated') => { await as(role, id); try { return (await db.query(`select ${sql} r`, args)).rows[0].r; } finally { await db.exec('reset role'); } };
const err = async f => { try { await f(); return ''; } catch (e) { return e.message; } };
const one = async (sql, args) => (await db.query(sql, args)).rows[0];
await rpc(ADMIN, `public.fco_admin_catalog_begin($1)`, [V]);
await rpc(ADMIN, `public.fco_admin_catalog_players($1, $2::jsonb)`, [V, JSON.stringify(cards.map(c => [c.id, `P${c.id}`, c.ovrs, c.prices, true, 0, 1, 'ST', ['ST'], [], '', c.season, 1, '', [0, 0, 0, 0, 0]]))]);
await rpc(ADMIN, `public.fco_admin_catalog_packs($1, $2::jsonb)`, [V, JSON.stringify(packs)]);
await rpc(ADMIN, `public.fco_admin_catalog_commit($1, $2::jsonb, 60, $3)`, [V, JSON.stringify(luat), packs.length]);
const player = async (i, unopened, extra = {}) => {
  await db.query(`insert into auth.users(id, email) values ($1, $2) on conflict do nothing`, [U(i), `oddsplayer${i}@gmail.com`]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [U(i)]);
  await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, $2::jsonb) on conflict (user_id) do update set data = excluded.data`, [U(i), JSON.stringify({ version: 1, inv: 1, cards: [], balance: 0, unopened, history: [], opened: 0, upgrades: 0, ...extra })]);
  return U(i);
};
const save = async id => (await one(`select data from public.fco_game_saves where user_id = $1`, [id])).data;
const rules = over => ({ ...defaultRules('nhom-1'), seasons: ['uc', 'my'], ...over });
const build = r => { const out = compile(r, cards, 16); if (!out.compiled) throw new Error(out.issues.map(i => i.text).join(' ')); return out.compiled; };
const publish = (p, r, base, change = x => x) => { const w = change(JSON.parse(JSON.stringify(toWire(build(r))))); return rpc(ADMIN, `public.fco_admin_odds_publish($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, 'ghi chú')`, [p, V, base, r.pool, JSON.stringify(r), JSON.stringify(w.dup), JSON.stringify(w.groups), JSON.stringify(w.items)]); };
let req = 0; const reqId = () => `10000000-0000-4000-8000-${String(++req).padStart(12, '0')}`;
const open = (id, list, count, request = reqId()) => rpc(id, `public.fco_inv_open_tx($1, $2::text[], $3, $4)`, [V, `{${list}}`, count, request]);
const MIX = { seasonGroups: [{ name: 'Thường', seasons: ['uc'], pct: 95 }, { name: 'MY', seasons: ['my'], pct: 5 }], levels: [{ level: 5, pct: 60 }, { level: 6, pct: 30 }, { level: 8, pct: 10 }] };
const ids = r => r.cards.map(cardKey0), cardKey0 = c => `${c.playerId}:${c.level}`;

if (run('luong')) {
  // Chưa xuất bản: như cũ.
  const a = await player(1, { 'goi-a': 5, 'goi-cu': 3 });
  let r = await open(a, ['goi-a'], 2);
  ok(r.cards.length === 2 && r.cards.every(c => [1, 2].includes(c.playerId) && c.level === 1), 'gói chưa cấu hình vẫn rút theo tỷ lệ gốc của game');
  ok((await one(`select count(*)::int n from public.fco_odds_history`)).n === 0, 'gói chưa cấu hình không ghi lịch sử chống trùng');
  // Xuất bản v1 khi người chơi còn 3 gói-a → 3 gói đó vẫn theo tỷ lệ gốc.
  let s = await publish('goi-a', rules(MIX), 0);
  ok(s.active === 1 && s.held === 3 && s.versions.length === 1 && s.versions[0].cards === 180, `xuất bản phiên bản 1, ghi nhận 3 gói đang giữ: ${JSON.stringify({ active: s.active, held: s.held })}`);
  await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{unopened,goi-a}', '7') where user_id = $1`, [a]);   // nhận thêm 4 gói sau khi xuất bản
  r = await open(a, ['goi-a'], 5);
  ok(r.cards.length === 5 && r.cards.filter(c => c.level === 1).length === 3 && r.cards.filter(c => c.level >= 5).length === 2, 'mở 5: 3 gói cũ theo tỷ lệ cũ, 2 gói mới theo phiên bản 1');
  let d = await save(a);
  ok(d.unopened['goi-a'] === 2 && d.cards.length === 7 && d.opened === 7 && d.history.length === 2, 'trừ đúng số gói, thẻ vào kho, lịch sử mở gói đủ');
  const hist = (await db.query(`select * from public.fco_odds_history where user_id = $1 order by seq`, [a])).rows;
  ok(hist.length === 2 && hist.every((h, i) => +h.seq === i + 1 && h.pool_id === 'nhom-1' && h.base_key.startsWith('p:')), 'lịch sử ghi đúng 2 thẻ của phiên bản mới');
  // Mã yêu cầu lặp lại: trả đúng thẻ cũ, không mở thêm.
  const q = reqId(), first = await open(a, ['goi-a'], 1, q), again = await open(a, ['goi-a'], 1, q); d = await save(a);
  ok(first.cards[0].uid === again.cards[0].uid && again.replay === true && again.save.data.cards.length === 8 && d.unopened['goi-a'] === 1, 'gửi lại cùng mã yêu cầu: trả đúng kết quả đã ghi, không trừ thêm gói');
  ok(/FCO_ODDS_REQUEST/.test(await err(() => open(a, ['goi-a'], 2, q))), 'cùng mã yêu cầu nhưng khác số lượng: từ chối');
  ok(/FCO_NOT_ENOUGH_PACKS/.test(await err(() => open(a, ['goi-a'], 2))) && (await save(a)).unopened['goi-a'] === 1, 'không đủ gói: từ chối, kho không đổi');
  // Lỗi giữa chừng (kho đầy): hoàn tác hết, lịch sử không đổi, dùng lại mã yêu cầu được.
  const full = await player(2, { 'goi-a': 3 }, { cards: Array.from({ length: 499 }, (_, i) => ({ uid: `f${i}`, playerId: 1, level: 1, received: 1 })) }), q2 = reqId();
  const e = await err(() => open(full, ['goi-a'], 3, q2));
  const after = await one(`select (select count(*)::int from public.fco_odds_history where user_id = $1) h, (select count(*)::int from public.fco_pack_openings where user_id = $1) o`, [full]);
  ok(/FCO_INVENTORY_FULL/.test(e) && (await save(full)).unopened['goi-a'] === 3 && after.h === 0 && after.o === 0, 'kho đầy: hoàn tác toàn bộ (gói, thẻ, lịch sử, sổ mở gói) ' + e.slice(0, 40));
  r = await open(full, ['goi-a'], 1, q2); ok(r.cards.length === 1 && !r.replay, 'sau lỗi, cùng mã yêu cầu vẫn mở được');
  // Hai yêu cầu cùng lúc (PGlite xếp hàng, khoá bản lưu được kiểm ở phần thân hàm).
  const two = await player(3, { 'goi-a': 3 }); await as('authenticated', two);
  const both = await Promise.allSettled([1, 2].map(() => db.query(`select public.fco_inv_open_tx($1, '{goi-a}', 2, $2) r`, [V, reqId()]))); await db.exec('reset role');
  ok(both.filter(x => x.status === 'fulfilled').length === 1 && (await save(two)).unopened['goi-a'] === 1, 'hai yêu cầu cùng lúc, chỉ đủ gói cho một: một được một bị từ chối, kho không âm');
  const def = (await one(`select pg_get_functiondef('public.fco_inv_open_tx(text,text[],integer,uuid)'::regprocedure) d, pg_get_functiondef('public.fco_inv_lock(uuid)'::regprocedure) l`));
  ok(def.d.indexOf('fco_inv_lock(uid)') < def.d.indexOf('from public.fco_pack_openings') && /for update/i.test(def.l), 'khoá bản lưu TRƯỚC khi tra mã yêu cầu');
  // Mở hết nhiều loại gói một lượt.
  const many = await player(4, { 'goi-a': 6, 'goi-cu': 2 }); r = await open(many, ['goi-a', 'goi-cu'], null); d = await save(many);
  ok(r.cards.length === 8 && d.unopened['goi-a'] === 0 && d.unopened['goi-cu'] === 0 && d.cards.length === 8, 'mở hết: gộp gói có cấu hình và gói theo tỷ lệ gốc');
  // Phiên bản 2, khôi phục, tắt.
  const holder = await player(5, { 'goi-a': 4 });
  s = await publish('goi-a', rules({ levels: [{ level: 9, pct: 100 }] }), 1);
  ok(s.active === 2 && s.versions.length === 2, 'xuất bản phiên bản 2, phiên bản 1 còn nguyên');
  let view = await rpc(holder, `public.fco_pack_odds('goi-a')`);
  ok(view.active === 2 && view.lots.length === 1 && view.lots[0].version === 1 && view.lots[0].count === 4, 'người chơi thấy mình còn 4 gói theo phiên bản 1');
  r = await open(holder, ['goi-a'], 3); ok(r.cards.every(c => c.level !== 9), 'gói nhận trước vẫn mở theo phiên bản 1');
  s = await rpc(ADMIN, `public.fco_admin_odds_restore('goi-a', 1, 2, 'quay lại')`);
  const same = await one(`select (select jsonb_agg(jsonb_build_array(grp, cum, w, player_id, level, bp) order by grp, cum) from public.fco_odds_items where version_id = a.id)
    = (select jsonb_agg(jsonb_build_array(grp, cum, w, player_id, level, bp) order by grp, cum) from public.fco_odds_items where version_id = b.id) eq
    from public.fco_odds_versions a, public.fco_odds_versions b where a.pack_id = 'goi-a' and a.version = 1 and b.pack_id = 'goi-a' and b.version = 3`);
  ok(s.active === 3 && s.versions[0].source === 1 && s.versions.length === 3 && same.eq, 'khôi phục phiên bản 1 = phiên bản 3 giống hệt, không xoá bản nào');
  s = await rpc(ADMIN, `public.fco_admin_odds_disable('goi-a')`);
  await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{unopened,goi-a}', '3') where user_id = $1`, [holder]);
  r = await open(holder, ['goi-a'], 3);
  ok(s.active === null && r.cards.filter(c => c.level === 1).length === 2, 'tắt cấu hình: 1 gói cũ theo phiên bản 1, 2 gói mới theo tỷ lệ gốc');
  // Kho bị đặt lại về ít hơn số gói đã ghi lô: không mở lố, không kẹt.
  const reset = await player(6, { 'goi-b': 9 }); await publish('goi-b', rules({ pool: 'nhom-b' }), 0);
  await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{unopened,goi-b}', '2') where user_id = $1`, [reset]);
  r = await open(reset, ['goi-b'], 2); ok(r.cards.length === 2 && (await one(`select count(*)::int n from public.fco_odds_lots where user_id = $1`, [reset])).n === 0, 'kho gói bị giảm bằng cách khác: lô cũ được dọn theo');
  // Nhóm lịch sử riêng; bán thẻ không xoá lịch sử.
  await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{unopened,goi-b}', '1') where user_id = $1`, [a]); await open(a, ['goi-b'], 1);
  const pools = (await db.query(`select pool_id, count(*)::int n from public.fco_odds_history where user_id = $1 group by 1 order by 1`, [a])).rows;
  ok(pools.length === 2 && pools.find(p => p.pool_id === 'nhom-b').n === 1, 'gói khác nhóm có lịch sử riêng');
  const before = pools.reduce((n, p) => n + p.n, 0); await rpc(a, `public.fco_inv_release($1::text[])`, [`{${(await save(a)).cards.map(c => c.uid)}}`]);
  ok((await save(a)).cards.length === 0 && (await one(`select count(*)::int n from public.fco_odds_history where user_id = $1`, [a])).n === before, 'xoá hết thẻ: lịch sử mở gói vẫn còn');
  // Cam kết không trùng: 60 thẻ, báo khi còn thiếu, sang vòng mới khi hết.
  await publish('goi-cu', rules({ pool: 'nhom-c', dup: { ...defaultRules('x').dup, mode: 'GUARANTEED_UNIQUE' } }), 0);
  const uq = await player(7, { 'goi-cu': 0 }); await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{unopened,goi-cu}', '200') where user_id = $1`, [uq]);
  const x1 = await open(uq, ['goi-cu'], 45), e2 = await err(() => open(uq, ['goi-cu'], 20)), x2 = await open(uq, ['goi-cu'], 15);
  ok(new Set([...ids(x1), ...ids(x2)]).size === 60 && /FCO_ODDS_UNIQUE_LEFT 15/.test(e2), 'cam kết không trùng: 60 lượt ra đủ 60 thẻ khác nhau qua nhiều lần mở; quá số còn lại thì báo trước');
  const x3 = await open(uq, ['goi-cu'], 60); ok(new Set(ids(x3)).size === 60, 'ra đủ thì bắt đầu vòng mới');
  await open(uq, ['goi-cu'], 50); r = await open(uq, ['goi-cu'], null); ok(r.cards.length === 10 && (await save(uq)).unopened['goi-cu'] === 20, 'mở hết: chỉ mở số còn đủ để không trùng, phần thừa giữ lại');
  // Loạt không trùng: mở lẻ hay mở gộp đều theo từng loạt 10.
  const bat = await player(8, { 'goi-cu': 0 }); await publish('goi-cu', rules({ pool: 'nhom-d', include: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], dup: { ...defaultRules('x').dup, mode: 'BATCH_UNIQUE', batch: 10 } }), 1);
  await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{unopened,goi-cu}', '60') where user_id = $1`, [bat]);
  const all = []; for (const n of [3, 1, 6, 25, 5]) all.push(...ids(await open(bat, ['goi-cu'], n)).slice());
  const seq = (await db.query(`select player_id from public.fco_odds_history where user_id = $1 and pool_id = 'nhom-d' order by seq`, [bat])).rows.map(x => x.player_id);
  ok(seq.length === 40 && [0, 10, 20, 30].every(i => new Set(seq.slice(i, i + 10)).size === 10), 'loạt không trùng: mỗi 10 lượt liên tiếp khác nhau dù mở lẻ hay gộp');
  // Gói chỉ định vẫn 1/N; phiếu vẫn dùng được.
  const ch = await player(9, { 'goi-chon': 30, phieu: 2 }); r = await rpc(ch, `public.fco_inv_open_draft($1, 'goi-chon', '{1,2,3}', 30)`, [V]); ok(new Set(r.cards.map(c => c.playerId)).size > 1, 'gói chỉ định vẫn mở được');
  r = await open(ch, ['phieu'], 2); ok(r.cards.length === 0 && r.save.data.taxVouchers['10'] === 2, 'phiếu giảm thuế vẫn dùng được qua hàm mới');
  // Bản game cũ gọi hàm cũ vẫn theo cấu hình mới.
  const oldClient = await player(10, {}); await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{unopened}', '{"goi-b": 1}') where user_id = $1`, [oldClient]);
  await rpc(oldClient, `public.fco_inv_open($1, '{goi-b}', 1)`, [V]); ok((await one(`select count(*)::int n from public.fco_odds_history where user_id = $1`, [oldClient])).n === 1, 'bản game cũ (fco_inv_open) cũng rút theo cấu hình');
  // Tốc độ một lượt mở lớn nhất.
  const big = await player(11, {}); await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{unopened}', '{"goi-b": 500}') where user_id = $1`, [big]);
  const t = performance.now(); r = await open(big, ['goi-b'], 500); const ms = performance.now() - t; ok(r.cards.length === 500 && ms < 6000, `mở 500 gói giảm trùng mềm: ${Math.round(ms)} ms`);
}

if (run('thongke')) {
  // Bảng máy chủ trả cho người chơi = bản game tính; hệ số giảm trùng SQL = game trên 3.000 lịch sử ngẫu nhiên.
  const r = rules(MIX), c = build(r); await publish('goi-a', r, 0); const p = await player(1, {});
  const view = await rpc(p, `public.fco_pack_odds('goi-a')`);
  ok(JSON.stringify(fromWire(view.odds).groups.map(g => [g.p, g.items.map(i => [i.id, i.level, i.w, i.bp])])) === JSON.stringify(c.groups.map(g => [g.p, g.items.map(i => [i.id, i.level, i.w, i.bp])])), 'bảng tỷ lệ người chơi xem = bảng máy chủ dùng = bảng game tính');
  let bad = 0; const flat = c.groups.flatMap(g => g.items), any = () => flat[Math.floor(Math.random() * 12) * 5];
  const cases = Array.from({ length: 3000 }, () => { const h = Array.from({ length: Math.floor(Math.random() * 11) }, any), it = any(); return { h, it, m: dupMultiplier(it, h, c.dup) }; });
  for (let i = 0; i < cases.length; i += 500) {
    const rows = (await db.query(`select o, public.fco_odds_mult((x->0->>0)::int, (x->0->>1)::int, x->0->>2, array(select (e->>0)::int from jsonb_array_elements(x->1) with ordinality y(e, o) order by o), array(select (e->>1)::int from jsonb_array_elements(x->1) with ordinality y(e, o) order by o),
      array(select e->>2 from jsonb_array_elements(x->1) with ordinality y(e, o) order by o), $2::int[], $3, $4, $5) m from jsonb_array_elements($1::jsonb) with ordinality z(x, o) order by o`,
      [JSON.stringify(cases.slice(i, i + 500).map(k => [[k.it.id, k.it.level, k.it.key], k.h.map(h => [h.id, h.level, h.key])])), `{${c.dup.same}}`, c.dup.repeat, c.dup.other, c.dup.season])).rows;
    rows.forEach((row, k) => { if (row.m !== cases[i + k].m) bad++; });
  }
  ok(bad === 0, 'hệ số giảm trùng: SQL khớp game trên 3.000 lịch sử ngẫu nhiên');
  // Monte Carlo trên SQL: 100.000 lượt độc lập + 60.000 lượt giảm trùng mềm, khoảng tin cậy 5σ.
  const roll = async (packId, over, n, chunk = 500) => {
    const rr = rules({ ...over, pool: packId }), cc = build(rr), st = await publish(packId, rr, (await rpc(ADMIN, `public.fco_admin_odds_get($1)`, [packId])).versions.length);
    const vid = (await one(`select id from public.fco_odds_versions where pack_id = $1 and version = $2`, [packId, st.active])).id, out = [];
    for (let i = 0; i < n; i += chunk) out.push(...(await one(`select public.fco_odds_roll($1, $2, $3, true) r`, [p, vid, chunk])).r.reverse().map(cardKey0).reverse());
    return { cc, out };
  };
  const check = (cc, out, what) => {
    const n = out.length, count = new Map(); for (const k of out) count.set(k, (count.get(k) ?? 0) + 1);
    const worst = cc.groups.map(g => { const q = g.p / UNITS, hits = g.items.reduce((s, i) => s + (count.get(cardKey(i)) ?? 0), 0); return Math.abs(hits - n * q) / Math.sqrt(n * q * (1 - q)); });
    ok(Math.max(...worst) <= 5, `${what}: ${n.toLocaleString('vi-VN')} lượt, nhóm lệch nhất ${Math.max(...worst).toFixed(2)}σ`); return count;
  };
  const base = defaultRules('x').dup;
  const t0 = performance.now(), ind = await roll('goi-a', { ...MIX, dup: { ...base, mode: 'INDEPENDENT_RANDOM' } }, 100000), t1 = performance.now();
  const counts = check(ind.cc, ind.out, 'độc lập, tỷ lệ mùa × cấp');
  const z = probabilities(ind.cc).filter(x => x.base * 100000 >= 20).map(x => Math.abs((counts.get(cardKey(x.item)) ?? 0) - 100000 * x.base) / Math.sqrt(100000 * x.base * (1 - x.base)));
  ok(Math.max(...z) <= 5, `độc lập, ${z.length} thẻ riêng lẻ: lệch nhất ${Math.max(...z).toFixed(2)}σ`);
  const soft = await roll('goi-b', MIX, 60000), t2 = performance.now(); check(soft.cc, soft.out, 'giảm trùng mềm, tỷ lệ mùa × cấp không đổi');
  const rep = o => o.reduce((s, k, i) => s + (i && k === o[i - 1] ? 1 : 0), 0) / o.length;
  ok(rep(soft.out) < rep(ind.out) * .35, `trùng liền kề: độc lập ${(rep(ind.out) * 100).toFixed(2)}%, giảm trùng mềm ${(rep(soft.out) * 100).toFixed(2)}%`);
  console.log(`     thời gian rút trên SQL: độc lập ${((t1 - t0) / 100).toFixed(1)} ms / 1.000 lượt, mềm ${((t2 - t1) / 60).toFixed(1)} ms / 1.000 lượt`);
  // Nhóm rất nhỏ (4 thẻ): đường tính trọng số hiệu lực của cả nhóm; so tổng xác suất có điều kiện từng lượt với số lần ra thật.
  const tiny = await roll('goi-cu', { seasons: ['uc'], include: [1, 2, 3, 4], alpha: .5 }, 40000), items = tiny.cc.groups[0].items, exp = items.map(() => 0), got = items.map(() => 0), h = [], memo = new Map();
  for (const k of tiny.out) { const key = h.map(x => x.id).join(); if (!memo.has(key)) memo.set(key, probabilities(tiny.cc, h).map(x => x.now)); memo.get(key).forEach((v, i) => { exp[i] += v; }); const i = items.findIndex(x => cardKey(x) === k); got[i]++; h.unshift(items[i]); if (h.length > 10) h.pop(); }
  const off = got.map((g, i) => Math.abs(g - exp[i]) / Math.sqrt(exp[i])); ok(Math.max(...off) <= 5, `nhóm 4 thẻ: SQL theo đúng xác suất hiện tại hiển thị cho người chơi, lệch nhất ${Math.max(...off).toFixed(2)}σ`);
  const single = await roll('goi-cu', { seasons: ['uc'], include: [9] }, 50, 50); ok(new Set(single.out).size === 1, 'nhóm một thẻ: luôn ra được');
}

if (run('kiemtra')) {
  const good = rules(MIX), bad = async (what, code, change, r = good) => ok(new RegExp(code).test(await err(() => publish('goi-a', r, 0, change))), `chặn: ${what}`);
  await bad('tổng xác suất khác 100%', 'FCO_ODDS_TOTAL', w => { w.groups[0][0] -= 1; return w; });
  await bad('xác suất âm / bằng 0', 'FCO_ODDS_NEGATIVE', w => { w.groups[0][0] += w.groups[1][0]; w.groups[1][0] = 0; return w; });
  await bad('trọng số âm', 'FCO_ODDS_NEGATIVE', w => { w.items[0][7] = -5; return w; });
  await bad('trọng số lẻ', 'FCO_ODDS_NEGATIVE', w => { w.items[0][7] = 1.5; return w; });
  await bad('nhóm không có thẻ', 'FCO_ODDS_EMPTY_GROUP', w => { w.items = w.items.filter(i => i[0] !== 2); return w; });
  await bad('thẻ thuộc nhóm không có thật', 'FCO_ODDS_EMPTY_GROUP', w => { w.items.at(-1)[0] = 99; return w; });
  await bad('không có thẻ nào', 'FCO_ODDS_EMPTY_GROUP', w => { w.items = []; return w; });
  await bad('thẻ lặp', 'FCO_ODDS_REPEATED_CARD', w => { w.items.push(w.items[0]); return w; });
  await bad('thẻ không có thật', 'FCO_ODDS_BAD_CARD 999', w => { w.items[0][1] = 999; return w; });
  await bad('cấp +17', 'FCO_ODDS_BAD_CARD', w => { w.items[0][2] = 17; return w; });
  await bad('OVR khác dữ liệu máy chủ', 'FCO_ODDS_BAD_CARD', w => { w.items[0][5] += 1; return w; });
  await bad('BP khác bảng giá chuẩn', 'FCO_ODDS_BAD_BP', w => { w.items[0][6] += 1; return w; });
  await bad('hệ số giảm trùng = 0', 'FCO_ODDS_INVALID', w => { w.dup.same[5] = 0; return w; });
  await bad('chế độ lạ', 'FCO_ODDS_INVALID', w => { w.dup.mode = 'X'; return w; });
  ok((await one(`select count(*)::int n from public.fco_odds_versions`)).n === 0, 'cấu hình sai không để lại gì');
  ok(/FCO_ODDS_PACK_KIND/.test(await err(() => publish('goi-chon', good, 0))) && /FCO_ODDS_PACK_KIND/.test(await err(() => publish('phieu', good, 0))), 'gói chỉ định và phiếu không cấu hình được');
  let s = await publish('goi-a', rules({ ...MIX, bp: { '1:5': 123456 } }), 0); ok(s.active === 1, 'BP tham chiếu sửa tay được nhận khi có ghi trong luật');
  ok(/FCO_ODDS_CONFLICT/.test(await err(() => publish('goi-a', good, 0))), 'hai tab admin: tab giữ số phiên bản cũ bị từ chối');
  // Giá trong danh mục đổi sau đó không đổi cấu hình đã xuất bản.
  const sum = () => one(`select md5(string_agg(concat_ws(',', grp, cum, player_id, level, bp), ';' order by grp, cum)) h from public.fco_odds_items`);
  const h1 = await sum(); await db.exec(`update public.fco_cat_players set prices = array(select x * 50 from unnest(prices) x) where id > 0`); ok((await sum()).h === h1.h, 'giá BP đổi sau xuất bản: tỷ lệ và giá tham chiếu giữ nguyên');
  s = await rpc(ADMIN, `public.fco_admin_odds_draft('goi-b', $1::jsonb)`, [JSON.stringify(good)]); ok(s.draft.rules.schema === 1 && s.active === null, 'lưu nháp không áp dụng');
  const list = await rpc(ADMIN, `public.fco_admin_odds_list()`); ok(list['goi-a'].active === 1 && list['goi-b'].draft === true, 'danh sách gói có cấu hình / nháp');
  // Quyền.
  const p = await player(1, { 'goi-a': 1 });
  for (const f of [`fco_admin_odds_list()`, `fco_admin_odds_get('goi-a')`, `fco_admin_odds_rules('goi-a', 1)`, `fco_admin_odds_disable('goi-a')`, `fco_admin_odds_draft('goi-a', '{}')`, `fco_admin_odds_restore('goi-a', 1, 1)`]) ok(/FCO_ADMIN_ONLY|permission|42501/i.test(await err(() => rpc(p, `public.${f}`))), `người chơi không gọi được ${f.split('(')[0]}`);
  for (const f of [`fco_odds_roll('${p}', 1, 1, true)`, `fco_odds_cards('${p}', 'goi-a', 1, 1, true)`, `fco_odds_switch('goi-a', null, null)`, `fco_secure_int(5)`]) ok(/permission denied/.test(await err(() => rpc(p, `public.${f}`))), `hàm nội bộ ${f.split('(')[0]} không gọi được từ trình duyệt`);
  for (const t of ['versions', 'groups', 'items', 'active', 'drafts', 'lots', 'history', 'taken'].map(x => `fco_odds_${x}`).concat('fco_pack_openings')) { await as('authenticated', p); ok(/permission denied/.test(await err(() => db.query(`select * from public.${t}`))), `bảng ${t} không đọc được từ trình duyệt`); await db.exec('reset role'); }
  ok(/permission denied/.test(await err(() => rpc('', `public.fco_pack_odds('goi-a')`, [], 'anon'))), 'chưa đăng nhập không gọi được');
  const other = await player(2, {}); await open(p, ['goi-a'], 1);
  ok((await rpc(p, `public.fco_pack_odds('goi-a')`)).odds.recent.length === 1 && (await rpc(other, `public.fco_pack_odds('goi-a')`)).odds.recent.length === 0, 'người chơi thấy lịch sử của chính mình, không thấy của người khác');
  const chi = await one(`with d as (select public.fco_secure_int(10) v from generate_series(1, 50000)), c as (select v, count(*) n from d group by v) select count(*)::int k, sum((n - 5000)^2 / 5000.0)::float x from c`);
  ok(chi.k === 10 && chi.x < 40, `số ngẫu nhiên mật mã trải đều (χ² = ${chi.x.toFixed(1)}, 9 bậc tự do)`);
}
console.log(fails ? `CÓ ${fails} LỖI` : 'ALL PASS');
process.exit(fails ? 1 : 0);
