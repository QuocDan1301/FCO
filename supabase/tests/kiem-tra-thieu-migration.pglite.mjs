// supabase/queries/kiem-tra-thieu-migration.sql: chạy mọi migration rồi dò; đủ file thì chỉ còn 202612190006, 202612240028, 202612300013, 202612300017 (bản thử không có gói tct-* / tdt-* / tdhm-*), file riêng private/ và 202612300014 (chờ file riêng).
// Chạy: node <file này> <thư mục repo> [mã file cố ý bỏ, cách nhau dấu phẩy]  (từ thư mục có @electric-sql/pglite)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2], skip = (process.argv[3] ?? '').split(',').filter(Boolean), dir = root + '/supabase/migrations', db = new PGlite({ extensions: { pgcrypto } });
const head = readFileSync(root + '/supabase/tests/fco-mkt-stale-buys.pglite.mjs', 'utf8'), a = head.indexOf('await db.exec(`') + 15;
await db.exec(head.slice(a, head.indexOf('`);', a)));
await db.exec(`create schema storage; create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (bucket_id text references storage.buckets(id), name text); alter table storage.objects enable row level security;`);
const pos = f => f.startsWith('202612240023') ? '202612220002' : f.startsWith('202612240024') ? '202612240015' : f;   // bản nhanh chạy ở chỗ bản cũ
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && !/^202612240015|^202612220002/.test(f) && !skip.some(s => f.startsWith(s))).sort((x, y) => pos(x) < pos(y) ? -1 : 1)) {
  let t = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) t = t.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) t = t.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(t); } catch { try { await db.exec('rollback'); } catch {} }
}
const miss = (await db.query(readFileSync(root + '/supabase/queries/kiem-tra-thieu-migration.sql', 'utf8'))).rows.map(r => r['file còn thiếu']).filter(f => !/^(202612190006|202612240028|202612300013|202612300014|202612300017|private)/.test(f));
const ok = skip.length ? skip.every(s => miss.some(f => f.startsWith(s))) : miss.length === 0;
console.log(ok ? 'PASS' : 'FAIL', 'bỏ:', skip.join() || 'không', '→ báo thiếu:', miss);
process.exit(ok ? 0 : 1);
