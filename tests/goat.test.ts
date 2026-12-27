import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { divBpDeep } from '../src/bp-scale.ts';
import { GOAT_PRICES, GOAT_PRIZES, GOAT_ROUND_COST, goatNextPrice, goatSpentInRound, goatSpinPath, goatStepDelay } from '../src/goat-play.ts';

// Người dùng 2026-12-09: "Tạo sự kiện mới chạy song song với đường chuyền siêu sao, tên là G.O.A.T, đầu tiên đưa nền này vào trước rồi tôi tạo tiếp".
test('sự kiện G.O.A.T: có nền, trang riêng, nút riêng chạy song song với Đường chuyền siêu sao', () => {
  assert.ok(existsSync('public/assets/goat/bg-1.webp'), 'nền bg-1.webp');
  const page = readFileSync('src/GoatPage.tsx', 'utf8'), app = readFileSync('src/App.tsx', 'utf8'), config = readFileSync('src/config.ts', 'utf8');
  assert.match(page, /\{ id: 'hero', file: 'bg-1\.webp', h: 1080 \}/);
  assert.match(page, /import '\.\/goat\.css';/);
  assert.match(config, /export const EVENT_GOAT_ENABLED = false;\r?\nexport const EVENT_GOAT_PREVIEW = false;/, 'ẩn từ 2026-12-27');
  assert.match(readFileSync('supabase/migrations/202612270006_fco_goat_hide.sql', 'utf8'), /update public\.fco_goat_state set open = false where id = 1;/, 'máy chủ cũng khoá quay');
  assert.match(config, /export const EVENT_DCSS_ENABLED = false;/, 'Đường chuyền siêu sao ẩn từ 2026-12-11 (thay bằng Bi Lắc)');
  // Chung nút "Sự kiện" với Đường chuyền siêu sao, chọn trong bảng banner (người dùng 2026-12-09).
  assert.match(app, /\{ id: 'goat' as View, name: 'G\.O\.A\.T', preview: !EVENT_GOAT_ENABLED, banner: <GoatHomeBanner/);
  assert.match(app, /view === 'goat' && <GoatPage preview=\{!EVENT_GOAT_ENABLED\}/);
  assert.match(app, /\(next === 'goat' && !\(EVENT_GOAT_ENABLED \|\| EVENT_GOAT_PREVIEW\)\)/, 'không mở thẳng trang khi sự kiện chưa bật');
  assert.match(app, /view === 'dcss' \|\| view === 'goat'( \|\| view === 'tcss')?( \|\| view === 'tcdc')?;/, 'trang toàn màn hình như các sự kiện khác');   // 2026-12-18 thêm Tuyển chọn siêu sao
});

test('nền G.O.A.T đã xoá dấu sao góc dưới phải (scripts/make-goat-bg.py)', () => {
  const script = readFileSync('scripts/make-goat-bg.py', 'utf8');
  assert.match(script, /CX, CY, P = 2600, 1409, 70/);
  assert.match(script, /public', 'assets', 'goat', 'bg-1\.webp'/);
});

// Người dùng 2026-12-09: "khi nhấn vào nút sự kiện thì sẽ hiện ra menu banner để chọn chơi sự kiện nào".
test('nút Sự kiện mở bảng banner chọn sự kiện; chỉ 1 sự kiện thì vào thẳng', () => {
  const app = readFileSync('src/App.tsx', 'utf8'), menu = readFileSync('src/EventMenu.tsx', 'utf8'), banners = readFileSync('src/HomeEventBanners.tsx', 'utf8');
  assert.match(app, /\{ id: 'dcss' as View, name: 'Đường chuyền siêu sao', preview: !EVENT_DCSS_ENABLED, banner: <DcssHomeBanner/);
  assert.match(app, /onClick: \(\) => \{ if \(eventChoices\.length > 1\) setEventMenuOpen\(true\); else switchView\(eventChoices\[0\]\.id\); \}/);
  assert.match(app, /\{eventMenuOpen && eventChoices\.length > 1 && <EventMenu events=\{eventChoices\} onClose=\{\(\) => setEventMenuOpen\(false\)\}\/>\}/);
  assert.equal((app.match(/label: 'Sự kiện', view: 'dcss'/g) ?? []).length, 0, 'không còn nút riêng cho từng sự kiện');
  assert.ok(!app.includes("label: 'G.O.A.T'"), 'không còn nút G.O.A.T riêng');
  assert.match(menu, /if \(e\.key === 'Escape'\) onClose\(\);/);
  assert.match(banners, /export function GoatHomeBanner/);
  assert.match(banners, /asset\('\/assets\/goat\/bg-1\.webp'\)/);
});

// Người dùng 2026-12-09: "Vẽ cho tôi chính giữa nền sự kiện GOAT là 2 hình lục giác to nhỏ song song, giữa 2 hình chia ra thành các ô gồm 8 ô".
// Sau đó: "tăng lên 12 ô", rồi "hai ô trên và hai ô dưới gộp lại thành 1" → 10 ô.
test('bảng lục giác G.O.A.T: 2 lục giác đồng tâm, vành giữa 10 ô (ô trên / dưới gộp đôi) phủ kín không chồng', async () => {
  const { GOAT_BOARD: B, goatCell, goatCellCenter, hexPoints, hexReach, polyArea } = await import('../src/goat-board.ts');
  assert.equal(B.cells, 10);
  const n = B.cells;
  assert.ok(B.inner < B.outer, 'lục giác nhỏ nằm trong lục giác lớn');
  assert.ok(Math.abs(hexReach(100, 0) - 100) < 1e-9 && Math.abs(hexReach(100, 60) - 100) < 1e-9, 'đỉnh ở 0°, 60°');
  assert.ok(Math.abs(hexReach(100, 90) - 100 * Math.cos(Math.PI / 6)) < 1e-9, 'cạnh trên phẳng');
  const ring = polyArea(hexPoints(B.outer, B.cx, B.cy)) - polyArea(hexPoints(B.inner, B.cx, B.cy));
  const cells = Array.from({ length: n }, (_, i) => polyArea(goatCell(i)));
  assert.ok(Math.abs(cells.reduce((a, b) => a + b, 0) - ring) < 1e-6 * ring, '10 ô cộng lại đúng bằng vành giữa hai lục giác');
  // Ô trên (0) và ô dưới (5) = gộp 2 ô cũ (1/6 vành); 8 ô xiên còn lại mỗi ô 1/12 vành.
  cells.forEach((c, i) => assert.ok(Math.abs(c - ring / (i === 0 || i === 5 ? 6 : 12)) < 1e-6 * ring, `diện tích ô ${i}`));
  const [tx, ty] = goatCellCenter(0), [bx, by] = goatCellCenter(5);
  assert.ok(Math.abs(tx - B.cx) < 1e-6 && ty < B.cy && Math.abs(bx - B.cx) < 1e-6 && by > B.cy, 'ô 0 chính giữa trên, ô 5 chính giữa dưới');
  // Đối xứng trái – phải: ô 1 (trên phải) đối xứng ô cuối (trên trái).
  const [x1, y1] = goatCellCenter(1), [xl, yl] = goatCellCenter(n - 1);
  assert.ok(x1 > B.cx && y1 < B.cy && Math.abs((x1 - B.cx) + (xl - B.cx)) < 1e-6 && Math.abs(y1 - yl) < 1e-6, 'ô 1 trên phải, ô cuối trên trái, đối xứng');
  // Nằm trong khoảng tối giữa hai cầu thủ và trong khung nền 1920 × 1080.
  // Phóng to 30% (2026-12-09): 330 / 150 → 429 / 195; vẫn nằm trong khoảng giữa hai cầu thủ và dưới thanh trên.
  assert.deepEqual([B.outer, B.inner], [429, 195]);
  assert.ok(B.cx - B.outer >= 500 && B.cx + B.outer <= 1420 && B.cy - B.outer * Math.cos(Math.PI / 6) > 68 && B.cy + B.outer * Math.cos(Math.PI / 6) < 1080);
  const page = readFileSync('src/GoatPage.tsx', 'utf8');
  assert.match(page, /<GoatBoard \{\.\.\.look\} prizes=\{prizes\} claimed=\{claimed\}\/>/);
  assert.match(page, /className="goat-cell" d=\{toPath\(goatCell\(i\)\)\}/);
});

// Người dùng 2026-12-09: "quay vào ô nào thì lần sau sẽ không quay vào ô đó nữa, … quay trúng hết 10 ô thì số fc phải tốn là 10k fc".
test('G.O.A.T quay ô: bảng giá game khớp máy chủ, đủ 10 ô tốn đúng 10.000 FC', () => {
  assert.equal(GOAT_PRICES.length, 10);
  // Người dùng 2026-12-10: "1 lần quay 200FC" (trước đó 100 … 2200, 10 lượt = 10.000 FC).
  assert.ok(GOAT_PRICES.every(p => p === 200), 'mọi lượt 200 FC');
  assert.equal(GOAT_ROUND_COST, 2_000);
  assert.equal(goatSpentInRound(10), 2_000);
  assert.equal(goatNextPrice(0), 200);
  assert.equal(goatNextPrice(9), 200);
  const sql = readFileSync('supabase/migrations/202612100013_fco_goat_bp_15b.sql', 'utf8');
  assert.ok(sql.includes(`'prices', '[${GOAT_PRICES.join(',')}]'`), 'giá trong fco_goat_rules() phải trùng GOAT_PRICES');
  assert.match(sql, /'cells', 10/);
  const ws = readFileSync('src/wallet-state.ts', 'utf8'), wallet = readFileSync('src/wallet.ts', 'utf8'), app = readFileSync('src/App.tsx', 'utf8'), page = readFileSync('src/GoatPage.tsx', 'utf8');
  assert.match(ws, /goat: 'G\.O\.A\.T · quay ô'/, 'nhãn sổ FC');
  assert.match(wallet, /export const spinGoat = \(\) => call<GoatSpinResult>\('fco_goat_spin'\);/);
  assert.match(wallet, /export const fetchGoatConfig = \(\) => call<GoatConfig>\('fco_goat_config'\);/);
  assert.match(app, /<GoatPage [^>]*fc=\{save\.fc \?\? 0\} bp=\{save\.balance\} loadConfig=\{fetchGoatConfig\} loadHistory=\{fetchGoatHistory\} onSpin=\{spinGoatTurn\}/);
  assert.match(page, /className="goat-chip is-fc"/);
  assert.match(page, /className="goat-chip is-bp"/);
  assert.match(page, /className="goat-spin"/);
  // "Fc và BP hiện bên trong ô lục giác", "không hiển thị fc đã dùng", "không hiển thị vòng", "không hiển thị còn bao nhiêu ô".
  const core = page.slice(page.indexOf('className="goat-core-info"'), page.indexOf('</>}', page.indexOf('className="goat-core-info"')));
  assert.match(core, /goat-chip is-fc/);
  assert.match(core, /goat-chip is-bp/);
  // "đưa nút quay vào trong ngay bên dưới bp, thay icon fc và bp sang icon bên ngoài luôn".
  assert.ok(core.indexOf('className="goat-spin"') > core.indexOf('goat-chip is-bp'), 'nút QUAY ngay dưới BP, trong lục giác');
  assert.match(core, /asset\('\/assets\/currency-fc\.png'\)/);
  assert.match(core, /asset\('\/assets\/currency-bp-v2\.png'\)/);
  assert.doesNotMatch(page, /goat-dock/);
  assert.match(core, /<b>\{money\(bp\)\}<\/b>/, 'BP viết tắt (B / M) như chỗ khác trong game');
  assert.doesNotMatch(core, /VÒNG|Đã tốn|state\.round|hits\.length|\/\{cells\}/);
});

test('G.O.A.T quay ô: đèn chạy chỉ qua ô chưa trúng và dừng đúng ô máy chủ trả về', () => {
  const remaining = [0, 2, 3, 7, 9];
  for (const target of remaining) {
    const path = goatSpinPath(remaining, target);
    assert.equal(path.at(-1), target);
    assert.ok(path.every(c => remaining.includes(c)));
    assert.ok(path.length >= remaining.length * 2);
  }
  assert.deepEqual(goatSpinPath([4], 4), [4, 4, 4]);
  assert.ok(goatStepDelay(0, 20) < goatStepDelay(19, 20), 'chậm dần về cuối');
});

// Người dùng 2026-12-09: "ô số 2 là 50B, ô số 3 là 150B, ô số 4 là 200B, ô số 5 là 150B, ô số 7 là 50B, ô số 8 là 150B, ô số 9 là 250B, ô số 10 là 1000B".
// Người dùng 2026-12-09: "Gói cầu thủ C.Ronaldo ITM ở ô số 1 và Gói cầu thủ L.Messi ở ô số 6".
test('G.O.A.T quà ô: BP + gói cầu thủ từng ô khớp máy chủ', () => {
  // 2026-12-22 mọi BP chia 32 (202612220002_fco_bp_div32.sql vá fco_goat_rules đang chạy): 15B → 468,75M, 1000B → 31,25B.
  const want: Record<number, unknown> = { 1: { pack: 'goat-itm-ronaldo', count: 1 }, 2: { bp: 468_750_000 }, 3: { bp: 468_750_000 }, 4: { pack: 'goat-prm-all-8', count: 1 }, 5: { bp: 468_750_000 },
    6: { pack: 'goat-itm-messi', count: 1 }, 7: { bp: 468_750_000 }, 8: { pack: 'goat-itm-all-7-8', count: 1 }, 9: { pack: 'goat-db-all', count: 1 }, 10: { bp: 31_250_000_000 } };
  assert.equal(GOAT_PRIZES.length, 10);
  for (let n = 1; n <= 10; n++) assert.deepEqual(GOAT_PRIZES[n - 1], want[n], `ô ${n}`);
  // "Thay ô số 8 thành gói ITM All (7~8)", rồi ô 4 = PRIME All (+8), ô 9 = DB All (2026-12-10) → bảng quà mới nhất ở 202612100013 (ô 2/3/5/7 = 15B, ô 10 tỉ lệ 1; kèm tỉ lệ ô, giá 200 FC, ô 1 lần).
  const sql = readFileSync('supabase/migrations/202612100013_fco_goat_bp_15b.sql', 'utf8');
  const arr = JSON.parse(sql.match(/'prizes', '(\[[\s\S]*?\])'::jsonb/)![1]);
  assert.deepEqual(divBpDeep(arr), GOAT_PRIZES, 'quà trong fco_goat_rules() (đã chia 32) phải trùng GOAT_PRIZES');
  assert.match(sql, /'prices', '\[200,200,200,200,200,200,200,200,200,200\]'/, 'mỗi lượt 200 FC');
  const app = readFileSync('src/App.tsx', 'utf8'), page = readFileSync('src/GoatPage.tsx', 'utf8');
  assert.match(app, /if \(result\.save\) \{ adoptRecord\(result\.save\);[\s\S]{0,400}grantBilac\(latest\.current, \[result\.reward\], `G\.O\.A\.T · ô \$\{result\.cell \+ 1\}`/);
  assert.match(page, /<GoatBoard \{\.\.\.look\} prizes=\{prizes\} claimed=\{claimed\}\/>/);
  // "đổi qua kiểu như này": ảnh chồng xu BP (mẫu người dùng, đã xoá chữ in sẵn) + số BP trên tam giác góc dưới phải.
  assert.ok(existsSync('public/assets/goat/bp-prize.webp'), 'ảnh quà BP');
  assert.match(page, /<GoatPrizeArt x=\{ax\} y=\{ay\} prize=\{prizes\[i\]!\} cardH=\{goatCardH\(i\)\}\/>/);
  assert.match(page, /<image href=\{A\('bp-prize\.webp'\)\}/);
});

test('G.O.A.T quà ô: gói C.Ronaldo / L.Messi ITM chỉ ra đúng 1 thẻ ICON TM, có ảnh gói', () => {
  const packs = JSON.parse(readFileSync('src/packs.json', 'utf8')).packs as { id: string; name: string; seasons: string[]; names?: string[]; levels: number[]; back: string | null; eventOnly?: boolean }[];
  const game = readFileSync('src/game.ts', 'utf8');
  for (const [id, name, card] of [['goat-itm-ronaldo', 'Cristiano Ronaldo', 4835], ['goat-itm-messi', 'L. Messi', 4834]] as const) {
    const p = packs.find(x => x.id === id);
    assert.ok(p, id);
    assert.deepEqual(p.seasons, ['eternal']);
    assert.deepEqual(p.names, [name]);
    assert.ok(p.eventOnly, 'gói quà, không bán Shop');
    assert.equal(p.back, `/assets/custom/${id}-back.webp`);
    assert.ok(existsSync(`public${p.back}`), 'ảnh gói');
    const same = game.split(/\r?\n/).filter(l => l.includes(`name: '${name}',`) && l.includes("tier: 'eternal'")).map(l => Number(/id: (\d+)/.exec(l)?.[1]));
    assert.deepEqual(same, [card], `mùa ITM chỉ có 1 thẻ tên ${name}`);
  }
  assert.match(readFileSync('src/admin/pack-groups.ts', 'utf8'), /\['goat', 'G\.O\.A\.T · quà ô'\]/);
});

// Người dùng 2026-12-09: "gói bị lòi ra ngoài" → ảnh quà BP (vuông GOAT_ART_SIZE) và thẻ gói phải nằm trọn trong ô, cách cạnh ô ≥ 6 px.
test('G.O.A.T quà ô: ảnh quà nằm trọn trong ô, không lòi sang ô bên cạnh', async () => {
  const { goatCell, goatCellCenter, goatArtCenter, goatCardH, GOAT_ART_SIZE, GOAT_PACK_RATIO } = await import('../src/goat-board.ts');
  // Khoảng cách có dấu tới từng cạnh; nhân với dấu của tâm ô để bên trong luôn dương, rồi lấy cạnh GẦN nhất (min).
  const sd = (poly: [number, number][], [x, y]: [number, number]) => poly.map(([x1, y1], k) => { const [x2, y2] = poly[(k + 1) % poly.length];
    return ((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)) / Math.hypot(x2 - x1, y2 - y1); });
  for (let i = 0; i < 10; i++) {
    const poly = goatCell(i) as [number, number][], [x, y] = goatArtCenter(i), sg = Math.sign(sd(poly, goatCellCenter(i) as [number, number])[0]);
    const inner = (c: [number, number]) => Math.min(...sd(poly, c).map(d => d * sg));
    const prize = GOAT_PRIZES[i];
    const isPack = !!prize && 'pack' in prize;
    const [hw, hh] = isPack ? [goatCardH(i) * GOAT_PACK_RATIO / 2, goatCardH(i) / 2] : [GOAT_ART_SIZE / 2, GOAT_ART_SIZE / 2];
    for (const c of [[x - hw, y - hh], [x + hw, y - hh], [x - hw, y + hh], [x + hw, y + hh]] as [number, number][])
      assert.ok(inner(c) >= 6, `ô ${i + 1}: góc ${c.map(v => v.toFixed(0))} sát / lòi khỏi ô (${inner(c).toFixed(1)} px)`);
  }
});

// Người dùng 2026-12-10: "sao tôi quay trúng lại chưa cộng" — trang chỉ vẽ quà máy chủ có; máy chủ thiếu migration quà thì báo, không giả vờ có quà.
test('G.O.A.T quà ô: chỉ hiện quà từ máy chủ, thiếu migration quà thì cảnh báo', () => {
  const page = readFileSync('src/GoatPage.tsx', 'utf8'), app = readFileSync('src/App.tsx', 'utf8');
  assert.match(page, /const prizes: readonly GoatPrize\[\] = cfg\?\.rules\.prizes \?\? \[\];/);
  assert.doesNotMatch(page, /rules\.prizes \?\? GOAT_PRIZES/);
  assert.match(page, /\{noPrizes && <p className="goat-preview is-warn" role="alert">/);
  assert.match(app, /if \(!\('reward' in result\)\) notify\(/);
});

// Người dùng 2026-12-10: "chưa quay xong nhưng bp đã cộng" → quà chỉ vào save khi đèn dừng (claim trong finish), FC trên bảng trừ trước.
test('G.O.A.T quay ô: quà chỉ cộng khi đèn dừng, không cộng lúc máy chủ vừa trả kết quả', () => {
  const app = readFileSync('src/App.tsx', 'utf8'), page = readFileSync('src/GoatPage.tsx', 'utf8');
  const handler = app.slice(app.indexOf('const spinGoatTurn = async'), app.indexOf('const playDcssTurns = async'));
  const beforeClaim = handler.slice(0, handler.indexOf('const claim = () =>'));
  assert.doesNotMatch(beforeClaim, /adoptRecord|grantBilac|commit\(/, 'không ghi save trước khi đèn dừng');
  assert.match(handler, /return \{ result, claim \};/);
  assert.match(page, /const finish = \(\) => \{\s*claimNow\(\);/);
  assert.match(page, /pending\.current = turn\.claim; setHeld\(r\.paid\);/);
  assert.match(page, /const fc = fcSaved - held;/);
});

// Người dùng 2026-12-10: "Thay ô số 8 thành gói ITM All (7~8)".
test('G.O.A.T quà ô 8: gói ITM All +7~+8 (mọi thẻ ICON TM, cấp 7–8), có ảnh trong ô', () => {
  const packs = JSON.parse(readFileSync('src/packs.json', 'utf8')).packs as { id: string; seasons: string[]; names?: string[]; levels: number[]; minOvr: number | null; eventOnly?: boolean; published: boolean }[];
  const p = packs.find(x => x.id === 'goat-itm-all-7-8');
  assert.ok(p);
  assert.deepEqual(p.seasons, ['eternal']);
  assert.deepEqual(p.levels, [7, 8]);
  assert.equal(p.names, undefined, 'mọi thẻ ICON TM');
  assert.equal(p.minOvr, null);
  assert.ok(p.eventOnly && p.published);
  assert.deepEqual(GOAT_PRIZES[7], { pack: 'goat-itm-all-7-8', count: 1 });
});

// Người dùng 2026-12-10: "ảnh trong ô lấy trực tiếp từ ảnh trong tạo gói" → ô gói vẽ PackImage của chính gói (findPack), không dùng ảnh cắt riêng.
test('G.O.A.T quà ô: ảnh gói trong ô lấy từ ảnh gói (Tạo gói / Shop)', () => {
  const page = readFileSync('src/GoatPage.tsx', 'utf8'), play = readFileSync('src/goat-play.ts', 'utf8');
  assert.match(page, /const pack = findPack\(prize\.pack\)/);
  assert.match(page, /<PackImage pack=\{pack\} className="goat-pack-img"\/>/);
  assert.doesNotMatch(play, /GOAT_PACK_ART/);
  for (const f of ['prize-ronaldo.webp', 'prize-messi.webp', 'prize-itm-all.webp']) assert.ok(!existsSync(`public/assets/goat/${f}`), `bỏ ảnh riêng ${f}`);
});

// Người dùng 2026-12-10: "Ô số 4 thay thành Gói PRIME All (+8)", "Ô số 9 thay thành Gói DB All" (gói All không ghi cấp → +1).
test('G.O.A.T quà ô 4 / ô 9: gói PRIME All (+8) và gói DB All', () => {
  const packs = JSON.parse(readFileSync('src/packs.json', 'utf8')).packs as { id: string; seasons: string[]; names?: string[]; levels: number[]; minOvr: number | null; back: string | null; eventOnly?: boolean; published: boolean }[];
  for (const [cell, id, season, levels] of [[4, 'goat-prm-all-8', 'prm', [8, 8]], [9, 'goat-db-all', 'db', [1, 1]]] as const) {
    const p = packs.find(x => x.id === id);
    assert.ok(p, id);
    assert.deepEqual(p.seasons, [season]);
    assert.deepEqual(p.levels, levels);
    assert.equal(p.names, undefined, 'mọi thẻ của mùa');
    assert.equal(p.minOvr, null);
    assert.ok(p.eventOnly && p.published);
    assert.ok(!p.back || existsSync(`public${p.back}`), 'ảnh gói');
    assert.deepEqual(GOAT_PRIZES[cell - 1], { pack: id, count: 1 });
  }
});

// Người dùng 2026-12-10: "10%, 50%, 15%, 15%, 20%, 15%, 50%, 15%, 5%, 0.1%, điều chỉnh tỉ lệ quay trúng các ô lần lượt từ 1 đến 10".
test('G.O.A.T tỉ lệ ô: trọng số khớp máy chủ', async () => {
  const { GOAT_WEIGHTS, goatOdds } = await import('../src/goat-play.ts');
  // Ô 10: 0.1 → 1 ("nâng tỉ lệ ô số 10 lên 1%", 202612100011).
  assert.deepEqual(GOAT_WEIGHTS, [10, 50, 15, 15, 20, 15, 50, 15, 5, 1]);
  const sql = readFileSync('supabase/migrations/202612100013_fco_goat_bp_15b.sql', 'utf8');
  assert.deepEqual(JSON.parse(sql.match(/'weights', '(\[[^\]]*\])'::jsonb/)![1]), GOAT_WEIGHTS);
  const odds = goatOdds();
  assert.ok(Math.abs(odds.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  assert.ok(Math.abs(odds[1] - 50 / 196) < 1e-9 && Math.abs(odds[9] - 1 / 196) < 1e-9);
});

// Người dùng 2026-12-10: "Từ giờ quay các ô không loại bỏ nữa" → mỗi lượt chọn trong cả 10 ô; bảng không còn ô ✓ / mờ.
test('G.O.A.T quay không loại ô: máy chủ chọn trong cả 10 ô, bảng không đánh dấu ô đã trúng', () => {
  const sql = readFileSync('supabase/migrations/202612100004_fco_goat_no_elimination.sql', 'utf8');
  const pick = sql.slice(sql.indexOf('select c::smallint into cell'), sql.indexOf('limit 1;') + 8);
  assert.match(pick, /from generate_series\(0, n - 1\) c\s+order by -ln\(1 - random\(\)\) \/ greatest\(coalesce\(\(rules->'weights'->>c\)::numeric, 0\), 1e-12\) limit 1;/);
  assert.doesNotMatch(pick, /any\(st\.hits\)/, 'không loại ô đã trúng');
  assert.match(sql, /price := \(rules->'prices'->>least\(coalesce\(cardinality\(st\.hits\), 0\), n - 1\)\)::integer;/, 'giá bậc thang theo chu kỳ 10 lượt');
  const page = readFileSync('src/GoatPage.tsx', 'utf8'), css = readFileSync('src/goat.css', 'utf8');
  assert.doesNotMatch(page, /is-hit|hits\.includes/, 'không đánh dấu ô theo lượt đã trúng');
  assert.doesNotMatch(css, /is-hit/);
});

// Người dùng 2026-12-10: "1 lần quay 200FC", "1 lần quay luôn luôn là 200FC" → mọi lượt 200 FC; hàm quay (202612100004) giữ nguyên, chỉ đổi prices.
test('G.O.A.T giá quay: luôn 200 FC mỗi lượt', () => {
  const sql = readFileSync('supabase/migrations/202612100005_fco_goat_flat_price.sql', 'utf8');
  const prices = JSON.parse(sql.match(/'prices', '(\[[^\]]*\])'::jsonb/)![1]) as number[];
  assert.equal(prices.length, 10);
  assert.ok(prices.every(p => p === 200));
  assert.doesNotMatch(sql, /function public\.fco_goat_spin/, 'không đổi hàm quay');
  for (let k = 0; k < 25; k++) assert.equal(goatNextPrice(k), 200, `lượt ${k + 1}`);
});

// Người dùng 2026-12-10: "khi quay trúng thẻ cầu thủ Messi và Ronaldo thì không quay trúng nữa" → ô 1 / ô 6 chỉ trúng 1 lần mỗi tài khoản.
test('G.O.A.T ô 1 lần: C.Ronaldo / L.Messi trúng rồi thì không quay ra nữa', async () => {
  const { GOAT_ONCE, goatOdds } = await import('../src/goat-play.ts');
  assert.deepEqual(GOAT_ONCE, [0, 5]);
  assert.deepEqual([GOAT_PRIZES[0], GOAT_PRIZES[5]], [{ pack: 'goat-itm-ronaldo', count: 1 }, { pack: 'goat-itm-messi', count: 1 }]);
  const sql = readFileSync('supabase/migrations/202612100006_fco_goat_once_cells.sql', 'utf8');
  assert.deepEqual(JSON.parse(sql.match(/'once', '(\[[^\]]*\])'::jsonb/)![1]), GOAT_ONCE);
  assert.match(sql, /alter table public\.fco_goat_players add column if not exists claimed smallint\[\] not null default '\{\}';/);
  assert.match(sql, /where not \(c::smallint = any\(st\.claimed\)\)/, 'bỏ ô đã nhận khi chọn');
  assert.match(sql, /claimed = case when once and not \(cell = any\(claimed\)\) then claimed \|\| cell else claimed end/);
  assert.doesNotMatch(sql, /claimed = '\{\}'/, 'không reset theo chu kỳ');
  const odds = goatOdds(undefined, [0, 5]);
  assert.equal(odds[0], 0); assert.equal(odds[5], 0);
  assert.ok(Math.abs(odds[1] - 50 / 171) < 1e-9 && Math.abs(odds.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  const page = readFileSync('src/GoatPage.tsx', 'utf8');
  assert.match(page, /const claimed: readonly number\[\] = cfg\?\.state\.claimed \?\? \[\];/);
  assert.match(page, /let live = Array\.from\(\{ length: cells \}, \(_, i\) => i\)\.filter\(i => !claimed\.includes\(i\)\);/, 'đèn bỏ qua ô đã nhận');
  assert.match(page, /goatSpinPath\(live, got\[0\]\)/);
});

// Người dùng 2026-12-10: "Thêm nút quay 10 lần" → fco_goat_spin_many(10): 1 giao dịch, trừ FC 1 lần, quà cộng 1 lần, cùng luật ô 1 lần.
test('G.O.A.T quay 10 lần: máy chủ quay liền 10 lượt, game có nút riêng và chỉ nhận quà khi đèn dừng', () => {
  const sql = readFileSync('supabase/migrations/202612100007_fco_goat_spin_many.sql', 'utf8');
  assert.match(sql, /create or replace function public\.fco_goat_spin_many\(p_count integer\) returns jsonb/);
  assert.match(sql, /if p_count is null or p_count < 1 or p_count > 10 then raise exception 'FCO_BAD_COUNT'/);
  assert.match(sql, /where not \(c::smallint = any\(v_claimed\)\)/, 'bỏ ô đã nhận, kể cả nhận trong cùng 10 lượt');
  assert.match(sql, /perform public\.fco_apply_fc\(uid, -total, 'goat'/, 'trừ FC một lần');
  assert.equal((sql.match(/fco_inv_grant\(/g) ?? []).length, 1, 'cộng quà một lần');
  assert.match(sql, /grant execute on function public\.fco_goat_spin_many\(integer\) to authenticated;/);
  const wallet = readFileSync('src/wallet.ts', 'utf8'), app = readFileSync('src/App.tsx', 'utf8'), page = readFileSync('src/GoatPage.tsx', 'utf8');
  assert.match(wallet, /export const spinGoatMany = \(count: number\) => call<GoatSpinManyResult>\('fco_goat_spin_many', \{ p_count: count \}\);/);
  const many = app.slice(app.indexOf('if (count > 1) try {'), app.indexOf('const result = await spinGoat();'));
  assert.ok(many.length > 0);
  assert.doesNotMatch(many.slice(0, many.indexOf('const claim = () =>')), /adoptRecord|grantBilac|commit\(/, 'không ghi save trước khi đèn dừng');
  assert.match(many, /grantBilac\(latest\.current, rewards, `G\.O\.A\.T · quay \$\{count\} lần`/);
  assert.match(page, /className="goat-spin is-many" onClick=\{\(\) => spin\(MANY\)\} disabled=\{!cfg \|\| closed \|\| busy \|\| short10\}/);
  assert.match(page, /const MANY = 10,/);
  assert.match(page, /const got = 'cells' in r \? r\.cells : \[r\.cell\];/);
  assert.match(page, /if \(once\.includes\(cell\)\) live = live\.filter\(i => i !== cell\);/, 'đèn bỏ ô 1 lần vừa nhận trong cùng 10 lượt');
});

// Người dùng 2026-12-10: "Thêm nút quay 100 lần" → fco_goat_spin_many nhận tới 100 lượt (202612100012), giao diện quét đèn nhanh rồi hiện mọi ô trúng.
test('G.O.A.T quay 100 lần: máy chủ nhận 1 … 100 lượt, nút riêng, giá = tổng 100 lượt kế tiếp', () => {
  const sql = readFileSync('supabase/migrations/202612100012_fco_goat_spin_100.sql', 'utf8');
  assert.match(sql, /create or replace function public\.fco_goat_spin_many\(p_count integer\) returns jsonb/);
  assert.match(sql, /if p_count is null or p_count < 1 or p_count > 100 then raise exception 'FCO_BAD_COUNT'/);
  assert.match(sql, /where not \(c::smallint = any\(v_claimed\)\)/, 'vẫn bỏ ô đã nhận (Ronaldo / Messi), kể cả trong cùng 100 lượt');
  assert.match(sql, /perform public\.fco_apply_fc\(uid, -total, 'goat'/, 'trừ FC một lần');
  assert.equal((sql.match(/fco_inv_grant\(/g) ?? []).length, 1, 'cộng quà một lần');
  assert.match(sql, /grant execute on function public\.fco_goat_spin_many\(integer\) to authenticated;/);
  const page = readFileSync('src/GoatPage.tsx', 'utf8');
  assert.match(page, /const HUNDRED = 100, HUNDRED_LAPS = 3;/);
  assert.match(page, /className="goat-spin is-many is-hundred" onClick=\{\(\) => spin\(HUNDRED\)\} disabled=\{!cfg \|\| closed \|\| busy \|\| short100\}/);
  assert.match(page, /const price10 = priceOf\(MANY\), price100 = priceOf\(HUNDRED\);/);
  const fast = page.slice(page.indexOf('if (got.length > MANY) {'), page.indexOf('if (got.length > 1) {'));
  assert.ok(fast.length > 0 && /later\(t, finish\);\s*return;/.test(fast), 'quay 100 lần: quét đèn rồi kết thúc, không chạy từng lượt');
  // Giá: 200 FC / lượt → 100 lượt = 20.000 FC.
  assert.equal(Array.from({ length: 100 }, (_, k) => goatNextPrice(k % 10, GOAT_PRICES)).reduce((a, b) => a + b, 0), 20000);
});

// Người dùng 2026-12-10: "các ô 3, 5 giảm xuống 50B" → chỉ đổi quà, giữ nguyên giá / tỉ lệ / ô 1 lần.
test('G.O.A.T quà ô 3 / ô 5: 50B', () => {
  const sql = readFileSync('supabase/migrations/202612100008_fco_goat_cell3_cell5_50b.sql', 'utf8');
  assert.match(sql, /\{"bp":50000000000\}, \{"bp":50000000000\}, \{"pack":"goat-prm-all-8"/, 'bản 0008: ô 3 / ô 5 = 50B (sau đó 0009 hạ xuống 30B)');
  assert.match(sql, /'once', '\[0, 5\]'::jsonb/);
  assert.match(sql, /'weights', '\[10, 50, 15, 15, 20, 15, 50, 15, 5, 0\.1\]'::jsonb/);
  assert.doesNotMatch(sql, /function public\.fco_goat_spin/, 'không đổi hàm quay');
});

// Người dùng 2026-12-10: "giảm các ô bp xuống 30 BP" — chốt qua câu hỏi: ô 2, 3, 5, 7 → 30B, ô 10 giữ 1000B.
test('G.O.A.T quà BP (bản 0009): ô 2 / 3 / 5 / 7 = 30B, ô 10 giữ 1000B', () => {
  const sql = readFileSync('supabase/migrations/202612100009_fco_goat_bp_30b.sql', 'utf8');
  assert.equal((sql.match(/\{"bp":30000000000\}/g) ?? []).length, 4);
  assert.match(sql, /\{"bp":1000000000000\}/);
  assert.match(sql, /'once', '\[0, 5\]'::jsonb/);
  assert.doesNotMatch(sql, /function public\.fco_goat_spin/, 'không đổi hàm quay');
});

// Người dùng 2026-12-10: "Giảm số bp xuống 20BP" → cùng 4 ô BP nhỏ (2, 3, 5, 7) = 20B, ô 10 giữ 1000B.
test('G.O.A.T quà BP: ô 2 / 3 / 5 / 7 = 20B, ô 10 giữ 1000B', () => {
  const sql = readFileSync('supabase/migrations/202612100010_fco_goat_bp_20b.sql', 'utf8');
  assert.equal((sql.match(/\{"bp":20000000000\}/g) ?? []).length, 4);
  assert.match(sql, /\{"bp":1000000000000\}/);
  assert.match(sql, /'once', '\[0, 5\]'::jsonb/);
  assert.doesNotMatch(sql, /function public\.fco_goat_spin/, 'không đổi hàm quay');
});

// Người dùng 2026-12-10: "nâng tỉ lệ ô số 10 lên 1%" → trọng số ô 10 từ 0.1 lên 1 (cùng thang 10, 50, 15…), quà / giá giữ nguyên.
test('G.O.A.T tỉ lệ ô 10: 1 (≈ 0,51% mỗi lượt)', async () => {
  const { goatOdds } = await import('../src/goat-play.ts');
  const sql = readFileSync('supabase/migrations/202612100011_fco_goat_cell10_weight.sql', 'utf8');
  assert.match(sql, /'weights', '\[10, 50, 15, 15, 20, 15, 50, 15, 5, 1\]'::jsonb/);
  assert.equal((sql.match(/\{"bp":20000000000\}/g) ?? []).length, 4, 'quà giữ như 0010');
  assert.doesNotMatch(sql, /function public\.fco_goat_spin/, 'không đổi hàm quay');
  assert.ok(Math.abs(goatOdds()[9] - 1 / 196) < 1e-12);
  assert.ok(Math.abs(goatOdds(undefined, [0, 5])[9] - 1 / 171) < 1e-12);
});

// Người dùng 2026-12-10: "Giải các ô bp xuống 15bp" → cùng 4 ô BP nhỏ (2, 3, 5, 7) = 15B, ô 10 giữ 1000B; giá / tỉ lệ / ô 1 lần giữ nguyên.
test('G.O.A.T quà BP: ô 2 / 3 / 5 / 7 = 15B, ô 10 giữ 1000B (từ 2026-12-22 chia 32: 468,75M / 31,25B)', () => {
  assert.deepEqual([1, 2, 4, 6].map(i => GOAT_PRIZES[i]), Array(4).fill({ bp: 15e9 / 32 }));
  assert.deepEqual(GOAT_PRIZES[9], { bp: 1000e9 / 32 });
  const sql = readFileSync('supabase/migrations/202612100013_fco_goat_bp_15b.sql', 'utf8');
  assert.equal((sql.match(/\{"bp":15000000000\}/g) ?? []).length, 4);
  assert.match(sql, /\{"bp":1000000000000\}/);
  assert.match(sql, /'weights', '\[10, 50, 15, 15, 20, 15, 50, 15, 5, 1\]'::jsonb/);
  assert.match(sql, /'once', '\[0, 5\]'::jsonb/);
  assert.doesNotMatch(sql, /function public\.fco_goat_spin/, 'không đổi hàm quay');
});

// Người dùng 2026-12-10: "Tăng cả 3 gói mức vừa" (0,9 / 0,9 / 0,31), rồi cùng ngày "Giảm tỉ lệ mở thẻ ovr cao xuống"
// → mức 'nhẹ' 0,86 / 1,45 / 0,25, rồi "giảm nhẹ xuống nữa" → 0,84 / 1,7 / 0,22.
test('G.O.A.T gói quà ô: tỉ lệ OVR cao đã giảm (0,84 / 1,7 / cấp 0,22)', async () => {
  const { PACK_ODDS, isGoatPrizePack, ovrDecayOf, priceAlphaOf, levelDecayOf, packOdds, ovr, shareCap } = await import('../src/game.ts');
  const { findPack } = await import('../src/event.ts');
  for (const id of ['goat-db-all', 'goat-prm-all-8', 'goat-itm-all-7-8']) {
    const pack = findPack(id)!;
    assert.ok(isGoatPrizePack(pack), id);
    assert.equal(ovrDecayOf(pack), PACK_ODDS.goatOvrDecay);
    assert.equal(priceAlphaOf(pack), PACK_ODDS.goatPriceAlpha);
    assert.equal(levelDecayOf(pack), PACK_ODDS.goatLevelDecay);
  }
  // Từ 2026-12-24 mỗi thẻ có trần tỷ lệ (shareCap: DB All 49 thẻ → 5,1 %, PRIME All 20 thẻ → 12,5 %) để bớt ra trùng; phần dư của các thẻ rẻ dồn lên thẻ
  // kế tiếp nên mốc đo cũ (DB ≥ 135 ≈ 8,8 %, PRIME ≥ 138 ≈ 7,5 %) không còn đạt được: chỉ 12 thẻ DB ≤ 134 và 5 thẻ PRIME ≤ 137, chạm trần hết cũng chỉ 61 % / 62,5 %.
  // Đo lại ở nhóm OVR cao nhất: DB All OVR ≥ 136 ≈ 2,9 %, PRIME All +8 OVR ≥ 139 ≈ 4,4 %.
  const share = (id: string, lv: number, min: number) => packOdds(findPack(id)!).pool.filter(r => ovr({ playerId: r.player.id, level: lv }) >= min).reduce((s, r) => s + r.chance, 0);
  const db = share('goat-db-all', 1, 136), prm = share('goat-prm-all-8', 8, 139);
  assert.ok(db > .02 && db < .035, `DB All OVR ≥ 136: ${db}`);
  assert.ok(prm > .035 && prm < .055, `PRIME All OVR ≥ 139: ${prm}`);
  for (const id of ['goat-db-all', 'goat-prm-all-8']) { const { pool } = packOdds(findPack(id)!); assert.ok(pool.every(r => r.chance <= shareCap(pool.length) + 1e-9), `${id}: không thẻ nào vượt trần`); }
  assert.ok(Math.abs(packOdds(findPack('goat-itm-all-7-8')!).levels[1].chance - .22 / 1.22) < 1e-9, 'ITM All ra +8 = 0,22 / 1,22 ≈ 18 %');
});

// Người dùng 2026-12-10: "xóa chữ trên này, thêm lịch sử nhận quà" → nút Lịch sử nhận quà thay chữ G.O.A.T trên thanh; máy chủ ghi quà đúng lúc quay (202612100016).
test('G.O.A.T lịch sử nhận quà: máy chủ ghi mỗi lần quay, game gộp quà theo loại', async () => {
  const sql = readFileSync('supabase/migrations/202612100016_fco_goat_history.sql', 'utf8');
  assert.match(sql, /create table if not exists public\.fco_goat_log/);
  assert.match(sql, /perform public\.fco_goat_log_add\(uid, 1, price, jsonb_build_array\(cell\)/, 'quay 1 lượt ghi lịch sử');
  assert.match(sql, /perform public\.fco_goat_log_add\(uid, p_count, total, cells, rewards\)/, 'quay 10 / 100 lượt ghi lịch sử');
  assert.match(sql, /p_count > 100 then raise exception 'FCO_BAD_COUNT'/, 'giữ giới hạn 100 lượt của 0012');
  assert.match(sql, /delete from public\.fco_goat_log where user_id = p_user;/, 'reset tài khoản xoá lịch sử');
  assert.match(sql, /grant execute on function public\.fco_goat_history\(\) to authenticated;/);
  const { goatHistPrizes } = await import('../src/goat-play.ts');
  const B = 1e9;
  const got = goatHistPrizes([{ pack: 'goat-db-all', count: 1 }, { bp: 15 * B }, { pack: 'goat-db-all', count: 1 }, null, { bp: 1000 * B }, { pack: 'goat-prm-all-8', count: 1 }] as never);
  assert.deepEqual(got.map(p => p.kind), ['pack', 'pack', 'bp']);
  assert.match(got[0].text, / x2$/);
  assert.doesNotMatch(got[1].text, / x\d/);
  assert.match(got[2].text, /BP$/);
  const page = readFileSync('src/GoatPage.tsx', 'utf8'), app = readFileSync('src/App.tsx', 'utf8'), wallet = readFileSync('src/wallet.ts', 'utf8');
  assert.doesNotMatch(page, /goat-bar-title/, 'bỏ chữ G.O.A.T trên thanh');
  assert.match(page, /className="goat-bar-history" onClick=\{\(\) => setHistOpen\(true\)\}/);
  assert.match(app, /loadHistory=\{fetchGoatHistory\}/);
  assert.match(wallet, /export const fetchGoatHistory = \(\) => call<GoatHistRow\[\]>\('fco_goat_history'\);/);
});

// Người dùng 2026-12-10: "Thêm banner GOAT ngoài trang chủ" → banner G.O.A.T đứng đầu băng chuyền trang chủ, cùng điều kiện mở với menu Sự kiện.
test('G.O.A.T banner trang chủ: đứng đầu băng chuyền, bấm vào sự kiện, ẩn với người chơi khi sự kiện chưa mở', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /\.\.\.\(EVENT_GOAT_ENABLED \|\| EVENT_GOAT_PREVIEW \? \[\{ key: 'goat', node: <GoatHomeBanner onOpen=\{\(\) => switchView\('goat'\)\}\/> \}\] : \[\]\),\s*(\/\/[^\n]*\n\s*)?\.\.\.\(EVENT_BILAC_ENABLED \? \[\{ key: 'bilac'/);
});
