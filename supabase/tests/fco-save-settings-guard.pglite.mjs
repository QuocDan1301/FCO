// Chặn bản lưu có mục cài đặt sai kiểu (202612260001_fco_save_settings_guard.sql): node fco-save-settings-guard.pglite.mjs <thư mục dự án>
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
const errs = [], MIG = '202612260001_fco_save_settings_guard.sql';
const strip = text => text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
for (const f of files) {
  if (f >= MIG) continue; // chạy riêng bên dưới, sau khi tái hiện lỗi
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009') || f.startsWith('202612040011')) text = strip(text);
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then'); // máy thử không có thẻ NARUTO / TSUBASA
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then'); // máy thử không có G. Bale ML
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then'); // máy thử không có gói dcssm-* / thẻ EL của quà mốc
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then'); // máy thử không có gói dcsst-tkl-c5-13
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then"); // máy thử không có gói dcsst-ty26-all-12 / c4-11
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
const P = 'eeeeeeee-0000-0000-0000-000000000001', N = 'eeeeeeee-0000-0000-0000-000000000003';
await db.exec(`set session_replication_role = replica`);
for (const [u, e] of [[P, 'saveguardone@gmail.com'], [N, 'saveguardnew@gmail.com']]) await db.exec(`
  insert into auth.users(id, email) values ('${u}', '${e}'); insert into public.fco_wallets(user_id) values ('${u}') on conflict (user_id) do nothing;`);
await db.exec(`set session_replication_role = origin`);
for (const u of [P, N]) await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [u]);
await db.exec(`update public.fco_inventory set enforced = true where id = 1`);
const base = (o = {}) => ({ version: 1, balance: 0, cards: [], history: [], unopened: {}, daily: '', opened: 0, upgrades: 0, sound: true, reduced: false, ...o });
const saved = async u => (await db.query(`select revision::int as revision, data from public.fco_game_saves where user_id = $1`, [u])).rows[0];
const commit = async (u, data) => { await db.query(`select set_config('test.uid', $1, false)`, [u]); const rev = (await saved(u))?.revision ?? 0;
  try { return (await db.query(`select public.fco_commit_save($1::jsonb, $2, true) as r`, [JSON.stringify(data), rev])).rows[0].r; } catch (e) { return { e: e.message }; } };
const flag = async u => (await db.query(`select hits, detail from public.fco_cheat_flags where user_id = $1 and kind = 'save_probe'`, [u])).rows[0];
const PROBE = { test_probe: 1 };

let r = await commit(P, base());
ok(r.revision === 1, `lưu lần đầu ${r.e ?? ''}`);
const card = { uid: 'the-1', playerId: 100, level: 5, received: 1 };
await db.query(`update public.fco_game_saves set data = data || $1::jsonb where user_id = $2`, [JSON.stringify({ cards: [card], balance: 183268566216, unopened: { eternal: 3 } }), P]);
const mine = o => base({ cards: [card], balance: 183268566216, unopened: { eternal: 3 }, ...o });
await commit(P, mine({ sound: PROBE }));
ok((await saved(P)).data.sound?.test_probe === 1, 'TÁI HIỆN LỖI: trước migration máy chủ nhận sound = {"test_probe": 1}');

const text = readFileSync(`${dir}/${MIG}`, 'utf8').replace(/\r\n/g, '\n');
for (const lan of [1, 2]) { let e = ''; try { const out = await db.exec(text); const last = out.at(-1).rows[0]; ok(last['đã gắn trigger'] && last['đã chặn'], `migration chạy lần ${lan}, hai cột kết quả đều true`); } catch (x) { e = x.message; ok(false, `migration lần ${lan}: ${e}`); await db.exec('rollback'); } }

await db.query(`update public.fco_game_saves set updated_at = now(), data = data where user_id = $1`, [P]);
ok((await saved(P)).data.sound === false && !(await flag(P)), 'bản lưu hỏng từ trước tự lành ở lần ghi kế tiếp, không ghi sổ lần nữa');
r = await commit(P, mine({ sound: true, light: true }));
ok(r.data?.sound === true && r.data.light === true && !(await flag(P)), 'cài đặt đúng vẫn lưu bình thường, không ghi sổ');
r = await commit(P, mine({ sound: PROBE, reduced: 'x', light: 5, quick: null, daily: 7 }));
ok(r.data?.sound === true && r.data.reduced === false && r.data.light === true && !('quick' in r.data) && r.data.daily === '', 'mục sai kiểu: giữ giá trị cũ, không có thì bỏ');
let f = await flag(P);
ok(f?.hits === 1 && f.detail.fields.sound === '{"test_probe": 1}' && f.detail.fields.quick === 'null', `ghi sổ save_probe ${JSON.stringify(f)}`);
const s = (await saved(P)).data;
ok(s.balance === 183268566216 && s.cards.length === 1 && s.unopened.eternal === 3, 'thẻ, BP, gói giữ nguyên');
const line = (o = {}) => ({ id: 'dong-1', time: 5, type: 'gift', title: 't', detail: 'd', ...o });
r = await commit(P, mine({ light: true, history: [line(), line({ id: 'dong-2', type: 'la' }), line({ id: 'dong-3', detail: null }), null] }));
ok(r.data?.history.length === 1 && r.data.history[0].id === 'dong-1' && (await flag(P)).hits === 1, 'dòng lịch sử hỏng bị bỏ, dòng đúng còn, không ghi sổ');
r = await commit(P, mine({ light: true, history: 'x' }));
ok(Array.isArray(r.data?.history) && r.data.history.length === 1, 'history không phải danh sách: giữ bản cũ');
r = await commit(N, { version: '1', cards: [], sound: PROBE, history: 'x' });
const n = (await saved(N))?.data;
ok(n?.version === 1 && n.sound === false && n.reduced === false && n.daily === '' && Array.isArray(n.history) && Object.keys((await flag(N)).detail.fields).join() === 'sound', `tài khoản mới: điền mặc định, chỉ ghi sổ mục cố ý sai ${r.e ?? ''}`);
await db.exec(`alter table public.fco_cheat_flags rename to tam`);
r = await commit(P, mine({ sound: 9 }));
ok(r.data?.sound === true, `ghi sổ lỗi vẫn lưu được ${r.e ?? ''}`);
await db.exec(`alter table public.tam rename to fco_cheat_flags`);
const acl = (await db.query(`select has_function_privilege('authenticated', 'public.fco_save_settings_clean(jsonb,jsonb)', 'execute') a, has_function_privilege('anon', 'public.fco_game_saves_settings_clean()', 'execute') b`)).rows[0];
ok(!acl.a && !acl.b, 'người chơi không gọi được các hàm mới');
console.log(fails ? `${fails} LỖI` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
