// GLXH dùng chỉ số thật của thẻ (202612230010_fco_ranked_real_stats.sql): máy chủ nhận 5 nhóm chỉ số qua Đồng bộ dữ liệu và tính y như game.
// Chuẩn bị: npx tsx scripts/inventory-fixture.ts <fixture.json>
// Chạy:     node fco-ranked-real-stats.pglite.mjs <thư mục dự án> <fixture.json>
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const [root, fixturePath] = process.argv.slice(2);
const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'));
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const NAME = '202612230010_fco_ranked_real_stats.sql';
ok(!errs.some(e => e.startsWith(NAME)), 'migration chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
await db.exec(readFileSync(`${dir}/${NAME}`, 'utf8'));
ok(true, 'chạy lại được');
const one = async (sql, params = []) => Object.values((await db.query(sql, params)).rows[0] ?? {})[0];
const as = async (role, id = '') => { await db.exec(`reset role; select set_config('test.uid', '${id}', false); set role ${role}`); };
const err = async f => { try { await f(); return null; } catch (e) { return e.message; } finally { await db.exec('reset role'); } };
const near = (a, b) => Math.abs(a - b) < 1e-9;
const ADMIN = '00000000-0000-0000-0000-00000000000a', U = '00000000-0000-0000-0000-00000000000b';
await db.query(`insert into auth.users(id, email) values ($1, 'adminstats01@gmail.com'), ($2, 'playerstats01@gmail.com')`, [ADMIN, U]);
await db.query(`insert into public.fco_admins(user_id) values ($1) on conflict do nothing`, [ADMIN]);

// Hai bảng danh mục cùng thứ tự cột (bước công bố chép bằng select *), cột st nằm cuối.
const colsOf = async t => (await db.query(`select column_name n from information_schema.columns where table_schema = 'public' and table_name = $1 order by ordinal_position`, [t])).rows.map(r => r.n);
const live = await colsOf('fco_cat_players'), next = await colsOf('fco_cat_players_next');
ok(JSON.stringify(live) === JSON.stringify(next) && live.at(-1) === 'st' && live.at(-2) === 'gold', 'fco_cat_players và _next cùng thứ tự cột, … gold, st');

// Chưa đồng bộ: dáng theo vị trí lấy từ bảng dự phòng trong migration (số của game lúc viết migration, sát số hiện tại), đội máy vẫn có chỉ số.
const profiles = fixture.catalog.rules.ranked.statProfiles;
const fallback = {};
for (const p of Object.keys(profiles)) {
  fallback[p] = await one(`select public.fco_stat_profile_groups($1)`, [p]);
  ok(fallback[p].length === 5 && fallback[p].every((v, i) => Math.abs(v - profiles[p][i]) <= 4), `bảng dự phòng ${p} = ${fallback[p]} (game hiện tại ${profiles[p]})`);
}
const before = await one(`select public.fco_slot_rating(946, 'CAM', 'CAM', 120)`);
ok(near(before.att, 120 + fallback.mid[0]) && near(before.gk, 120 + fallback.mid[4]), 'chưa đồng bộ: thẻ 946 tạm dùng dáng tiền vệ');

// Người chơi không gọi thẳng được.
await as('authenticated', U);
const denied = await err(() => db.query(`select public.fco_slot_rating(946, 'CAM', 'CAM', 120)`));
ok(/permission denied/.test(denied ?? ''), 'người chơi không gọi được fco_slot_rating');
await as('authenticated', U);
ok(/permission denied/.test(await err(() => db.query(`select public.fco_stat_profile_groups('st')`)) ?? ''), 'người chơi không gọi được fco_stat_profile_groups');

// Đồng bộ danh mục cầu thủ như game (không cần gói).
const cat = fixture.catalog, ver = fixture.version;
const admin = async (sql, params) => { await as('authenticated', ADMIN); try { return await one(sql, params); } finally { await db.exec('reset role'); } };
await admin(`select public.fco_admin_catalog_begin($1)`, [ver]);
for (let i = 0; i < cat.players.length; i += 1000) await admin(`select public.fco_admin_catalog_players($1, $2::jsonb)`, [ver, JSON.stringify(cat.players.slice(i, i + 1000))]);
// Dòng kiểu bản game cũ (14 phần tử, không có nhóm chỉ số) → st rỗng.
const oldRow = [...cat.players[0].slice(0, 14)]; oldRow[0] = 99999901; oldRow[1] = 'Thẻ bản cũ'; oldRow[7] = 'CB';
await admin(`select public.fco_admin_catalog_players($1, $2::jsonb)`, [ver, JSON.stringify([oldRow])]);
await admin(`select public.fco_admin_catalog_commit($1, $2::jsonb, $3, $4)`, [ver, JSON.stringify(cat.rules), cat.players.length + 1, 0]);
ok(await one(`select count(*)::integer from public.fco_cat_players`) === cat.players.length + 1, 'danh mục đã công bố');

const bell = cat.players.find(p => p[0] === 946);
ok(JSON.stringify(await one(`select st from public.fco_cat_players where id = 946`)) === JSON.stringify(bell[14]), `J. Bellingham CU có 5 nhóm chỉ số thật ${bell[14]}`);
ok(JSON.stringify(await one(`select st from public.fco_cat_players where id = 99999901`)) === '[]', 'dòng bản game cũ: st rỗng');
const oldR = await one(`select public.fco_slot_rating(99999901, 'CB', 'ST', 110)`);
ok(near(oldR.def, 110 + profiles.cb[2]) && near(oldR.att, 110 + profiles.cb[0]), 'thẻ chưa có st: dáng theo vị trí sở trường (CB), không theo ô');
const after = await one(`select public.fco_slot_rating(946, 'CAM', 'CAM', 120)`);
ok(near(after.att, 120 + bell[14][0]) && near(after.cre, 120 + bell[14][1]) && near(after.def, 120 + bell[14][2]) && near(after.pace, 120 + bell[14][3]) && near(after.gk, 120 + bell[14][4]), 'đã đồng bộ: thẻ 946 dùng chỉ số của chính thẻ');

let bad = 0;
for (const { slot, rating } of fixture.slotSamples) {
  const got = await one(`select public.fco_slot_rating($1, $2, $3, $4)`, [slot.pid, slot.pos, slot.role, slot.ovr]);
  if (!['att', 'cre', 'def', 'pace', 'gk'].every(k => near(got[k], rating[k]))) { bad++; if (bad < 4) console.log('  lệch', JSON.stringify({ slot, got, rating })); }
}
ok(bad === 0, `${fixture.slotSamples.length} ô mẫu (thẻ thật, thẻ mượn, thẻ theo vị trí, đội máy): SQL = game`);
bad = 0;
for (const { slots, rating } of fixture.teamSamples) {
  const got = await one(`select public.fco_team_rating($1::jsonb)`, [JSON.stringify(slots)]);
  if (!near(got.attack, rating.attack) || !near(got.defense, rating.defense)) { bad++; console.log('  lệch', JSON.stringify({ got, rating })); }
}
ok(bad === 0, `${fixture.teamSamples.length} đội mẫu: sức công / thủ SQL = game`);
const rated = await one(`select public.fco_rate_slots($1::jsonb)`, [JSON.stringify([{ role: 'CAM', ovr: 120, pid: 946, pos: 'CAM' }])]);
ok(rated[0].att === Math.round((120 + bell[14][0]) * 10) / 10 && rated[0].pid === 946, 'fco_rate_slots ghi chỉ số từng ô');
// Dáng theo vị trí đọc từ luật đã đồng bộ (không phải bảng dự phòng).
await db.query(`update public.fco_inventory set rules = jsonb_set(rules, '{ranked,statProfiles,st}', '[9, 8, 7, 6, 5]') where id = 1`);
ok(JSON.stringify(await one(`select public.fco_stat_profile_groups('st')`)) === '[9,8,7,6,5]', 'dáng theo vị trí lấy từ luật đã đồng bộ');
console.log(fails ? `${fails} FAIL` : 'ALL PASS', `(migration lỗi sẵn có: ${errs.length})`);
process.exit(fails ? 1 : 0);
