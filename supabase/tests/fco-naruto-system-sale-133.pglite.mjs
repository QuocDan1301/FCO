// Hệ thống bán NARUTO OVR +1 ≤ 133 (202612260007): node fco-naruto-system-sale-133.pglite.mjs <thư mục dự án>
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const root = process.argv[2];
const read = f => readFileSync(`${root}/supabase/migrations/${f}`, 'utf8');
const db = new PGlite();
// Bản rút gọn: bảng + hàm chặn lấy nguyên từ 202611170010, giá / số lượng giả, fco_mkt_sys_offer thật từ 202612220003.
const base = read('202611170010_fco_market_unlock_el_tsubasa.sql');
const pick = re => { const m = re.exec(base); if (!m) throw new Error(`không thấy ${re}`); return m[0]; };
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create table public.fco_cat_players (id integer primary key, grp integer, ovrs integer[]);
  create table public.fco_mkt_sys_sold (player_id integer, level integer, minute bigint, sold integer);
  create function public.fco_trade_locked(p integer) returns boolean language sql as $$ select false $$;
  create function public.fco_mkt_minute() returns bigint language sql as $$ select 1::bigint $$;
  create function public.fco_inv_price(p integer, l integer) returns bigint language sql as $$ select 1000::bigint * l $$;
  create function public.fco_mkt_sys_qty(p integer, l integer, m bigint) returns integer language sql as $$ select 100 $$;
  insert into public.fco_cat_players select i, 1 + i % 3, array[136] from generate_series(4340, 4390) i;
`);
await db.exec(pick(/create table if not exists public\.fco_mkt_no_system[\s\S]*?;/));
await db.exec(pick(/create or replace function public\.fco_mkt_no_system\([\s\S]*?\n?\$\$;/));
await db.exec(read('202612220003_fco_mkt_no_system_high_group.sql'));
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const sale = new Set([4355, 4356, 4357, 4358, 4359, 4360, 4361, 4362, 4372, 4373, 4378, 4380, 4385, 4386]);
const levels = async () => Object.fromEntries((await db.query(`select i, array_agg(l order by l) filter (where public.fco_mkt_sys_offer(i, l) is not null) as v from generate_series(4340, 4390) i, generate_series(1, 16) l group by i`)).rows.map(r => [r.i, r.v ?? []]));
const N13 = Array.from({ length: 13 }, (_, i) => i + 1).join();
const check = (m, name) => {
  ok([...sale].every(i => m[i].join() === N13), `${name}: 14 thẻ ≤ 133 bán đúng +1…+13, kể cả nhóm 3`);
  ok(Object.keys(m).every(i => +i < 4346 || +i > 4386 || sale.has(+i) || m[i].length === 0), `${name}: 27 thẻ còn lại không bán cấp nào`);
  ok(Object.keys(m).filter(i => +i < 4346 || +i > 4386).every(i => m[i].join() === before[i].join()), `${name}: thẻ mùa khác bán như cũ`);
};
const before = await levels(), MIG = '202612260007_fco_naruto_system_sale_133.sql';
await db.exec(read(MIG)); check(await levels(), 'chưa chạy 0006');
await db.exec(read('202612260006_fco_naruto_no_system_sale.sql')); ok(Object.values(await levels()).filter(v => !v.length).length === 41, '0006 chặn cả mùa');
await db.exec(read(MIG)); await db.exec(read(MIG)); check(await levels(), 'chạy sau 0006, hai lần');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
