// Trả lại FC tích luỹ vượt mốc đã mất (202612310004_fco_mycard_restore_lost.sql): node fco-mycard-restore.pglite.mjs <thư mục dự án>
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

const R1 = readFileSync(`${dir}/${MIG}`, 'utf8'), R2 = readFileSync(`${dir}/202612310004_fco_mycard_restore_lost.sql`, 'utf8');
const N = 9, id = n => `dddddddd-0000-0000-0000-00000000000${n}`, C = Array.from({ length: N }, (_, i) => id(i + 1));
for (const u of C) await db.exec(`insert into auth.users(id, email) values ('${u}', 'restoretest${u.slice(-1)}@gmail.com');
  insert into public.fco_wallets(user_id) values ('${u}') on conflict (user_id) do nothing; insert into public.fco_verified_accounts(user_id) values ('${u}') on conflict do nothing;`);
// Đẩy mọi mốc của người chơi về trước h giờ để các lần nạp / bấm có thứ tự rõ ràng.
const back = async (u, h) => { for (const [t, cs] of [['fco_fc_ledger', ['created_at']], ['fco_mycard_uses', ['used_at']], ['fco_mycard_requests', ['closed_at', 'sent_at']], ['fco_mycard_resets', (await db.query(`select column_name c from information_schema.columns where table_name = 'fco_mycard_resets' and data_type like 'timestamp%'`)).rows.map(x => x.c)]])
  await db.exec(`update public.${t} set ${cs.map(c => `${c} = ${c} - interval '${h} hours'`).join(', ')} where user_id = '${u}'`); };
const pay = async (u, fc) => { await topup(u, fc); }, press = async (u, o) => { const x = await use(u, o); if (x.e) ok(false, 'bấm Đã tạo thẻ: ' + x.e); await back(u, 1); };
const [a, b, c, d, e, f, g, h, k] = C;
// Luật cũ.
await pay(a, 95000); await press(a, 136);                                   // mất 55.000
await pay(b, 50000); await press(b, 136); await pay(b, 12000);              // mất 10.000, nạp tiếp 12.000
await pay(c, 40000); await press(c, 136);                                   // vừa đủ, không mất
await pay(d, 35000); await press(d, 134); await pay(d, 60000); await press(d, 136);   // chỉ mất 20.000 ở lần 2
await pay(e, 70000); await press(e, 136); await pay(e, 10000); await press(e, 130);   // mất 30.000 ở lần 1, máy chủ không chắc
await pay(f, 55000); await press(f, 136); await undo(f);                    // đã trả vé: không mất
await pay(g, 85000); await press(g, 136); await pay(g, 45000);              // mất 45.000; sau 0002 tạo thêm thẻ
await pay(h, 60000);                                                        // chưa tạo thẻ
await pay(k, 90000); await press(k, 136); await pay(k, 41000); await press(k, 136);   // mất 50.000 (không chắc) + 1.000
let early = ''; try { await db.exec(R2); } catch (x) { early = x.message; await db.exec('rollback'); } ok(early.includes('202612310002'), 'chưa chạy 0002 thì báo chạy trước');
await db.exec(R1);
await press(g, 136); eq((await me(g)).fc, 5000, 'g tạo thêm thẻ theo luật mới');
const fcOf = async () => { const o = []; for (const u of C) o.push((await me(u)).fc); return o; };
eq(await fcOf(), [0, 12000, 0, 0, 0, 55000, 5000, 60000, 0], 'trước khi trả');
const wallet = async () => JSON.stringify((await db.query('select user_id, fc from public.fco_wallets order by 1')).rows), w0 = await wallet();
const run = async () => (await db.exec(R2)).at(-1).rows; let out = await run();
const after = [55000, 22000, 0, 20000, 0, 55000, 50000, 60000, 1000];
eq(await fcOf(), after, 'trả đúng phần vượt');
eq(st(await me(a)), [3, 55000, 136], 'a: tạo 1 thẻ, còn 1 vé 136 + 15.000 FC của vòng 3'); ok(await wallet() === w0, 'không đụng FC trong ví');
const row = (u, v) => out.filter(x => x['việc'] === v && x.Gmail === `restoretest${u.slice(-1)}@gmail.com`).map(x => Number(x['FC tích luỹ trả lại']));
ok(out.filter(x => x['việc'] === 'ĐÃ TRẢ').length === 5 && row(a, 'ĐÃ TRẢ')[0] === 55000 && out.find(x => x.Gmail.includes('test1@'))['vé đang có'] === '1 vé OVR 136 + 1 vé OVR 130', 'bảng kết quả: 5 người đã trả');
ok(row(e, 'CẦN XEM TAY')[0] === 30000 && row(k, 'CẦN XEM TAY')[0] === 50000 && out.filter(x => x['việc'] !== 'ĐÃ TRẢ').length === 2, 'e, k: báo cần xem tay ' + JSON.stringify(out.filter(x => x['việc'] !== 'ĐÃ TRẢ').map(x => [x.Gmail, x['FC tích luỹ trả lại']])));
await run(); await run(); eq(await fcOf(), after, 'chạy lại không trả thêm');
await db.exec(R1); eq(await fcOf(), after, 'chạy lại 0002 không đổi gì');
// Dùng tiếp vé được trả; trả lại vé vẫn đúng.
await press(a, 136); eq((await me(a)).fc, 15000, 'a dùng vé được trả'); await undo(a); eq((await me(a)).fc, 55000, 'a trả lại vé vừa dùng');
await undo(b); eq((await me(b)).fc, 62000, 'b trả lại vé của thẻ cũ: đủ 50.000 + 12.000');
await undo(d); eq((await me(d)).fc, 60000, 'd trả lại vé lần 2: đủ 60.000');
await undo(g); eq((await me(g)).fc, 90000, 'g trả lại vé luật mới: 50.000 + 40.000');
await run(); eq((await fcOf())[1], 62000, 'chạy lại sau khi trả vé: không trả thêm');
await db.exec('set role authenticated'); await as(a); let x1 = ''; try { await db.query('select * from public.fco_mycard_restores'); } catch (x) { x1 = x.message; } ok(x1.includes('permission denied'), 'người chơi không đọc được bảng trả');
await db.exec('reset role');
console.log(fails ? `CÓ ${fails} LỖI` : 'TẤT CẢ ĐẠT');
process.exit(fails ? 1 : 0);
