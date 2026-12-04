// Đường chuyền siêu sao · Tự chọn siêu sao (202612040010_fco_dcss_draft.sql). Chạy: node supabase/tests/fco-dcss-draft.pglite.mjs <thư mục dự án>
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) { // giá giả: cầu thủ id i, cấp l → (i % 97 + 1) × 10 triệu × l
    const ids = [...text.matchAll(/\((\d+),(\d+)\)/g)].map(m => +m[1]);
    for (let k = 0; k < ids.length; k += 500) await db.exec('insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance) values ' + ids.slice(k, k + 500).map(id => `(${id}, 'P${id}', array[100,101,102,103,104,105,106,107,108,109,110,111,112], array[${Array.from({ length: 13 }, (_, l) => (id % 97 + 1) * 10000000 * (l + 1)).join(',')}]::bigint[], true, 0)`).join(',') + ' on conflict do nothing');
  }
  if (f.startsWith('202612040011')) { // NARUTO 4346–4386 + TSUBASA 4177–4194, giá giả như trên
    const ids = [...Array.from({ length: 41 }, (_, i) => 4346 + i), ...Array.from({ length: 18 }, (_, i) => 4177 + i), 4684]; // + G. Bale ML (202612040014)
    await db.exec('insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance) values ' + ids.map(id => `(${id}, 'P${id}', array[100,101,102,103,104,105,106,107,108,109,110,111,112], array[${Array.from({ length: 13 }, (_, l) => (id % 97 + 1) * 10000000 * (l + 1)).join(',')}]::bigint[], true, 0)`).join(',') + ' on conflict do nothing');
  }
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009'))
    text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then'); // máy thử không có gói dcssm-* / thẻ EL của quà mốc
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then'); // máy thử không có gói dcsst-tkl-c5-13
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then"); // máy thử không có gói dcsst-ty26-all-12 / c4-11
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith('20261204')), 'Migration DCSS chạy được ' + errs.filter(e => e.startsWith('20261204')).join(' | '));
const P = '00000000-0000-0000-0000-0000000000c7';
await db.query(`insert into auth.users(id, email) values ($1, 'dcssdraft@gmail.com')`, [P]);
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
await call(P, `public.fco_wallet_lock(auth.uid())`);
await db.query(`insert into public.fco_game_saves(user_id, data, revision) values ($1, '{"version":1,"balance":0,"cards":[],"history":[],"inv":"1"}', 1) on conflict (user_id) do nothing`, [P]);
await db.query(`update public.fco_dcss_state set open = true where id = 1`);
const pool = (await db.query(`select player_id, level from public.fco_dcss_draft_pool order by player_id`)).rows;
const ctpPool = (await db.query(`select player_id, level from public.fco_ctp_draft_pool order by player_id`)).rows;
const extra = pool.filter(r => (r.player_id >= 4346 && r.player_id <= 4386) || (r.player_id >= 4177 && r.player_id <= 4194));
const base = pool.filter(r => !extra.includes(r));
ok(pool.length > 2000 && JSON.stringify(base) === JSON.stringify(ctpPool.filter(r => !extra.some(e => e.player_id === r.player_id))), `Danh sách = Cờ tỷ phú (${ctpPool.length}) + NARUTO / TSUBASA`);
ok(extra.length === 59 && extra.every(r => r.level === 1), `NARUTO (41) + TSUBASA (18) ở +1: ${extra.length} thẻ`);
ok(!ctpPool.some(r => r.player_id >= 4346 && r.player_id <= 4386), 'Danh sách Cờ tỷ phú không bị thêm NARUTO');
const cheap = pool.filter(r => r.player_id % 97 < 3).slice(0, 12).map(r => r.player_id);
ok((await call(P, `public.fco_dcss_draft($1)`, [cheap.slice(0, 10)])).e?.includes('FCO_DCSS_NO_BADGE'), 'Chưa có dòng sự kiện / huy hiệu: không tuyển chọn được');
await db.query(`insert into public.fco_dcss_players (user_id, first_done, badges) values ($1, true, 6) on conflict (user_id) do update set badges = 6`, [P]);
ok((await call(P, `public.fco_dcss_draft($1)`, [cheap.slice(0, 9)])).e?.includes('FCO_DCSS_DRAFT_SIZE'), 'Lượt 1 phải đủ 10 người');
ok((await call(P, `public.fco_dcss_draft($1)`, [[...cheap.slice(0, 9), cheap[0]]])).e?.includes('FCO_DCSS_DRAFT_SIZE'), 'Không trùng người');
ok((await call(P, `public.fco_dcss_draft($1)`, [[...cheap.slice(0, 9), 99999999]])).e?.includes('FCO_DCSS_DRAFT_PLAYER'), 'Cầu thủ ngoài danh sách bị chặn');
// Trần 10 tỷ (202612040012): nhóm 10 người tổng đúng 10 tỷ được, 1 người đắt hơn chút là chặn.
const of = (m, k) => pool.filter(r => r.level === 10 && r.player_id % 97 === m).slice(0, k).map(r => r.player_id);
const mid = [...of(8, 5), ...of(10, 5)]; // 5 × 900M + 5 × 1.100M = 10 tỷ
const midTotal = mid.reduce((s, id) => s + (id % 97 + 1) * 10000000 * 10, 0);
console.log('nhom thu', mid.length, midTotal);
ok(mid.length === 10 && midTotal === 10_000_000_000, 'Nhóm thử 10 người tổng đúng 10 tỷ BP');
const over = [...of(8, 4), ...of(9, 1), ...of(10, 5)]; // 10,1 tỷ
ok((await call(P, `public.fco_dcss_draft($1)`, [over])).e?.includes('FCO_DCSS_DRAFT_CAP'), 'Tổng 10,1 tỷ BP bị chặn');
const dear = pool.filter(r => r.player_id % 97 > 90 && r.level >= 11).slice(0, 10).map(r => r.player_id);
ok((await call(P, `public.fco_dcss_draft($1)`, [dear])).e?.includes('FCO_DCSS_DRAFT_CAP'), 'Nhóm rất đắt bị chặn');
const d1 = (await call(P, `public.fco_dcss_draft($1)`, [mid])).r;
ok(d1 && (mid.includes(d1.playerId) || d1.playerId === 4684) && d1.total === 10_000_000_000 && d1.chances.length === 11 && Math.abs(d1.chances.reduce((s, c) => s + Number(c.chance), 0) - 1) < 1e-3, 'Lượt 1: tổng đúng 10 tỷ vẫn được, nhận 1 trong 10 + G. Bale ML, tổng tỷ lệ 100%');
ok(d1.save.data.cards[0].playerId === d1.playerId && d1.state.badges === 5 && d1.state.draftOpened === 1, 'Thẻ vào kho máy chủ, trừ 1 huy hiệu, số lần = 1 (trong state sự kiện)');
ok((await call(P, `public.fco_dcss_draft($1)`, [cheap.slice(0, 9)])).e?.includes('FCO_DCSS_DRAFT_SIZE'), 'Lượt 2 KHÔNG phải 9 (khác Cờ tỷ phú)');
ok((await call(P, `public.fco_dcss_draft($1)`, [cheap.slice(0, 8)])).r?.playerId, 'Lượt 2: 8 người');
const nt = [4346, 4347, 4177, 4178, 4179, 4180, 4181].filter(id => pool.some(r => r.player_id === id));
const d3 = (await call(P, `public.fco_dcss_draft($1)`, [nt])).r;
ok(nt.length === 7 && d3 && (nt.includes(d3.playerId) || d3.playerId === 4684) && d3.level === 1 && d3.chances.every(c => c.level === 1), 'Lượt 3: 7 người NARUTO / TSUBASA, nhận thẻ +1');
ok((await call(P, `public.fco_dcss_draft($1)`, [cheap.slice(0, 5)])).r?.playerId, 'Lượt 4: 5 người');
ok((await call(P, `public.fco_dcss_draft($1)`, [cheap.slice(0, 5)])).r?.playerId, 'Lượt 5 vẫn 5 người');
ok((await call(P, `public.fco_dcss_draft($1)`, [cheap.slice(0, 5)])).r?.playerId, 'Lượt 6 vẫn 5 người');
ok((await call(P, `public.fco_dcss_draft($1)`, [cheap.slice(0, 5)])).e?.includes('FCO_DCSS_NO_BADGE'), 'Hết huy hiệu');
// tỷ lệ nghịch giá: A giá 1, 4 người còn lại giá 3 → A ~ (1) / (1 + 4/3) ≈ 43%
const a = pool.find(r => r.player_id % 97 === 0 && r.level === 10).player_id;
const others = pool.filter(r => r.level === 10 && r.player_id % 97 === 2).slice(0, 4).map(r => r.player_id);
let hitA = 0;
for (let k = 0; k < 300; k++) { await db.query(`update public.fco_dcss_players set badges = 1, draft_count = 3 where user_id = $1`, [P]); if (k % 50 === 0) await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{cards}', '[]') where user_id = $1`, [P]); const r = (await call(P, `public.fco_dcss_draft($1)`, [[a, ...others]])).r; if (r?.playerId === a) hitA++; }
ok(hitA > 80 && hitA < 155, `Người rẻ gấp 3 ra nhiều hơn: A ra ${hitA}/300 (~39% = 43% × 0,9)`);
// Ô giữa G. Bale ML (202612040014): luôn có trong bảng tỷ lệ, 10 %, trúng thì nhận thẻ 4684 +1.
let bale = 0, sample = null;
for (let k = 0; k < 600; k++) { await db.query(`update public.fco_dcss_players set badges = 1, draft_count = 3 where user_id = $1`, [P]); if (k % 50 === 0) await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{cards}', '[]') where user_id = $1`, [P]); const r = (await call(P, `public.fco_dcss_draft($1)`, [[a, ...others]])).r; sample ??= r; if (r?.playerId === 4684) { bale++; if (r.level !== 1 || r.card.playerId !== 4684) bale = -9999; } }
ok(sample.chances[0].playerId === 4684 && sample.chances[0].featured === true && Number(sample.chances[0].chance) === 0.1 && Math.abs(sample.chances.reduce((s, c) => s + Number(c.chance), 0) - 1) < 1e-3, 'Bảng tỷ lệ: G. Bale ML 10 % đứng đầu, tổng 100 %');
ok(bale >= 35 && bale <= 90, `G. Bale ML +1 ra ${bale}/600 (~10 %)`);
await db.query(`update public.fco_dcss_state set open = false where id = 1`);
await db.query(`update public.fco_dcss_players set badges = 1 where user_id = $1`, [P]);
ok((await call(P, `public.fco_dcss_draft($1)`, [cheap.slice(0, 5)])).e?.includes('FCO_EVENT_CLOSED'), 'Sự kiện đóng: không tuyển chọn');
const priv = (await db.query(`select has_function_privilege('authenticated', 'public.fco_dcss_draft(integer[])', 'execute') a, has_function_privilege('anon', 'public.fco_dcss_draft(integer[])', 'execute') b, has_table_privilege('authenticated', 'public.fco_dcss_draft_pool', 'select') c`)).rows[0];
ok(priv.a && !priv.b && !priv.c, 'Quyền: người chơi gọi được, khách không; bảng danh sách khoá');
try { for (const f of ['202612040010_fco_dcss_draft.sql', '202612040011_fco_dcss_draft_naruto_tsubasa.sql']) await db.exec(readFileSync(`${dir}/${f}`, 'utf8')); ok((await db.query(`select count(*)::int n from public.fco_dcss_draft_pool`)).rows[0].n === pool.length, 'Chạy lại 0010 rồi 0011: danh sách như cũ'); } catch (e) { ok(false, 'Chạy lại migration: ' + e.message); }
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);