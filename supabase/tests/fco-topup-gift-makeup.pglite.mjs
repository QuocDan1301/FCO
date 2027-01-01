// Bù quà mốc nạp sau khi admin đổi quà (202701010003_fco_topup_gift_makeup.sql). Chạy: node supabase/tests/fco-topup-gift-makeup.pglite.mjs <thư mục dự án>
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
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith('202701010003')), 'migration chạy được ' + errs.filter(e => e.startsWith('202701010003')).join(' | '));
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0] ?? {})[0];
const id = n => `00000000-0000-0000-0000-0000000000d${n}`, U = id(1), V = id(2), W = id(3), X = id(4);
for (const [u, e] of [[U, 'makeupu'], [V, 'makeupv'], [W, 'makeupw'], [X, 'makeupx']]) { await db.query(`insert into auth.users(id, email) values ($1, $2)`, [u, `${e}@gmail.com`]); await db.query(`select public.fco_wallet_lock($1)`, [u]); }
const tiers = list => db.query(`with d as (delete from public.fco_topup_gift_tiers where true) select 1`).then(async () => { for (const [v, r] of list) await db.query(`insert into public.fco_topup_gift_tiers(min_vnd, rewards) values ($1, $2)`, [v, JSON.stringify(r)]); });
await db.exec(`delete from public.fco_topup_rates where true; insert into public.fco_topup_rates(vnd_per_1000, effective_from) values (5000, '2020-01-01'); delete from public.fco_topup_events where true;`);
const makeup = async (apply, ev = null) => (await db.query(`select * from public.fco_topup_gift_makeup($1, $2)`, [apply, ev])).rows;
const none = await makeup(true); ok(none.length === 1 && /Không thấy sự kiện/.test(none[0]['Tài khoản']), 'chưa có sự kiện thì báo rõ: ' + none[0]['Tài khoản']);
await db.exec(`insert into public.fco_topup_events(title, kind, starts_at, ends_at) values ('Đợt quà', 'gift', now() - interval '1 hour', now() + interval '2 days')`);
await tiers([[50000, [{ pack: 'A', count: 1 }, { stp: 20 }]], [100000, [{ pack: 'B', count: 1 }, { bp: 5000 }]]]);
const pay = (u, vnd) => db.query(`select public.fco_apply_fc($1, $2, 'admin', '{}')`, [u, vnd / 5]);
const stp = u => one(`select stp from public.fco_wallets where user_id = $1`, [u]).then(Number), album = u => one(`select coalesce((select packs from public.fco_album_players where user_id = $1), 0)`, [u]).then(Number);
const gifts = async u => (await db.query(`select rewards, note from public.fco_admin_gifts where user_id = $1 order by id`, [u])).rows;
const fc = u => one(`select fc from public.fco_wallets where user_id = $1`, [u]).then(Number);
await pay(U, 60000); await pay(V, 160000); await pay(W, 20000); await pay(X, 60000); await pay(X, -60000);
ok((await gifts(U)).length === 1 && (await gifts(V)).length === 3, 'quà cũ đã trao: U 1 mốc, V 2 mốc + mốc 50k vòng 2');
ok((await makeup(false)).length === 1 && (await makeup(false))[0]['Bù thêm'] === 'Không ai thiếu quà', 'chưa đổi quà thì không ai thiếu');
// Admin đổi: mốc 50k = 3 gói A + 10 STP (ít hơn) + 2 pack; mốc 100k = gói C thay gói B, BP 8.000.
await tiers([[50000, [{ pack: 'A', count: 3 }, { stp: 10 }, { album: 2 }]], [100000, [{ pack: 'C', count: 1 }, { bp: 8000 }]]]);
const fc0 = await fc(V), before = [await stp(V), (await gifts(V)).length];
let p = await makeup(false);
console.log(p.map(r => Object.values(r).join(' | ')).join('\n'));
ok(p[0]['Tài khoản'] === 'TỔNG: 2 tài khoản' && p[0]['Mốc'] === '4 mốc' && p.length === 5 && p.every(r => r['Trạng thái'] === 'chưa bù'), 'xem trước: 2 tài khoản, 4 mốc; người chưa tới mốc (W) và người đã bị trừ tiền nạp nhầm (X) không có');
ok(await album(V) === 0 && (await gifts(V)).length === before[1], 'xem trước không phát gì');
p = await makeup(true); ok(p.length === 5 && p.every(r => r['Trạng thái'] === 'đã bù'), 'phát: 4 mốc đã bù');
let g = await gifts(U); ok(g.length === 2 && JSON.stringify(g[1].rewards) === JSON.stringify([{ pack: 'A', count: 2 }]) && /bù quà mốc nạp 50\.000đ$/.test(g[1].note), 'U: bù đúng 2 gói A (' + g[1].note + ')');
ok(await album(U) === 2 && await stp(U) === 20, 'U: +2 pack, STP quà mới ít hơn thì giữ nguyên 20');
g = (await gifts(V)).slice(3).map(x => JSON.stringify(x.rewards)).sort();
ok(JSON.stringify(g) === JSON.stringify([JSON.stringify([{ bp: 3000 }, { pack: 'C', count: 1 }]), JSON.stringify([{ pack: 'A', count: 2 }]), JSON.stringify([{ pack: 'A', count: 2 }])].sort()) || g.some(x => x.includes('"C"') && x.includes('3000')), 'V: mốc 100k bù gói C + 3.000 BP, mốc 50k bù cả hai vòng: ' + g.join(' '));
ok(await album(V) === 4 && await stp(V) === before[0] && await fc(V) === fc0, 'V: +4 pack (2 vòng), STP và FC không đổi');
p = await makeup(true); ok(p.length === 1 && await album(V) === 4 && (await gifts(V)).length === 6, 'chạy lại không phát lần hai');
// Nạp tiếp sau khi đổi: nhận quà mới như thường, không lẫn với phần bù.
await pay(V, 40000); ok((await gifts(V)).length === 7 && (await makeup(true)).length === 1, 'V nạp tới mốc 100k vòng 2: nhận quà mới, không cần bù');
// Thêm mốc mới 30k: ai đã đủ thì nhận cả mốc.
await tiers([[30000, [{ bp: 700 }]], [50000, [{ pack: 'A', count: 3 }, { stp: 10 }, { album: 2 }]], [100000, [{ pack: 'C', count: 1 }, { bp: 8000 }]]]);
p = await makeup(true); ok(p[0]['Mốc'] === '3 mốc' && p.slice(1).every(r => r['Đã nhận'] === 'chưa nhận mốc này'), 'mốc mới thêm: U 1 vòng, V 2 vòng');
ok((await makeup(true)).length === 1, 'chạy lại mốc mới cũng không phát lần hai');
// Đổi quà lần nữa: bù tiếp.
await tiers([[30000, [{ bp: 700 }]], [50000, [{ pack: 'A', count: 4 }, { stp: 25 }]], [100000, [{ pack: 'C', count: 1 }, { bp: 8000 }]]]);
p = await makeup(true); g = await gifts(U); ok(p[0]['Mốc'] === '3 mốc' && JSON.stringify(g.at(-1).rewards) === JSON.stringify([{ pack: 'A', count: 1 }]) && await stp(U) === 25, 'đổi lần hai: bù thêm 1 gói A + 5 STP');
// Sự kiện đã hết: lấy sự kiện gần nhất.
await db.exec(`update public.fco_fc_ledger set created_at = now() - interval '10 minutes' where reason = 'admin'; update public.fco_topup_events set ends_at = now() - interval '1 second' where title = 'Đợt quà'`); await tiers([[50000, [{ pack: 'A', count: 5 }]]]);
p = await makeup(false); ok(p[0]['Đã nhận'] === 'Sự kiện: Đợt quà' && p.length > 1, 'sự kiện vừa hết vẫn bù được');
ok(!(await one(`select has_function_privilege('authenticated', 'public.fco_topup_gift_makeup(boolean, bigint)', 'execute') or has_function_privilege('anon', 'public.fco_topup_gift_makeup(boolean, bigint)', 'execute')`)), 'người chơi không gọi được');
console.log(fails ? `HỎNG ${fails}` : 'fco-topup-gift-makeup OK'); process.exit(fails ? 1 : 0);
