import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IMPERIAL_PROTECT_BONUS, IMPERIAL_TAX_DISCOUNT, IMPERIAL_TOPUP_FC, MARKET_FEE_PERCENT, PROTECT_DAILY_LIMIT, PROTECT_TIER_BONUS, SUPREME_TOPUP_FC, SYSTEM_SALE_FEE_PERCENT, saleTaxPercent, voucherHelps } from '../src/market.ts';
import { applyWallet, walletMessage } from '../src/wallet-state.ts';
import { ACCOUNT_TIERS, accountTierOf, paidTier } from '../src/profile.ts';
import { NAME_EFFECTS, avatarEffectClass, isImperialEffect, isSupremeEffect, nameEffectClass } from '../src/name-effects.ts';
import { CURSOR_COLORS } from '../src/fx-cursor.ts';
import ProfileCard, { EffectPicker } from '../src/ProfileCard.tsx';
import { ImperialCrown, isImperialName, refreshImperialNames, setImperialNames } from '../src/imperial.tsx';
import LiveTicker from '../src/LiveTicker.tsx';
import { initialSave } from './stocked-save.ts';

// Hạng Imperial (người dùng 2026-12-23, 202612230004_fco_imperial.sql): tự lên khi tổng FC nạp ≥ 500.000, vĩnh viễn, hạng cao nhất,
// "được hưởng 95% thuế bán cầu thủ" = giảm 95% thuế bán, "nhận thêm 10 lượt bảo vệ nâng cấp bp mỗi ngày" (sau đó người dùng đặt theo hạng: gốc 10, Premium +10 … Imperial +60),
// 4 hiệu ứng khung rồng + vương miện (khung tách từ ảnh mẫu người dùng gửi cùng ngày: "Theo như mẫu này"), thẻ tiến độ trang nạp, vương miện cạnh tên, tin LIVE chúc mừng.
const sql = readFileSync('supabase/migrations/202612230004_fco_imperial.sql', 'utf8');
const NOW = Date.now();
const IMPERIAL = NAME_EFFECTS.filter(e => e.imperial).map(e => e.id);

test('Imperial: mốc 500.000 FC và giảm 95% thuế khớp máy chủ; 40% → 2%, bán hệ thống 50% → 2,5%; đứng trên Supreme; phiếu không cộng dồn', () => {
  assert.equal(IMPERIAL_TOPUP_FC, 500_000);
  assert.ok(IMPERIAL_TOPUP_FC > SUPREME_TOPUP_FC);
  assert.match(sql, /select 500000::bigint/);
  assert.equal(IMPERIAL_TAX_DISCOUNT, 95);
  // Migration vá hàm fco_inv_tax đang chạy bằng pg_get_functiondef nên nhánh Imperial nằm trong chuỗi SQL (nháy đơn nhân đôi).
  assert.ok(sql.includes("when ''imperial'' then (p_rules->>''marketFee'')::double precision * (100 - 95) / 100"));
  assert.match(sql, /when w\.imperial_at is not null then 'imperial'\s+when w\.supreme_at is not null then 'supreme'/, 'Imperial xét trước Supreme');
  const s = { imperial: true, supreme: true, royal: true };
  assert.equal(saleTaxPercent(s, NOW), 2);
  assert.equal(saleTaxPercent(s, NOW, SYSTEM_SALE_FEE_PERCENT), 2.5);
  assert.equal(saleTaxPercent({ ...s, luxuryUntil: NOW + 1e6 }, NOW), MARKET_FEE_PERCENT * .05);
  for (const v of [10, 20, 30] as const) assert.equal(voucherHelps(s, v, NOW), false, `phiếu ${v}% không giảm thêm cho Imperial`);
  // Giá dao động tối đa 1% mỗi chiều: mua đáy 0,99P rồi bán đỉnh 1,01P sau thuế 2% vẫn lỗ.
  assert.ok(1.01 * (1 - saleTaxPercent(s, NOW) / 100) < .99);
});

test('Imperial: ví trả tier imperial → bản lưu bật imperial (kèm supreme, royal), hạng trả phí; về Supreme thì tắt imperial', () => {
  const base = { fc: 0, dailyClaimed: false, event: { points: 0, free: 0, paid: 0, missions: [] }, admin: false };
  const s = applyWallet(initialSave(), { ...base, tier: 'imperial', tierUntil: null });
  assert.deepEqual([s.imperial, s.supreme, s.royal, s.premiumUntil, s.luxuryUntil], [true, true, true, null, null]);
  const r = applyWallet(s, { ...base, tier: 'supreme', tierUntil: null });
  assert.deepEqual([r.imperial, r.supreme, r.royal], [false, true, true]);
  assert.equal(accountTierOf('imperial'), 'imperial');
  assert.equal(ACCOUNT_TIERS.imperial, 'Imperial');
  assert.ok(paidTier('imperial'));
  assert.match(walletMessage({ message: 'FCO_IMPERIAL_ONLY' }), /Imperial/);
  assert.match(walletMessage({ message: 'FCO_PROTECT_DAILY_LIMIT' }), /hết lượt bảo vệ/);
});

test('Imperial: 4 hiệu ứng khung rồng khớp máy chủ, có ảnh khung + vương miện, màu con trỏ, lớp fx-im', () => {
  assert.deepEqual(IMPERIAL, ['kimlong', 'xichlong', 'thanhlong', 'tulong']);
  assert.ok(sql.includes(`select p_effect in (${IMPERIAL.map(i => `'${i}'`).join(', ')})`), 'danh sách hiệu ứng Imperial');
  for (const e of NAME_EFFECTS) assert.ok(sql.includes(`'${e.id}'`), `ràng buộc name_effect thiếu ${e.id}`);
  const css = readFileSync('src/name-effects.css', 'utf8');
  for (const id of IMPERIAL) {
    assert.ok(isImperialEffect(id) && !isSupremeEffect(id));
    assert.match(avatarEffectClass(id), /fx-lux fx-im/);
    assert.match(nameEffectClass(id), /fx-lux fx-im/);
    assert.ok(CURSOR_COLORS[id]);
    assert.match(css, new RegExp(`\\.fx-${id}\\{--fx-a`), `thiếu màu CSS ${id}`);
    assert.ok(existsSync(`public/assets/imperial/frame-${id}.webp`), `thiếu frame-${id}.webp`);
    assert.ok(css.includes(`url(/assets/imperial/frame-${id}.webp)`), `CSS chưa dùng frame-${id}.webp`);
  }
  // Khung tách từ ảnh mẫu (scripts/data/imperial-frame-source.png). Hình học khớp scripts/make-imperial-frames.py: cắt 644×780 đối xứng quanh tâm vòng
  // (512,2; 510), avatar bán kính 178 → đúng 4 số script in ra.
  assert.ok(existsSync('scripts/data/imperial-frame-source.png'));
  const gen = readFileSync('scripts/make-imperial-frames.py', 'utf8');
  const num = (name: string) => Number(new RegExp(`${name} = ([\\d.]+)`).exec(gen)![1]);
  const [x0, x1, y0, y1] = /X0, X1, Y0, Y1 = (\d+), (\d+), (\d+), (\d+)/.exec(gen)!.slice(1).map(Number);
  const [cx, cy] = /CX, CY, R_DISC = ([\d.]+), ([\d.]+)/.exec(gen)!.slice(1).map(Number), d = 2 * num('RA');
  const pct = (v: number) => String(Number((v / d * 100).toFixed(2)));
  assert.ok(css.includes(`left:${pct(-(cx - x0 - d / 2))}%;top:${pct(-(cy - y0 - d / 2))}%;width:${pct(x1 - x0)}%;height:${pct(y1 - y0)}%`), 'hình học CSS khớp script');
  // Ảnh WebP có kênh alpha (VP8X + cờ alpha) đúng kích thước khung cắt.
  const webp = readFileSync('public/assets/imperial/frame-kimlong.webp');
  assert.equal(webp.subarray(12, 16).toString('latin1'), 'VP8X'); assert.ok(webp[20] & 0x10, 'thiếu kênh alpha');
  assert.deepEqual([1 + webp.readUIntLE(24, 3), 1 + webp.readUIntLE(27, 3)], [x1 - x0, y1 - y0]);
  // Avatar thanh trên cùng sát mép màn hình: thu nhỏ + hạ xuống để vương miện không bị cắt.
  assert.ok(css.includes('.topbar .fx-im.fx-avatar{scale:.7;translate:0 27%}'));
  // Quầng sáng "thở" của khung: màu trong keyframes là màu thường. drop-shadow(color-mix(…)) bị Chrome nội suy qua màu sai (tím loé xanh lá, lam loé vàng).
  const float = css.slice(css.indexOf('@keyframes fx-im-float'), css.indexOf('@keyframes', css.indexOf('@keyframes fx-im-float') + 1));
  assert.ok(float.includes('var(--fx-dim)') && float.includes('var(--fx-glow)') && !float.includes('color-mix'), 'fx-im-float không dùng color-mix');
  for (const id of IMPERIAL) assert.match(css, new RegExp(`\\.fx-${id}\\{[^}]*--fx-glow:rgba\\(([\\d,]+),\\.85\\);--fx-dim:rgba\\(\\1,\\.5\\)\\}`), `${id} thiếu --fx-dim cùng màu --fx-glow`);
  assert.ok(!NAME_EFFECTS.some(e => e.imperial && (e.supreme || e.royal || e.luxury)), 'nhóm Imperial tách riêng');
});

test('Imperial: lưới hiệu ứng mở mọi nhóm cho Imperial, khoá nhóm Imperial với Supreme; Thông tin HLV ghi đủ đặc quyền', () => {
  const picker = (supreme: boolean, imperial: boolean) => renderToStaticMarkup(createElement(EffectPicker, { premium: true, supreme, imperial, shown: null, initials: 'AB', busy: false, onPick() {} }));
  const lockedImperial = (html: string) => (html.match(/class="profile-effect is-imperial"[^>]*disabled/g) ?? []).length;
  assert.equal(lockedImperial(picker(true, false)), 4, 'Supreme: nhóm Imperial bị khoá');
  assert.equal((picker(true, true).match(/disabled=""/g) ?? []).length, 0, 'Imperial dùng được mọi hiệu ứng');
  assert.match(picker(true, true), /Độc quyền Imperial/);
  assert.match(picker(true, false), /Nhóm Imperial độc quyền cho HLV đã nạp đủ 500\.000 FC/);
  const card = (tier: string, effect: string) => renderToStaticMarkup(createElement(ProfileCard, { save: initialSave(), accountId: 'abc', joined: null, tier: tier as never, effect: effect as never, onEffect: () => true, onSave() {}, onSettings() {}, onClose() {} }));
  const im = card('imperial', 'kimlong');
  assert.match(im, /profile-tier is-imperial/);
  assert.match(im, /profile-avatar is-imperial fx-avatar fx-kimlong fx-lux fx-im/);
  assert.match(im, /vĩnh viễn · giảm 95% thuế bán · \+60 lượt bảo vệ nâng cấp mỗi ngày/);
  assert.doesNotMatch(im, /giảm 90% thuế bán|giảm 85% thuế bán/, 'không ghi thêm dòng Supreme / Royal');
  assert.match(card('imperial', 'seraph'), /fx-seraph/, 'Imperial hiện cả hiệu ứng Supreme');
  assert.match(card('imperial', 'emperor'), /fx-emperor/, 'Imperial hiện cả hiệu ứng Royal');
  assert.doesNotMatch(card('supreme', 'kimlong'), /fx-kimlong/, 'Supreme để hiệu ứng Imperial thì không hiện');
  assert.doesNotMatch(card('premium', 'kimlong'), /fx-kimlong/);
  // Khung tràn ra ngoài avatar: có lề cho cả khung rồng lẫn khung cánh Supreme khi tài khoản Imperial dùng.
  const profileCss = readFileSync('src/profile.css', 'utf8');
  assert.ok(profileCss.includes('.profile-avatar.fx-im{margin:') && profileCss.includes('.profile-avatar.is-imperial.fx-sp{margin:'));
});

test('Lượt bảo vệ nâng cấp mỗi ngày theo hạng (gốc 20; Premium +10, Luxury +20, Royal +30, Supreme +40, Imperial +60) khớp máy chủ; game ghi rõ', () => {
  assert.equal(PROTECT_DAILY_LIMIT, 20); assert.equal(IMPERIAL_PROTECT_BONUS, 60);
  // Người dùng 2026-12-23: "Đạt hạng premium thêm 10 lượt mỗi ngày, … luxury thêm 20 …, Royal thêm 30 …, Supreme thêm 40 …, Imperial thêm 60 lượt mỗi ngày".
  assert.deepEqual(PROTECT_TIER_BONUS, { classic: 0, premium: 10, luxury: 20, royal: 30, supreme: 40, imperial: 60 });
  const byTier = readFileSync('supabase/migrations/202612230006_fco_protect_tier_bonus.sql', 'utf8');
  assert.ok(byTier.includes(`select case p_tier ${Object.entries(PROTECT_TIER_BONUS).filter(([, n]) => n).map(([t, n]) => `when '${t}' then ${n}`).join(' ')} else 0 end`), 'bảng lượt theo hạng khớp máy chủ');
  assert.match(byTier, /function public\.fco_protect_limit\(\)[\s\S]{0,160}select 10 /);
  assert.ok(byTier.includes('select public.fco_protect_limit() + public.fco_protect_tier_bonus(public.fco_account_tier(p_uid))'));
  for (const fn of ['fco_protect_limit()', 'fco_protect_tier_bonus(text)', 'fco_protect_limit_for(uuid)']) assert.ok(byTier.includes(`revoke all on function public.${fn} from public, anon, authenticated;`), fn);
  // Người dùng 2026-12-23: "Mỗi ngày người chơi chỉ có 10 lượt bảo vệ bằng bp gốc mỗi ngày" → file sau hạ mức gốc từ 20 (migration Imperial) xuống 10.
  const base = readFileSync('supabase/migrations/202612230005_fco_protect_limit_10.sql', 'utf8');
  assert.match(base, /function public\.fco_protect_limit\(\)[\s\S]{0,160}select 10 /);
  assert.ok(base.includes('revoke all on function public.fco_protect_limit() from public, anon, authenticated;'));
  const last = readdirSync('supabase/migrations').filter(f => f.endsWith('.sql') && f !== '202612240026_fco_missing_bundle.sql' /* file gộp: chép lại các file cũ */).sort().filter(f => /function public\.fco_protect_limit\(\)/.test(readFileSync(`supabase/migrations/${f}`, 'utf8'))).pop();
  assert.equal(last, '202612250005_fco_protect_limit_20.sql', 'bản fco_protect_limit mới nhất phải là mức gốc 20 (2026-12-25)');
  assert.match(readFileSync(`supabase/migrations/${last}`, 'utf8'), /function public\.fco_protect_limit\(\)[\s\S]{0,160}select 20 /);
  assert.match(sql, /function public\.fco_protect_imperial_bonus\(\)[\s\S]{0,160}select 10/);
  assert.ok(sql.includes('FCO_PROTECT_DAILY_LIMIT'));
  const ui = readFileSync('src/UpgradeProtection.tsx', 'utf8'), server = readFileSync('src/inventory-server.ts', 'utf8');
  assert.ok(ui.includes('Gồm +${daily.bonus} lượt của hạng tài khoản.') && ui.includes('(Imperial +${IMPERIAL_PROTECT_BONUS})'));
  const topup = readFileSync('src/TopUp.tsx', 'utf8');
  for (const t of ['premium', 'luxury', 'royal', 'supreme', 'imperial']) assert.ok(topup.includes(`PROTECT_TIER_BONUS.${t}`), `trang nạp chưa ghi lượt bảo vệ của ${t}`);
  const card = (tier: string) => renderToStaticMarkup(createElement(ProfileCard, { save: initialSave(), accountId: 'abc', joined: null, tier: tier as never, effect: null, onEffect: () => true, onSave() {}, onSettings() {}, onClose() {} }));
  for (const [t, n] of Object.entries(PROTECT_TIER_BONUS)) n ? assert.match(card(t), new RegExp(`\\+${n} lượt bảo vệ nâng cấp mỗi ngày`), t) : assert.doesNotMatch(card(t), /lượt bảo vệ nâng cấp mỗi ngày/);
  assert.match(server, /limit: result\.limit \?\? null, bonus \}/);
});

test('Imperial: trang nạp có thẻ tiến độ 500.000 FC (không dùng ảnh ngoài bản nạp); admin thấy hạng Imperial; GLXH có vòng rồng', () => {
  const topup = readFileSync('src/TopUp.tsx', 'utf8'), admin = readFileSync('src/Accounts.tsx', 'utf8'), ranked = readFileSync('src/RankedPage.tsx', 'utf8'), nap = readFileSync('src/standalone/nap.css', 'utf8');
  assert.match(topup, /className=\{`np-royal np-imperial\$\{done \? ' is-done' : ''\}`\}/);
  assert.match(topup, /stats\.topup >= IMPERIAL_TOPUP_FC/);
  // Bản nạp (npm run build:nap) không chép thư mục public: thẻ tiến độ chỉ dùng biểu tượng lucide + CSS.
  assert.ok(!topup.includes('/assets/imperial/'));
  assert.match(nap, /\.np-imperial \{/);
  assert.ok(admin.includes("account.admin ? 'Imperial · tài khoản admin luôn đủ đặc quyền' : 'Imperial · vĩnh viễn (đã nạp đủ 500.000 FC)'"));
  for (const id of IMPERIAL) assert.match(ranked, new RegExp(`  ${id}: \\{ colors:`));
  assert.match(ranked, /if \(isImperialEffect\(fx\)\) \{/);
});

test('Imperial: vương miện cạnh tên lấy từ fco_imperial_names, có ở mọi bảng xếp hạng + tin LIVE; tên dùng hiệu ứng Imperial thì ẩn', async () => {
  assert.match(sql, /function public\.fco_imperial_names\(\)/);
  assert.ok(sql.includes('grant execute on function public.fco_imperial_names() to authenticated'));
  assert.match(readFileSync('src/wallet.ts', 'utf8'), /fetchImperialNames = \(\) => call<string\[\]>\('fco_imperial_names'\)/);
  const crown = (name: string | null) => renderToStaticMarkup(createElement(ImperialCrown, { name }));
  setImperialNames([]);
  assert.equal(crown('Vua'), '');
  setImperialNames(['Vua', '', 7, null]);
  assert.ok(isImperialName('Vua') && !isImperialName('Dân') && !isImperialName(''));
  assert.match(crown('Vua'), /^<i class="im-crown" role="img" aria-label="Hạng Imperial"/);
  assert.equal(crown('Dân'), ''); assert.equal(crown(null), '');
  // Tải danh sách: lỗi máy chủ (chưa chạy migration) thì coi như chưa có ai và không thử lại trong 5 phút; force thì tải ngay.
  setImperialNames([]);
  let calls = 0;
  refreshImperialNames(true, async () => { calls++; throw new Error('chưa có hàm'); }, 1_000_000);
  await new Promise(r => setTimeout(r, 0)); await new Promise(r => setTimeout(r, 0));
  refreshImperialNames(false, async () => { calls++; return ['A']; }, 1_000_000 + 60_000);
  assert.equal(calls, 1, 'chưa quá 5 phút thì không gọi lại');
  refreshImperialNames(false, async () => { calls++; return ['A']; }, 1_000_000 + 6 * 60_000);
  await new Promise(r => setTimeout(r, 0)); await new Promise(r => setTimeout(r, 0));
  assert.equal(calls, 2); assert.ok(isImperialName('A'));
  for (const file of ['BilacPage', 'CtpPage', 'Plus8Page', 'RanksPage', 'TcssRace', 'TopupRaceBoard', 'UpgradeRanksPage', 'VqtgPage', 'RankedPage', 'RankedIntro', 'LineupViewer', 'LiveTicker'])
    assert.match(readFileSync(`src/${file}.tsx`, 'utf8'), /<ImperialCrown name=\{/, `${file} chưa gắn vương miện`);
  assert.equal((readFileSync('src/RanksPage.tsx', 'utf8').match(/<ImperialCrown /g) ?? []).length, 3);
  const css = readFileSync('src/name-effects.css', 'utf8');
  assert.ok(css.includes('.fx-im+.im-crown{display:none}'));
  // Biểu tượng cạnh tên = vương miện cắt từ ảnh mẫu của khung (crown.webp, có alpha), dùng chung cho vương miện trước tên có hiệu ứng Imperial và huy hiệu
  // sau tên; hai ô CSS giữ đúng tỉ lệ ảnh để vương miện không bị ép méo. Bản SVG vẽ tay cũ đã bỏ.
  const icon = readFileSync('public/assets/imperial/crown.webp');
  assert.equal(icon.subarray(12, 16).toString('latin1'), 'VP8X'); assert.ok(icon[20] & 0x10, 'vương miện thiếu kênh alpha');
  const ratio = (1 + icon.readUIntLE(27, 3)) / (1 + icon.readUIntLE(24, 3));
  for (const sel of ['.fx-im.fx-name::before', '.im-crown']) {
    const rule = css.split('\n').find(l => l.startsWith(`${sel}{`))!;
    assert.ok(rule.includes('url(/assets/imperial/crown.webp)'), `${sel} chưa dùng crown.webp`);
    const [w, h] = [/width:([\d.]+)em/, /height:([\d.]+)em/].map(re => Number(re.exec(rule)![1]));
    assert.ok(Math.abs(h / w - ratio) < .01, `${sel} sai tỉ lệ ảnh`);
    assert.ok(!rule.includes('animation') && !css.split('\n')[css.split('\n').indexOf(rule) + 1].includes('animation'), `${sel} phải đứng im`);
  }
  assert.ok(!css.includes('/assets/imperial/mini-') && !css.includes('crown.svg') && !css.includes('fx-im-crown'));
  assert.ok(!existsSync('public/assets/imperial/crown.svg') && !existsSync('public/assets/imperial/mini-kimlong.svg'));
  // Tin LIVE: tên không có hiệu ứng vẫn được gắn vương miện khi là HLV Imperial.
  setImperialNames(['Vua']);
  const live = renderToStaticMarkup(createElement(LiveTicker, { messages: [{ text: '👑 Chúc mừng HLV Vua đạt hạng IMPERIAL', name: 'Vua', effect: null }] } as never));
  assert.match(live, /<span>Vua<\/span><i class="im-crown"/);
  setImperialNames([]);
});

test('Imperial: tin LIVE chúc mừng chỉ đăng lần đầu đạt hạng; migration chạy lại được, không ghi đè hạng cũ', () => {
  assert.ok(sql.includes("'imperial'") && /fco_live_post\(/.test(sql) && sql.includes('IMPERIAL'));
  assert.match(sql, /add column if not exists imperial_at/);
  for (const col of ['w.premium_at is not null', 'w.luxury_at is not null', 'w.royal_at is not null', 'w.supreme_at is not null', 'from public.fco_admins a']) assert.ok(sql.includes(col), col);
  assert.ok(sql.includes("notify pgrst, 'reload schema'") || sql.includes('notify pgrst'));
});
