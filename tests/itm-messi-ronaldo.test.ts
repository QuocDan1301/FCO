import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { players, seasons } from '../src/game.ts';
import { customDefaultOf, portraitOf } from '../src/portraits.ts';
import { goldTraitOf } from '../src/gold-traits.ts';
import { extraOf } from '../src/player-extra.ts';
import { physicalOf } from '../src/physical.ts';
import { buyPlayer, hasSystemSale } from '../src/market.ts';

// ICON TM thêm 2026-12-09 (người dùng gửi ảnh chân dung Messi / Cristiano Ronaldo): scripts/add-itm-cards.py, migration 202612090003.
const added = [[4834, 'L. Messi', 'l-messi'], [4835, 'Cristiano Ronaldo', 'cristiano-ronaldo']] as const;

test('ICON TM Messi / Cristiano Ronaldo: thẻ, lớp khung động, vị trí tên + huy hiệu, miniface mặc định, CSA vàng, thông tin, migration', () => {
  const migration = readFileSync('supabase/migrations/202612090003_fco_itm_messi_ronaldo.sql', 'utf8');
  const names = readFileSync('src/card-names.css', 'utf8'), badges = readFileSync('src/itm-badges.css', 'utf8');
  for (const [id, name, slug] of added) {
    const p = players.find(x => x.id === id)!;
    assert.equal(p.tier, 'eternal'); assert.equal(p.name, name); assert.equal(p.ovr, 128);   // người dùng 2026-12-09: +1 = 128
    assert.ok(existsSync(`public/assets/itm-faces/${id}.webp`) && existsSync(`public/assets/itm-over-v2/${id}.webp`), name);
    assert.match(names, new RegExp(`\.face-${id}\{--nx:`)); assert.match(badges, new RegExp(`\.face-${id}\{--ibx:`));
    assert.equal(customDefaultOf(id), `itm-${slug}`); assert.match(portraitOf(id)!, new RegExp(`portraits/custom/itm-${slug}\.webp$`));
    assert.ok(existsSync(`public/assets/portraits/custom/itm-${slug}.webp`));
    assert.ok(goldTraitOf(id), `${name}: CSA vàng`);
    assert.ok(extraOf(id)?.birth && physicalOf(id)?.height, `${name}: thông tin`);
    if (id === 4834) assert.deepEqual([physicalOf(id)!.left, physicalOf(id)!.right], [5, 5], 'Messi ITM hai chân 5 – 5');
    assert.match(migration, new RegExp(`\(${id},'eternal'\)`)); assert.match(migration, new RegExp(`\(${id},1\)`));
  }
  // Thẻ ITM cũ không đổi miniface mặc định (chỉ khớp nhãn mùa 'ICON TM', không theo nhãn CLB như Real Madrid).
  for (const p of players.filter(x => x.tier === 'eternal' && !added.some(([id]) => id === x.id) && x.id !== 4900 && x.id !== 5666)) assert.equal(customDefaultOf(p.id), undefined, p.name);   // 4900 thẻ riêng Khoi Nguyen (tests/custom-cards.test.ts)
  assert.equal(seasons.eternal, 'ICON TM');
});

test('hệ thống không bán ITM Messi / Cristiano Ronaldo, thẻ ITM khác vẫn bán', () => {
  // người dùng 2026-12-09: "thẻ messi và ronaldo mùa ITM hệ thống ko bán"
  for (const id of [4834, 4835]) assert.equal(hasSystemSale({ playerId: id }), false, String(id));
  for (const p of players.filter(x => x.tier === 'eternal' && x.id !== 4834 && x.id !== 4835 && x.id !== 4900 && x.id !== 5666)) assert.equal(hasSystemSale({ playerId: p.id }), true, p.name);   // 4900 thẻ riêng: không bán
  assert.throws(() => buyPlayer({} as never, 4834, 1), /Hệ thống không bán/);
  const sql = readFileSync('supabase/migrations/202612090004_fco_itm_messi_ronaldo_no_system_sale.sql', 'utf8');
  assert.match(sql, /insert into public\.fco_mkt_no_system \(label, first_id, last_id\) values \('ITM2', 4834, 4835\)/);
});
