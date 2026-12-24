import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { players } from '../src/game';
import { isCustomCard } from '../src/custom-cards';
import { DCSS_DRAFT } from '../src/dcss-play';
import { marketQuote } from '../src/market';

// src/TcssPick.tsx / src/CtpDraft.tsx kéo theo file .css nên không nạp được trong node:test — chép cấu hình + draftCandidates,
// rồi kiểm mã nguồn vẫn đúng như bản chép.
const src = (f: string) => readFileSync(join(process.cwd(), 'src', f), 'utf8');
// Trần 7B chia 100 từ 2026-12-24 (giá thẻ hạ 100 lần; 202612240015_fco_bp_div100.sql vá fco_tcss_rules): danh sách chọn được giữ nguyên.
const TCSS_DRAFT = { cap: 70_000_000, levels: { ...DCSS_DRAFT.levels, el: 1 } as Record<string, number>, uncapped: [4106] };
const draftPrice = (p: { id: number; tier: string }) => marketQuote({ playerId: p.id, level: TCSS_DRAFT.levels[p.tier] }).price ?? 0;
const draftCandidates = () => players.filter(p => TCSS_DRAFT.levels[p.tier] !== undefined && draftPrice(p) > 0 && (draftPrice(p) <= TCSS_DRAFT.cap || TCSS_DRAFT.uncapped.includes(p.id)));

test('TCSS: cấu hình chép trong test khớp mã nguồn', () => {
  assert.match(src('TcssPick.tsx'), /TCSS_DRAFT[^=]*= \{ cap: 70_000_000, sizes: \[10, 8, 7, 5\], levels: \{ \.\.\.DCSS_DRAFT\.levels, el: 1 \}, uncapped: \[4106\] \}/);
  assert.match(src('TcssPick.tsx'), /draftCandidates\(TCSS_DRAFT\)\.filter\(p => !isCustomCard\(p\.id\)\)/);
  assert.match(src('CtpDraft.tsx'), /export const draftCandidates = \(cfg: DraftConfig\) => players\.filter\(p => cfg\.levels\[p\.tier\] !== undefined && draftPrice\(cfg, p\) > 0 && \(draftPrice\(cfg, p\) <= cfg\.cap \|\| !!cfg\.uncapped\?\.includes\(p\.id\)\)\);/);
});

// Mọi cầu thủ game cho chọn ở mục Tuyển chọn TCSS phải có trong fco_tcss_draft_pool trên máy chủ (cùng cấp thẻ),
// nếu không máy chủ trả FCO_DCSS_DRAFT_PLAYER. Danh sách máy chủ dựng lại từ các migration theo đúng thứ tự chạy.
const dir = join(process.cwd(), 'supabase', 'migrations');
const read = (f: string) => readFileSync(join(dir, f), 'utf8');
const tuples = (sql: string) => [...sql.matchAll(/\((\d{1,4}),\s*(\d{1,2})(?:,\s*true)?\)/g)].map(m => [+m[1], +m[2]] as const);
const inserts = (sql: string, table: string) => {
  const out: (readonly [number, number])[] = [];
  for (const m of sql.matchAll(new RegExp(`insert into public\\.${table} \\(player_id, level[^)]*\\) values ([^;]+?)(?:\\non conflict|\\n  on conflict|;)`, 'g'))) out.push(...tuples(m[1]));
  return out;
};

function serverPool() {
  const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
  const ctp = new Map<number, number>(), dcss = new Map<number, number>(), tcss = new Map<number, number>();
  for (const f of files) {
    const sql = read(f);
    if (f === '202611220004_fco_ctp_draft.sql') {
      const blk = sql.slice(sql.indexOf('_ctp_pool_check'), sql.indexOf('create table if not exists public.fco_ctp_draft_pool'));
      for (const [i, l] of tuples(blk)) ctp.set(i, l);
    }
    for (const [i, l] of inserts(sql, 'fco_ctp_draft_pool')) ctp.set(i, l);
    if (f === '202612040010_fco_dcss_draft.sql') for (const [i, l] of ctp) dcss.set(i, l);
    for (const [i, l] of inserts(sql, 'fco_dcss_draft_pool')) dcss.set(i, l);
    for (const m of sql.matchAll(/insert into public\.fco_dcss_draft_pool \(player_id, level\)\s+select id, (\d+) from \(select generate_series\((\d+), (\d+)\) id union all select generate_series\((\d+), (\d+)\)\)/g))
      for (const [a, b] of [[+m[2], +m[3]], [+m[4], +m[5]]]) for (let i = a; i <= b; i++) dcss.set(i, +m[1]);
    if (f === '202612180005_fco_tcss.sql') {
      for (const [i, l] of dcss) tcss.set(i, l);
      for (let i = 4085; i <= 4176; i++) tcss.set(i, 1);
      tcss.set(4461, 1);
    }
    for (const [i, l] of inserts(sql, 'fco_tcss_draft_pool')) tcss.set(i, l);
  }
  return tcss;
}

test('TCSS: mọi cầu thủ chọn được đều có trên máy chủ cùng cấp thẻ', () => {
  const pool = serverPool();
  assert.ok(pool.size > 2000);
  const cands = draftCandidates().filter(p => !isCustomCard(p.id));
  const bad = cands.filter(p => pool.get(p.id) !== TCSS_DRAFT.levels[p.tier]).map(p => `${p.id} ${p.name} (${p.tier})`);
  assert.deepEqual(bad, []);
});
// Supabase (pg_safeupdate) chặn DELETE / UPDATE không có WHERE khi gọi qua API — PGlite không bắt được (202612210002_fco_tcss_draft_itm.sql).
test('TCSS: hàm tuyển chọn không có DELETE thiếu WHERE', () => {
  const bare = readdirSync(dir).filter(f => /tcss/.test(f) && f !== '202612210002_fco_tcss_draft_itm.sql')
    .filter(f => /^\s*delete from [\w.]+;/m.test(read(f).split('create or replace function').slice(1).join('\n')));
  assert.deepEqual(bare, []);
});
