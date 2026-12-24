// GLXH: thua bị trừ thêm 5 điểm (202612010004_fco_ranked_loss_extra5.sql). Chạy cả khi CHƯA chạy 202611300006 (tham số thứ hai: skip006).
// Chạy: node ranked-loss-extra5.mjs <thư mục dự án> [skip006]  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
const skip006 = process.argv[3] === 'skip006';
// Kiểm tra bản vá trên đúng phiên bản hàm, rồi nâng lên bản hai bảng để kiểm tra lại điểm.
const target = '202612010004_fco_ranked_loss_extra5.sql';
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
async function migrate(f) {
  if (skip006 && f.startsWith('202611300006')) return;
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
for (const f of files) if (f <= target) await migrate(f);
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
console.log(skip006 ? '== CHƯA chạy 202611300006 ==' : '== Đủ mọi migration ==');
ok(!errs.some(e => e.startsWith('202612010004')), 'Migration 202612010004 chạy được ' + errs.filter(e => e.startsWith('202612010004')).join(' | '));
try { await db.exec(readFileSync(`${dir}/202612010004_fco_ranked_loss_extra5.sql`, 'utf8')); ok(true, 'Chạy lại lần 2 không lỗi'); } catch (e) { ok(false, 'Chạy lại: ' + e.message); try { await db.exec('rollback'); } catch {} }
const def = (await db.query(`select pg_get_functiondef('public.fco_ranked_settle(uuid, integer, integer, text, integer, jsonb, integer, text)'::regprocedure) d`)).rows[0].d;
ok(def.split('delta := delta - 5').length === 2, 'Câu trừ thêm 5 chỉ có một lần (chạy lại không trừ hai lần)');
ok(def.includes('else delta := greatest(-5, least(5, round(16 * (result - expected))::integer))'), 'Giữ cách tính hoà (202611250011)');
const U = '99999999-0000-0000-0000-000000000001';
await db.query(`insert into auth.users(id, email) values ($1, 'glxhthua5@gmail.com')`, [U]);
const settle = async (mine, opp, gf, ga) => {
  await db.query(`insert into public.fco_ranked(user_id, points) values ($1, $2) on conflict (user_id) do update set points = $2`, [U, mine]);
  const r = (await db.query(`select public.fco_ranked_settle($1, $2, $3, 'Thử', $4, null, null, null) r`, [U, gf, ga, opp])).rows[0].r;
  return [r.delta, r.points];
};
// [tên, điểm mình, điểm đối thủ, bàn mình, bàn đối thủ, mong (đủ migration), mong (chưa chạy 0006)]
const cases = [['thua, cùng điểm', 1000, 1000, 0, 1, -13, -21], ['thua đội hơn 200 điểm', 1000, 1200, 0, 2, -9, -13], ['thua đội kém 200 điểm', 1200, 1000, 1, 3, -17, -29], ['thua đội kém 800 điểm (nặng nhất)', 1800, 1000, 0, 1, -21, -37],
  ['thua đội hơn 800 điểm (nhẹ nhất)', 1000, 1800, 0, 1, -8, -10], ['thắng, cùng điểm', 1000, 1000, 2, 1, 16, 16], ['thắng đội kém 800 điểm (ít nhất +5)', 1800, 1000, 1, 0, 5, 5], ['hoà, cùng điểm', 1000, 1000, 1, 1, 0, 0], ['hoà đội hơn 200 điểm', 1000, 1200, 2, 2, 4, 4],
  ['hoà đội kém 200 điểm', 1200, 1000, 0, 0, -4, -4]];
for (const [name, mine, opp, gf, ga, full, old] of cases) { const want = skip006 ? old : full, [got] = await settle(mine, opp, gf, ga); ok(got === want, `${name}: ${got > 0 ? '+' : ''}${got} (mong ${want > 0 ? '+' : ''}${want})`); }
const [d0, p0] = await settle(4, 4, 0, 1);
ok(p0 === 0 && d0 === -4, `Còn 4 điểm mà thua: về 0, ghi −4 (không âm) → ${d0}, còn ${p0}`);
const hist = (await db.query(`select delta, points from public.fco_ranked_matches where user_id = $1 order by id desc limit 1`, [U])).rows[0];
ok(hist.delta === -4 && hist.points === 0, 'Lịch sử trận ghi đúng số điểm thật bị trừ');
if (!skip006) {
  for (const f of files) if (f > target) await migrate(f);
  ok(!errs.some(e => e.startsWith('202612240003')), 'Cập nhật hai bảng GLXH');
  for (const board of ['ranked', 'weekly']) {
    for (const [name, mine, opp, gf, ga, want] of cases) {
      await db.query(`insert into public.fco_ranked(user_id,board,points) values ($1,$2,$3)
        on conflict (user_id,board) do update set points = excluded.points`, [U, board, mine]);
      const result = await db.query(`select public.fco_ranked_settle_for($1,$2,$3,$4,'Thử',$5,null,null,null) r`, [board, U, gf, ga, opp]);
      ok(result.rows[0].r.delta === want, `${board} · ${name} → ${want}`);
    }
  }
}
console.log(fails ? `CÓ ${fails} LỖI` : 'ALL PASS');
process.exit(fails ? 1 : 0);
