import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
// Chia BP cho 32 (202612220002_fco_bp_div32.sql): số dư, chợ, quà chờ nhận, bảng quà sự kiện và quà viết thẳng trong hàm (lấy hàm thật từ migration).
// Chạy: node supabase/tests/fco-bp-div32.pglite.mjs <thư mục repo>
const root = process.argv[2] ?? process.cwd();
const mig = name => readFileSync(`${root}/supabase/migrations/${name}`, 'utf8');
const db = new PGlite();
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('PASS', m); };
// Cắt đúng câu create function public.<name>() của bản mới nhất trong file migration.
const fnFrom = (file, name) => {
  const src = mig(file), re = new RegExp(`create (or replace )?function public\\.${name}\\(\\)[\\s\\S]*?\\bas (\\$[a-z]*\\$)`, 'gi');
  let m, last = null; while ((m = re.exec(src))) last = m;
  if (!last) throw new Error(`${name} không có trong ${file}`);
  const tag = last[2], start = last.index, bodyAt = last.index + last[0].length, end = src.indexOf(tag, bodyAt);
  return src.slice(start, end + tag.length) + ';';
};
const FNS = [['202612100019_fco_goat_all.sql', 'fco_goat_rules'], ['202612180001_fco_glxh_wheel_ip_1pct.sql', 'fco_glxh_wheel_rules'],
  ['202612190001_fco_tcss_tier_bp_x2.sql', 'fco_tcss_data'], ['202612040009_fco_dcss_quick_ms_auto.sql', 'fco_dcss_ms_quick_rules'],
  ['202612040016_fco_dcss_milestones.sql', 'fco_dcss_ms_rules'], ['202611180012_fco_vqtg_bp_plus20.sql', 'fco_vqtg_rules'],
  ['202611180013_fco_admin_topup_bp.sql', 'fco_bp_per_vnd'], ['202612180013_fco_tcss_ped_weights_2.sql', 'fco_tcss_rules']];
await db.exec(`create role authenticated; create role anon;
create table public.fco_game_saves (user_id integer primary key, revision bigint not null, data jsonb not null, updated_at timestamptz);
create table public.fco_mkt_orders (id serial primary key, status text, price bigint not null, fill_price bigint);
create table public.fco_mkt_deliveries (id serial primary key, bp bigint not null default 0, claimed_at timestamptz);
create table public.fco_admin_gifts (id serial primary key, rewards jsonb not null, claimed_at timestamptz);
create table public.fco_ranks (user_id integer primary key, squad_value bigint not null default 0);
create table public.fco_bilac_milestones (idx integer primary key, rewards jsonb, options jsonb);
create table public.fco_tcss_race_rewards (rank integer primary key, rewards jsonb not null);
create table public.fco_stp_packages (id text primary key, items jsonb not null);
create table public.fco_dcss_players (user_id integer primary key, pending jsonb);
create table public.fco_vqtg_state (id integer primary key, bp_pool bigint not null);
create table public.fco_topup_race (id integer primary key, bp_per_fc numeric not null default 10000000);
insert into public.fco_game_saves values (1, 5, '{"version":"1","cards":[],"balance":3200000000}'), (2, 1, '{"version":"1","cards":[],"balance":0}'), (3, 2, '{"version":"1","cards":[],"balance":17}');
insert into public.fco_mkt_orders (status, price, fill_price) values ('open', 64000000, null), ('filled', 3200, 3168), ('open', 10, null);
insert into public.fco_mkt_deliveries (bp, claimed_at) values (6400, null), (6400, now());
insert into public.fco_admin_gifts (rewards, claimed_at) values ('[{"bp":320000}]', null), ('[{"bp":320000}]', now()), ('[{"pack":"x","count":2}]', null);
insert into public.fco_ranks values (1, 3200000);
insert into public.fco_bilac_milestones values (1, '[{"bp":800000}]', '[[{"bp":800000},{"pack":"a"}],[{"fc":20}]]');
insert into public.fco_tcss_race_rewards values (1, '[{"pack":"p"},{"fc":7000},{"bp":50000000000000}]');
insert into public.fco_stp_packages values ('rookie', '[{"pack":"r","count":1},{"voucher":10,"count":1},{"bp":15000000}]');
insert into public.fco_dcss_players values (1, '{"rewards":[{"bp":1600000}],"at":5}'), (2, null);
insert into public.fco_vqtg_state values (1, 640);
insert into public.fco_topup_race (id) values (1);`);
for (const [file, name] of FNS) await db.exec(fnFrom(file, name));
const call = async name => (await db.query(`select public.${name}() r`)).rows[0].r;
const before = {}; for (const [, name] of FNS) before[name] = await call(name);
const sql = mig('202612220002_fco_bp_div32.sql').replace(/notify pgrst[^\n]*\n/, '');
await db.exec(sql);
const q = async s => (await db.query(s)).rows;
const saves = await q('select user_id, revision, data from public.fco_game_saves order by user_id');
ok(saves[0].data.balance === 100000000 && saves[0].revision === 6, 'số dư 3,2B → 100M, revision +1');
ok(saves[1].data.balance === 0 && saves[1].revision === 1, 'số dư 0 không đụng');
ok(saves[2].data.balance === 1, 'số dư lẻ làm tròn (17/32 → 1)');
const orders = await q('select price, fill_price from public.fco_mkt_orders order by id');
ok(orders[0].price === 2000000 && orders[1].price === 100 && orders[1].fill_price === 99 && orders[2].price === 1, 'lệnh chợ chia 32 (giá ≥ 1)');
const dl = await q('select bp from public.fco_mkt_deliveries order by id'); ok(dl[0].bp === 200 && dl[1].bp === 6400, 'BP chờ nhận chia, đã nhận giữ nguyên');
const gifts = await q('select rewards from public.fco_admin_gifts order by id');
ok(gifts[0].rewards[0].bp === 10000 && gifts[1].rewards[0].bp === 320000 && gifts[2].rewards[0].count === 2, 'quà Admin chưa nhận chia, đã nhận / gói giữ nguyên');
ok((await q('select squad_value from public.fco_ranks'))[0].squad_value === 100000, 'giá trị đội hình chia 32');
const ms = (await q('select rewards, options from public.fco_bilac_milestones'))[0];
ok(ms.rewards[0].bp === 25000 && ms.options[0][0].bp === 25000 && ms.options[0][1].pack === 'a' && ms.options[1][0].fc === 20, 'quà mốc: BP chia, gói / FC giữ');
ok((await q('select rewards from public.fco_tcss_race_rewards'))[0].rewards[2].bp === 1562500000000, 'đua top TCSS: Top 1 50.000B → 1.562,5B');
const stp = (await q('select items from public.fco_stp_packages'))[0].items; ok(stp[2].bp === 468750 && stp[1].voucher === 10, 'Star Point: 15M → 468.750, phiếu giữ');
const dp = await q('select pending from public.fco_dcss_players order by user_id'); ok(dp[0].pending.rewards[0].bp === 50000 && dp[0].pending.at === 5 && dp[1].pending === null, 'quà DCSS đang chờ chia');
ok((await q('select bp_pool from public.fco_vqtg_state'))[0].bp_pool === 20, 'quỹ VQTG chia');
ok(Number((await q('select bp_per_fc from public.fco_topup_race'))[0].bp_per_fc) === 312500, 'bp_per_fc 10M → 312.500');
const div = v => Array.isArray(v) ? v.map(div) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'bp' && typeof x === 'number' ? Math.max(1, Math.round(x / 32)) : div(x)])) : v;
for (const name of ['fco_goat_rules', 'fco_glxh_wheel_rules', 'fco_tcss_data', 'fco_dcss_ms_quick_rules', 'fco_dcss_ms_rules']) {
  const now = await call(name);
  ok(JSON.stringify(now) === JSON.stringify(div(before[name])) && JSON.stringify(now) !== JSON.stringify(before[name]), `${name}(): mọi "bp" chia 32, phần khác giữ nguyên`);
}
const goat = await call('fco_goat_rules'); ok(goat.prizes[1].bp === 468750000 && goat.prizes[9].bp === 31250000000, 'G.O.A.T: 15B → 468,75M, 1.000B → 31,25B');
const wheel = await call('fco_glxh_wheel_rules'); ok(wheel.prizes[0].bp === 3125000000 && wheel.prizes[6].bp === 31250000000, 'Vòng quay GLXH: 100B → 3,125B, 1.000B → 31,25B');
const vq = await call('fco_vqtg_rules'); ok(vq.bpPerJackpotFc === 187500 && JSON.stringify({ ...vq, bpPerJackpotFc: 0 }) === JSON.stringify({ ...before.fco_vqtg_rules, bpPerJackpotFc: 0 }), 'VQTG bpPerJackpotFc 6M → 187.500');
const tr = await call('fco_tcss_rules'); ok(tr.draft.cap === 218750000 && JSON.stringify({ ...tr, draft: 0 }) === JSON.stringify({ ...before.fco_tcss_rules, draft: 0 }) && before.fco_tcss_rules.draft.cap === 7000000000, 'trần tuyển chọn TCSS 7B → 218,75M, phần khác giữ');
ok(Number(await call('fco_bp_per_vnd')) === 312500, 'nạp BP: 1đ = 312.500 BP (1.000đ = 312,5M)');
// Chạy lại: không chia lần hai.
await db.exec(sql);
ok((await q('select data from public.fco_game_saves where user_id = 1'))[0].data.balance === 100000000, 'chạy lại không chia lần hai (số dư)');
ok((await call('fco_goat_rules')).prizes[1].bp === 468750000 && Number(await call('fco_bp_per_vnd')) === 312500, 'chạy lại không chia lần hai (hàm)');
