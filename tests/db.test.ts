import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { TIERS, defaultPacks, players, seasons } from '../src/game.ts';
import { seasonShort } from '../src/badges.tsx';
import { SEASON_IDS } from '../src/admin/pack-rules.ts';
import { EXCLUSIVE_SEASONS, seasonFullName } from '../src/season-names.ts';
import { NO_SYSTEM_SALE_TIERS } from '../src/market.ts';
import { getTeamLogo } from '../src/teamLogos.ts';
import { GOLD_GK_TRAITS, goldSlotOpen, goldSlotsFor, goldTraitOf } from '../src/gold-traits.ts';
import { extraOf } from '../src/player-extra.ts';
import { physicalOf } from '../src/physical.ts';
import { isCustomCard } from '../src/custom-cards.ts';

// Thẻ mùa DB ra từ gói (49 thẻ 4785–4833); thẻ riêng sự kiện Tạo thẻ mang tier db (MinhLve 4850, 2026-12-14) có test riêng ở custom-cards.test.ts.
const dbSeason = () => players.filter(p => p.tier === 'db' && !isCustomCard(p.id));

// Mùa DB (DRAGON BALL, mùa độc quyền TFC VIP, 2026-12-09): tài nguyên từ scripts/import-db.py; người dùng gửi cầu thủ sau.
const base = defaultPacks.find(p => p.id === 'db')!;

test('Mùa DB: đứng sau MY trong TIERS, tên mùa, độc quyền TFC VIP, gói ALL, ảnh gói / hầm / logo / huy hiệu mùa, khung thẻ trống giữ để dựng thẻ', () => {
  assert.equal(TIERS.indexOf('db'), TIERS.indexOf('my') + 1);
  assert.equal(TIERS.indexOf('pxr'), TIERS.indexOf('db') + 1, 'PXR (2026-12-15) đứng ngay sau DB');
  assert.ok((SEASON_IDS as readonly string[]).includes('db'));
  assert.equal(seasons.db, 'DB');
  assert.equal(seasonShort('db'), 'DB');
  assert.equal(seasonFullName('db'), 'Dragon Ball');
  assert.ok(EXCLUSIVE_SEASONS.has('db'), 'DB là mùa độc quyền TFC VIP (nút riêng ở TTCN)');
  assert.ok(NO_SYSTEM_SALE_TIERS.has('db'), 'hệ thống không bán thẻ DB như MY / NARUTO');
  assert.deepEqual(base.weights, TIERS.map(t => t === 'db' ? 100 : 0));
  for (const p of defaultPacks) assert.equal(p.weights.length, TIERS.length, p.id);
  for (const path of [base.back, base.tunnel, '/assets/db-team.webp', '/assets/seasons/db.webp']) assert.ok(path && existsSync(`public${path.replace(/^\/FCO/, '')}`), path);
  assert.ok(existsSync('scripts/data/db-frame.png') && existsSync('scripts/data/db-badge.png'));
  assert.match(readFileSync('src/season-badges.css', 'utf8'), /\.season-tag-db\{--season-img:url\(\/assets\/seasons\/db-v2\.webp\)\}/);  // 2026-12-10 ép về tỉ lệ 38×30 → bản -v2
  assert.match(readFileSync('src/main.tsx', 'utf8'), /import '\.\/db-cards\.css';/);
  assert.match(readFileSync('scripts/compose-pack.py', 'utf8'), /'db': dict\(art='db-back\.png', card=\(/);
  assert.equal(getTeamLogo({ ...players[0], tier: 'db' })!.replace(/^\/FCO/, ''), '/assets/db-team.webp');
});

test('Mùa DB: 49 thẻ id 4785–4833 dựng từ khung rồng + ảnh người dùng gửi, giá, migration, miniface', () => {
  const db = dbSeason();
  assert.equal(db.length, 49);
  assert.deepEqual([db[0].id, db.at(-1)!.id], [4785, 4833]);
  assert.equal(Math.max(...dbSeason().map(p => p.id)), 4833, 'thẻ DB cuối 4833 (4834–4835 là ICON TM Messi / C. Ronaldo, id kế 4836)');
  assert.equal(new Set(db.map(p => p.name)).size, 49, 'mỗi cầu thủ một thẻ');
  for (const p of db) {
    assert.ok(existsSync(`public${p.cardFace!.replace(/^\/FCO/, '')}`), p.cardFace);
    assert.equal(p.teamLogo!.replace(/^\/FCO/, ''), '/assets/db-team.webp');
    assert.ok(p.ovr >= 131 && p.ovr <= 138, `${p.name} ${p.ovr}`);
  }
  const [lo, hi] = [Math.min(...db.map(p => p.ovr)), Math.max(...db.map(p => p.ovr))];
  assert.equal(base.range, `${lo}–${hi}`);
  const prices = JSON.parse(readFileSync('src/player-prices.json', 'utf8')).players;
  const avg = db.reduce((s, p) => s + prices[p.id][0], 0) / db.length;
  assert.ok(Math.abs(base.price / avg - .0445) < .001, 'giá gói ≈ 4,45% giá +1 trung bình');
  const sql = readFileSync('supabase/migrations/202612090001_fco_season_db.sql', 'utf8');
  for (const p of db) assert.match(sql, new RegExp(`\(${p.id},'db'\)`));
  assert.match(sql, /\('DB', 4785, 4833\)/);
  const custom = JSON.parse(readFileSync('src/minifaces-custom.json', 'utf8')).items;
  for (const p of db) assert.ok(Object.values(custom).some((c: any) => c.label === 'DB' && c.person.startsWith(`${p.name}|`)), `miniface ${p.name}`);
});

test('Mọi thẻ DB có chỉ số ẩn vàng (gold-manual.json, có thẻ MY thì đúng CSA thẻ MY, GK chỉ CSA thủ môn) và có thông tin cầu thủ (người dùng 2026-12-09)', () => {
  const manual = JSON.parse(readFileSync('scripts/data/gold-manual.json', 'utf8')) as { cards: Record<string, string>; why: Record<string, string> };
  const roster = dbSeason();
  assert.equal(roster.length, 49);
  for (const p of roster) {
    const g = goldTraitOf(p.id);
    assert.ok(g, `${p.name}: thiếu CSA vàng`);
    assert.equal(manual.cards[String(p.id)], g.id, p.name);
    assert.ok(manual.why[String(p.id)], p.name);
    assert.equal((GOLD_GK_TRAITS as readonly string[]).includes(g.id), p.pos === 'GK', `${p.name} (${p.pos}): ${g.id}`);
    const my = players.find(x => x.tier === 'my' && x.name === p.name && x.nation === p.nation);
    if (my && goldTraitOf(my.id)) assert.equal(g.id, goldTraitOf(my.id)!.id, `${p.name}: như thẻ MY`);
    const e = extraOf(p.id);
    assert.ok(e?.birth, `${p.name}: thiếu ngày sinh`);
    assert.ok(physicalOf(p.id)?.height, `${p.name}: thiếu chiều cao`);
    assert.ok(e!.skill && e!.reputation && e!.traits.length, `${p.name}: thiếu sao / danh tiếng / chỉ số ẩn thường`);
    const ph = physicalOf(p.id)!;
    assert.ok(ph.weight && ph.body && ph.left && ph.right, `${p.name}: thiếu cân nặng / thể hình / chân`);
  }
});

test('thẻ DB có hiệu ứng rồng thần và tắt được khi giảm chuyển động', () => {
  const css = readFileSync(new URL('../src/db-fx.css', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
  assert.match(main, /import '\.\/db-fx\.css'/);
  assert.match(app, /player\.tier === 'db' && <><span className="db-aura"/);
  // lớp hiệu ứng cắt theo đúng hình thẻ, không tràn ra ngoài khung rồng
  assert.match(app, /'--db-mask': `url\("\$\{player\.cardFace\}"\)`/);
  for (let i = 1; i <= 7; i++) assert.ok(app.includes(`className="db-ball b${i}"`) && css.includes(`.db-ball.b${i}{`), `thiếu ngọc rồng ${i}`);
  for (const cls of ['db-fx', 'db-aura', 'db-ball', 'db-wish', 'db-eye', 'db-bolt', 'db-spark']) assert.ok(css.includes(`.${cls}`), `thiếu .${cls}`);
  // thẻ nhỏ và chế độ giảm chuyển động không chạy hiệu ứng
  for (const off of ['.player-card.compact', '.reduced-motion', '.opening-reduced', '.still', 'prefers-reduced-motion:reduce']) assert.ok(css.includes(off), `chưa tắt hiệu ứng cho ${off}`);
});

// Người dùng 2026-12-10 "lỗi khung mùa bị khuất": huy hiệu DB trước tên (cao 1,33em, hạ −0,36em, b đệm trên .18em) vượt ô tên 1,36em có overflow:hidden.
test('Huy hiệu DB trước tên thẻ nằm trọn trong ô tên (không bị cắt đáy)', () => {
  const css = readFileSync('src/db-cards.css', 'utf8');
  const box = Number(css.match(/\.season-db \.face-art-name\{height:([\d.]+)em/)?.[1]);
  const badge = css.match(/\.season-db \.face-art-name>b::before\{[^}]*height:([\d.]+)em[^}]*vertical-align:(-?[\d.]+)em/);
  assert.ok(box && badge, 'thiếu luật cỡ ô tên / huy hiệu DB');
  // Dòng chữ cỡ 1em (line-height 1): đường chân chữ cách đỉnh dòng tối đa ~1em → đáy huy hiệu ≤ .18 + max(1, cao − hạ) + hạ.
  const [h, drop] = [Number(badge[1]), -Number(badge[2])];
  assert.ok(.18 + Math.max(1, h - drop) + drop <= box, `ô tên ${box}em thấp hơn đáy huy hiệu`);
});

test('DB hệ thống không bán: 202612100027_fco_db_no_system_sale.sql đặt lại dòng chặn DB 4785–4833, khớp mọi thẻ db trong game', () => {
  const sql = readFileSync('supabase/migrations/202612100027_fco_db_no_system_sale.sql', 'utf8');
  assert.ok(sql.includes("insert into public.fco_mkt_no_system (label, first_id, last_id) values ('DB', 4785, 4833)"));
  const ids = dbSeason().map(p => p.id);
  assert.ok(ids.length > 0 && Math.min(...ids) === 4785 && Math.max(...ids) === 4833, 'khoảng id phủ đủ thẻ DB');
});
// Người dùng 2026-12-12: "Thêm csa vàng tự chọn cho mức thẻ +5 và +7 cho mùa DB" → 3 ô +5 / +7 / +11 như MY (202612120004_fco_gold_db.sql).
test('DB: ô CSA vàng tự chọn +5 và +7 (ngoài ô +11 chung), mở theo cấp thẻ, máy chủ có DB ở cả ô 5 và ô 7', () => {
  assert.deepEqual(goldSlotsFor('db'), ['5', '7', '11', '14']);
  assert.deepEqual(goldSlotsFor('my'), ['5', '7', '11', '14'], 'MY giữ nguyên');
  assert.deepEqual([4, 5, 6, 7, 11].map(lv => (['5', '7', '11'] as const).filter(s => goldSlotOpen('db', lv, s))), [[], ['5'], ['5'], ['5', '7'], ['5', '7', '11']]);
  const sql = readFileSync('supabase/migrations/202612120004_fco_gold_db.sql', 'utf8');
  assert.match(sql, /k = '7' and \(lv < 7 or coalesce\(season, ''\) not in \([^)]*'DB'\)\)/);
  assert.match(sql, /k = '5' and \(lv < 5 or coalesce\(season, ''\) not in \('EL', 'MY', 'DB'\)\)/);
  assert.equal(seasons.db, 'DB', 'tên mùa máy chủ so khớp');
});
