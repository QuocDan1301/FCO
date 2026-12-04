// Supabase chặn DELETE / UPDATE không có WHERE trong các phiên gọi qua API (pg_safeupdate), kể cả trong hàm security definer.
// Áp mọi migration rồi soát thân MỌI hàm public đang chạy: không còn câu DELETE / UPDATE nào thiếu WHERE; và Tuyển chọn (fco_ctp_draft) chạy được.
// Chạy: node safeupdate-scan.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  // Đường chuyền siêu sao (2026-12-04): máy thử không có gói dcss* / thẻ NARUTO, TSUBASA, G. Bale ML, EL — bỏ các bước chặn dữ liệu để hàm DCSS được nạp và soát
  // (trước đây các migration này lỗi ngay bước chặn nên fco_dcss_draft lọt soát → "DELETE requires a WHERE clause" khi Tuyển chọn, sửa ở 202612040018).
  text = text.replace(/\r\n/g, '\n');
  if (f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then');
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then');
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then');
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then'); // máy thử không có gói dcsst-tkl-c5-13
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then"); // máy thử không có gói dcsst-ty26-all-12 / c4-11
  if (process.env.SKIP && f.startsWith(process.env.SKIP)) continue; // thử: bỏ một migration để xem bài soát có bắt được lỗi không
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 140)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
ok(!errs.some(e => e.startsWith('202611300005')), 'Migration 202611300005 chạy được ' + errs.filter(e => e.startsWith('202611300005')).join(' | '));
ok(!errs.some(e => e.startsWith('20261204')), 'Migration Đường chuyền siêu sao (20261204*) nạp được để soát ' + errs.filter(e => e.startsWith('20261204')).join(' | '));
// Chạy lại lần 2 vẫn được.
try { await db.exec(readFileSync(`${dir}/202611300005_fco_safe_delete_fix.sql`, 'utf8')); ok(true, 'Chạy lại 202611300005 lần 2 không lỗi'); } catch (e) { ok(false, 'Chạy lại: ' + e.message); try { await db.exec('rollback'); } catch {} }

// 1) Soát mọi hàm public: tách thân hàm theo dấu ; (bỏ chú thích và chuỗi), câu bắt đầu bằng delete / update mà không có where = lỗi trên Supabase.
const fns = (await db.query(`select p.oid::regprocedure::text as name, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f'`)).rows;
const bad = [];
for (const f of fns) {
  const src = f.prosrc.replace(/--[^\n]*/g, ' ').replace(/'(?:[^']|'')*'/g, "''");
  for (const raw of src.split(';')) {
    // Câu lệnh thật sự: bỏ phần điều khiển plpgsql đứng trước (begin / then / else / loop / declare …).
    const st = raw.replace(/\s+/g, ' ').trim().toLowerCase();
    const m = st.match(/(?:^|\b(?:begin|then|else|loop)\s+)((?:delete\s+from|update)\s+(?:only\s+)?[\w.]+\b.*)$/);
    if (!m) continue;
    const q = m[1];
    if (/^update\s+[\w.]+\s+set\b/.test(q) || /^delete\s+from\b/.test(q)) { if (!/\bwhere\b/.test(q)) bad.push(`${f.name}: ${q.slice(0, 90)}`); }
  }
}
ok(bad.length === 0, `Không hàm nào còn DELETE / UPDATE thiếu WHERE (soát ${fns.length} hàm)` + (bad.length ? '\n  ' + bad.join('\n  ') : ''));

// 2) Tuyển chọn chạy được sau khi sửa (cùng kịch bản tối thiểu với fco-ctp-draft.pglite.mjs).
const def = (await db.query(`select pg_get_functiondef('public.fco_ctp_draft(integer[])'::regprocedure) d`)).rows[0].d;
const dcssDef = (await db.query(`select coalesce(pg_get_functiondef(to_regprocedure('public.fco_dcss_draft(integer[])')), '') d`)).rows[0].d;
ok(dcssDef.includes('delete from _dcss_draft where true;') && !dcssDef.includes('delete from _dcss_draft;'), 'fco_dcss_draft (Tuyển chọn DCSS): delete có where true (202612040018)');
ok(def.includes('delete from _ctp_draft where true;') && !def.includes('delete from _ctp_draft;'), 'fco_ctp_draft: delete có where true');
const P = 'ffffffff-0000-0000-0000-000000000001';
const pool = (await db.query(`select player_id, level from public.fco_ctp_draft_pool order by player_id limit 10`)).rows;
const prices = Array.from({ length: 13 }, (_, i) => 1000000 + i * 100000);
const ovrs = Array.from({ length: 13 }, (_, i) => 100 + i);
await db.exec(`
  insert into auth.users(id, email) values ('${P}', 'draftfix@gmail.com');
  update public.fco_inventory set version = 'v1', enforced = true,
    rules = '{"marketFee":40,"sellBand":10,"maxLevel":13,"maxBulkSell":99,"flatPrice":0,"priceEpoch":0,"pricePeriodMs":18000000,"priceSwing":0,"membership":{"svip":30,"premium":50}}' where id = 1;
  insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance, grp) values ${pool.map(p => `(${p.player_id}, 'P${p.player_id}', '{${ovrs}}', '{${prices}}', true, 0, 1)`).join(', ')};
  insert into public.fco_game_saves(user_id, revision, data) values ('${P}', 1, '{"version":"1","inv":"1","balance":0,"cards":[],"history":[]}');
  insert into public.fco_wallets(user_id) values ('${P}') on conflict (user_id) do nothing;
  update public.fco_wallets set ctp_badges = 2 where user_id = '${P}';
  update public.fco_ctp_state set open = true where id = 1;
`);
await db.query(`select set_config('test.uid', $1, false)`, [P]);
let r; try { r = (await db.query(`select public.fco_ctp_draft($1::integer[]) r`, [`{${pool.map(p => p.player_id).join(',')}}`])).rows[0].r; } catch (e) { r = { e: e.message }; }
ok(!r.e && pool.some(p => p.player_id === r.playerId) && r.save?.data?.cards?.length === 1, `Tuyển chọn lượt 1 (10 cầu thủ): nhận ${r.playerId ?? ''} +${r.level ?? ''} vào kho ${r.e ?? ''}`);
try { r = (await db.query(`select public.fco_ctp_draft($1::integer[]) r`, [`{${pool.slice(0, 9).map(p => p.player_id).join(',')}}`])).rows[0].r; } catch (e) { r = { e: e.message }; }
ok(!r.e && r.save?.data?.cards?.length === 2, `Tuyển chọn lượt 2 trong cùng phiên (9 cầu thủ, bảng tạm dùng lại): ${r.e ?? 'được'}`);
console.log(fails ? `CÓ ${fails} LỖI` : 'ALL PASS');
process.exit(fails ? 1 : 0);
