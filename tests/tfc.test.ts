import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FC_PER_TFC, MAX_TFC_EXCHANGE, maxTfc, tfcCost } from '../src/tfc';
import { applyWallet, type Wallet } from '../src/wallet-state';
import { initialSave } from '../src/game';
import { demoAlbum } from '../src/album-demo';

const sql = readFileSync(new URL('../supabase/migrations/202612300001_fco_tfc.sql', import.meta.url), 'utf8');

test('100 FC = 1 TFC, game và máy chủ cùng giá, cùng giới hạn', () => {
  assert.equal(FC_PER_TFC, 100);
  assert.ok(sql.includes(`p_tfc::bigint * ${FC_PER_TFC};`) && sql.includes(`p_tfc > ${MAX_TFC_EXCHANGE}`));
  assert.deepEqual([0, 99, 100, 1250, 99_999_999_999].map(maxTfc), [0, 0, 1, 12, MAX_TFC_EXCHANGE]);
  assert.equal(tfcCost(12), 1200);
});

test('ví có TFC thì game nhận, máy chủ cũ chưa có thì không tự đặt số', () => {
  const event = { points: 0, free: 0, paid: 0, missions: [] }, wallet = { fc: 50, tfc: 12, event } as unknown as Wallet;
  assert.equal(applyWallet(initialSave(), wallet).tfc, 12);
  assert.equal(applyWallet(initialSave(), { fc: 50, event } as unknown as Wallet).tfc, undefined);
});

test('pack Sổ sưu tầm chỉ mua bằng TFC, 100 TFC một pack', async () => {
  const buy = readFileSync(new URL('../supabase/migrations/202612300002_fco_album_tfc.sql', import.meta.url), 'utf8');
  const { state } = await demoAlbum().state();
  assert.deepEqual(state.rules.tfc, { price: 100, limit: 50 });
  assert.ok(buy.includes(`"tfc": {"price": ${state.rules.tfc.price}, "limit": ${state.rules.tfc.limit}}`) && buy.includes("(rules - 'fc' - 'bp')"));
});
