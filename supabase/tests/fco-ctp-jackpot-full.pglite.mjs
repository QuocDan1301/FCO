// Cờ tỷ phú · Jackpot / Mini nhận đủ (202612020004_fco_ctp_jackpot_full.sql): node fco-ctp-jackpot-full.pglite.mjs <thư mục dự án> [old]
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
const OLD = process.argv[3] === 'old'; // 'old': bỏ migration vá để thấy lỗi cũ
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && !(OLD && f.startsWith('202612020004'))).sort()) {
  // Bỏ bước chặn 'chưa đồng bộ gói ctp-*' (máy thử không có dữ liệu kho thẻ).
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
console.log('migration lỗi (bỏ qua):', errs.join(' | ') || 'không');
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(OLD || !errs.some(e => e.startsWith('202612020004')), 'Migration 202612020004 chạy được ' + errs.filter(e => e.startsWith('202612020004')).join(' | '));
// Ô 7 / 21 lần nào cũng trúng (để có nhiều lần trúng mà xét số tiền); giữ nguyên các luật khác.
await db.exec(`alter function public.fco_ctp_rules() rename to fco_ctp_rules_orig;
  create function public.fco_ctp_rules() returns jsonb language sql stable set search_path = '' as $$ select public.fco_ctp_rules_orig() || '{"ultimateChance": 1, "miniChance": 1}'::jsonb $$;`);
const P = '00000000-0000-0000-0000-0000000000c1';
await db.query(`insert into auth.users(id, email) values ($1, 'ctpjackpotfull@gmail.com')`, [P]);
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (sql, params = []) => { await as(P); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
await call(`public.fco_wallet_lock(auth.uid())`);
await db.query(`update public.fco_wallets set fc = 100000000 where user_id = $1`, [P]);
await db.query(`update public.fco_ctp_state set open = true where id = 1`);
const reset = () => db.query(`update public.fco_wallets set ctp_jp_at = null, ctp_jp_prev = null, ctp_mini_at = null, ctp_mini_prev = null, ctp_card_chance = 5 where user_id = $1`, [P]);
const fcWon = async () => Number((await db.query(`select coalesce(sum(delta), 0)::bigint n from public.fco_fc_ledger where user_id = $1 and reason = 'ctp_win'`, [P])).rows[0].n);

// 1) Quỹ lâu chưa chạy nhịp bot (5 phút): trước đây máy chủ quyết trúng theo quỹ cũ rồi mới cho bot chạy → bot ăn quỹ, người chơi nhận ~2.000.
let wins = [], short = [], ledgerOk = true, potOk = true;
for (let k = 0; k < 120; k++) {
  await reset();
  await db.query(`update public.fco_jackpot set pot = 12900, at = now() - interval '5 minutes', speed = 0 where id = 1`);
  const before = await fcWon();
  const res = await call(`public.fco_ctp_play(10, 'fc')`), out = res.r;
  if (!out) { ok(false, 'chơi được: ' + res.e); break; }
  const got = out.plays.filter(p => p.reward?.jackpot).map(p => p.reward);
  wins.push(...got);
  short.push(...got.filter(r => r.jackpot === 'special' ? r.fc < 10000 : r.fc < 1000));
  if ((await fcWon()) - before !== out.plays.reduce((s, p) => s + (p.reward?.fc ?? 0), 0)) ledgerOk = false;
  if (Number((await db.query(`select pot from public.fco_jackpot where id = 1`)).rows[0].pot) !== out.jackpot.pot) potOk = false;
}
const sp = wins.filter(r => r.jackpot === 'special'), mi = wins.filter(r => r.jackpot === 'mini');
ok(sp.length > 5 && mi.length > 5, `có trúng để xét: ${sp.length} Ultimate, ${mi.length} Mini`);
ok(short.length === 0, `không lần trúng nào nhận thiếu (Ultimate ≥ 10.000, Mini ≥ 1.000) — thiếu ${short.length}: ${short.slice(0, 6).map(r => r.jackpot + ' ' + r.fc).join(', ')}`);
ok(ledgerOk, 'FC cộng vào ví = tổng FC trúng hiện trên kết quả');
ok(potOk, 'quỹ trả về = quỹ trong bảng');

// 2) Thẻ Cơ Hội: số FC thấy ở bộ A / B = số nhận, dù quỹ đổi trong lúc chờ chọn.
let checked = 0, pendOk = true;
for (let k = 0; k < 60 && checked < 8; k++) {
  await reset();
  await db.query(`update public.fco_jackpot set pot = 18000, at = now(), speed = 0 where id = 1`);
  const pend = (await call(`public.fco_ctp_play(10, 'fc', true, null)`)).r?.pending;
  if (!pend) { ok(false, 'Thẻ Cơ Hội chơi được'); break; }
  const choice = pend.outcomes.findIndex(o => o.plays.some(p => p.reward?.jackpot));
  await db.query(`update public.fco_jackpot set pot = 2500 where id = 1`); // bot vừa ăn quỹ trong lúc chờ
  const shown = choice < 0 ? [] : pend.outcomes[choice].plays.filter(p => p.reward?.jackpot).map(p => p.reward.fc);
  const out = (await call(`public.fco_ctp_pick($1)`, [Math.max(0, choice)])).r;
  if (choice < 0) continue;
  checked++;
  const got = out.plays.filter(p => p.reward?.jackpot).map(p => p.reward.fc);
  if (JSON.stringify(got) !== JSON.stringify(shown)) { pendOk = false; console.log('  thấy', shown, 'nhận', got); }
  if (Number(out.jackpot.pot) < 2000) pendOk = false;
}
ok(checked >= 3 && pendOk, `Thẻ Cơ Hội nhận đúng số đã thấy (${checked} lần có trúng)`);
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);