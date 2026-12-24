import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BP_DIVISOR_NOW, divBpDeep } from '../src/bp-scale.ts';
import { WHEEL_DAILY_CAP, WHEEL_MAX_SPIN, WHEEL_PRIZES, wheelCellAt, wheelLabel, wheelSummary, wheelTurn } from '../src/glxh-wheel.ts';
import { findPack } from '../src/event.ts';
import { packGroup } from '../src/admin/pack-groups.ts';
import { walletMessage } from '../src/wallet-state.ts';

// Vòng quay quà GLXH (người dùng 2026-12-17): thắng 1 trận GLXH = 1 lượt, tối đa 30 lượt / ngày (trước 50), lượt cộng dồn.
// Máy chủ chạy thật ở supabase/tests/fco-glxh-wheel.pglite.mjs.
const sql = readFileSync('supabase/migrations/202612170002_fco_glxh_wheel.sql', 'utf8');
// Quà: 202612170003_fco_glxh_wheel_prizes.sql (BP xen kẽ gói thẻ); tỉ lệ bản mới nhất: 202612170005_fco_glxh_wheel_odds.sql.
const prizesSql = readFileSync('supabase/migrations/202612170003_fco_glxh_wheel_prizes.sql', 'utf8');
const oddsSql = readFileSync('supabase/migrations/202612170005_fco_glxh_wheel_odds.sql', 'utf8');
const rulesOf = (s: string) => JSON.parse(/fco_glxh_wheel_rules\(\)[\s\S]*?select '(\{[\s\S]+?\})'::jsonb/.exec(s)![1]);
// Luật bản mới nhất: 202612170006_fco_glxh_wheel_cap30.sql (mỗi ngày tối đa 30 lượt).
const capSql = readFileSync('supabase/migrations/202612170006_fco_glxh_wheel_cap30.sql', 'utf8');
// Tỉ lệ bản mới nhất: 202612180001_fco_glxh_wheel_ip_1pct.sql (người dùng 2026-12-18: gói IP +8 còn 1%).
const ipSql = readFileSync('supabase/migrations/202612180001_fco_glxh_wheel_ip_1pct.sql', 'utf8');
const rules = rulesOf(ipSql);
// Tỉ lệ chỉ ở máy chủ (202612170007_fco_glxh_wheel_hide_odds.sql): game không còn hằng số trọng số.
const hideSql = readFileSync('supabase/migrations/202612170007_fco_glxh_wheel_hide_odds.sql', 'utf8');
const weights: number[] = rules.weights;

test('Vòng quay GLXH: quà + tỉ lệ đúng yêu cầu, game khớp fco_glxh_wheel_rules()', () => {
  // Từ 2026-12-24 BP chia 100 so với bảng gốc (202612240015_fco_bp_div100.sql vá fco_glxh_wheel_rules đang chạy).
  assert.deepEqual(divBpDeep(rules.prizes, BP_DIVISOR_NOW), WHEEL_PRIZES);
  assert.equal(rules.dailyCap, 30, 'mỗi ngày nhận tối đa 30 lượt (người dùng 2026-12-17, trước 50)');
  assert.equal(rules.maxSpin, 50, 'quay tối đa 50 lượt mỗi lần bấm (lượt cộng dồn)');
  assert.equal(rules.dailyCap, WHEEL_DAILY_CAP); assert.equal(rules.maxSpin, WHEEL_MAX_SPIN);
  // Người dùng 2026-12-18: gói IP All +8 còn 1%; các ô khác giữ tỉ lệ với nhau như 202612170005 (50 · 5 · 15 · 5 · 10 · 1 · 2, nhân 9).
  const want: [string, number][] = [['1B BP', 450], ['EL 132+', 45], ['1.5B BP', 135], ['MY 132+', 45], ['2.5B BP', 90], ['Gói PXR All', 9], ['10B BP', 18], ['Gói IP All +8', 8]];
  assert.deepEqual(WHEEL_PRIZES.map((p, i) => [wheelLabel(p), weights[i]]), want);
  assert.equal(weights.reduce((a, b) => a + b, 0), 800);
  const odds = weights.map(w => w / 800);
  assert.ok(Math.abs(odds.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  assert.equal(odds[7], 0.01, 'gói IP All +8 đúng 1% mỗi lượt');
  assert.deepEqual(odds.map(o => Math.round(o * 100000) / 1000), [56.25, 5.625, 16.875, 5.625, 11.25, 1.125, 2.25, 1], 'tỉ lệ thật = trọng số / 800');
  const old = rulesOf(oddsSql).weights as number[];
  assert.deepEqual(weights.slice(0, 7), old.slice(0, 7).map(w => w * 9), 'các ô khác giữ tỉ lệ với nhau như 0005');
  assert.deepEqual(rulesOf(ipSql).prizes, rulesOf(capSql).prizes); assert.equal(rules.dailyCap, rulesOf(capSql).dailyCap);
  assert.match(ipSql, /Chạy SAU 202612170007_fco_glxh_wheel_hide_odds\.sql/);
  assert.match(ipSql, /revoke all on function public\.fco_glxh_wheel_rules\(\) from public, anon, authenticated;/);
  // 0005 chỉ đổi trọng số, quà giữ như 0003.
  assert.deepEqual(rulesOf(prizesSql).prizes, rules.prizes);
  // 0006 chỉ đổi dailyCap, tỉ lệ giữ như 0005.
  assert.deepEqual(rulesOf(oddsSql).weights, rulesOf(capSql).weights); assert.deepEqual(rulesOf(oddsSql).prizes, rules.prizes);
  assert.match(capSql, /Chạy SAU 202612170005_fco_glxh_wheel_odds\.sql/);
  assert.match(capSql, /revoke all on function public\.fco_glxh_wheel_rules\(\) from public, anon, authenticated;/);
  assert.match(oddsSql, /Chạy SAU 202612170004_fco_glxh_wheel_history\.sql/);
  assert.match(oddsSql, /revoke all on function public\.fco_glxh_wheel_rules\(\) from public, anon, authenticated;/);
  // BP xen kẽ gói thẻ quanh vòng (kể cả ô cuối kề ô đầu).
  WHEEL_PRIZES.forEach((p, i) => assert.notEqual('bp' in p, 'bp' in WHEEL_PRIZES[(i + 1) % WHEEL_PRIZES.length], `ô ${i + 1} và ô kế tiếp`));
  // Bản đầu (202612170002) vẫn còn trong lịch sử migration; 0003 chỉ thay luật quà.
  assert.match(prizesSql, /Chạy SAU 202612170002_fco_glxh_wheel\.sql/);
  assert.match(prizesSql, /revoke all on function public\.fco_glxh_wheel_rules\(\) from public, anon, authenticated;/);
});

test('Vòng quay GLXH: 4 gói quà riêng (vqgl-) có trong game, có ảnh, nhóm "Vòng quay GLXH"; MY 132+ là gói mới', () => {
  for (const p of WHEEL_PRIZES) {
    if (!('pack' in p)) continue;
    const pack = findPack(p.pack);
    assert.ok(pack, p.pack); assert.equal(p.count, 1);
    assert.ok(existsSync(`public/assets/custom/${p.pack}-back.webp`), `ảnh gói ${p.pack}`);
    assert.equal(packGroup({ ...pack!, published: true, eventOnly: true }), 'Vòng quay GLXH');
  }
  const data = JSON.parse(readFileSync('src/packs.json', 'utf8')).packs as { id: string; seasons: string[]; minOvr: number | null; levels: number[]; choose?: boolean; eventOnly?: boolean }[];
  const by = new Map(data.map(p => [p.id, p]));
  assert.deepEqual([by.get('vqgl-my132')!.seasons, by.get('vqgl-my132')!.minOvr], [['my'], 132]);
  assert.deepEqual([by.get('vqgl-el132')!.seasons, by.get('vqgl-el132')!.minOvr], [['el'], 132]);
  assert.deepEqual(by.get('vqgl-pxr-all')!.seasons, ['pxr']);
  assert.deepEqual([by.get('vqgl-ip-all-8')!.seasons, by.get('vqgl-ip-all-8')!.levels, by.get('vqgl-ip-all-8')!.choose], [['prime'], [8, 8], true]);
  for (const id of ['vqgl-el132', 'vqgl-my132', 'vqgl-pxr-all', 'vqgl-ip-all-8']) assert.equal(by.get(id)!.eventOnly, true, `${id} không bán trong Shop`);
  // Mở gói MY 132+ chỉ ra thẻ MY OVR ≥ 132.
  const my = findPack('vqgl-my132')!;
  assert.equal(my.minOvr, 132);
});

test('Vòng quay GLXH (máy chủ): thắng mới có lượt, chặn lượt/ngày theo dailyCap, quay trừ lượt + cộng quà vào kho, quyền đúng', () => {
  assert.match(sql, /create trigger fco_glxh_wheel_win after insert on public\.fco_ranked_matches for each row execute function public\.fco_glxh_wheel_on_win\(\);/);
  assert.match(sql, /if new\.goals_for <= new\.goals_against then return new; end if;/, 'hoà / thua không có lượt');
  assert.match(sql, /if public\.fco_is_sub\(new\.user_id\) then return new; end if;/);
  assert.match(sql, /w\.earn_day is distinct from today or w\.earned < cap then 1 else 0/);
  assert.match(sql, /exception when others then\s*raise warning/, 'lỗi vòng quay không làm hỏng việc chốt trận GLXH');
  const spin = sql.slice(sql.indexOf('function public.fco_glxh_wheel_spin('));
  assert.match(spin, /p_count > \(rules->>'maxSpin'\)::integer then raise exception 'FCO_BAD_COUNT'/);
  assert.match(spin, /st\.spins < p_count then raise exception 'FCO_WHEEL_NO_SPINS'/);
  assert.match(spin, /public\.fco_inv_grant\(uid, got, 'event', 'Vòng quay GLXH/);
  assert.match(sql, /revoke all on function public\.fco_glxh_wheel_rules\(\), public\.fco_glxh_wheel_on_win\(\), public\.fco_glxh_wheel_view\(uuid\) from public, anon, authenticated;/);
  assert.match(sql, /grant execute on function public\.fco_glxh_wheel_state\(\), public\.fco_glxh_wheel_spin\(integer\) to authenticated;/);
  assert.match(sql, /Chạy SAU 202612170001_fco_pk_cup_min_humans\.sql/);
  assert.doesNotMatch(walletMessage(new Error('FCO_WHEEL_NO_SPINS')), /Máy chủ FC đang lỗi/);
});

test('Vòng quay GLXH: lịch sử đã nhận (202612170004) — mỗi lần quay 1 dòng, giữ 100 dòng, chỉ xem của mình', () => {
  const h = readFileSync('supabase/migrations/202612170004_fco_glxh_wheel_history.sql', 'utf8');
  assert.match(h, /Chạy SAU 202612170003_fco_glxh_wheel_prizes\.sql/);
  assert.match(h, /alter table public\.fco_glxh_wheel_log enable row level security;/);
  assert.match(h, /offset 100 limit 1/);
  assert.match(h, /where user_id = public\.fco_require_user\(\) order by id desc limit 100/);
  const spin = h.slice(h.indexOf('function public.fco_glxh_wheel_spin('));
  assert.match(spin, /perform public\.fco_glxh_wheel_log_add\(uid, p_count, cells, got\);\s*granted := public\.fco_inv_grant/);
  assert.match(h, /revoke all on function public\.fco_glxh_wheel_log_add\(uuid, integer, jsonb, jsonb\) from public, anon, authenticated;/);
  assert.match(h, /grant execute on function public\.fco_glxh_wheel_history\(\), public\.fco_glxh_wheel_spin\(integer\) to authenticated;/);
  const wheel = readFileSync('src/GlxhWheel.tsx', 'utf8');
  assert.match(wheel, /Lịch sử đã nhận/); assert.match(wheel, /disabled=\{busy\}/, 'đang quay thì khoá nút lịch sử');
  assert.match(readFileSync('src/wallet.ts', 'utf8'), /fetchGlxhWheelHistory = \(\) => call<WheelHistRow\[\]>\('fco_glxh_wheel_history'\)/);
});

test('Vòng quay GLXH: vòng dừng đúng ô máy chủ trả về, luôn quay tới trước đủ số vòng', () => {
  for (let k = 0; k < 400; k++) {
    const cur = Math.random() * 5000, cell = k % WHEEL_PRIZES.length, jitter = (Math.random() - .5) * .6;
    const next = wheelTurn(cur, cell, WHEEL_PRIZES.length, 5, jitter);
    assert.equal(wheelCellAt(next), cell);
    assert.ok(next >= cur + 5 * 360 && next < cur + 6 * 360, 'quay thêm 5 tới 6 vòng theo chiều kim đồng hồ');
  }
  assert.deepEqual(wheelSummary([{ bp: 100e9 }, { pack: 'vqgl-el132', count: 1 }, { bp: 200e9 }, { pack: 'vqgl-el132', count: 1 }]).map(r => r.text), ['EL 132+ x2', '300B BP']);
});

test('Vòng quay GLXH (game): nút ở sảnh GLXH hiện số lượt, bảng quay nhận quà khi vòng dừng', () => {
  const page = readFileSync('src/RankedPage.tsx', 'utf8'), app = readFileSync('src/App.tsx', 'utf8'), wheel = readFileSync('src/GlxhWheel.tsx', 'utf8');
  assert.match(page, /className="rkd-wheel"[\s\S]*?Vòng quay quà[\s\S]*?\{wheelState\?\.spins \?\? 0\} lượt/);
  assert.match(page, /useEffect\(\(\) => \{ if \(!match\) loadWheel\(\); \}, \[match, loadWheel\]\);/, 'hết trận thì tải lại số lượt');
  assert.match(app, /wheel=\{\{ load: fetchGlxhWheel, spin: spinGlxhWheelTurn, history: fetchGlxhWheelHistory \}\}/);
  assert.match(app, /if \(result\.save\) \{ adoptRecord\(result\.save\); return; \}/);
  assert.match(wheel, /useEffect\(\(\) => \(\) => \{ settle\(\); \}, \[\]\);/, 'đóng bảng giữa chừng vẫn nhận quà');
  assert.match(wheel, /Quay 1 lần[\s\S]*Quay 10 lần[\s\S]*Quay \{all\} lần/);
  assert.match(wheel, /import '\.\/glxh-wheel\.css';/);
  // Ô BP có ảnh chồng xu (người dùng 2026-12-17).
  assert.match(wheel, /const BP_IMG = asset\('\/assets\/glxh\/bp-prize\.webp'\);/);
  assert.match(wheel, /<img className="gw-bp" src=\{BP_IMG\}/);
  assert.ok(existsSync('public/assets/glxh/bp-prize.webp'));
});

test('Vòng quay GLXH (game): ẩn bảng tỉ lệ mỗi lượt (người dùng 2026-12-17)', () => {
  const ui = readFileSync('src/GlxhWheel.tsx', 'utf8');
  assert.doesNotMatch(ui, /wheelOdds|gw-odds|Tỉ lệ mỗi lượt<\/h3>/);
  // Không giữ trọng số trong mã game, máy chủ không gửi trọng số (202612170007).
  assert.doesNotMatch(readFileSync('src/glxh-wheel.ts', 'utf8'), /WHEEL_WEIGHTS|export const wheelOdds|\[50, 5, 15|\[450, 45/);
  const state = hideSql.slice(hideSql.indexOf('function public.fco_glxh_wheel_state()'), hideSql.indexOf('commit;'));
  assert.doesNotMatch(state, /weights/);
  assert.match(state, /jsonb_build_object\('prizes', r->'prizes', 'maxSpin', r->'maxSpin'\)/);
  assert.match(hideSql, /Chạy SAU 202612170006_fco_glxh_wheel_cap30\.sql/);
  assert.match(hideSql, /grant execute on function public\.fco_glxh_wheel_state\(\) to authenticated;/);
});
