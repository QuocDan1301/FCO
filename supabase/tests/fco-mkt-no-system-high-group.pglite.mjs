import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const root = process.argv[2];
const db = new PGlite();
await db.exec(`create schema if not exists public;
create role anon; create role authenticated;
create table public.fco_cat_players (id int primary key, grp int, ovrs int[]);
insert into public.fco_cat_players values (1,1,'{100}'),(2,2,'{100}'),(3,3,'{140}'),(4,0,'{100}'),
  (4363,3,'{136,138}'),(4372,3,'{133,135}'),(4380,3,'{132,134}'),(4370,2,'{134}'),(4840,3,'{140}');
create table public.fco_mkt_sys_sold (player_id int, level int, minute bigint, sold int);
create function public.fco_trade_locked(p int) returns boolean language sql as 'select false';
create function public.fco_mkt_no_system(p int) returns boolean language sql as 'select p = 99';
create function public.fco_inv_price(p int, l int) returns bigint language sql as 'select 1000::bigint * l';
create function public.fco_mkt_minute() returns bigint language sql as 'select 1::bigint';
create function public.fco_mkt_sys_qty(p int, l int, m bigint) returns int language sql as 'select 5';`);
await db.exec(readFileSync(root + '/supabase/migrations/202612220003_fco_mkt_no_system_high_group.sql', 'utf8'));
await db.exec(readFileSync(root + '/supabase/migrations/202612220003_fco_mkt_no_system_high_group.sql', 'utf8'));
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const offer = async (p, l) => (await db.query('select public.fco_mkt_sys_offer($1,$2) o', [p, l])).rows[0].o;
for (const g of [1, 2, 3]) for (const l of [1, 2, 4, 5, 8, 13, 14, 15, 16]) {
  const o = await offer(g, l), want = l <= (g === 3 ? 4 : 13);
  ok(want ? o?.price === 1000 * l : o === null, `nhóm ${g} +${l} → ${JSON.stringify(o)}`);
}
ok((await offer(4, 1))?.price === 1000 && await offer(4, 2) === null, 'nhóm 0: +1 bán, +2 không');
ok(await offer(99, 1) === null, 'mùa không bán vẫn chặn');
// NARUTO (4346–4386): OVR +1 ≥ 133 bán +1…+13 dù nhóm 3; 132 vẫn chặn từ +5; +14 luôn chặn; id ngoài khoảng (4840) như nhóm 3 thường.
for (const [id, top] of [[4363, 13], [4372, 13], [4380, 4], [4370, 13], [4840, 4]]) for (const l of [4, 5, 13, 14]) {
  const o = await offer(id, l);
  ok(l <= top ? o?.price === 1000 * l : o === null, `NARUTO ${id} +${l} → ${JSON.stringify(o)}`);
}
console.log(fail ? `${fail} FAIL` : 'ALL PASS'); process.exit(fail ? 1 : 0);
