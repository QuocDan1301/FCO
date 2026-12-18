import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { EVENT_BILAC_ENABLED, EVENT_DCSS_ENABLED, EVENT_DCSS_PREVIEW } from '../src/config.ts';

// Người dùng 2026-12-11: "Ẩn sự kiện đường chuyền siêu sao, thay bằng sự kiện bi lắc đã có sẵn".
test('Bi Lắc thay Đường chuyền siêu sao: nút Sự kiện + băng chuyền trang chủ, logo không còn ngày cũ', () => {
  // 2026-12-18 Bi Lắc ẩn lại (thay bằng Tuyển chọn siêu sao, 202612180004_fco_bilac_hide.sql); phần nối dây bên dưới vẫn giữ để mở lại được.
  assert.ok(!EVENT_BILAC_ENABLED, 'Bi Lắc đang ẩn');
  assert.ok(!EVENT_DCSS_ENABLED && !EVENT_DCSS_PREVIEW, 'Đường chuyền siêu sao ẩn, kể cả bản chạy thử');
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /\{ id: 'bilac' as View, name: 'Bi Lắc', preview: false, banner: <BilacHomeBanner onOpen=\{\(\) => \{ setEventMenuOpen\(false\); switchView\('bilac'\); \}\}\/> \}/);
  assert.equal((app.match(/label: 'Sự kiện', view: 'bilac'/g) ?? []).length, 0, 'không còn nút "Sự kiện" riêng cho Bi Lắc (trùng nút chung)');
  assert.match(app, /\{ key: 'bilac', node: <BilacHomeBanner onOpen=\{\(\) => switchView\('bilac'\)\}\/> \}/);
  assert.match(app, /\{EVENT_BILAC_ENABLED && view === 'bilac' && <BilacPage /);
  const banners = readFileSync('src/HomeEventBanners.tsx', 'utf8');
  assert.match(banners, /export function BilacHomeBanner/);
  for (const f of ['bg-1-v2.webp', 'table-3.webp', 'logo-title-v2.webp', 'sym-special-v2.png', 'sym-fc-v2.png']) {
    assert.ok(banners.includes(`/assets/bilac/${f}`), f);
    assert.ok(existsSync(`public/assets/bilac/${f}`), f);
  }
  assert.match(readFileSync('src/home-banners.css', 'utf8'), /\.hb-bilac\{position:absolute;inset:0;/);
  // logo.webp có dải "05.11 - 12.11" của đợt tháng 11; 2026-12-11 người dùng gửi logo mới "11.12 - 17.12" → logo-v3.webp (tên mới vì bộ nhớ đệm).
  const page = readFileSync('src/BilacPage.tsx', 'utf8');
  assert.match(page, /asset\('\/assets\/bilac\/logo-v3\.webp'\)/);
  assert.match(page, /asset\(`\/assets\/bilac\/sym-\$\{symbol\}-v2\.png`\)/);
  for (const s of ['bp', 'card', 'club', 'fc', 'special']) assert.ok(existsSync(`public/assets/bilac/sym-${s}-v2.png`), s);
  const css = readFileSync('src/bilac.css', 'utf8');
  assert.ok(!css.includes('url(/assets/bilac/logo.webp)') && !css.includes('logo-v2.webp)') && css.includes('url(/assets/bilac/logo-v3.webp)'), 'mặt nạ ánh sáng theo logo mới');
  for (const f of ['prize-frame.webp', 'prize-title.png', 'pot-plate.webp', 'shop-title.webp', 'da-nhan.png', 'ms-frame.webp', 'shop-frame.webp']) {
    assert.ok(css.includes(`url(/assets/bilac/${f})`), f);
    assert.ok(existsSync(`public/assets/bilac/${f}`), f);
  }
  // flex:1 (gốc 0) làm Chrome tính 100cqh = 0 → bàn rộng 0; gốc phải bằng min-height.
  assert.match(css, /\.bl-table\{position:relative;flex:1 1 200px;min-height:200px;container-type:size\}/);
});

// Người dùng 2026-12-11: "Thêm 1 khung quà tích lũy bên dưới quà mốc" (ảnh mẫu Shop quà tích lũy đặc biệt); mỗi ô 1 lần, quà gửi sau.
test('Shop quà tích lũy đặc biệt Bi Lắc: máy chủ trừ lượt mốc vòng, khung dưới quà mốc, hai dòng lưu ý', () => {
  const sql = readFileSync('supabase/migrations/202612110003_fco_bilac_shop.sql', 'utf8');
  assert.match(sql, /primary key \(user_id, item_id\)/, 'mỗi ô 1 lần');
  assert.match(sql, /select \* into m from public\.fco_bilac_milestones order by points desc, idx desc limit 1;/, 'lượt lấy từ mốc vòng (cao nhất)');
  assert.match(sql, /'FCO_BILAC_SHOP_NO_TURNS'/);
  assert.match(sql, /grant execute on function public\.fco_bilac_shop_buy\(integer\) to authenticated;/);
  assert.match(sql, /revoke all on function public\.fco_bilac_shop_view\(uuid\) from public, anon, authenticated;/);
  assert.ok(!/insert into public\.fco_bilac_shop\(/.test(sql.split('commit;')[0]), 'chưa có quà (người dùng gửi sau)');
  const page = readFileSync('src/BilacPage.tsx', 'utf8');
  const ms = page.indexOf('<div className="bl-ms-grid">'), shop = page.indexOf('<div className="bl-shop">');
  assert.ok(ms > 0 && shop > ms, 'shop nằm dưới quà mốc');
  assert.match(page, /Lưu ý: Lượt đổi quà sẽ được trừ từ lượt đổi quà của mốc \{money\(roundSize\)\} điểm\. Số lần chọn quà ở mốc \{money\(roundSize\)\} đang có: \{turns\}/);
  assert.match(page, /Ví dụ: Nếu ở mốc \{money\(roundSize\)\} điểm bạn có 5 lượt đổi, khi đủ điểm và muốn đổi quà ở mốc/);
  assert.match(page, /Quà shop đang được cập nhật\./);
  assert.match(readFileSync('src/App.tsx', 'utf8'), /onShop=\{buyBilacShopItem\}/);
  assert.match(readFileSync('src/wallet.ts', 'utf8'), /call<[^\n]*>\('fco_bilac_shop_buy', \{ p_item: item \}\)/);
});

// Người dùng 2026-12-11: "Thay đổi quà bằng danh sách quà trong này" (danh-sach-qua.md) → 202612110004_fco_bilac_prizes_v2.sql.
test('Bộ quà Bi Lắc mới: gói bl-n / blm-n / blm-s có thật, đúng luật, shop 11 ô, phiếu 35%', async () => {
  const { isBilacPrizePack, isMilestonePack } = await import('../src/game.ts');
  const sql = readFileSync('supabase/migrations/202612110004_fco_bilac_prizes_v2.sql', 'utf8');
  const packs: { id: string; voucher?: number; back: string | null; eventOnly?: boolean }[] = JSON.parse(readFileSync('src/packs.json', 'utf8')).packs;
  const ids = new Set([...sql.matchAll(/"pack":"([^"]+)"/g)].map(m => m[1]));
  assert.ok(ids.size >= 90, String(ids.size));
  for (const id of ids) {
    const pack = packs.find(p => p.id === id);
    assert.ok(pack, id);
    if (/^bl-n-/.test(id)) assert.ok(isBilacPrizePack(pack), id);
    if (/^blm-[ns]-/.test(id)) assert.ok(isMilestonePack(pack) && !isBilacPrizePack(pack), id);
    if (pack.back) assert.ok(existsSync(`public${pack.back}`), `thiếu ảnh ${pack.back}`);
  }
  assert.equal(packs.find(p => p.id === 'phieu-thue-35')?.voucher, 35);
  assert.match(sql, /\(1, 6250, '\[\{"pack":"blm-s-1","count":1\},\{"pack":"phieu-thue-35","count":1\},\{"bp":230000000\}\]'\)/);
  assert.match(sql, /\(11, 43750, /);
  assert.equal((sql.match(/update public\.fco_bilac_milestones set options/g) ?? []).length, 23);
  assert.equal((sql.match(/update public\.fco_bilac_rows set rewards/g) ?? []).length, 11);
  assert.match(sql, /Chưa có gói % trên máy chủ/, 'chặn khi chưa Đồng bộ dữ liệu');
});

// Người dùng 2026-12-11: "Thêm bxh đua top vào dưới sk, quà tôi sẽ thêm vào sau" → 202612110005_fco_bilac_race.sql.
test('Đua top Bi Lắc: máy chủ xếp theo điểm trong đợt, tự chốt + gửi quà, bảng nằm cuối mục Quà tích lũy', () => {
  const sql = readFileSync('supabase/migrations/202612110005_fco_bilac_race.sql', 'utf8');
  assert.match(sql, /insert into public\.fco_bilac_race \(id, ends_at\) values \(1, '2026-12-18 00:00\+07'\) on conflict \(id\) do nothing;/, 'hết ngày 17/12 giờ VN');
  assert.match(sql, /create trigger fco_wallets_bilac_race after update of bilac_points on public\.fco_wallets/, 'chỉ cộng phần điểm tăng trong đợt');
  assert.match(sql, /create trigger a_fco_sub_skip before insert or update on public\.fco_bilac_race_points/, 'acc phụ không ghi điểm đua');
  assert.match(sql, /insert into public\.fco_admin_gifts\(user_id, rewards, note\) values \(t\.user_id, rw, 'Quà Top ' \|\| t\.rn \|\| ' Đua top Bi Lắc'\);/);
  assert.ok(!/insert into public\.fco_bilac_race_rewards \(rank/.test(sql.replace(/^--.*$/gm, '')), 'quà chưa có (người dùng gửi sau)');
  assert.match(sql, /grant execute on function public\.fco_bilac_race_top\(\) to authenticated;/);
  assert.match(sql, /revoke all on function public\.fco_bilac_race_tick\(\) from public, anon, authenticated;/);
  const page = readFileSync('src/BilacPage.tsx', 'utf8');
  const shop = page.indexOf('<div className="bl-shop">'), race = page.indexOf('<BilacRaceBoard race={race}'), end = page.indexOf('</section>', race);
  assert.ok(shop > 0 && race > shop && end > race, 'bảng đua top dưới Shop, trong mục Quà tích lũy');
  assert.match(readFileSync('src/wallet.ts', 'utf8'), /export const fetchBilacRace = \(\) => call<BilacRace>\('fco_bilac_race_top'\);/);
  assert.match(readFileSync('src/App.tsx', 'utf8'), /loadRace=\{fetchBilacRace\}/);
});

// Người dùng 2026-12-11: "Chia bảng xếp hạng ra 2 đợt như sự kiện cũ" → 202612110007_fco_bilac_race_rounds.sql (như Đua top Cờ tỷ phú).
test('Đua top Bi Lắc 2 đợt: 11/12–14/12 và 15/12–17/12, mỗi đợt chốt + gửi quà riêng, trang có nút Đợt 1 / Đợt 2', () => {
  const sql = readFileSync('supabase/migrations/202612110007_fco_bilac_race_rounds.sql', 'utf8');
  assert.match(sql, /\(1, '2026-12-11 00:00\+07', '2026-12-14 23:00\+07'\),\n  \(2, '2026-12-15 00:00\+07', '2026-12-17 23:00\+07'\)/);
  assert.match(sql, /create trigger a_fco_sub_skip before insert or update on public\.fco_bilac_race_round_points/, 'acc phụ không ghi điểm đua');
  assert.match(sql, /'Quà Top ' \|\| t\.rn \|\| ' Đua top Bi Lắc đợt ' \|\| r\.round/);
  assert.match(sql, /select 1, p\.user_id, p\.points, p\.at from public\.fco_bilac_race_points p where p\.points > 0\n  on conflict \(round, user_id\) do nothing;/, 'điểm bảng cũ → Đợt 1');
  assert.match(sql, /return jsonb_build_object\('rounds', out\);/);
  assert.match(sql, /grant execute on function public\.fco_bilac_race_top\(\) to authenticated;/);
  const page = readFileSync('src/BilacPage.tsx', 'utf8');
  assert.match(page, /className="bl-race-tabs" role="tablist"/);
  assert.match(page, /const cur = race\.rounds\.find/);
  assert.match(readFileSync('src/wallet-state.ts', 'utf8'), /export type BilacRace = \{ rounds: BilacRaceRound\[\] \};/);
});
// Người dùng 2026-12-11: "Giới hạn 1 lần/ngày như Cờ tỷ phú" → 202612110008_fco_bilac_jackpot_daily.sql.
test('Bi Lắc: Giải Đặc Biệt 1 lần / ngày, Giải Phụ 2 lần / 24 giờ như Cờ tỷ phú; hết lượt thì đá lại bóng', () => {
  const sql = readFileSync('supabase/migrations/202612110008_fco_bilac_jackpot_daily.sql', 'utf8');
  assert.match(sql, /sp_ok := jp_at is null or \(jp_at at time zone 'Asia\/Ho_Chi_Minh'\)::date < public\.fco_today\(\);/);
  assert.match(sql, /mini_ok := mini_prev is null or mini_prev <= now\(\) - interval '24 hours';/);
  assert.match(sql, /exit when sc < 2 or \(sc = 3 and sp_ok\) or \(sc = 2 and mini_ok\);/);
  assert.match(sql, /if sp_ok and j\.pot >= 10000/, 'cơ hội thêm chỉ khi còn lượt');
  assert.match(sql, /grant execute on function public\.fco_bilac_play\(integer, text\) to authenticated;/);
  // Người dùng 2026-12-16: bỏ dòng nhắc giới hạn trên trang (luật trên máy chủ vẫn giữ).
  assert.doesNotMatch(readFileSync('src/BilacPage.tsx', 'utf8'), /mỗi ngày 1 lần|tối đa 2 lần \/ 24 giờ/);
});
// Người dùng 2026-12-12: "Thêm cơ chế chọn nhanh các mốc quà" → 202612120002_fco_bilac_ms_quick.sql (như Cờ tỷ phú / Đường chuyền siêu sao).
test('Bi Lắc: chọn nhanh quà mốc — nhiều lượt một lần, tối đa 100, dùng chung bộ đếm lượt với nhận từng lượt', () => {
  const sql = readFileSync('supabase/migrations/202612120002_fco_bilac_ms_quick.sql', 'utf8');
  assert.match(sql, /create or replace function public\.fco_bilac_claim_many\(p_index integer, p_choices integer\[\]\)/);
  assert.match(sql, /if n < 1 or n > 100 or exists/);
  assert.match(sql, /if done \+ n > reached then raise exception 'FCO_MILESTONE_CLAIMED'/, 'không đủ lượt cho cả lô thì không nhận lượt nào');
  assert.match(sql, /then done \+ n else coalesce\(w\.bilac_claimed\[i\], 0\) end/);
  assert.match(sql, /grant execute on function public\.fco_bilac_claim_many\(integer, integer\[\]\) to authenticated;/);
  assert.match(readFileSync('src/wallet.ts', 'utf8'), /call<[^>]*>\('fco_bilac_claim_many', \{ p_index: index, p_choices: choices \}\)/);
  assert.match(readFileSync('src/App.tsx', 'utf8'), /many\?\.length \? await claimBilacMany\(index, many\) : await claimBilac\(index, choice\)/);
  const page = readFileSync('src/BilacPage.tsx', 'utf8');
  assert.match(page, /quickMode = left >= BL_MS_QUICK_MIN/);
  assert.match(page, /Nhận nhanh \{total \|\| ''\} lượt/);
  assert.match(page, /claim\(i, null, Array<number>\(Math\.min\(available\(i\), BL_MS_QUICK_MAX\)\)\.fill\(0\)\)/, 'mốc 1 phần quà: bấm một lần nhận hết lượt còn');
  assert.match(page, /export const BL_MS_QUICK_MIN = 2, BL_MS_QUICK_MAX = 100;/, 'tối đa 100 lượt như máy chủ');
});