import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { TIERS, customPack, defaultPacks, draw, isPackAvailable, ovr, packOdds, players, seasons } from '../src/game.ts';
import { seasonShort } from '../src/badges.tsx';
import { SEASON_IDS } from '../src/admin/pack-rules.ts';
import { EXCLUSIVE_SEASONS, seasonFullName } from '../src/season-names.ts';
import { NO_SYSTEM_SALE_TIERS } from '../src/market.ts';
import { FILL_FROM_LATEST } from '../src/latest-season.ts';
import { getTeamLogo } from '../src/teamLogos.ts';
import { assetGroup } from '../src/asset-groups.ts';
import { goldTraitOf, goldSlotsFor, GOLD_GK_TRAITS } from '../src/gold-traits.ts';
import { extraOf } from '../src/player-extra.ts';
import { physicalOf } from '../src/physical.ts';
import { isCustomCard } from '../src/custom-cards.ts';
import { portraitOf } from '../src/portraits.ts';
import { SEASON_PRICE_FACTOR } from '../src/group-price.ts';
import { frameFor } from '../src/card-geometry.ts';

// Mùa BLUE LOCK (mùa độc quyền TFC VIP, người dùng 2026-12-23: ảnh gói + danh sách 102 cầu thủ, "chỉ tối đa mức +1 là 139", "này là mùa độc quyền TFC"):
// khung thẻ 3D Break Limit (Blender), khung mùa động, ảnh gói người dùng gửi — scripts/import-bluelock.py + import-bluelock-cards.py.
const base = defaultPacks.find(p => p.id === 'bluelock')!;
const webpSize = (path: string) => {
  const b = readFileSync(path);
  assert.equal(b.toString('ascii', 12, 16), 'VP8X', `${path}: WebP động phải có khối VP8X`);
  return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3), b.includes(Buffer.from('ANMF')) ? 1 : 0];
};
const roster = () => players.filter(p => p.tier === 'bluelock' && !isCustomCard(p.id));

test('Mùa BLUE LOCK: tier cuối TIERS, nhãn BL, tên mùa Blue Lock, độc quyền TFC VIP, hệ thống không bán, giá ×1,5, gói ALL', () => {
  assert.equal(TIERS.indexOf('bluelock'), TIERS.indexOf('ty26n') + 1);
  assert.ok((SEASON_IDS as readonly string[]).includes('bluelock'));
  assert.equal(seasons.bluelock, 'BL');
  assert.equal(seasonShort('bluelock'), 'BL');
  assert.equal(seasonFullName('bluelock'), 'Blue Lock');
  assert.ok(EXCLUSIVE_SEASONS.has('bluelock'), 'BLUE LOCK là mùa độc quyền TFC VIP (nút riêng ở TTCN)');
  assert.ok(NO_SYSTEM_SALE_TIERS.has('bluelock'), 'hệ thống không bán thẻ BLUE LOCK như MY / DB / PXR');
  assert.ok(FILL_FROM_LATEST.has('bluelock'));
  assert.equal(SEASON_PRICE_FACTOR.bluelock, SEASON_PRICE_FACTOR.pxr);
  assert.deepEqual(base.weights, TIERS.map(t => t === 'bluelock' ? 100 : 0));
  for (const p of defaultPacks) assert.equal(p.weights.length, TIERS.length, p.id);
  assert.match(readFileSync('src/admin/PackAdmin.tsx', 'utf8'), /bluelock: 'BLUE LOCK'/);
  // ô CSA vàng tự chọn như MY / DB: +5 / +7 / +11 / +14, không có ô +10 (chỉ PXR)
  assert.deepEqual(goldSlotsFor('bluelock'), goldSlotsFor('my'));
});

test('Mùa BLUE LOCK: ảnh gói / hầm / logo đội, khung mùa ĐỘNG 76×60, khung thẻ ĐỘNG có alpha + khung tĩnh giữ để dựng thẻ', () => {
  for (const path of [base.back, base.tunnel, '/assets/bluelock-team.webp']) assert.ok(path && existsSync(`public${path.replace(/^\/FCO/, '')}`), path);
  assert.equal(getTeamLogo({ ...players[0], tier: 'bluelock' })!.replace(/^\/FCO/, ''), '/assets/bluelock-team.webp');
  assert.match(readFileSync('src/season-badges.css', 'utf8'), /\.season-tag-bluelock\{--season-img:url\(\/assets\/seasons\/bluelock\.webp\)\}/);
  assert.deepEqual(webpSize('public/assets/seasons/bluelock.webp'), [76, 60, 1]);
  // Khung thẻ động dùng chung mọi thẻ BLUE LOCK (CARD_ANIM), tải khi thẻ hiện.
  assert.deepEqual(webpSize('public/assets/bluelock-frame-anim.webp'), [300, 450, 1]);
  assert.ok(readFileSync('public/assets/bluelock-frame-anim.webp').length < 3_600_000);
  assert.match(readFileSync('src/App.tsx', 'utf8'), /bluelock: \{ frame: asset\('\/assets\/bluelock-frame-anim\.webp'\), over: '\/assets\/bluelock-over\/' \}/);
  assert.equal(assetGroup('bluelock-frame-anim.webp'), 'demand');
  assert.equal(assetGroup('bluelock-over/5553.webp'), 'demand');
  assert.ok(existsSync('scripts/data/bluelock-frame.png') && existsSync('scripts/data/bluelock-badge.png') && existsSync('scripts/data/bluelock-badge-anim.webp'));
  assert.match(readFileSync('src/main.tsx', 'utf8'), /import '\.\/bluelock-cards\.css';/);
  assert.match(readFileSync('scripts/compose-pack.py', 'utf8'), /'bluelock': dict\(art='bluelock-back\.png', card=\(/);
  assert.deepEqual([...frameFor('bluelock').asset], [504, 756]);
});

test('Mùa BLUE LOCK: 102 thẻ id 5553–5654 theo thứ tự người dùng gửi, OVR cao nhất 139, cùng thang với PXR', () => {
  const r = roster();
  assert.equal(r.length, 102);
  assert.deepEqual([r[0].id, r.at(-1)!.id], [5553, 5654]);
  assert.equal(r.at(-1)!.id - r[0].id + 1, r.length, 'id liền nhau');
  assert.deepEqual([r[0].name, r[4].name, r[8].name, r[45].name, r[96].name, r[100].name, r[101].name], ['T. Müller', 'L. Messi', 'Cristiano Ronaldo', 'Hulk', 'M. Neuer', 'Isco', 'G. Müller']);
  assert.equal(new Set(r.map(p => `${p.name}|${p.nation}`)).size, 102);
  assert.equal(Math.max(...r.map(p => p.ovr)), 139, 'người dùng: tối đa mức +1 là 139');
  assert.deepEqual(r.filter(p => p.ovr === 139).map(p => p.name), ['L. Messi', 'Cristiano Ronaldo', 'Z. Ibrahimović', 'R. Gullit', 'Ronaldo']);
  assert.deepEqual(r.filter(p => p.pos === 'GK').map(p => p.name), ['M. Neuer', 'Casillas', 'G. Buffon', 'T. Courtois']);
  for (const p of r) {
    const same = (tiers: string[]) => players.filter(x => tiers.includes(x.tier) && x.name === p.name && x.nation === p.nation && !isCustomCard(x.id));
    const pxr = same(['pxr']), sp = same(['my', 'db']);
    if (pxr.length) assert.equal(p.ovr, pxr[0].ovr, `${p.name}: có thẻ PXR thì bằng PXR`);
    else if (sp.length) assert.equal(p.ovr, Math.min(139, Math.max(...sp.map(x => x.ovr)) + 1), `${p.name}: MY / DB + 1`);
    if (p.name !== 'Hulk') assert.ok(players.some(x => x.tier !== 'bluelock' && x.name === p.name && x.nation === p.nation), `${p.name}: không khớp thẻ nào`);
    assert.ok(existsSync(`public${p.cardFace!.replace(/^\/FCO/, '')}`), p.cardFace);
    assert.ok(existsSync(`public/assets/bluelock-over/${p.id}-v2.webp`), `lớp khung động ${p.id}`);
    assert.equal(p.teamLogo!.replace(/^\/FCO/, ''), '/assets/bluelock-team.webp');
  }
  assert.equal(base.range, `${Math.min(...r.map(p => p.ovr))}–139`);
  const prices = JSON.parse(readFileSync('src/player-prices.json', 'utf8')).players;
  const avg = r.reduce((s, p) => s + prices[p.id][0], 0) / r.length;
  assert.ok(Math.abs(base.price / avg - .0445) < .001, 'giá gói ≈ 4,45% giá +1 trung bình');
  for (const p of r) assert.ok(prices[p.id].every((v: number, i: number, a: number[]) => i === 0 || v > a[i - 1] || v === 8e15), `${p.name}: giá tăng theo cấp`);
});

test('Thẻ BLUE LOCK: CSA vàng (GK chỉ CSA thủ môn), ngày sinh, chiều cao, chân dung; máy chủ biết mùa + không bán hệ thống + số thứ tự + ô CSA', () => {
  for (const p of roster()) {
    const g = goldTraitOf(p.id);
    assert.ok(g, `${p.name}: thiếu CSA vàng`);
    assert.equal((GOLD_GK_TRAITS as readonly string[]).includes(g.id), p.pos === 'GK', `${p.name}: ${g.id}`);
    assert.ok(extraOf(p.id)?.birth, `${p.name}: thiếu ngày sinh`);
    assert.ok(physicalOf(p.id)?.height, `${p.name}: thiếu chiều cao`);
    assert.ok(portraitOf(p.id), `${p.name}: thiếu miniface`);   // Hulk: chân dung p237189362 tải từ máy chủ ảnh Nexon (người dùng 2026-12-23 "Thêm ảnh chân dung cho Hulk")
  }
  const sql = readFileSync('supabase/migrations/202612230011_fco_season_bluelock.sql', 'utf8');
  for (const p of roster()) assert.match(sql, new RegExp(`\\(${p.id},'bluelock'\\)`));
  assert.match(sql, /\('BL', 5553, 5654\)/);
  assert.ok(sql.includes('generate_series(5553, 5654)'), 'số thứ tự sở hữu phủ đúng mọi id');
  assert.match(sql, /''PXR'', ''BL''\)/, "fco_gold_card nhận mùa 'BL'");
  assert.match(readFileSync('src/App.tsx', 'utf8'), /player\.tier === 'bluelock'\) && Number\.isInteger\(card\.serial\)/);
  const css = readFileSync('src/bluelock-cards.css', 'utf8').match(/\.season-bluelock \.card-serial\{[^}]+\}/)?.[0];
  assert.ok(css && css.includes('position:absolute') && css.includes('font-style:italic'));
});

test('Gói BL (ALL) mở được, chỉ ra thẻ BLUE LOCK, thẻ +1 không vượt 139', () => {
  assert.ok(isPackAvailable(base));
  assert.equal(packOdds(base).pool.length, roster().length);
  for (const r of [.01, .5, .99]) assert.equal(players.find(p => p.id === draw(base, () => r).playerId)!.tier, 'bluelock');
  assert.equal(Math.max(...roster().map(p => ovr({ playerId: p.id, level: 1 }))), 139, 'người dùng: "chỉ tối đa mức +1 là 139"');
});

test('BLUE LOCK có hiệu ứng khi đưa vào sân (người dùng 2026-12-23): ngũ giác + vòng xích + lửa xanh + sét + mảnh vỡ, lửa vẫn là thẻ <b> thứ 4–8', () => {
  const tsx = readFileSync('src/LineupBoard.tsx', 'utf8'), css = readFileSync('src/lineup.css', 'utf8');
  const line = tsx.split('\n').find(l => l.includes("tier === 'bluelock'"))!;
  assert.ok(line, 'SeasonAura phải có nhánh bluelock');
  assert.match(line, /lu-aura is-bluelock.*lu-aura-rune"\/><b className="lu-aura-rune2"\/><b className="lu-aura-ring"\/>\{Array\.from\(\{ length: 5 \}.*lu-aura-flame.*lu-aura-bolt.*length: 6 \}.*lu-aura-shard.*length: 12 \}/);
  for (const sel of ['.lu-aura.is-bluelock{', '.lu-aura.is-bluelock .lu-aura-rune{', '.lu-aura.is-bluelock .lu-aura-rune2{', '.lu-aura.is-bluelock .lu-aura-flame{', '.lu-aura-shard{', '@keyframes lu-shard-x', '@keyframes lu-shard-y']) assert.ok(css.includes(sel), sel);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.lu-aura\.is-bluelock i,\.lu-aura-shard/);
});

test('Ảnh gói BL bè ngang (.802) hiển thị cao bằng các gói chuẩn (người dùng 2026-12-23 "ảnh gói BL nhỏ hơn các gói khác"): Pack.backAspect + lớp is-wide', () => {
  const b = readFileSync('public/assets/bluelock-back.webp'), w = 1 + b.readUIntLE(24, 3), h = 1 + b.readUIntLE(27, 3);
  assert.ok(Math.abs(w / h - base.backAspect!) < .005, `backAspect ${base.backAspect} phải khớp tỉ lệ ảnh ${w}×${h}`);
  // gói tự ghép từ mùa BLUE LOCK (compose-pack.py giữ nguyên khung ảnh gốc) cũng bè ngang; gói mùa khác thì không
  const data = { id: 't', name: 't', short: 't', title: '', minOvr: null, levels: [1, 1] as [number, number], price: 1, description: '', range: '', back: '/assets/custom/t-back.webp', published: true };
  assert.equal(customPack({ ...data, seasons: ['bluelock'] }).backAspect, base.backAspect);
  assert.equal(customPack({ ...data, seasons: ['pxr'] }).backAspect, undefined);
  for (const p of defaultPacks) if (p.id !== 'bluelock') assert.equal(p.backAspect, undefined, p.id);
  const css = readFileSync('src/styles.css', 'utf8');
  assert.match(css, /\.tm-back-img\.is-wide\{[^}]*height:min\(100cqh,100cqw \/ \.663\)[^}]*var\(--ba\)/);
  assert.match(css, /\.pack-img-back\.is-wide\{[^}]*height:100%[^}]*aspect-ratio:var\(--ba\)/);
  assert.match(readFileSync('src/App.tsx', 'utf8'), /tm-back-img\$\{pack\.backAspect \? ' is-wide' : ''\}/);
  assert.match(readFileSync('src/PackImage.tsx', 'utf8'), /pack-img-back\$\{pack\.backAspect \? ' is-wide' : ''\}/);
});

test('BLUE LOCK: khung Thông tin cầu thủ riêng pd-bl (người dùng 2026-12-23) — giấy trùng mép bảng, viền thép + ổ khoá + xích ngoài bảng, nút đóng tránh ổ khoá', () => {
  assert.match(readFileSync('src/App.tsx', 'utf8'), /t === 'bluelock' \? 'pd-modal pd-bl'/);
  const tsx = readFileSync('src/PlayerDetail.tsx', 'utf8');
  assert.match(tsx, /host\.classList\.toggle\('pd-bl', p\.tier === 'bluelock'\)/);
  assert.match(tsx, /const standard = !\[[^\]]*'bluelock'\]\.includes\(p\.tier\)/);
  const css = readFileSync('src/player-detail.css', 'utf8');
  assert.match(css, /\.pd-modal\.pd-bl \.modal-panel::before\{[^}]*url\(\/assets\/pd-bluelock-frame\.webp\)/);
  assert.match(css, /\.pd-modal\.pd-bl \.modal-panel::before\{[^}]*left:-6\.637%;top:-14\.396%;width:113\.274%;height:127\.253%/);
  assert.match(css, /\.pd-modal\.pd-bl \.pd-bar \.icon-button\{margin-right:96px\}/);
  const b = readFileSync('public/assets/pd-bluelock-frame.webp');
  assert.deepEqual([1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)], [1536, 1158]);
  assert.ok(existsSync('scripts/data/pd-bluelock-frame-src.png'));
  assert.equal(assetGroup('pd-bluelock-frame.webp'), 'background', 'nền khung chỉ hiện khi mở thẻ BL: tải dần, không chặn màn tải');
});

// Miniface BLUE LOCK (người dùng 2026-12-23 "Thêm mini face cho mùa BL" + thư mục 102 ảnh nhân vật + cầu thủ): mỗi thẻ một ảnh riêng
// portraits/custom/bl-<tên>.webp (scripts/import-bluelock-faces.py, bảng khớp scripts/data/bluelock-faces.json), nhãn 'BL', chỉ khớp theo nhãn mùa.
test('BLUE LOCK: cả 102 thẻ dùng miniface riêng người dùng gửi', () => {
  const custom = JSON.parse(readFileSync(new URL('../src/minifaces-custom.json', import.meta.url), 'utf8')).items as Record<string, { person: string; label: string; file?: string; card?: number }>;
  const map = JSON.parse(readFileSync(new URL('../scripts/data/bluelock-faces.json', import.meta.url), 'utf8')) as Record<string, string>;
  const bl = players.filter(p => p.tier === 'bluelock');
  const keys = Object.keys(custom).filter(k => k.startsWith('bl-'));
  assert.equal(keys.length, 102);
  assert.equal(Object.keys(map).length, 102);
  assert.equal(new Set(Object.values(map)).size, 102, 'mỗi ảnh chỉ dùng cho một thẻ');
  for (const k of keys) {
    assert.equal(custom[k].label, 'BL', k);
    assert.equal(custom[k].file, undefined, `${k}: không mượn ảnh mùa khác`);
    assert.equal(custom[k].card, undefined, `${k}: khớp theo tên + nhãn mùa, không gắn mã thẻ`);
    assert.ok(existsSync(new URL(`../public/assets/portraits/custom/${k}.webp`, import.meta.url)), `${k}.webp`);
  }
  const used = new Set<string>();
  for (const p of bl) {
    assert.ok(map[p.id], `${p.name}: thiếu ảnh trong bảng khớp`);
    const src = portraitOf(p.id) ?? '';
    const m = /\/assets\/portraits\/custom\/(bl-[a-z0-9-]+)\.webp$/.exec(src);
    assert.ok(m, `${p.name}: miniface phải là ảnh BLUE LOCK, đang là ${src}`);
    assert.equal(custom[m![1]].person, `${p.name}|${p.nation ?? ''}`, p.name);
    used.add(m![1]);
  }
  assert.equal(used.size, 102, 'không thẻ nào dùng chung miniface');
  // Miniface BL không lọt sang thẻ mùa khác của cùng cầu thủ.
  const other = players.find(p => p.tier !== 'bluelock' && p.name === 'L. Messi')!;
  assert.doesNotMatch(portraitOf(other.id) ?? '', /custom\/bl-/);
  assert.match(readFileSync(new URL('../src/player-detail.css', import.meta.url), 'utf8'), /portraits\/custom\/bl-"\]\{max-width:80%;max-height:80%\}/);
});

// Ảnh trên mặt thẻ (người dùng 2026-12-23 "đưa luôn các ảnh này lên mặt thẻ BL"): thẻ in ảnh nhân vật + cầu thủ thay chân dung FC; script dựng thẻ
// bắt buộc có --faces (thiếu thì thẻ quay về chân dung cũ) và đặt ảnh lệch phải để cột OVR / vị trí không đè lên mặt nhân vật.
test('BLUE LOCK: mặt thẻ in ảnh nhân vật + cầu thủ người dùng gửi', () => {
  const py = readFileSync(new URL('../scripts/import-bluelock-cards.py', import.meta.url), 'utf8');
  assert.match(py, /if FACES is None and ONLY_WRITE != set\(\): sys\.exit\(/);
  assert.match(py, /OWN, OWN_X0 = 250, 146/);
  assert.match(py, /def face_of\(pid, row\):\s+own = own_face\(pid\)\s+if own: return own/);
  for (const p of players.filter(p => p.tier === 'bluelock')) {
    assert.match(p.cardFace!, /-card-v2\.webp$/); // vẽ lại chữ vị trí hết răng cưa 2026-12-27; lớp trên lấy cùng đuôi (overRev trong App.tsx)
    assert.ok(existsSync(new URL(`../public/assets/bluelock-${p.id}-card-v2.webp`, import.meta.url)), `thẻ ${p.id}`);
    assert.ok(existsSync(new URL(`../public/assets/bluelock-over/${p.id}-v2.webp`, import.meta.url)), `lớp trên ${p.id}`);
  }
});
