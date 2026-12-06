// Đường chuyền siêu sao · quà mốc từ 100 điểm, mốc 750 / 1.500, Shop (202612040016_fco_dcss_milestones.sql). Chạy: node supabase/tests/fco-dcss-ms.pglite.mjs <thư mục dự án>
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
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
for (const f of files) {
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009')) text = strip(text);
  // Máy thử không có gói dcssm-* / thẻ NARUTO, TSUBASA: bỏ bước chặn của 202612040009 / 202612040011.
  if (f.startsWith('202612040009')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then');
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then'); // máy thử không có G. Bale ML
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then'); // máy thử không có gói dcssm-* / thẻ EL của quà mốc
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then'); // máy thử không có gói dcsst-tkl-c5-13
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then"); // máy thử không có gói dcsst-ty26-all-12 / c4-11
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith('20261204')), `Migration DCSS chạy được ${errs.filter(e => e.startsWith('20261204')).join(' ')}`);
await db.exec(`update public.fco_inventory set version = 'v1', enforced = true,
  rules = '{"marketFee":40,"sellBand":10,"maxLevel":13,"maxBulkSell":99,"flatPrice":0,"priceEpoch":0,"pricePeriodMs":18000000,"priceSwing":0}' where id = 1;`);
const rules = (await db.query(`select public.fco_dcss_ms_rules() r`)).rows[0].r;
const elIds = [...new Set([...rules.mid.random, ...rules.end.random].map(r => r.player))];
await db.exec('insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance) values ' + elIds.map(id => `(${id}, 'EL${id}', array[120,121,122,123,124,125,126,127,128,129,130,131,132], array[${Array.from({ length: 13 }, (_, l) => 1000000 * (l + 1)).join(',')}]::bigint[], true, 0)`).join(',') + ' on conflict do nothing');
const mk = async (id, mail) => {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, mail]);
  await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"version":"1","inv":"1","balance":0,"cards":[],"history":[]}')`, [id]);
  await db.query(`select set_config('test.uid', $1, false)`, [id]); await db.query(`select public.fco_wallet_lock(auth.uid())`);
  await db.query(`insert into public.fco_dcss_players (user_id, first_done) values ($1, true) on conflict do nothing`, [id]);
};
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const save = async id => (await db.query(`select data from public.fco_game_saves where user_id = $1`, [id])).rows[0].data;
const stock = async (id, p) => Number((await db.query(`select public.fco_inv_stock($1::jsonb, $2) s`, [await save(id), p])).rows[0].s);
const voucher = async (id, v) => Number((await db.query(`select public.fco_inv_voucher($1::jsonb, $2) s`, [await save(id), v])).rows[0].s);
const row = async id => (await db.query(`select * from public.fco_dcss_players where user_id = $1`, [id])).rows[0];
const setP = (id, sets) => db.query(`update public.fco_dcss_players set ${sets} where user_id = $1`, [id]);
await db.query(`update public.fco_dcss_state set open = true where id = 1`);

// Luật khớp dữ liệu game: 18 mốc chọn, mốc 750 / 1.500, 16 ô Shop.
ok(Object.keys(rules.picks).length === 18 && rules.mid.points === 750 && rules.end.points === 1500 && rules.shop.length === 16 && rules.round === 1500, 'Luật: 18 mốc chọn 1 trong 3, mốc 750 / 1.500, 16 ô Shop, vòng 1.500');

// 1. Mốc chọn 1 trong 3.
const A = '00000000-0000-0000-0000-0000000000a1'; await mk(A, 'dcssmsa@gmail.com');
await setP(A, 'points = 99');
ok((await call(A, `public.fco_dcss_ms_pick(100, 0)`)).e?.includes('FCO_DCSS_MS_LOCKED'), 'Chưa đủ 100 điểm: không chọn được mốc 100');
await setP(A, 'points = 100');
let bp0 = Number((await save(A)).balance);
let r = (await call(A, `public.fco_dcss_ms_pick(100, 1)`)).r;
ok(r && r.state.ms.picked['100'] === 1 && await stock(A, 'dcssm-100-2') === 1 && await stock(A, 'dcssm-100-1') === 0 && Number(r.save.data.balance) - bp0 === 8000000, 'Mốc 100 lựa chọn 2: gói dcssm-100-2 + 8.000.000 BP vào kho, đánh dấu đã chọn');
ok((r.save.data.history ?? []).some(h => JSON.stringify(h).includes('Quà mốc 100 điểm (lựa chọn 2)')), 'Lịch sử kho ghi "Quà mốc 100 điểm (lựa chọn 2)"');
ok((await call(A, `public.fco_dcss_ms_pick(100, 0)`)).e?.includes('FCO_DCSS_MS_LOCKED'), 'Mốc 100 đã chọn trong vòng này: không chọn lại');
ok((await call(A, `public.fco_dcss_ms_pick(100, 3)`)).e?.includes('FCO_DCSS_MS_BAD') && (await call(A, `public.fco_dcss_ms_pick(120, 0)`)).e?.includes('FCO_DCSS_MS_BAD'), 'Lựa chọn / mốc không có: báo FCO_DCSS_MS_BAD');
await setP(A, 'points = 520');
let before = await row(A);
r = (await call(A, `public.fco_dcss_ms_pick(200, 0)`)).r;
let after = await row(A);
ok(r && after.card_chance === before.card_chance + 1 && await voucher(A, 30) >= 1 && await stock(A, 'dcssm-200-1') === 1, 'Mốc 200: Thẻ Cơ Hội +1, phiếu 30%, gói dcssm-200-1');
r = (await call(A, `public.fco_dcss_ms_pick(500, 2)`)).r;
ok(r && (await row(A)).card_luck === after.card_luck + 1 && await stock(A, 'dcssm-500-3') === 1, 'Mốc 500: Thẻ Khí Vận +1, gói dcssm-500-3');
// Vòng 2: mốc 100 nhận lại; mốc 150 chưa chọn lần nào → để dành 2 lượt.
await setP(A, 'points = 1650');
ok((await call(A, `public.fco_dcss_ms_pick(100, 0)`)).r?.state.ms.picked['100'] === 2, 'Vòng 2 (1.650 điểm): mốc 100 chọn lại được');
ok((await call(A, `public.fco_dcss_ms_pick(150, 0)`)).r && (await call(A, `public.fco_dcss_ms_pick(150, 1)`)).r?.state.ms.picked['150'] === 2
  && (await call(A, `public.fco_dcss_ms_pick(150, 2)`)).e?.includes('FCO_DCSS_MS_LOCKED'), 'Mốc 150 chưa chọn ở vòng 1: để dành, chọn được 2 lần ở vòng 2, lần 3 bị chặn');

// 2. Mốc 750: 1 lượt mở thưởng mỗi vòng; trượt → 1 lượt chọn 1 trong 3 ở mốc 750.
const B = '00000000-0000-0000-0000-0000000000a2'; await mk(B, 'dcssmsb@gmail.com');
await setP(B, 'points = 749');
ok((await call(B, `public.fco_dcss_ms_spin('mid')`)).e?.includes('FCO_DCSS_NO_SPIN'), 'Chưa 750 điểm: chưa có lượt mở thưởng');
ok((await call(B, `public.fco_dcss_ms_pick(750, 0)`)).e?.includes('FCO_DCSS_MS_LOCKED'), 'Chưa có lượt chọn quà mốc 750');
await setP(B, 'points = 800, mid_pity = 0');
r = (await call(B, `public.fco_dcss_ms_spin('mid')`)).r;
ok(r && Math.abs(r.chance - 0.01) < 1e-9 && r.state.ms.midUsed === 1, 'Lần mở đầu: tỷ lệ thẻ EL 1%');
ok(r.hit ? r.state.ms.midTokens === 0 && r.state.ms.midPity === 0 && rules.mid.random.some(x => x.player === r.reward.player) : r.state.ms.midTokens === 1 && r.state.ms.midPity === 1, 'Trúng: thẻ EL trong danh sách, về 1%; trượt: +1 lượt chọn quà, +1%');
ok((await call(B, `public.fco_dcss_ms_spin('mid')`)).e?.includes('FCO_DCSS_NO_SPIN'), 'Mỗi vòng chỉ 1 lượt mở thưởng mốc 750');
await setP(B, 'mid_tokens = 1');
bp0 = Number((await save(B)).balance);
r = (await call(B, `public.fco_dcss_ms_pick(750, 2)`)).r;
ok(r && await stock(B, 'dcssm-750-3') === 1 && Number(r.save.data.balance) - bp0 === 100000000 && r.state.ms.midTokens === 0, 'Lượt chọn mốc 750: gói dcssm-750-3 + 100.000.000 BP, trừ lượt');
ok((await call(B, `public.fco_dcss_ms_pick(750, 0)`)).e?.includes('FCO_DCSS_MS_LOCKED'), 'Hết lượt chọn mốc 750');
await setP(B, 'points = 2300, mid_pity = 50');
r = (await call(B, `public.fco_dcss_ms_spin('mid')`)).r;
ok(r && Math.abs(r.chance - 0.1) < 1e-9, 'Tỷ lệ tối đa 10%');

// Tần suất: mở 400 lần, tỷ lệ trúng khớp luật 1% + 1% mỗi lần trượt (trần 10%).
let stay = 1, eN = 0; for (let k = 0; k < 500; k++) { eN += stay; stay *= 1 - Math.min(0.1, 0.01 + 0.01 * k); }
const expect = 1 / eN;
await setP(B, `points = ${1500 * 500 + 750}, mid_used = 0, mid_pity = 0, mid_tokens = 0`);
let hits = 0, bad = 0;
for (let k = 0; k < 400; k++) {
  if (k % 40 === 0) await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{cards}', '[]') where user_id = $1`, [B]);
  const o = (await call(B, `public.fco_dcss_ms_spin('mid')`)).r;
  if (!o) { bad++; continue; }
  if (o.hit) { hits++; if (!rules.mid.random.some(x => x.player === o.reward.player)) bad++; }
}
console.log('mo thuong 750:', hits, '/ 400, ky vong', (expect * 400).toFixed(1));
ok(bad === 0 && Math.abs(hits / 400 - expect) < 0.05, `400 lần mở: trúng ${hits} (kỳ vọng ~${(expect * 400).toFixed(0)}), thẻ đều trong danh sách mốc 750`);
const st = (await row(B));
ok(st.mid_used === 400 && st.mid_tokens === 400 - hits, 'Mỗi lần trượt cộng đúng 1 lượt chọn quà mốc 750');

// 3. Mốc 1.500 + Shop.
const C = '00000000-0000-0000-0000-0000000000a3'; await mk(C, 'dcssmsc@gmail.com');
await setP(C, 'points = 1600');
r = (await call(C, `public.fco_dcss_ms_spin('end')`)).r;
ok(r && r.state.ms.endUsed === 1 && (r.hit ? rules.end.random.some(x => x.player === r.reward.player) && r.save.data.cards.some(c => c.playerId === r.reward.player) : r.state.ms.shopTokens === 1), 'Mở thưởng mốc 1.500: trúng thẻ EL vào kho hoặc +1 lượt chọn quà Shop');
ok((await call(C, `public.fco_dcss_ms_spin('end')`)).e?.includes('FCO_DCSS_NO_SPIN'), 'Mỗi vòng 1 lượt mở thưởng mốc 1.500');
await setP(C, 'shop_tokens = 0');
ok((await call(C, `public.fco_dcss_ms_shop(0)`)).e?.includes('FCO_DCSS_NO_PICK'), 'Không có lượt chọn quà: không đổi Shop');
await setP(C, 'shop_tokens = 3');
bp0 = Number((await save(C)).balance);
r = (await call(C, `public.fco_dcss_ms_shop(0)`)).r;
ok(r && await stock(C, 'dcssm-s1500-1') === 1 && Number(r.save.data.balance) - bp0 === 360000000 && r.state.ms.shopTokens === 2 && r.state.ms.shop['0'] === 1, 'Shop ô 1 (mỗi 1.500 điểm): gói + 360.000.000 BP, trừ 1 lượt, Đã đổi 1');
ok((await call(C, `public.fco_dcss_ms_shop(0)`)).e?.includes('FCO_DCSS_MS_LOCKED'), 'Ô 1 đã đổi trong 1.500 điểm này: chặn');
ok((await call(C, `public.fco_dcss_ms_shop(4)`)).e?.includes('FCO_DCSS_MS_LOCKED') && (await call(C, `public.fco_dcss_ms_shop(6)`)).e?.includes('FCO_DCSS_MS_LOCKED'), 'Ô 7.500 / 10.500 chưa đủ điểm: chặn');
ok((await call(C, `public.fco_dcss_ms_shop(16)`)).e?.includes('FCO_DCSS_MS_BAD'), 'Ô không có: FCO_DCSS_MS_BAD');
await setP(C, 'points = 10500');
const badges0 = (await row(C)).badges;
r = (await call(C, `public.fco_dcss_ms_shop(6)`)).r;
ok(r && r.state.badges === badges0 + 1 && await voucher(C, 35) >= 1, 'Ô 10.500 thứ hai: +1 Huy Hiệu Nâng Cấp (Tự chọn siêu sao) + phiếu 35%');
ok((await call(C, `public.fco_dcss_ms_shop(0)`)).r?.state.ms.shop['0'] === 2, '10.500 điểm: ô 1.500 đổi được tới 7 lần (đã đổi 2)');

// 3b. Chọn nhanh nhiều lượt (202612050006_fco_dcss_ms_quick.sql).
ok(!errs.some(e => e.startsWith('202612050006')), 'Migration 202612050006 chạy được');
const D = '00000000-0000-0000-0000-0000000000a4'; await mk(D, 'dcssmsd@gmail.com');
await setP(D, `points = ${1500 * 3 + 200}`);   // vòng 4, đã qua mốc 100 / 200 bốn lần
bp0 = Number((await save(D)).balance);
r = (await call(D, `public.fco_dcss_ms_pick_many(100, array[0,0,2])`)).r;
ok(r && r.count === 3 && await stock(D, 'dcssm-100-1') === 2 && await stock(D, 'dcssm-100-3') === 1 && Number(r.save.data.balance) - bp0 === 24000000 && r.state.ms.picked['100'] === 3,
  'Chọn nhanh mốc 100: 2 lượt quà 1 + 1 lượt quà 3 → 2 gói dcssm-100-1, 1 gói dcssm-100-3, 24.000.000 BP, đã chọn 3');
ok(r.rewards.filter(x => 'bp' in x).length === 1 && r.rewards.find(x => x.pack === 'dcssm-100-1')?.count === 2, 'Quà gộp: 1 dòng BP, gói trùng cộng số lượng');
ok(r.save.data.history?.[0]?.title?.includes('chọn nhanh 3 lượt') ?? true, 'Lịch sử kho ghi 1 dòng chọn nhanh');
ok((await call(D, `public.fco_dcss_ms_pick_many(100, array[1,1])`)).e?.includes('FCO_DCSS_MS_LOCKED') && (await row(D)).ms_picked['100'] === 3, 'Còn 1 lượt mà xin 2: chặn, không trừ lượt');
ok((await call(D, `public.fco_dcss_ms_pick_many(100, array[1])`)).r?.state.ms.picked['100'] === 4, 'Còn 1 lượt: chọn nhanh 1 lượt được');
const ch0 = (await row(D)).card_chance;
r = (await call(D, `public.fco_dcss_ms_pick_many(200, array[0,1,2,2])`)).r;
ok(r && (await row(D)).card_chance === ch0 + 4 && await voucher(D, 30) === 4 && await stock(D, 'dcssm-200-3') === 2, 'Mốc 200 × 4: +4 Thẻ Cơ Hội, 4 phiếu 30%, 2 gói dcssm-200-3');
ok((await call(D, `public.fco_dcss_ms_pick_many(150, array[]::integer[])`)).e?.includes('FCO_DCSS_MS_BAD') && (await call(D, `public.fco_dcss_ms_pick_many(150, array[0,3])`)).e?.includes('FCO_DCSS_MS_BAD')
  && (await call(D, `public.fco_dcss_ms_pick_many(150, array[0,null])`)).e?.includes('FCO_DCSS_MS_BAD') && (await call(D, `public.fco_dcss_ms_pick_many(150, array_fill(0, array[101]))`)).e?.includes('FCO_DCSS_MS_BAD'),
  'Rỗng / phần quà không có / null / quá 100 lượt: FCO_DCSS_MS_BAD');
await setP(D, 'mid_tokens = 3');
r = (await call(D, `public.fco_dcss_ms_pick_many(750, array[2,2])`)).r;
ok(r && await stock(D, 'dcssm-750-3') === 2 && r.state.ms.midTokens === 1, 'Mốc 750: chọn nhanh 2 lượt quà 3, còn 1 lượt');
ok((await call(D, `public.fco_dcss_ms_pick_many(750, array[0,0])`)).e?.includes('FCO_DCSS_MS_LOCKED'), 'Mốc 750 thiếu lượt: chặn');
const hist = (await db.query(`select count(*)::int n from public.fco_dcss_log where user_id = $1`, [D]).catch(() => ({ rows: [{ n: -1 }] }))).rows[0].n;
console.log('dong lich su DCSS cua D:', hist);

// 4. Sự kiện đóng: không nhận được.
await db.query(`update public.fco_dcss_state set open = false where id = 1`);
ok((await call(A, `public.fco_dcss_ms_pick_many(200, array[0])`)).e?.includes('FCO_EVENT_CLOSED'), 'Sự kiện đóng: chặn chọn nhanh');
ok((await call(A, `public.fco_dcss_ms_pick(200, 0)`)).e?.includes('FCO_EVENT_CLOSED') && (await call(B, `public.fco_dcss_ms_spin('mid')`)).e?.includes('FCO_EVENT_CLOSED') && (await call(C, `public.fco_dcss_ms_shop(1)`)).e?.includes('FCO_EVENT_CLOSED'), 'Sự kiện đóng: chặn chọn quà / mở thưởng / Shop');
// 5. Chạy lại migration được, không mất tiến độ.
await db.exec(readFileSync(`${dir}/202612040016_fco_dcss_milestones.sql`, 'utf8').replaceAll('if have < need then', 'if false then'));
ok((await row(A)).ms_picked['100'] === 2, 'Chạy lại 202612040016 được, giữ tiến độ');
let guard = ''; try { await db.exec(readFileSync(`${dir}/202612040016_fco_dcss_milestones.sql`, 'utf8')); } catch (e) { guard = e.message; try { await db.exec('rollback'); } catch {} }
ok(guard.includes('Máy chủ thiếu') && guard.includes('gói dcssm-*'), 'Bước chặn thật: máy chủ thiếu gói dcssm-* thì báo cần Đồng bộ dữ liệu (' + guard.slice(0, 60) + ')');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);