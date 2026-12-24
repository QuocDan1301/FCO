import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UPGRADE_LEVELS, players, upgradeInfo } from '../src/game';
import { catalogRules } from '../src/inventory-catalog';
import { parseRateInput, parseUpgradeRates, setUpgradeRates, upgradeRateFor } from '../src/upgrade-rates';

const card = (level: number, uid = 'a') => ({ uid, playerId: players[0].id, level, received: 0 });
const full = (level: number) => upgradeInfo(card(level), Array.from({ length: 5 }, (_, i) => card(level, `m${i}`))).chance;

test('Tỉ lệ admin chỉnh chỉ đổi từ +14 trở lên, không đổi bộ dữ liệu đồng bộ', () => {
  const rules = JSON.stringify(catalogRules());
  try {
    setUpgradeRates(parseUpgradeRates({ 14: 2.5, 16: 0, 13: 99, 15: 101, x: 5 }));
    assert.equal(full(13), 2.5); assert.equal(full(14), 1.5); assert.equal(full(15), 0);
    assert.equal(full(12), UPGRADE_LEVELS[12].chance, '+12 → +13 giữ nguyên');
    assert.equal(upgradeRateFor(14, 2), 2.5);
    assert.equal(JSON.stringify(catalogRules()), rules, 'mã phiên bản không đổi khi admin chỉnh');
  } finally { setUpgradeRates({}); }
  assert.equal(full(13), 2);
});
test('Ô nhập tỉ lệ: dấu phẩy / chấm, 0–100, tối đa 2 số lẻ', () => {
  assert.deepEqual(['1,5', '1.25', '0', '100', '', '100,01', '1,234', '1,2,3', '-1'].map(parseRateInput), [1.5, 1.25, 0, 100, null, null, null, null, null]);
});
test('Mục Tỉ lệ đập thẻ có trong trang Quản trị; hàm đặt chỉ admin', () => {
  assert.match(readFileSync('src/AdminPanel.tsx', 'utf8'), /tab === 'rates' \? <UpgradeRateAdmin\/>/);
  assert.match(readFileSync('src/standalone/quan-tri-main.tsx', 'utf8'), /'rates'\]/);
  assert.match(readFileSync('supabase/migrations/202612220005_fco_upgrade_rates.sql', 'utf8'), /declare admin_id uuid := public\.fco_require_admin\(\)/);
});
