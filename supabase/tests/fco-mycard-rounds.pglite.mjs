// Sự kiện Tạo thẻ: nạp vượt 40.000 FC sang vòng mới (202612310002_fco_mycard_rounds.sql): node fco-mycard-rounds.pglite.mjs <thư mục dự án>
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
const strip = text => text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
const MIG = '202612310002_fco_mycard_rounds.sql';
const files = readdirSync(dir).filter(f => f.endsWith('.sql') && f < MIG).sort();   // file vòng nạp chạy sau, khi đã có dữ liệu cũ
for (const f of files) {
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
const ADMIN = 'eeeeeeee-0000-0000-0000-0000000000a1', P = 'eeeeeeee-0000-0000-0000-000000000001', Q = 'eeeeeeee-0000-0000-0000-000000000002', L = 'eeeeeeee-0000-0000-0000-000000000003';
for (const [u, e] of [[P, 'mycardplayeronetest@gmail.com'], [Q, 'mycardplayertwotest@gmail.com'], [L, 'mycardthirdusertest@gmail.com'], [ADMIN, 'mycardadminusertest@gmail.com']]) await db.exec(`
  insert into auth.users(id, email) values ('${u}', '${e}');
  insert into public.fco_wallets(user_id) values ('${u}') on conflict (user_id) do nothing;
  insert into public.fco_verified_accounts(user_id) values ('${u}') on conflict do nothing;`);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const topup = (uid, fc) => db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, created_at) values ($1, $2, 0, 'admin', now() - interval '1 minute')`, [uid, fc]);
const webp = n => 'data:image/webp;base64,' + Buffer.concat([Buffer.from('RIFF'), Buffer.from([1, 2, 3, 4]), Buffer.from('WEBP'), Buffer.alloc(n, 7)]).toString('base64');
const jpg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), Buffer.alloc(300, 3)]).toString('base64');
const info = { name: 'Bao Bao', ovr: 130, pos: 'ST', season: 'el', gold: '52', note: 'Cờ Việt Nam', club: 'Madrid', nation: 'Việt Nam' };
const send = (u, kind, i, photo) => call(u, 'public.fco_mycard_submit($1, $2::jsonb, $3)', [kind, JSON.stringify(i), photo]);
const later = () => db.exec(`update public.fco_mycard_requests set sent_at = sent_at - interval '1 minute' where true`);
const bad = async (msg, code, p) => { const x = await p; ok((x.e ?? '').includes(code), `${msg} ${x.e ? '' : '— KHÔNG BỊ CHẶN'}${x.e && !x.e.includes(code) ? x.e : ''}`); };

const me = async u => (await call(u, 'public.fco_mycard_me()')).r;
const use = (u, o = null) => call(ADMIN, `public.fco_admin_mycard_use($1::uuid, 'normal', true, $2, '')`, [u, o]);
const undo = u => call(ADMIN, `public.fco_admin_mycard_use($1::uuid, 'normal', false)`, [u]);
const cool = () => db.exec(`update public.fco_mycard_resets set card_at = card_at - interval '1 minute' where card_at is not null`);
const st = x => x && [x.round, x.fc, x.maxOvr];
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg} ${JSON.stringify(a)}`);

// Trước migration: Q đã tạo thẻ (55.000 FC → về 0) theo luật cũ; L đang có 55.000 FC chưa tạo thẻ.
await topup(Q, 55000); await topup(L, 55000);
ok(!(await use(Q, 136)).e, 'luật cũ: Q tạo thẻ');
eq((await me(Q)).fc, 0, 'luật cũ: phần dư mất');
const lost = await db.query(readFileSync(`${root}/supabase/queries/fc-du-moc-tao-the-da-mat.sql`, 'utf8'));
ok(lost.rows.length === 1 && Number(lost.rows[0]['FC dư đã mất']) === 15000, 'truy vấn dò được 15.000 FC dư đã mất');
const mig = readFileSync(`${dir}/${MIG}`, 'utf8');
try { await db.exec(mig); await db.exec(mig); ok(true, 'migration chạy được và chạy lại được'); } catch (e) { ok(false, 'migration: ' + e.message); process.exit(1); }
eq(st(await me(Q)), [2, 0, null], 'Q đã tạo 1 thẻ → vòng 2, 0 FC');
ok(typeof (await me(Q)).resetAt === 'number', 'Q vẫn giữ mốc tính nạp');
eq(st(await me(L)), [2, 55000, 136], 'L vượt mốc trước migration → vòng 2, phần dư còn nguyên');
let r = await undo(Q); eq(st(await me(Q)), [2, 55000, 136], 'trả vé của thẻ tạo trước migration ' + (r.e ?? ''));
await undo(Q); eq(st(await me(Q)), [2, 55000, 136], 'trả vé khi không còn thẻ nào: không đổi gì');

// Vòng: 0 → 40.000 → vượt.
eq(st(await me(P)), [1, 0, null], 'chưa nạp: vòng 1');
await topup(P, 39999); eq(st(await me(P)), [1, 39999, 134], '39.999 FC vẫn vòng 1');
await topup(P, 1); eq(st(await me(P)), [2, 40000, 136], 'đủ 40.000 FC → sang vòng 2');
await topup(P, 55000); eq(st(await me(P)), [3, 95000, 136], '95.000 FC → vòng 3, 2 vé 136 + 15.000 FC');
ok(!(await send(P, 'normal', { ...info, ovr: 136 }, jpg)).e, 'gửi thông tin thẻ 1');
r = await use(P, 136); eq(st(r.r?.players.find(p => p.id === P)), [3, 55000, 136], 'tạo thẻ 1: chỉ trừ 40.000 FC ' + (r.e ?? ''));
ok((await me(P)).usedFc === 40000 && (await me(P)).resetAt === null && (await me(P)).requests[0].status === 'done', 'đã trừ 40.000, thông tin thẻ 1 đóng');
await bad('bấm Đã tạo thẻ hai lần liền', 'FCO_MYCARD_TOO_FAST', use(P, 136));
await cool();
r = await send(P, 'normal', { ...info, name: 'The Hai', ovr: 136 }, jpg); ok(!r.e && r.r.requests[0].status === 'pending', 'gửi tiếp thông tin thẻ 2 ' + (r.e ?? ''));
await use(P, 136); eq(st(await me(P)), [3, 15000, 130], 'tạo thẻ 2: còn vé 130 của vòng 3');
await undo(P); eq(st(await me(P)), [3, 55000, 136], 'trả vé thẻ 2: về 55.000 FC'); ok((await me(P)).requests[0].name === 'The Hai' && (await me(P)).requests[0].status === 'pending', 'mở lại thông tin thẻ 2');
await undo(P); eq(st(await me(P)), [3, 55000, 136], 'trả vé lần nữa: không đổi');
await use(P, 136); await cool();
await bad('vé 130 không tạo được thẻ 132', 'FCO_MYCARD_OVR', use(P, 132));
await use(P, 130); eq(st(await me(P)), [4, 0, null], 'dùng vé chưa đủ vòng: về 0, sang vòng 4');
await undo(P); eq(st(await me(P)), [3, 15000, 130], 'trả vé chưa đủ vòng: về 15.000 FC, vẫn nhớ đã trừ 80.000');
await use(P, 130); await cool();
await bad('hết vé', 'FCO_MYCARD_NO_TICKET', use(P));
await db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, created_at) values ($1, 45000, 0, 'admin', now() + interval '1 second')`, [P]);
eq(st(await me(P)), [5, 45000, 136], 'nạp tiếp 45.000 FC → xong vòng 4, sang vòng 5');
// Thu hồi FC sau khi đã tạo thẻ: không âm, nạp bù mới có vé lại.
await use(L, 136); await topup(L, -30000); eq(st(await me(L)), [2, 0, null], 'thu hồi FC sau khi tạo thẻ: không âm');
await topup(L, 25000); eq(st(await me(L)), [2, 10000, 130], 'nạp bù 25.000 FC: trừ phần nợ 15.000');
// Đợt mới: bắt đầu lại từ vòng 1, FC đã trừ của đợt cũ không trừ sang đợt mới.
await db.exec(`update public.fco_mycard_event set starts_at = now() + interval '1 hour' where id = 1`);
await db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, created_at) values ($1, 50000, 0, 'admin', now() + interval '2 hours')`, [L]);
eq(st(await me(L)), [2, 50000, 136], 'đợt mới: 50.000 FC tính đủ'); ok((await me(L)).cards === 0, 'đợt mới: đếm vòng lại từ đầu');
ok(!!(await use(P, 130)).e && (await call(P, `public.fco_admin_mycard_use($1::uuid, 'normal', true, 130, '')`, [P])).e, 'người chơi không tự đánh dấu vé');
// Truy vấn tra mốc của admin chạy được với luật mới.
await db.exec(`update public.fco_mycard_event set starts_at = '2026-12-10 00:00:00+07' where id = 1`);
const look = await db.query(readFileSync(`${root}/supabase/queries/kiem-tra-moc-tao-the.sql`, 'utf8').replace("'EMAIL_NGUOI_CHOI'", "'mycardplayeronetest@gmail.com'"));
ok(/1 vé OVR 136 \+ vòng mới 5000 FC/.test(look.rows[0]['ghi chú']) && !/LỆCH/.test(look.rows[0]['ghi chú']), 'kiem-tra-moc-tao-the.sql: ' + look.rows[0]['ghi chú']);
console.log(fails ? `CÓ ${fails} LỖI` : 'TẤT CẢ ĐẠT');
process.exit(fails ? 1 : 0);
