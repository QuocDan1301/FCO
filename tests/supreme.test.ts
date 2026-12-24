import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MARKET_FEE_PERCENT, SUPREME_TAX_DISCOUNT, SUPREME_TOPUP_FC, SYSTEM_SALE_FEE_PERCENT, saleTaxPercent, voucherHelps } from '../src/market.ts';
import { applyWallet } from '../src/wallet-state.ts';
import { ACCOUNT_TIERS, accountTierOf, paidTier } from '../src/profile.ts';
import { NAME_EFFECTS, avatarEffectClass, isSupremeEffect, nameEffectClass } from '../src/name-effects.ts';
import { CURSOR_COLORS } from '../src/fx-cursor.ts';
import ProfileCard, { EffectPicker } from '../src/ProfileCard.tsx';
import { initialSave } from './stocked-save.ts';

// Hạng Supreme (người dùng 2026-12-10, 202612100017_fco_supreme.sql): tự lên khi tổng FC nạp ≥ 200.000 (hạ từ 500.000 ở 202612100024_fco_supreme_200k.sql), vĩnh viễn, đứng trên Royal,
// "hưởng 90% thuế" = giảm 90% thuế bán, 4 hiệu ứng khung cánh độc quyền.
const sql = readFileSync('supabase/migrations/202612100017_fco_supreme.sql', 'utf8');
const NOW = Date.now();
const SUPREME = NAME_EFFECTS.filter(e => e.supreme).map(e => e.id);

test('Supreme: mốc 200.000 FC (hạ từ 500.000) và giảm 90% thuế khớp máy chủ; 40% → 4%, bán hệ thống 50% → 5%; đứng trên Royal; phiếu không cộng dồn', () => {
  assert.equal(SUPREME_TOPUP_FC, 200_000);
  assert.match(sql, /select 500000::bigint/);
  // Người dùng 2026-12-10: giảm mốc xuống 200K FC — migration sau ghi đè hàm mốc + nâng hạng ngay tài khoản đã đủ.
  const lower = readFileSync('supabase/migrations/202612100024_fco_supreme_200k.sql', 'utf8');
  assert.match(lower, /select 200000::bigint/);
  assert.match(lower, /set supreme_at = now\(\)/);
  assert.equal(SUPREME_TAX_DISCOUNT, 90);
  assert.match(sql, /when 'supreme' then \(p_rules->>'marketFee'\)::double precision \* \(100 - 90\) \/ 100/);
  assert.match(sql, /case when w\.supreme_at is not null then 'supreme'\s+when w\.royal_at is not null then 'royal'/, 'Supreme xét trước Royal');
  const s = { supreme: true, royal: true };
  assert.equal(saleTaxPercent(s, NOW), 4);
  assert.equal(saleTaxPercent(s, NOW, SYSTEM_SALE_FEE_PERCENT), 5);
  assert.equal(saleTaxPercent({ ...s, luxuryUntil: NOW + 1e6 }, NOW), MARKET_FEE_PERCENT * .1);
  for (const v of [10, 20, 30] as const) assert.equal(voucherHelps(s, v, NOW), false, `phiếu ${v}% không giảm thêm cho Supreme`);
});

test('Supreme: ví trả tier supreme → bản lưu bật supreme (và royal), hạng trả phí; về Royal thì tắt supreme', () => {
  const base = { fc: 0, dailyClaimed: false, event: { points: 0, free: 0, paid: 0, missions: [] }, admin: false };
  const s = applyWallet(initialSave(), { ...base, tier: 'supreme', tierUntil: null });
  assert.deepEqual([s.supreme, s.royal, s.premiumUntil, s.luxuryUntil], [true, true, null, null]);
  const r = applyWallet(s, { ...base, tier: 'royal', tierUntil: null });
  assert.deepEqual([r.supreme, r.royal], [false, true]);
  assert.equal(accountTierOf('supreme'), 'supreme');
  assert.equal(ACCOUNT_TIERS.supreme, 'Supreme');
  assert.ok(paidTier('supreme'));
});

test('Supreme: 4 hiệu ứng khung cánh khớp máy chủ, có ảnh khung + biểu tượng, màu con trỏ, lớp fx-sp', () => {
  assert.deepEqual(SUPREME, ['seraph', 'astral', 'inferno', 'abyss']);
  assert.ok(sql.includes(`select p_effect in (${SUPREME.map(i => `'${i}'`).join(', ')})`), 'danh sách hiệu ứng Supreme');
  // Hiệu ứng Imperial thêm sau ở 202612230004_fco_imperial.sql (tests/imperial.test.ts).
  for (const e of NAME_EFFECTS.filter(e => !e.imperial)) assert.ok(sql.includes(`'${e.id}'`), `ràng buộc name_effect thiếu ${e.id}`);
  const css = readFileSync('src/name-effects.css', 'utf8');
  for (const id of SUPREME) {
    assert.ok(isSupremeEffect(id));
    assert.match(avatarEffectClass(id), /fx-lux fx-sp/);
    assert.match(nameEffectClass(id), /fx-lux fx-sp/);
    assert.ok(CURSOR_COLORS[id]);
    assert.match(css, new RegExp(`\\.fx-${id}\\{--fx-a`), `thiếu màu CSS ${id}`);
    for (const kind of ['frame', 'mini']) {
      assert.ok(existsSync(`public/assets/supreme/${kind}-${id}.svg`), `thiếu ${kind}-${id}.svg`);
      assert.ok(css.includes(`url(/assets/supreme/${kind}-${id}.svg)`), `CSS chưa dùng ${kind}-${id}.svg`);
    }
  }
  assert.ok(!NAME_EFFECTS.some(e => e.supreme && (e.royal || e.luxury)), 'nhóm Supreme tách riêng');
});

test('Supreme: lưới hiệu ứng mở mọi nhóm cho Supreme, khoá nhóm Supreme với Royal; Thông tin HLV ghi vĩnh viễn + giảm 90%', () => {
  const picker = (royal: boolean, supreme: boolean) => renderToStaticMarkup(createElement(EffectPicker, { premium: true, royal, supreme, shown: null, initials: 'AB', busy: false, onPick() {} }));
  const lockedSupreme = (html: string) => (html.match(/class="profile-effect is-supreme"[^>]*disabled/g) ?? []).length;
  assert.equal(lockedSupreme(picker(true, false)), 4, 'Royal: nhóm Supreme bị khoá');
  assert.equal((picker(false, true).match(/disabled=""/g) ?? []).length, NAME_EFFECTS.filter(e => e.imperial).length, 'Supreme dùng được mọi hiệu ứng trừ nhóm Imperial');
  assert.match(picker(false, true), /Độc quyền Supreme/);
  const card = (tier: string, effect: string) => renderToStaticMarkup(createElement(ProfileCard, { save: initialSave(), accountId: 'abc', joined: null, tier: tier as never, effect: effect as never, onEffect: () => true, onSave() {}, onSettings() {}, onClose() {} }));
  const sp = card('supreme', 'seraph');
  assert.match(sp, /profile-tier is-supreme/);
  assert.match(sp, /profile-avatar is-supreme fx-avatar fx-seraph fx-lux fx-sp/);
  assert.match(sp, /vĩnh viễn · giảm 90% thuế bán/);
  assert.doesNotMatch(sp, /giảm 85% thuế bán/, 'không ghi thêm dòng Royal');
  assert.match(card('supreme', 'emperor'), /fx-emperor/, 'Supreme hiện cả hiệu ứng Royal');
  assert.doesNotMatch(card('royal', 'seraph'), /fx-seraph/, 'Royal để hiệu ứng Supreme thì không hiện');
});

test('Supreme: trang nạp có thẻ tiến độ 200.000 FC; admin thấy hạng Supreme; GLXH có vòng cánh', () => {
  const topup = readFileSync('src/TopUp.tsx', 'utf8'), admin = readFileSync('src/Accounts.tsx', 'utf8'), ranked = readFileSync('src/RankedPage.tsx', 'utf8');
  assert.match(topup, /className=\{`np-royal np-supreme\$\{done \? ' is-done' : ''\}`\}/);
  assert.match(topup, /stats\.topup >= SUPREME_TOPUP_FC/);
  // Từ 202612230004_fco_imperial.sql admin là Imperial nên dòng Supreme chỉ còn cho người nạp đủ mốc.
  assert.match(admin, /tier === 'supreme' \? 'Supreme · vĩnh viễn \(đã nạp đủ 200\.000 FC\)'/);
  assert.ok(admin.includes('Supreme khi đạt 200.000') && !admin.includes('Supreme khi đạt 500.000'), 'chú thích mốc Supreme đã hạ 200.000');
  for (const id of SUPREME) assert.match(ranked, new RegExp(`  ${id}: \\{ colors:`));
  assert.match(ranked, /if \(isSupremeEffect\(fx\)\) \{/);
});

test('Admin luôn đủ đặc quyền: fco_account_tier trả supreme cho tài khoản trong fco_admins trước mọi hạng khác, không ghi supreme_at', () => {
  const m = readFileSync('supabase/migrations/202612100025_fco_admin_full_tier.sql', 'utf8');
  assert.ok(m.includes("select case when exists (select 1 from public.fco_admins a where a.user_id = p_uid) then 'supreme'"));
  assert.ok(m.includes("when w.supreme_at is not null then 'supreme'") && m.includes("when w.royal_at is not null then 'royal'"), 'giữ nguyên các hạng thật từ 202612100018');
  assert.ok(!/update\s+public\.fco_wallets/.test(m), 'không ghi vào ví: thôi làm admin là về hạng thật');
  assert.ok(m.includes('revoke all on function public.fco_account_tier(uuid) from public, anon, authenticated;'));
  assert.ok(readFileSync('src/Accounts.tsx', 'utf8').includes("account.admin ? 'Imperial · tài khoản admin luôn đủ đặc quyền'"), 'từ 202612230004 admin là Imperial');
});

test('Premium / Luxury tự lên khi nạp 10.000 / 50.000 FC (202612100028_fco_premium_luxury_topup.sql): máy chủ + trang nạp + Thông tin HLV', async () => {
  const { PREMIUM_TOPUP_FC, LUXURY_TOPUP_FC } = await import('../src/market.ts');
  assert.equal(PREMIUM_TOPUP_FC, 10_000); assert.equal(LUXURY_TOPUP_FC, 50_000);
  const m = readFileSync('supabase/migrations/202612100028_fco_premium_luxury_topup.sql', 'utf8');
  assert.ok(m.includes('select 10000::bigint') && m.includes('select 50000::bigint'));
  assert.ok(m.includes("for each row when (new.reason = 'admin') execute function public.fco_topup_tier_sync();"), 'chỉ tính sổ cái nạp thật');
  assert.ok(m.includes("select case when exists (select 1 from public.fco_admins a where a.user_id = p_uid) then 'supreme'"), 'giữ nhánh admin luôn Supreme');
  assert.ok(m.indexOf("then 'royal'") < m.indexOf("then 'luxury'") && m.indexOf("then 'luxury'") < m.indexOf("then 'premium'"), 'thứ tự Royal > Luxury > Premium');
  const topup = readFileSync('src/TopUp.tsx', 'utf8');
  assert.ok(topup.includes("['Premium', 'np-premium', PREMIUM_TOPUP_FC, PREMIUM_TAX_DISCOUNT") && topup.includes("['Luxury', 'np-luxury', LUXURY_TOPUP_FC, LUXURY_TAX_DISCOUNT"));
  const css = readFileSync('src/standalone/nap.css', 'utf8');
  assert.ok(css.includes('.np-premium {') && css.includes('.np-luxury {'));
  assert.ok(!readFileSync('src/ProfileCard.tsx', 'utf8').includes('Liên hệ admin để được nâng cấp'), 'không còn bảo liên hệ admin để lên Premium');
});
