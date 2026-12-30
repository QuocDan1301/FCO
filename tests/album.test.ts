import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AlbumCardView, { AlbumCardBack } from '../src/AlbumCardView';
import AlbumCardSpin from '../src/AlbumCardSpin';
import AlbumBook from '../src/AlbumBook';
import AlbumTrade from '../src/AlbumTrade';
import { ALBUM_ENABLED } from '../src/config';
import { demoAlbum } from '../src/album-demo';
import { ALBUM_THEMES, CARD_RARITY, SECRET_THEME, secretCards, themeCards } from '../src/album-catalog';
import { RARITIES, allCards, countOf, freeLeft, mergePulls, missionReady, missionTimes, missionText, packsToClaim, pageFull, pageHave, pageReady, sparesOf, spreadsOf, tradeWants, canOffer, cardMap, mixGaps, claimSources } from '../src/album';
import { walletMessage } from '../src/wallet-state';

const SQL = readFileSync(new URL('../supabase/migrations/202612270011_fco_album.sql', import.meta.url), 'utf8');
const SECRET_SQL = readFileSync(new URL('../supabase/migrations/202612270013_fco_album_secret.sql', import.meta.url), 'utf8');
const TRADE_SQL = readFileSync(new URL('../supabase/migrations/202612270012_fco_album_trade_confirm.sql', import.meta.url), 'utf8');
const TFC_SQL = readFileSync(new URL('../supabase/migrations/202612300002_fco_album_tfc.sql', import.meta.url), 'utf8');

test('Sổ sưu tầm: 6 độ hiếm từ thường đến Secret, pack 10 lá, bản mẫu dùng đúng luật máy chủ', async () => {
  assert.deepEqual([...RARITIES], ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Secret']);
  const { state } = await demoAlbum().state();
  const rules = JSON.parse(SQL.match(/values \(1, '(\{[\s\S]*?\n\})'\)/)![1]);
  Object.assign(rules, JSON.parse(SECRET_SQL.match(/rules \|\| '(\{.*\})'/)![1]));
  Object.assign(rules, JSON.parse(readFileSync('supabase/migrations/202612300012_fco_album_odds_secret.sql', 'utf8').match(/rules \|\| '(\{.*\})'/)![1]));
  rules.missions.push(...JSON.parse(readFileSync('supabase/migrations/202612300009_fco_album_mission_ranked.sql', 'utf8').match(/\|\| '(\[\{.*\}\])'::jsonb\)/)![1]));
  assert.match(readFileSync('supabase/migrations/202612300011_fco_album_mission_ranked_5.sql', 'utf8'), /'\{"max": 5\}'/); rules.missions.at(-1).max = 5;
  for (const list of [rules.odds, rules.lastOdds]) { assert.equal(list[5], .02); assert.equal(Math.round(list.reduce((a: number, b: number) => a + b, 0) * 100), 10_000, 'tổng 100%'); }
  Object.assign(rules, JSON.parse(TRADE_SQL.match(/rules \|\| '(\{.*\})'/)![1]));
  rules.trade.daily = Number(readFileSync('supabase/migrations/202612300016_fco_album_trade_5.sql', 'utf8').match(/'\{trade,daily\}', '(\d+)'/)![1]); assert.equal(rules.trade.daily, 5);
  // Pack chỉ mua bằng TFC (202612300002): bỏ giá FC, BP.
  delete rules.fc; delete rules.bp; Object.assign(rules, JSON.parse(TFC_SQL.match(/\|\| '(\{.*\})'/)![1]));
  // Gắn thẻ tăng OVR.
  Object.assign(rules, JSON.parse(readFileSync('supabase/migrations/202612300006_fco_album_gear.sql', 'utf8').match(/rules \|\| '(\{.*\})'/)![1]));
  assert.deepEqual(state.rules, rules);
  assert.equal(rules.size, 10);
  assert.equal(rules.lastOdds[0] + rules.lastOdds[1], 0, 'lá cuối từ Rare trở lên');
  for (const m of rules.missions) assert.notEqual(missionText(m), m.id, m.kind);
});

test('Sổ sưu tầm: MỞ từ 2026-12-30, máy chủ tắt sẵn và chỉ mở sau khi kiểm tra đủ file (202612300014)', () => {
  assert.equal(ALBUM_ENABLED, true);
  assert.match(SQL, /open boolean not null default false/);
  assert.match(readFileSync('supabase/migrations/202612300014_fco_album_open.sql', 'utf8'), /raise exception 'Chưa mở Sổ sưu tầm[^]*set open = true where id = 1/);
});

test('Sổ sưu tầm: đủ trang mới nhận quà, trang chưa có quà thì không báo nhận', async () => {
  const api = demoAlbum(); let { state } = await api.state();
  const [full, part, none] = state.pages;
  assert.ok(pageFull(state, full) && pageReady(state, full));
  assert.ok(pageHave(state, part) < part.cards.length && !pageReady(state, part));
  const all = { ...state, owned: Object.fromEntries(allCards(state).map(c => [c.id, 1])) };
  assert.ok(pageReady(all, none) && !pageReady(all, { ...none, reward: null }), 'quà chưa cập nhật thì chưa nhận');
  await assert.rejects(api.claimPage(part.id));
  state = (await api.claimPage(full.id)).state;
  assert.ok(!pageReady(state, state.pages[0]), 'nhận 1 lần');
});

test('Sổ sưu tầm: đủ bộ mỗi chủ đề 10.000 FC, chủ đề bí mật 50.000 FC; migration đặt đúng mức đó', async () => {
  const { state } = await demoAlbum().state();
  for (const p of state.pages) assert.deepEqual([p.reward, p.rewardText], p.secret ? [[{ fc: 50_000 }], '50.000 FC'] : [[{ fc: 10_000 }], '10.000 FC'], p.id);
  const sql = readFileSync('supabase/migrations/202612300005_fco_album_catalog.sql', 'utf8');
  assert.equal(sql.split(`, false, true, '[{"fc":5000}]')`).length - 1, 31); assert.equal(sql.split(`, true, true, '[{"fc":50000}]')`).length - 1, 1);
  assert.match(readFileSync('supabase/migrations/202612300010_fco_album_rewards_secret_50k.sql', 'utf8'), /when secret then '\[\{"fc":50000\}\]'::jsonb else '\[\{"fc":10000\}\]'::jsonb end where active;/);
});

test('Sổ sưu tầm: chủ đề nhiều hơn 16 lá thì lật thêm trang, chủ đề ngắn không ra trang trống', async () => {
  const { state } = await demoAlbum().state();
  const cards = Array.from({ length: 25 }, (_, i) => ({ id: 900 + i, name: `L${i}`, rarity: 1 as const, image: null }));
  const s = spreadsOf([{ ...state.pages[0], cards }, state.pages[1]]);
  assert.deepEqual(s.map(x => x.cards.length), [16, 9, 15]);
  assert.deepEqual(s.map(x => x.from), [0, 16, 0]);
});

test('Sổ sưu tầm: chỉ đem đổi lá dư, tin tìm bài xếp lá còn thiếu lên trước', async () => {
  const { state } = await demoAlbum().state();
  const spares = sparesOf(state);
  assert.ok(spares.length > 0 && spares.every(c => countOf(state, c.id) >= 2));
  const owned = tradeWants(state).map(c => countOf(state, c.id) > 0);
  assert.equal(owned.length, allCards(state).length);
  assert.deepEqual(owned, [...owned].sort((a, b) => Number(a) - Number(b)));
});

test('Sổ sưu tầm: đổi nhiều lá, hai bên phải bằng số lá ở từng độ hiếm', async () => {
  const { state } = await demoAlbum().state(); const map = cardMap(state); // lá 1–6 Common, 7–10 Uncommon, 11–12 Rare
  assert.deepEqual(mixGaps(map, [101, 107], [102, 108]), []);
  assert.deepEqual(mixGaps(map, [101, 102], [103]), ['Nhận thêm 1 lá Common.']);
  assert.deepEqual(mixGaps(map, [101], [111]), ['Nhận thêm 1 lá Common.', 'Đưa thêm 1 lá Rare.']);
});

test('Sổ sưu tầm: bài chỉ sang tay khi chủ tin xác nhận, có dòng lịch sử', async () => {
  const api = demoAlbum(); let t = await api.trades();
  const before = t.state, o = t.mine[0].offers[0];
  assert.equal(before.news, 1);
  const p = t.others.find(x => canOffer(t.state, x))!;
  t = await api.offer(p.id, [101], [204]);
  assert.deepEqual(t.state.owned, before.owned, 'gửi đề nghị chưa đổi gì');
  assert.equal(t.sent[0].status, 'pending');
  await api.offerCancel(t.sent[0].id);
  await assert.rejects(api.offer(p.id, [101], [208]), /độ hiếm/);
  t = await api.answer(o.id, true);
  for (const id of o.take) assert.equal(countOf(t.state, id), countOf(before, id) - 1);
  for (const id of o.give) assert.equal(countOf(t.state, id), countOf(before, id) + 1);
  assert.deepEqual([t.history[0].gave, t.history[0].got], [o.take, o.give]);
});

test('Sổ sưu tầm: pack miễn phí + nhiệm vụ, kết quả mở nhiều pack gộp lá trùng', async () => {
  const api = demoAlbum(); let { state } = await api.state();
  assert.equal(freeLeft(state), 1);
  assert.deepEqual(state.rules.missions.map(m => missionReady(state, m)), [true, false, false, true]);
  assert.equal(packsToClaim(state), 4, '27 trận GLXH = 2 pack');
  assert.deepEqual(claimSources(state), ['free', 'win3', 'play10']);
  assert.equal(packsToClaim({ ...state, rules: { ...state.rules, missions: state.rules.missions.map(m => ({ ...m, packs: 3 })) } }), 10);
  state = (await api.claimPack('free')).state; state = (await api.claimPack('win3')).state;
  const play = state.rules.missions.find(m => m.id === 'play10')!, at = (n: number, used: number) => missionTimes({ ...state, progress: { ranked_match: n }, day: { ...state.day, missions: Array<string>(used).fill('play10') } }, play);
  assert.deepEqual([at(9, 0), at(10, 0), at(10, 1), at(49, 3), at(50, 0), at(250, 0), at(250, 5)], [0, 1, 0, 1, 5, 5, 0], 'cứ 10 trận 1 pack, tối đa 5 pack một ngày');
  const two = await api.claimPack('play10'); assert.equal(two.got, 2); state = two.state;
  assert.equal(packsToClaim(state), 0); assert.deepEqual(claimSources(state), []); assert.equal(state.packs, 16);
  const out = await api.open(10);
  assert.equal(out.cards.length, 100);
  const merged = mergePulls(out.state, out.cards);
  assert.equal(merged.reduce((a, m) => a + m.n, 0), 100);
  assert.ok(merged.every((m, i) => !i || merged[i - 1].card.rarity >= m.card.rarity));
});

test('Sổ sưu tầm: mọi mã lỗi của máy chủ có câu báo tiếng Việt', () => {
  for (const code of new Set((SQL + TRADE_SQL).match(/FCO_ALBUM_[A-Z_]+/g))) assert.doesNotMatch(walletMessage(new Error(code)), /FCO_|đang lỗi/, code);
});

test('Sổ sưu tầm: 31 chủ đề, mỗi chủ đề 15 lá và đủ ảnh thật', () => {
  assert.equal(ALBUM_THEMES.length, 31);
  assert.equal(new Set(ALBUM_THEMES.map(t => t.id)).size, 31);
  assert.deepEqual([1, 2, 3, 4, 5].map(r => CARD_RARITY.filter(x => x === r).length), [6, 4, 2, 2, 1]);
  for (const t of ALBUM_THEMES) {
    assert.match(t.id, /^[a-z0-9-]{1,32}$/);
    assert.equal(new Set(t.cards).size, 15, t.en);
    for (const c of t.cards) assert.ok(c.trim().length > 0);
  }
  const cards = ALBUM_THEMES.flatMap((_, i) => themeCards(i));
  const ids = cards.map(c => c.id);
  for (const c of cards) assert.match(c.image ?? '', /^\/collection-3d\/assets\/[\w-]+\.webp$/, 'game chỉ dùng ảnh WebP, PNG gốc không lên web');
  for (const c of cards) assert.ok(c.image && existsSync(new URL('../public' + c.image, import.meta.url)), String(c.id));
  assert.equal(new Set(ids).size, 465); assert.deepEqual([ids[0], ids[449], ids[464]], [101, 3015, 3215]);
});

test('Sổ sưu tầm: chủ đề bí mật 5 lá Secret, chưa sở hữu thì không có danh tính trong dữ liệu', async () => {
  const { state } = await demoAlbum().state(), page = state.pages[31], real = secretCards();
  assert.equal(state.pages.length, 32); assert.equal(allCards(state).length, 470);
  assert.ok(page.secret && page.name === SECRET_THEME.vi && page.cards.length === 5 && page.cards.every(c => c.rarity === 6));
  for (const [i, c] of page.cards.entries()) {
    if (countOf(state, c.id)) assert.deepEqual(c, real[i]);
    else assert.ok(c.hidden && !c.note && !c.image);
  }
  assert.deepEqual(mixGaps(cardMap(state), [115], [3105]), ['Nhận thêm 1 lá Legendary.', 'Đưa thêm 1 lá Secret.'], 'Secret chỉ đổi Secret');
});

test('Album renders the finished front and rarity-specific back without a second nameplate', () => {
  const card = { ...secretCards()[4], image: '/storage/album-secret/card-0123456789.webp' };
  const front = renderToStaticMarkup(createElement(AlbumCardView, { card, count: 2 }));
  assert.match(front, /is-artwork is-r6/);
  assert.ok(front.includes('/storage/v1/object/public/album-secret/card-0123456789.webp'), 'ảnh Secret lấy từ Supabase Storage');
  assert.doesNotMatch(front, /al-card-foot/);
  assert.match(front, /al-count/);
  const back = renderToStaticMarkup(createElement(AlbumCardBack, { rarity: 6 }));
  assert.match(back, /tfc-secret-back\.webp/);
  const hidden = renderToStaticMarkup(createElement(AlbumCardView, { card: { ...card, hidden: true, name: 'Secret', image: null } }));
  assert.doesNotMatch(hidden, /collection-3d|is-artwork/);
});

test('Ngắm thẻ Messi có đủ hai mặt, không chèn bảng thông tin và giữ kín Secret chưa mở', () => {
  const messi = themeCards(ALBUM_THEMES.findIndex(t => t.id === 'iconic-celebrations')).find(c => c.id === 2614)!;
  assert.equal(messi.note, 'Pointing to the Sky');
  const view = renderToStaticMarkup(createElement(AlbumCardSpin, { card: messi, owned: true, onClose: () => {} }));
  assert.match(view, /IC-14-Front\.webp/);
  assert.match(view, /tfc-epic-back\.webp/);
  assert.doesNotMatch(view, /al-count|al-card-foot|al-detail|Pointing to the Sky|is-missing/);
  const locked = renderToStaticMarkup(createElement(AlbumCardSpin, {
    card: { ...secretCards()[4], name: 'Secret', image: '/storage/album-secret/card-0123456789.webp', hidden: true }, owned: false, onClose: () => {},
  }));
  assert.match(locked, /tfc-secret-back\.webp/);
  assert.doesNotMatch(locked, /card-0123456789|al-spin-target/);
});

test('Sổ hai trang hiển thị đủ ô, giữ kín thẻ Secret và chỉ đánh dấu trang hoàn thành', async () => {
  const { state } = await demoAlbum().state();
  const render = (index: number) => renderToStaticMarkup(createElement(AlbumBook, {
    state, index, setIndex: () => {}, onClaim: () => {}, onCard: () => {}, busy: false,
  }));
  const first = render(0), vietnam = render(30), secret = render(31);
  assert.equal((first.match(/class="al-slot is-in"/g) ?? []).length, 15);
  assert.match(first, /al-seal is-complete/);
  assert.doesNotMatch(vietnam, /al-seal is-complete/);
  assert.equal((vietnam.match(/class="al-hole is-r/g) ?? []).length, 15);
  assert.match(vietnam, /<h2[^>]*>Tự hào Việt Nam<\/h2>/);
  assert.equal((secret.match(/class="al-slot/g) ?? []).length, 5);
  for (const c of secretCards()) {
    assert.equal(secret.includes(c.name), countOf(state, c.id) > 0);
  }
});

test('Đổi bài: bàn hiện đủ hai phía, lá không dư bị khoá, chưa chọn lá thì chưa gửi được', async () => {
  const list = await demoAlbum().trades(), no = async () => false, skip = () => {};
  const render = (draft: { want: number[]; give: number[] } | null) => renderToStaticMarkup(createElement(AlbumTrade, { state: list.state, list, busy: false, draft, setDraft: skip, onPost: no, onPostCancel: skip, onOffer: no, onOfferCancel: skip, onAnswer: no }));
  const find = render(null);
  assert.match(find, /al-side is-them has-pool[\s\S]*al-bar-mid[\s\S]*al-side is-me has-pool/);
  assert.equal((find.match(/class="al-slip /g) ?? []).length, list.others.length);
  assert.match(find, /<em>Không dư<\/em>/);
  assert.match(find, /disabled=""[^>]*>Gửi đề nghị/);
  assert.match(render({ want: [], give: [] }), /disabled=""[^>]*>Đăng tin</);
  assert.doesNotMatch(render({ want: [list.state.pages[0].cards[0].id], give: [] }), /disabled=""[^>]*>Đăng tin</);
});
