import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SYNC_CHUNK_CHARS, SYNC_PARALLEL, chunkBySize, sendCatalog } from '../src/catalog-sync.ts';
import { buildCatalog } from '../src/inventory-catalog.ts';

const catalog = buildCatalog(), version = 'a'.repeat(64), tick = () => new Promise(r => setTimeout(r, 1));

test('Đồng bộ dữ liệu: chia theo dung lượng, đủ mọi cầu thủ / gói, dưới 40 lượt (người dùng 2026-12-24 "quá chậm", trước đó 123 lượt)', async () => {
  const calls: { fn: string; args: Record<string, unknown> }[] = [], seen: number[][] = []; let flying = 0, peak = 0;
  const state = await sendCatalog<string>(catalog, version, async (_label, fn, args) => {
    calls.push({ fn, args }); peak = Math.max(peak, ++flying); await tick(); flying--;
    return (fn.endsWith('commit') ? 'xong' : null) as never;
  }, (done, total) => seen.push([done, total]));
  assert.equal(state, 'xong');
  assert.ok(calls.length < 40, `${calls.length} lượt`); assert.equal(peak, SYNC_PARALLEL);
  assert.equal(calls[0].fn, 'fco_admin_catalog_begin'); assert.equal(calls.at(-1)!.fn, 'fco_admin_catalog_commit');
  const rows = (fn: string) => calls.filter(c => c.fn === fn).flatMap(c => c.args.p_rows as unknown[]);
  assert.deepEqual(rows('fco_admin_catalog_players'), catalog.players); assert.deepEqual(rows('fco_admin_catalog_packs'), catalog.packs);
  assert.deepEqual([calls.at(-1)!.args.p_players, calls.at(-1)!.args.p_packs], [catalog.players.length, catalog.packs.length]);
  for (const c of calls) if (c.args.p_rows) assert.ok(JSON.stringify(c.args.p_rows).length <= SYNC_CHUNK_CHARS + 2);
  assert.deepEqual(seen.at(-1), [calls.length, calls.length]);
});

test('Đồng bộ dữ liệu: một phần lỗi thì chờ các lượt đang bay xong, không gửi thêm, không chốt', async () => {
  let sent = 0, ended = 0, commit = false;
  await assert.rejects(sendCatalog(catalog, version, async (_label, fn) => {
    if (fn.endsWith('commit')) commit = true;
    if (!fn.endsWith('players') && !fn.endsWith('packs')) return null as never;
    const n = ++sent; await tick(); if (n === 2) { ended++; throw new Error('hỏng'); } await tick(); ended++; return null as never;
  }), /hỏng/);
  assert.equal(commit, false); assert.equal(ended, sent); assert.ok(sent <= SYNC_PARALLEL + 1, `${sent}`);
  assert.deepEqual(chunkBySize([1, 'x'.repeat(50), 2, 3], 10), [[1], ['x'.repeat(50)], [2, 3]]);
});
