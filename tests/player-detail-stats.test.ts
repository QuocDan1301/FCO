import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playerStats } from '../src/player-stats.ts';
import { playerDetailStats } from '../src/player-detail-stats.ts';

test('Detail sheet preserves every existing rating for both field players and keepers', () => {
  for (const pos of ['CF', 'CM', 'CB', 'GK']) {
    const player = { id: 188545, pos };
    const detail = new Map(playerDetailStats(player, 126).map(s => [s.name, s.value]));
    for (const stat of playerStats(player, 126)) assert.equal(detail.get(stat.name), stat.value, `${pos}: ${stat.name}`);
    assert.equal(detail.size, 34);
  }
});

test('Không còn chỉ số trống: đủ 34 chỉ số nguyên, cố định theo cầu thủ và tăng đúng theo cấp thẻ', () => {
  for (const pos of ['CF', 'LW', 'CM', 'CDM', 'LB', 'CB', 'GK']) {
    const player = { id: 188545, pos };
    const before = playerDetailStats(player, 126), after = playerDetailStats(player, 140);
    assert.equal(before.length, 34);
    for (const stat of before) assert.ok(Number.isInteger(stat.value) && stat.value! >= 1, `${pos}: ${stat.name} = ${stat.value}`);
    assert.deepEqual(playerDetailStats(player, 126), before, 'cùng đầu vào cho cùng kết quả');
    for (const stat of before) assert.equal(after.find(s => s.name === stat.name)!.value, stat.value! + 14, `${pos}: ${stat.name}`);
  }
});

test('Chỉ số trái sở trường thấp: cầu thủ thường bắt gôn kém, thủ môn dứt điểm / phòng ngự kém; thủ môn xem chỉ số thủ môn trước', () => {
  const get = (pos: string) => new Map(playerDetailStats({ id: 188545, pos }, 126).map(s => [s.name, s.value!]));
  for (const pos of ['CF', 'CM', 'CB']) {
    const d = get(pos);
    for (const name of ['Đổ người', 'Bắt bóng', 'Phát bóng', 'Phản xạ', 'Chọn vị trí TM']) assert.ok(d.get(name)! < 126 * .5, `${pos}: ${name} ${d.get(name)}`);
  }
  const gk = get('GK');
  for (const name of ['Dứt điểm', 'Lấy bóng', 'Xoạc bóng', 'Kèm người']) assert.ok(gk.get(name)! < 126 * .7, `GK: ${name} ${gk.get(name)}`);
  assert.ok(gk.get('Đổ người')! > 120 && gk.get('Bình tĩnh')! > gk.get('Dứt điểm')!);
  assert.deepEqual(playerDetailStats({ id: 188545, pos: 'GK' }, 126).slice(0, 5).map(s => s.name), ['Đổ người', 'Bắt bóng', 'Phát bóng', 'Phản xạ', 'Chọn vị trí TM']);
  assert.notDeepEqual([...get('CF').values()], [...new Map(playerDetailStats({ id: 200001, pos: 'CF' }, 126).map(s => [s.name, s.value!])).values()], 'mỗi cầu thủ lệch riêng');
});
