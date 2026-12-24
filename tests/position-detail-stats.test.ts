import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playerDetailStats, positionDetailStats } from '../src/player-detail-stats.ts';

test('CF components follow the supplied reference and retain the common attribute values', () => {
  const player = { id: 188545, pos: 'CF' };
  const common = new Map(playerDetailStats(player, 126).map(s => [s.name, s.value]));
  const cf = positionDetailStats(player, 126, 'CF');
  assert.deepEqual(cf.map(s => s.name), ['Tăng tốc', 'Tốc độ', 'Rê bóng', 'Giữ bóng', 'Chuyền ngắn', 'Dứt điểm', 'Lực sút', 'Đánh đầu', 'Sút xa', 'Chọn vị trí', 'Tầm nhìn', 'Phản ứng']);
  for (const stat of cf) assert.equal(stat.value, common.get(stat.name));
});

test('Every supported role has its own component selection without modifying or inventing values', () => {
  for (const pos of ['CF', 'GK']) {
    const player = { id: 188545, pos };
    const common = new Map(playerDetailStats(player, 126).map(s => [s.name, s.value]));
    for (const role of ['ST', 'LW', 'CF', 'RW', 'CAM', 'LM', 'CM', 'RM', 'CDM', 'LWB', 'CB', 'RWB', 'LB', 'SW', 'RB', 'GK', 'LS', 'RCM']) {
      const stats = positionDetailStats(player, 126, role);
      assert.equal(stats.length, 12, role);
      assert.equal(new Set(stats.map(s => s.name)).size, 12, role);
      for (const stat of stats) assert.equal(stat.value, common.get(stat.name), `${role}: ${stat.name}`);
    }
  }
  const p = { id: 188545, pos: 'CF' };
  assert.notDeepEqual(positionDetailStats(p, 126, 'CF'), positionDetailStats(p, 126, 'RW'));
  assert.notDeepEqual(positionDetailStats(p, 126, 'CM'), positionDetailStats(p, 126, 'CDM'));
  assert.deepEqual(positionDetailStats(p, 126, 'RB'), positionDetailStats(p, 126, 'LB'));
});
