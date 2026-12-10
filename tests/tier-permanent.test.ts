import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { saleTaxPercent } from '../src/market.ts';
import { applyWallet } from '../src/wallet-state.ts';
import { TIER_FOREVER } from '../src/profile.ts';
import { validateSave } from '../src/game.ts';
import ProfileCard from '../src/ProfileCard.tsx';
import { initialSave } from './stocked-save.ts';

// Người dùng 2026-12-10: "premium và luxury ko hết hạn" → chọn "Đổi thành vĩnh viễn" (202612100018_fco_tier_permanent.sql).
const sql = readFileSync('supabase/migrations/202612100018_fco_tier_permanent.sql', 'utf8');
const base = { fc: 0, dailyClaimed: false, event: { points: 0, free: 0, paid: 0, missions: [] }, admin: false };
const NOW = Date.now();

test('Premium / Luxury vĩnh viễn: máy chủ hạn null = còn hiệu lực; admin đặt là vĩnh viễn', () => {
  assert.match(sql, /w\.account_tier in \('premium', 'luxury'\) and \(w\.account_tier_until is null or w\.account_tier_until > now\(\)\)/);
  assert.match(sql, /update public\.fco_wallets set account_tier = p_tier, account_tier_until = null/);
  assert.doesNotMatch(sql, /interval '(7|30) days'/, 'không còn cộng hạn 7 / 30 ngày');
});

test('Ví gửi tier premium / luxury không kèm hạn → bản lưu hạn TIER_FOREVER, vẫn giảm thuế; hợp lệ khi lưu', () => {
  const p = applyWallet(initialSave(), { ...base, tier: 'premium', tierUntil: null });
  assert.deepEqual([p.premiumUntil, p.luxuryUntil], [TIER_FOREVER, null]);
  assert.equal(saleTaxPercent(p, NOW), 14);
  const l = applyWallet(initialSave(), { ...base, tier: 'luxury', tierUntil: null });
  assert.deepEqual([l.luxuryUntil, l.premiumUntil], [TIER_FOREVER, null]);
  assert.equal(saleTaxPercent(l, NOW), 10);
  assert.ok(Number.isSafeInteger(TIER_FOREVER) && !Number.isNaN(new Date(TIER_FOREVER).getTime()));
  const copy = JSON.parse(JSON.stringify(l)); assert.ok(validateSave(copy)); assert.equal(copy.luxuryUntil, TIER_FOREVER);
  assert.equal(applyWallet(l, { ...base, tier: 'classic', tierUntil: null }).luxuryUntil, null);
});

test('Giao diện: Thông tin HLV ghi vĩnh viễn, bỏ tự gia hạn; admin bỏ nút 7 / 30 ngày; trang nạp bỏ đoạn tự gia hạn', () => {
  const save = applyWallet(initialSave(), { ...base, tier: 'luxury', tierUntil: null });
  const card = renderToStaticMarkup(createElement(ProfileCard, { save, accountId: 'abc', joined: null, tier: 'luxury', effect: null, onEffect: () => true, onSave() {}, onSettings() {}, onClose() {} }));
  assert.match(card, /Luxury<small class="profile-tier-until"> · vĩnh viễn · giảm 75% thuế bán/);
  assert.doesNotMatch(card, /hết hạn|tự gia hạn/);
  const admin = readFileSync('src/Accounts.tsx', 'utf8'), topup = readFileSync('src/TopUp.tsx', 'utf8');
  assert.doesNotMatch(admin, /Premium 7 ngày|Luxury 30 ngày|Tự gia hạn/);
  assert.match(admin, /'Đặt Premium'/);
  assert.match(admin, /'Đặt Luxury'/);
  assert.doesNotMatch(topup, /np-renew|TIER_RENEW/);
});
