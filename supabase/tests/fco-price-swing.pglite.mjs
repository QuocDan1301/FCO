// Giá dao động theo priceSwing / priceSwingMin của game (202611300003_fco_price_swing_1_3.sql; từ 2026-12-02 là 0–1%): máy chủ tính đúng từng số như priceAt của game.
// Chuẩn bị: npx tsx scripts/price-swing-fixture.ts <fixture.json>
// Chạy:     node fco-price-swing.pglite.mjs <thư mục dự án> <fixture.json>   (đặt cạnh node_modules có PGlite)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const [root, fixturePath] = process.argv.slice(2);
const { rules, periods, rows, sample } = JSON.parse(readFileSync(fixturePath, 'utf8'));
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
const target = '202611300003_fco_price_swing_1_3.sql';
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  if (f === target) { await db.exec(text); continue; }
  try { await db.exec(text); } catch { try { await db.exec('rollback'); } catch {} }
}
await db.exec(readFileSync(`${dir}/${target}`, 'utf8')); // chạy lại được
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, params = []) => { const r = await db.query(sql, params); return r.rows[0] ? Object.values(r.rows[0])[0] : undefined; };

// 1. Hàm lõi: đúng từng số với game, mọi thẻ dao động × 5 kỳ.
let bad = [];
for (let i = 0; i < rows.length && bad.length === 0; i += 20000) {
  bad = await one(`select coalesce(jsonb_agg(x), '[]') from (select r from jsonb_array_elements($1::jsonb) r
    where (case when $3 <= 0 then public.fco_inv_swung((r->>3)::bigint, public.fco_inv_swing((r->>0)::bigint, (r->>1)::bigint, (r->>2)::bigint), $2)
      else public.fco_inv_swung_min((r->>3)::bigint, public.fco_inv_spread(public.fco_inv_swing((r->>0)::bigint, (r->>1)::bigint, (r->>2)::bigint), $2, $3), $2, $3) end) <> (r->>4)::bigint limit 5) x`,
    [JSON.stringify(rows.slice(i, i + 20000)), rules.priceSwing, rules.priceSwingMin]);
}
ok(bad.length === 0, `giá máy chủ = giá game (${rows.length} giá) ${bad.length ? JSON.stringify(bad) : ''}`);
let lo = Infinity, hi = 0, up = 0, down = 0;
for (const r of rows) { const d = Math.abs(r[4] / r[3] - 1) * 100; lo = Math.min(lo, d); hi = Math.max(hi, d); if (r[4] > r[3]) up++; else if (r[4] < r[3]) down++; }
ok(lo >= rules.priceSwingMin - 1e-9 && hi <= rules.priceSwing + 1e-9, `mọi giá lệch ${rules.priceSwingMin}–${rules.priceSwing}% (nhỏ nhất ${lo.toFixed(3)}%, lớn nhất ${hi.toFixed(3)}%)`);
ok(up / (up + down) > .45 && up / (up + down) < .55, `tăng / giảm gần đều (${up} tăng / ${down} giảm / ${rows.length - up - down} đứng giá)`);

// 2. fco_inv_price đầy đủ: trước đồng bộ (priceSwing 0) = giá chuẩn; sau đồng bộ = priceAt của game.
for (const p of sample) await db.query(`insert into public.fco_cat_players (id, name, ovrs, prices, fixed, insurance) values ($1, $2, $3, $4, $5, 0) on conflict (id) do nothing`,
  [p.id, p.name, p.prices.map(() => 100), p.prices, p.fixed]);
const at = period => new Date(rules.priceEpoch + period * rules.pricePeriodMs + 1000).toISOString();
const { priceSwingMin, ...before } = rules;
await db.query(`insert into public.fco_inventory (id, rules) values (1, $1) on conflict (id) do update set rules = excluded.rules`, [JSON.stringify({ ...before, priceSwing: 0 })]);
let off = 0;
for (const p of sample.slice(0, 20)) for (let l = 1; l <= p.prices.length; l++) if (Number(await one(`select public.fco_inv_price($1, $2, $3::timestamptz)`, [p.id, l, at(7)])) !== p.prices[l - 1]) off++;
ok(off === 0, 'chưa đồng bộ (priceSwing 0): giá = giá chuẩn');
await db.query(`update public.fco_inventory set rules = $1 where id = 1`, [JSON.stringify(rules)]);
const wrong = [];
for (const p of sample) for (const [k, period] of periods.entries()) for (let l = 1; l <= p.prices.length; l++) {
  const got = Number(await one(`select public.fco_inv_price($1, $2, $3::timestamptz)`, [p.id, l, at(period)]));
  if (got !== p.expect[k][l - 1]) wrong.push([p.id, l, period, got, p.expect[k][l - 1]]);
}
ok(wrong.length === 0, `fco_inv_price = priceAt (${sample.length} thẻ × ${periods.length} kỳ) ${wrong.slice(0, 5).map(x => x.join('/')).join(' ')}`);

// 3. Người chơi không gọi thẳng được hàm giá.
const opened = await one(`select has_function_privilege('authenticated', 'public.fco_inv_swung_min(bigint, double precision, integer, double precision)', 'execute')
  or has_function_privilege('authenticated', 'public.fco_inv_spread(double precision, integer, double precision)', 'execute')
  or has_function_privilege('anon', 'public.fco_inv_price(integer, integer, timestamptz)', 'execute')`);
ok(opened === false, 'hàm giá không mở cho anon / authenticated');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
