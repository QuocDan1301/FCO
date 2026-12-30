// Chặng Tổng kết Top Đặc Huấn thay gói MY bằng gói BLUE LOCK, giữ IP + TSUBASA — 202612300013_fco_topup_race_final_bl_keep.sql (thay 202612280001) trên PGlite, áp mọi migration theo thứ tự.
// Chạy: node fco-topup-race-final-bl.pglite.mjs <thư mục dự án>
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
  // Bỏ bước chặn 'chưa đồng bộ gói ctp-*' (máy thử không có dữ liệu kho thẻ).
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  if (f.startsWith('202612060004')) text = text.replace(/\) < 76 then/, ') < 0 then'); // máy thử không có gói tdhm-* (bước chặn thử riêng ở dưới)
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0];
const OLD = '202612280001_fco_topup_race_final_bl.sql', MIG = '202612300013_fco_topup_race_final_bl_keep.sql', text = readFileSync(`${dir}/${MIG}`, 'utf8');
const N = [5, 7, 10, 12, 15, 17, 20, 22, 25, 27], ids = N.map(n => `tdhm-bl-c${n}-8`);
const keep = [...new Set([...text.matchAll(/tdhm-(?:ip|tsu)-c\d+-\d+/g)].map(m => m[0]))];
const table = async () => (await db.query(`select stage, rank_from, rank_to, rewards from public.fco_topup_stage_rewards order by stage, rank_from`)).rows;
const old = await table();
ok(errs.some(e => e.startsWith(MIG) && e.includes('Máy chủ chưa có gói') && e.includes(ids[0])) && old.length === 30 && old[20].rewards.length === 3, 'chưa Đồng bộ gói: báo tên gói thiếu, quà cũ giữ nguyên');
const col = (await db.query(`select column_name c, data_type t from information_schema.columns where table_name = 'fco_cat_packs' and is_nullable = 'NO' and column_default is null order by ordinal_position`)).rows;
const val = (t, id) => ['text'].includes(t) ? `'${id}'` : t === 'boolean' ? 'true' : t === 'ARRAY' ? `'{}'` : t === 'jsonb' ? `'[]'` : '1';
const addPack = id => db.exec(`insert into public.fco_cat_packs(${col.map(x => x.c).join(',')}) values (${col.map(x => val(x.t, id)).join(',')})`);
for (const id of [...keep, ...ids.slice(0, 9)]) await addPack(id);
let e1 = ''; try { await db.exec(text); } catch (e) { e1 = e.message; await db.exec('rollback'); }
ok(e1.includes('chưa có gói: tdhm-bl-c27-8.') && JSON.stringify(await table()) === JSON.stringify(old), 'thiếu 1 gói: báo đúng gói đó, không đổi gì');
await addPack(ids[9]);
await db.exec(readFileSync(`${dir}/${OLD}`, 'utf8')); // đã lỡ chạy file cũ (mất IP + TSUBASA) thì file mới đưa về đủ 3 gói
ok((await table()).slice(20).every(r => r.rewards.length === 1), 'giả lập đã chạy file cũ: mỗi hạng còn 1 gói');
const want = old.slice(20).map((r, i) => [{ pack: ids[i], count: 1 }, ...r.rewards.slice(1)]);
let e2 = '', last; try { last = (await db.exec(text)).at(-1).rows; await db.exec(text); } catch (e) { e2 = e.message; }
const now = await table();
ok(!e2 && JSON.stringify(now.filter(r => r.stage < 3)) === JSON.stringify(old.filter(r => r.stage < 3)), 'chạy hai lần được, chặng 1 và 2 giữ nguyên ' + e2);
ok(JSON.stringify(now.filter(r => r.stage === 3).map(r => [r.rank_from, r.rank_to, r.rewards])) === JSON.stringify(want.map((w, i) => [i + 1, i + 1, w])), 'chặng 3: Top 1–10 = gói BL + đúng gói IP, TSUBASA cũ');
ok(last?.length === 10 && last.every(r => r['Tháng 12'] === 'chưa trao'), 'bảng kết quả 10 dòng, báo chưa trao');
// Trao thử: lùi tháng đầu về 11/2026 (mọi chặng tháng 11 đã hết). Tổng kết tính điểm cả tháng.
await db.query(`create or replace function public.fco_topup_stage_first() returns timestamp language sql immutable set search_path = '' as $$ select timestamp '2026-11-01 00:00' $$`);
const uid = i => `00000000-0000-0000-0000-0000000000${(i + 16).toString(16)}`;
for (let i = 1; i <= 11; i++) { await db.query(`insert into auth.users(id, email) values ($1, $2)`, [uid(i), `tdhmbl${i}x@gmail.com`]); await db.query(`select public.fco_wallet_lock($1)`, [uid(i)]);
  await db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail, created_at) values ($1, $2, 0, 'admin', '{}', '2026-11-25 10:00+07')`, [uid(i), 100000 - i * 1000]); }
await db.query(`select public.fco_topup_stage_settle()`);
const g = (await db.query(`select user_id, rewards, note from public.fco_admin_gifts where note like '%11/2026 · chặng Tổng kết%'`)).rows;
ok(g.length === 10 && ids.every((id, i) => { const x = g.find(r => r.user_id === uid(i + 1)); return x?.rewards.length === 3 && x.rewards[0].pack === id && JSON.stringify(x.rewards.map(w => w.pack)) === JSON.stringify(want[i].map(w => w.pack)) && x.note.endsWith(`Hạng ${i + 1}`); }), 'trao thử: hạng 1–10 nhận đủ 3 gói, hạng 11 không có');
await db.exec(text);
ok(Number(await one(`select public.fco_topup_stage_settle()`)) === 0, 'chạy lại sau khi trao: không trao lặp');
const probe = readFileSync(`${root}/supabase/queries/kiem-tra-thieu-migration.sql`, 'utf8').split('\n').filter(l => l.includes(MIG));
ok(probe.length === 1 && (await db.query([...probe[0].matchAll(/\$q\$([\s\S]*?)\$q\$/g)][2][1])).rows[0].c === true, 'file kiểm tra thiếu migration nhận ra');
console.log(fails ? `CÓ ${fails} LỖI` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
