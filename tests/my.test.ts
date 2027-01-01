import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { TIERS, defaultPacks, draw, isPackAvailable, ovr, packOdds, players, seasons } from '../src/game.ts';
import { hasSystemSale, marketQuote } from '../src/market.ts';
import { SEASON_PRICE_FACTOR } from '../src/group-price.ts';
import { seasonShort } from '../src/badges.tsx';
import { SEASON_IDS } from '../src/admin/pack-rules.ts';
import { cardSwapOf, portraitOf } from '../src/portraits.ts';
import { EXCLUSIVE_SEASONS, seasonFullName } from '../src/season-names.ts';
import { GOLD_GK_TRAITS, goldTraitOf } from '../src/gold-traits.ts';
import { emblemLogo, getTeamLogo } from '../src/teamLogos.ts';
import { isCustomCard } from '../src/custom-cards.ts';

// Mùa MY (MYTHIC, người dùng 2026-12-06): scripts/import-my.py, 100 cầu thủ theo danh sách người dùng (50 + đợt 2 thêm 50 cùng ngày); người có thẻ EL = OVR EL + 1, thông tin khác như EL.
// Thẻ riêng sự kiện Tạo thẻ mùa MY (4837 Bao Bao, 4838 Dieu Duong, src/customPlayers.ts) không thuộc 100 thẻ của my.csv: kiểm ở custom-cards.test.ts.
const roster = players.filter(p => p.tier === 'my' && !isCustomCard(p.id));
const head = readFileSync('scripts/data/my.csv', 'utf8').trim().split('\n')[0].split('|');
const rows = readFileSync('scripts/data/my.csv', 'utf8').trim().split('\n').slice(1).map(l => Object.fromEntries(l.split('|').map((v, i) => [head[i], v])));
const base = defaultPacks.find(p => p.id === 'my')!;
const el = players.filter(p => p.tier === 'el');

test('Mùa MY: đứng sau ML trong TIERS, có tên mùa, gói ALL, ảnh gói / hầm / logo / huy hiệu mùa động / khung trống', () => {
  assert.equal(TIERS.indexOf('my'), TIERS.indexOf('ml') + 1);
  assert.ok((SEASON_IDS as readonly string[]).includes('my'));
  assert.equal(seasons.my, 'MY');
  assert.equal(seasonShort('my'), 'MY');
  assert.equal(seasonFullName('my'), 'Mythic');
  assert.ok(EXCLUSIVE_SEASONS.has('my'), 'Mythic là mùa độc quyền TFC VIP (nút riêng ở TTCN)');
  assert.deepEqual(base.weights, TIERS.map(t => t === 'my' ? 100 : 0));
  for (const p of defaultPacks) assert.equal(p.weights.length, TIERS.length, p.id);
  for (const path of [base.back, base.tunnel, '/assets/my-team.webp', '/assets/seasons/my.webp', '/assets/my-frame-anim.webp', '/assets/portraits/blank/my-v2.webp']) {
    assert.ok(path && existsSync(`public${path.replace(/^\/FCO/, '')}`), path);
  }
  assert.match(readFileSync('src/season-badges.css', 'utf8'), /\.season-tag-my\{--season-img:url\(\/assets\/seasons\/my-v2\.webp\)\}/);  // 2026-12-10 ép về tỉ lệ 38×30 → bản -v2
  assert.equal(base.range, `${Math.min(...roster.map(p => p.ovr))}–${Math.max(...roster.map(p => p.ovr))}`);
});

test('100 thẻ MY khớp scripts/data/my.csv, id 4685–4784; người có thẻ EL: OVR EL + 1, thông tin khác y như EL', () => {
  assert.equal(roster.length, 100);
  assert.deepEqual(roster.map(p => p.id), Array.from({ length: 100 }, (_, i) => 4685 + i));
  assert.equal(Math.max(...roster.map(p => p.id)), 4784, 'MY kết thúc ở 4784 (DB bắt đầu 4785)');
  let fromEl = 0;
  roster.forEach((p, i) => {
    const r = rows[i];
    assert.deepEqual([p.name, p.ovr, p.pos, p.wage, p.nation, p.flag, p.club], [r.name, Number(r.ovr), r.pos, Number(r.wage), r.nation, r.flag, r.club], r.full);
    const e = el.find(x => x.name === p.name && x.nation === p.nation);
    if (e) {
      fromEl++;
      assert.equal(p.ovr, e.ovr + 1, `${p.name}: OVR EL + 1`);
      assert.deepEqual([p.pos, p.wage, p.club, p.flag], [e.pos, e.wage, e.club, e.flag], p.name);
      // Logo: như EL; EL "Tự do" dùng logo mùa EL → MY dùng logo mùa MY.
      if (e.teamLogo?.endsWith('/el-team.webp')) assert.match(p.teamLogo!, /\/my-team\.webp$/, p.name); else assert.equal(p.teamLogo, e.teamLogo, p.name);
    }
    assert.ok(p.cardFace && existsSync(`public${p.cardFace.replace(/^\/FCO/, '')}`), p.name);
    assert.ok(existsSync(`public/assets/my-over/${p.id}.webp`), `${p.name}: lớp riêng khung động`);
    assert.ok(p.teamLogo && existsSync(`public${p.teamLogo.replace(/^\/FCO/, '')}`), p.name);
    const prices = Array.from({ length: 13 }, (_, j) => marketQuote({ playerId: p.id, level: j + 1 }).price);
    assert.ok(prices.every((v, j) => v > 0 && (j === 0 || v > prices[j - 1])), p.name);
    assert.equal(ovr({ playerId: p.id, level: 1 }), p.ovr, p.name);
  });
  assert.equal(fromEl, 48, '48 người có thẻ EL (27 đợt 1 + 21 đợt 2)');
  const sql = readFileSync('supabase/migrations/202612060001_fco_season_my.sql', 'utf8') + readFileSync('supabase/migrations/202612060002_fco_season_my_2.sql', 'utf8');
  for (const p of roster) assert.match(sql, new RegExp(`\\(${p.id},'my'\\)`), p.name);
});

test('Thẻ MY: đủ chân dung (8 người chưa có thẻ nào dùng ảnh người dùng gửi, nhãn MY), đổi miniface qua khung trống, khung động', () => {
  const missing = roster.filter(p => !portraitOf(p.id)).map(p => p.name);
  assert.deepEqual(missing, []);
  const custom = JSON.parse(readFileSync('src/minifaces-custom.json', 'utf8')).items as Record<string, { person: string; label: string }>;
  for (const name of ['Romário', 'A. Robben', 'Dida', 'A. Costacurta', 'J. Terry', 'G. Popescu', 'G. Weah', 'D. Villa']) {
    const p = roster.find(x => x.name === name)!;
    const id = Object.keys(custom).find(k => custom[k].person === `${p.name}|${p.nation}` && custom[k].label === 'MY')!;
    assert.ok(id && existsSync(`public/assets/portraits/custom/${id}.webp`), name);
    assert.ok(portraitOf(p.id)!.endsWith(`/assets/portraits/custom/${id}.webp`), name);
  }
  // Thẻ MY khác không lấy miniface tuỳ chọn theo nhãn CLB (vd real-courtois khi CLB thẻ là Madrid).
  for (const p of roster) assert.ok(!portraitOf(p.id)!.includes('/custom/') || portraitOf(p.id)!.includes('/custom/my-'), p.name);
  const cristiano = roster.find(p => p.name === 'Cristiano Ronaldo')!;
  assert.ok(portraitOf(cristiano.id));
  assert.match(readFileSync('src/App.tsx', 'utf8'), /my: \{ frame: asset\('\/assets\/my-frame-anim\.webp'\), over: '\/assets\/my-over\/' \}/);
  const blank = JSON.parse(readFileSync('src/portrait-blank.json', 'utf8')).tiers.my;
  assert.equal(blank.file, 'my-v2');
  assert.equal(cardSwapOf(cristiano), null, 'chưa đổi miniface');
});

test('Gói MY (ALL) mở được, ra đúng cầu thủ MY; giá gói ≈ 4,45% giá +1 trung bình', () => {
  assert.ok(isPackAvailable(base));
  assert.equal(packOdds(base).pool.length, roster.length);
  for (const r of [.01, .5, .99]) assert.equal(players.find(p => p.id === draw(base, () => r).playerId)!.tier, 'my');
  const table = JSON.parse(readFileSync('src/player-prices.json', 'utf8')).players;
  const avg = roster.reduce((s, p) => s + table[p.id][0], 0) / roster.length;
  assert.ok(Math.abs(base.price / avg - .0445) < .001, `${base.price} / ${avg}`);
});

test('Thẻ MY: hệ thống không bán như EL, giá ×1,5 như EL; máy chủ khoá cùng khoảng id', () => {
  for (const p of roster) assert.equal(hasSystemSale({ playerId: p.id }), false, p.name);
  assert.equal(SEASON_PRICE_FACTOR.my, 1.5);
  assert.match(readFileSync('supabase/migrations/202612060002_fco_season_my_2.sql', 'utf8'), /\('MY', 4685, 4784\)/);
});

test('Mọi thẻ MY có chỉ số ẩn vàng (scripts/data/gold-manual.json): người có thẻ EL giữ đúng CSA thẻ EL; GK chỉ CSA thủ môn', () => {
  const manual = JSON.parse(readFileSync('scripts/data/gold-manual.json', 'utf8')) as { cards: Record<string, string>; why: Record<string, string> };
  for (const p of roster) {
    const g = goldTraitOf(p.id);
    assert.ok(g, `${p.name}: thiếu CSA vàng`);
    assert.equal(manual.cards[String(p.id)], g.id, p.name);
    assert.ok(manual.why[String(p.id)], p.name);
    assert.equal((GOLD_GK_TRAITS as readonly string[]).includes(g.id), p.pos === 'GK', `${p.name} (${p.pos}): ${g.id}`);
    assert.ok(existsSync(`public/assets/traits/gold-${g.id}-v2.png`), g.id);
    const e = el.find(x => x.name === p.name && x.nation === p.nation);
    if (e && goldTraitOf(e.id)) assert.equal(g.id, goldTraitOf(e.id)!.id, `${p.name}: như thẻ EL`);
  }
});

test('Logo đội của mọi thẻ MY là logo mùa MY (người dùng 2026-12-06), kể cả thẻ có CLB', () => {
  for (const p of roster) {
    assert.ok(getTeamLogo(p)!.endsWith('/assets/my-team.webp'), p.name);
    assert.ok(emblemLogo(p)!.endsWith('/assets/my-team.webp'), p.name);
  }
});

test('Khung Thông tin cầu thủ mùa MY dùng nền người dùng gửi (pd-my-frame-v3.webp, đã bỏ dải viền ngoài), bật theo mùa như NARUTO', () => {
  assert.ok(existsSync('public/assets/pd-my-frame-v3.webp'));
  assert.match(readFileSync('src/player-detail.css', 'utf8'), /\.pd-modal\.pd-my \.modal-panel::before\{[^}]*url\(\/assets\/pd-my-frame-v3\.webp\)/);
  assert.match(readFileSync('src/PlayerDetail.tsx', 'utf8'), /host\.classList\.toggle\('pd-my', p\.tier === 'my'\)/);
});

test('Thẻ MY có số thứ tự sở hữu như EL (người dùng 2026-12-07): máy chủ cấp cho 100 cầu thủ MY, thẻ hiện "#n" dưới vương miện', () => {
  const sql = readFileSync('supabase/migrations/202612070005_fco_my_serial.sql', 'utf8');
  const ids = roster.map(p => p.id);
  assert.ok(sql.includes(`generate_series(${Math.min(...ids)}, ${Math.max(...ids)})`), 'dãy số phủ đúng mọi id MY');
  assert.equal(Math.max(...ids) - Math.min(...ids) + 1, ids.length, 'id MY liền nhau');
  assert.match(sql, /not public\.fco_is_sub\(s\.user_id\)/, 'acc phụ không đánh số bù');
  assert.match(readFileSync('src/App.tsx', 'utf8'), /\(player\.tier === 'el' \|\| player\.tier === 'my' \|\| player\.tier === 'pxr' \|\| player\.tier === 'bluelock'\) && Number\.isInteger\(card\.serial\) && <span className="card-serial"/);
  const rule = /\.season-my \.card-serial\{[^}]+\}/;
  const css = readFileSync('src/my-cards.css', 'utf8').match(rule)?.[0];
  assert.ok(css && css.includes('position:absolute'));
  assert.ok(readFileSync('scripts/import-my.py', 'utf8').includes(css), 'import-my.py ghi lại đúng luật này khi dựng lại thẻ');
});

test('A. Costacurta MY 4741: team color AC Milan + Monza (CLB từng đá, player-club-history.json) cạnh team color Ý', async () => {
  const { playerClubs } = await import('../src/squad.ts'), p = players.find(x => x.id === 4741)!;
  assert.equal(p.name, 'A. Costacurta'); assert.equal(p.nation, 'Ý');
  assert.deepEqual(playerClubs(p), ['Milano', 'Monza']);
});
