import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { TIERS, defaultPacks, players, seasons } from '../src/game.ts';
import { seasonShort } from '../src/badges.tsx';
import { SEASON_IDS } from '../src/admin/pack-rules.ts';
import { EXCLUSIVE_SEASONS, seasonFullName } from '../src/season-names.ts';
import { NO_SYSTEM_SALE_TIERS } from '../src/market.ts';
import { FILL_FROM_LATEST } from '../src/latest-season.ts';
import { getTeamLogo } from '../src/teamLogos.ts';
import { assetGroup } from '../src/asset-groups.ts';
import { goldTraitOf, GOLD_GK_TRAITS } from '../src/gold-traits.ts';
import { extraOf } from '../src/player-extra.ts';
import { physicalOf } from '../src/physical.ts';
import { isCustomCard } from '../src/custom-cards.ts';
import { customDefaultOf, minifaceOptions, portraitOf } from '../src/portraits.ts';

// Mùa PXR (PHOENIX RISING, mùa độc quyền TFC VIP, người dùng 2026-12-15): ảnh gói / hầm / logo phượng hoàng, khung mùa động (outputs/Phoenix.webp),
// khung thẻ trống động (C:\workspace\phoenix\Phoenix-V6.webp, không đổi màu) — scripts/import-pxr.py; cầu thủ thêm sau.
const base = defaultPacks.find(p => p.id === 'pxr')!;
const webpSize = (path: string) => {
  const b = readFileSync(path);
  assert.equal(b.toString('ascii', 12, 16), 'VP8X', `${path}: WebP động phải có khối VP8X`);
  return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3), b.includes(Buffer.from('ANMF')) ? 1 : 0];
};

test('Mùa PXR: đứng sau DB trong TIERS (25UCL thêm sau, 2026-12-22), tên mùa Phoenix Rising, độc quyền TFC VIP, hệ thống không bán, gói ALL', () => {
  assert.equal(TIERS.indexOf('ucl25'), TIERS.indexOf('pxr') + 1);
  assert.equal(TIERS.indexOf('pxr'), TIERS.indexOf('db') + 1);
  assert.ok((SEASON_IDS as readonly string[]).includes('pxr'));
  assert.equal(seasons.pxr, 'PXR');
  assert.equal(seasonShort('pxr'), 'PXR');
  assert.equal(seasonFullName('pxr'), 'Phoenix Rising');
  assert.ok(EXCLUSIVE_SEASONS.has('pxr'), 'PXR là mùa độc quyền TFC VIP (nút riêng ở TTCN)');
  assert.ok(NO_SYSTEM_SALE_TIERS.has('pxr'), 'hệ thống không bán thẻ PXR như MY / DB');
  assert.ok(FILL_FROM_LATEST.has('pxr'));
  assert.deepEqual(base.weights, TIERS.map(t => t === 'pxr' ? 100 : 0));
  for (const p of defaultPacks) assert.equal(p.weights.length, TIERS.length, p.id);
  assert.match(readFileSync('src/admin/PackAdmin.tsx', 'utf8'), /pxr: 'PHOENIX RISING'/);
});

test('Mùa PXR: ảnh gói / hầm / logo đội, khung mùa ĐỘNG 76×60, khung thẻ trống ĐỘNG có alpha + khung tĩnh giữ để dựng thẻ', () => {
  for (const path of [base.back, base.tunnel, '/assets/pxr-team.webp']) assert.ok(path && existsSync(`public${path.replace(/^\/FCO/, '')}`), path);
  assert.equal(getTeamLogo({ ...players[0], tier: 'pxr' })!.replace(/^\/FCO/, ''), '/assets/pxr-team.webp');
  // Khung mùa: WebP động 76×60 (cỡ mọi khung mùa), nạp qua season-badges.css như các mùa khác.
  assert.match(readFileSync('src/season-badges.css', 'utf8'), /\.season-tag-pxr\{--season-img:url\(\/assets\/seasons\/pxr\.webp\)\}/);
  assert.deepEqual(webpSize('public/assets/seasons/pxr.webp'), [76, 60, 1]);
  // Khung thẻ trống động: dùng chung mọi thẻ PXR (CARD_ANIM), tải khi thẻ hiện, không quá nặng (khung MY ~1,8 MB).
  assert.deepEqual(webpSize('public/assets/pxr-frame-anim.webp'), [300, 448, 1]);
  assert.ok(readFileSync('public/assets/pxr-frame-anim.webp').length < 2_200_000);
  assert.match(readFileSync('src/App.tsx', 'utf8'), /pxr: \{ frame: asset\('\/assets\/pxr-frame-anim\.webp'\), over: '\/assets\/pxr-over\/' \}/);
  assert.equal(assetGroup('pxr-frame-anim.webp'), 'demand');
  assert.equal(assetGroup('pxr-over/4900.webp'), 'demand');
  assert.ok(existsSync('scripts/data/pxr-frame.png') && existsSync('scripts/data/pxr-badge.png') && existsSync('scripts/data/pxr-badge-anim.webp'));
  assert.match(readFileSync('src/main.tsx', 'utf8'), /import '\.\/pxr-cards\.css';/);
  assert.match(readFileSync('scripts/compose-pack.py', 'utf8'), /'pxr': dict\(art='pxr-back\.png', card=\(/);
});
// Người dùng 2026-12-15: danh sách 31 cầu thủ (hàng công 11, tiền vệ 9, hậu vệ 8, thủ môn 3), "Ovr cao nhất 139" (scripts/data/pxr.csv, import-pxr-cards.py).
const roster = () => players.filter(p => p.tier === 'pxr' && !isCustomCard(p.id));
test('Mùa PXR: 31 thẻ id 4855–4885 theo thứ tự người dùng gửi, OVR cao nhất 139, có thẻ MY / DB thì OVR + 1', () => {
  const r = roster();
  assert.equal(r.length, 31);
  assert.deepEqual([r[0].id, r.at(-1)!.id], [4855, 4885]);
  assert.deepEqual([r[0].name, r[2].name, r[10].name, r[11].name, r[20].name, r[28].name, r[30].name], ['Cristiano Ronaldo', 'L. Messi', 'Vini Jr.', 'K. De Bruyne', 'V. van Dijk', 'P. Čech', 'E. Martínez']);
  assert.equal(new Set(r.map(p => p.name)).size, 31);
  assert.equal(Math.max(...r.map(p => p.ovr)), 139);
  // Người dùng 2026-12-16: nâng Ronaldo (4856), Z. Ibrahimović (4860), R. Gullit (4874) lên OVR 139 ở +1 (bỏ luật MY / DB + 1 cho 3 thẻ này).
  assert.deepEqual(r.filter(p => p.ovr === 139).map(p => p.name), ['Cristiano Ronaldo', 'Ronaldo', 'L. Messi', 'Z. Ibrahimović', 'R. Gullit']);
  assert.deepEqual(r.filter(p => p.pos === 'GK').map(p => p.name), ['P. Čech', 'E. van der Sar', 'E. Martínez']);
  for (const p of r) {
    const sp = players.filter(x => (x.tier === 'my' || x.tier === 'db') && x.name === p.name && x.nation === p.nation);
    if (sp.length && ![4856, 4860, 4874].includes(p.id)) assert.equal(p.ovr, Math.max(...sp.map(x => x.ovr)) + 1, p.name);
    // cùng tên + quốc tịch với thẻ mùa khác → ngày sinh / thể hình / chân dung lấy được qua FILL_FROM_LATEST
    assert.ok(players.some(x => x.tier !== 'pxr' && x.name === p.name && x.nation === p.nation), `${p.name}: không khớp thẻ nào`);
    assert.match(p.cardFace!, [4856, 4860, 4874].includes(p.id) ? /-card-v3\.webp$/ : /-card-v2\.webp$/);
    assert.ok(existsSync(`public${p.cardFace!.replace(/^\/FCO/, '')}`), p.cardFace);
    assert.ok(existsSync(`public/assets/pxr-over/${p.id}${[4856, 4860, 4874].includes(p.id) ? '-v3' : '-v2'}.webp`), `lớp khung động ${p.id}`); // cùng đuôi với ảnh thẻ (overRev trong App.tsx); vẽ lại chữ vị trí hết răng cưa 2026-12-27
    assert.equal(p.teamLogo!.replace(/^\/FCO/, ''), '/assets/pxr-team.webp');
  }
  assert.equal(base.range, `${Math.min(...r.map(p => p.ovr))}–139`);
  const prices = JSON.parse(readFileSync('src/player-prices.json', 'utf8')).players;
  const avg = r.reduce((s, p) => s + prices[p.id][0], 0) / r.length;
  assert.ok(Math.abs(base.price / avg - .0445) < .001, 'giá gói ≈ 4,45% giá +1 trung bình');
  // Chạm trần PRICE_CAP (8 triệu tỷ, +14 … +16 từ 2026-12-22) thì các cấp trên bằng nhau.
  for (const p of r) assert.ok(prices[p.id].every((v: number, i: number, a: number[]) => i === 0 || v > a[i - 1] || v === 8e15), `${p.name}: giá tăng theo cấp`);
});

test('Thẻ PXR: CSA vàng (GK chỉ CSA thủ môn), ngày sinh, chiều cao; máy chủ biết mùa + không bán hệ thống', () => {
  for (const p of roster()) {
    const g = goldTraitOf(p.id);
    assert.ok(g, `${p.name}: thiếu CSA vàng`);
    assert.equal((GOLD_GK_TRAITS as readonly string[]).includes(g.id), p.pos === 'GK', `${p.name}: ${g.id}`);
    assert.ok(extraOf(p.id)?.birth, `${p.name}: thiếu ngày sinh`);
    assert.ok(physicalOf(p.id)?.height, `${p.name}: thiếu chiều cao`);
  }
  const sql = readFileSync('supabase/migrations/202612150004_fco_season_pxr.sql', 'utf8');
  for (const p of roster()) assert.match(sql, new RegExp(`\\(${p.id},'pxr'\\)`));
  assert.match(sql, /\('PXR', 4855, 4885\)/);
});

test('PXR: miniface độc quyền (người dùng 2026-12-15, đủ 31 ảnh) là mặc định của thẻ PXR, chọn được ở thẻ khác cùng cầu thủ', () => {
  const pxr = roster();
  for (const p of pxr) {
    const id = customDefaultOf(p.id);
    assert.match(id ?? '', /^pxr-[a-z0-9]+(-[a-z0-9]+)*$/, p.name);
    assert.ok(id!.length <= 40, id);
    assert.deepEqual(webpSize(`public/assets/portraits/custom/${id}.webp`).slice(0, 2), [240, 240], id);
    assert.match(portraitOf(p.id) ?? '', new RegExp(`/portraits/custom/${id}\\.webp$`));
  }
  assert.equal(pxr.filter(p => customDefaultOf(p.id)).length, 31);
  // Thẻ mùa khác cùng cầu thủ: không đổi mặc định, nhưng có thêm lựa chọn PXR.
  const messi = players.find(p => p.name === 'L. Messi' && p.tier === 'eternal')!;
  assert.notEqual(customDefaultOf(messi.id), 'pxr-l-messi');
  assert.ok(minifaceOptions(messi).some(o => o.value === 'pxr-l-messi' && o.label === 'PXR'));
  assert.match(readFileSync('src/portraits.ts', 'utf8'), /LABEL_ONLY_TIERS: ReadonlySet<string> = new Set\(\[[^\]]*'pxr'\]\)/);
});

test('PXR: khung Thông tin cầu thủ riêng pd-pxr (người dùng 2026-12-15) — giấy kem trùng mép bảng, viền + phượng hoàng ngoài bảng', () => {
  assert.match(readFileSync('src/App.tsx', 'utf8'), /t === 'pxr' \? 'pd-modal pd-pxr'/);
  assert.match(readFileSync('src/PlayerDetail.tsx', 'utf8'), /host\.classList\.toggle\('pd-pxr', p\.tier === 'pxr'\)/);
  const css = readFileSync('src/player-detail.css', 'utf8');
  assert.match(css, /\.pd-modal\.pd-pxr \.modal-panel::before\{[^}]*url\(\/assets\/pd-pxr-frame\.webp\)/);
  assert.match(css, /\.pd-modal\.pd-pxr \.modal-panel::before\{[^}]*left:-16\.5%;top:-20%;width:128%;height:149\.814%/);
  // ảnh 1536×1206: giấy kem (198,161)–(1398,966) → vị trí ::before ở trên
  assert.deepEqual(webpSize('public/assets/pd-pxr-frame.webp').slice(0, 2), [1536, 1206]);
  assert.ok(existsSync('scripts/data/pd-pxr-frame-src.png'));
});

test('PXR có số thứ tự sở hữu #n như EL / MY (người dùng 2026-12-15): máy chủ cấp cho 31 cầu thủ PXR, thẻ hiện "#n" chữ nghiêng', () => {
  const sql = readFileSync('supabase/migrations/202612150010_fco_pxr_serial.sql', 'utf8');
  const ids = roster().map(p => p.id);   // thẻ riêng mùa PXR (5655…) không đánh số
  assert.ok(sql.includes(`generate_series(${Math.min(...ids)}, ${Math.max(...ids)})`), 'dãy số phủ đúng mọi id PXR');
  assert.equal(Math.max(...ids) - Math.min(...ids) + 1, ids.length, 'id PXR liền nhau');
  assert.match(sql, /not public\.fco_is_sub\(s\.user_id\)/, 'acc phụ không đánh số bù');
  assert.match(readFileSync('src/App.tsx', 'utf8'), /player\.tier === 'pxr' \|\| player\.tier === 'bluelock'\) && Number\.isInteger\(card\.serial\)/);
  const css = readFileSync('src/pxr-cards.css', 'utf8').match(/\.season-pxr \.card-serial\{[^}]+\}/)?.[0];
  assert.ok(css && css.includes('position:absolute') && css.includes('font-style:italic'));
  assert.ok(readFileSync('scripts/import-pxr-cards.py', 'utf8').includes(css), 'import-pxr-cards.py ghi lại đúng luật này khi dựng lại thẻ');
});
