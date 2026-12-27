import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CLUB_FULL_NAMES, clubFullName, clubFullNames } from '../src/club-names.ts';
import { players } from '../src/game.ts';
import { careerOf } from '../src/career.ts';
import { NOT_CLUBS, playerClubs } from '../src/squad.ts';
import history from '../src/player-club-history.json' with { type: 'json' };
import logos from '../src/clubLogos.json' with { type: 'json' };

const keys = new Set<string>([...players.map(p => p.club).filter((c): c is string => !!c), ...Object.values(history.clubs).flat(), ...Object.keys(logos)]);

test('Tên CLB hiển thị đầy đủ: Madrid → Real Madrid, Manchester Đỏ → Manchester United…', () => {
  const want: Record<string, string> = { 'Madrid': 'Real Madrid', 'Manchester Đỏ': 'Manchester United', 'Manchester Xanh': 'Manchester City', 'Milano': 'AC Milan', 'Inter': 'Inter Milan',
    'Paris': 'Paris Saint-Germain', 'Bayern': 'Bayern Munich', 'Atlético': 'Atlético Madrid', 'Dortmund': 'Borussia Dortmund', 'Birmingham': 'Birmingham City', 'Tottenham': 'Tottenham Hotspur',
    'Torino': 'Juventus', 'Torino FC': 'Torino', 'Real Madrid': 'Real Madrid', 'Arsenal': 'Arsenal', 'Paris FC': 'Paris FC' };
  for (const [key, name] of Object.entries(want)) assert.equal(clubFullName(key), name, key);
  assert.equal(clubFullName(null), ''); assert.equal(clubFullName(undefined), '');
  for (const name of [...NOT_CLUBS, 'Việt Nam', 'Anh']) assert.equal(clubFullName(name), name, 'tên mùa / đội tuyển giữ nguyên');
});

test('Mọi khoá trong bảng là CLB có thật trong dữ liệu game; tên đầy đủ không còn chữ "Đỏ" / "Xanh"', () => {
  for (const key of Object.keys(CLUB_FULL_NAMES)) assert.ok(keys.has(key), `khoá "${key}" không có trong dữ liệu`);
  for (const key of keys) assert.doesNotMatch(clubFullName(key), /Manchester (Đỏ|Xanh)$/, key);
  // "Torino" trong dữ liệu là Juventus (thẻ ICON Buffon, Del Piero…), Torino thật ghi "Torino FC".
  assert.ok(players.some(p => p.club === 'Torino' && p.name === 'A. Del Piero'));
});

test('Hai khoá chỉ trùng tên đầy đủ khi là cùng một CLB (bí danh), liệt kê thì gộp lại', () => {
  const byName = new Map<string, string[]>();
  for (const key of keys) { const n = clubFullName(key); byName.set(n, [...(byName.get(n) ?? []), key]); }
  const merged = [...byName.values()].filter(l => l.length > 1).map(l => l.sort().join(' = ')).sort();
  assert.deepEqual(merged, ['Athletic Bilbao = Athletic Club', 'Charlotte = Charlotte FC', 'Crvena Zvezda = Crvena zvezda', 'Eintracht Frankfurt = Frankfurt', 'Gladbach = Mönchengladbach',
    'Hellas Verona = Verona', 'Ipswich = Ipswich Town', 'Juventus = Torino', 'LAFC = Los Angeles FC', 'Madrid = Real Madrid', "Newell's Old Boys = Newell’s Old Boys", 'Sporting = Sporting CP'].sort());
  assert.deepEqual(clubFullNames(['Juventus', 'Palermo', 'Torino', 'Wolfsburg']), ['Juventus', 'Palermo', 'VfL Wolfsburg']);
  assert.deepEqual(clubFullNames(['Barcelona', 'Chelsea', 'Gladbach', 'Mönchengladbach']), ['Barcelona', 'Chelsea', 'Borussia Mönchengladbach']);
  const areola = players.find(p => p.name === 'A. Areola')!;
  assert.ok(clubFullNames(playerClubs(areola)).includes('Real Madrid') && !clubFullNames(playerClubs(areola)).includes('Madrid'));
});

test('Khoá CLB trong dữ liệu không đổi (team color, logo, máy chủ dùng khoá); màn hình gọi clubFullName', () => {
  assert.ok(keys.has('Madrid') && keys.has('Manchester Đỏ') && 'Madrid' in logos && 'Manchester Đỏ' in logos);
  const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  assert.match(read('PlayerDetail.tsx'), /clubFullNames\(clubs\)\.map\(club => <li key=\{club\}><b>\{club\}<\/b><\/li>\)/);
  assert.match(read('PlayerDetail.tsx'), /\{clubFullName\(cardClub \?\? p\.club\)\}/);
  for (const f of ['LineupBoard.tsx', 'MarketOrders.tsx', 'DraftPicker.tsx', 'TeamColorPicker.tsx', 'ClubLogoPicker.tsx', 'App.tsx', 'cinema/PackOpening.tsx', 'cinema/PackStage.tsx'])
    assert.match(read(f), /clubFullName\(/, f);
  // Giá trị lọc / lưu vẫn là khoá.
  assert.match(read('TeamColorPicker.tsx'), /value: `\$\{kind\}:\$\{name\}`/);
  assert.match(read('DraftPicker.tsx'), /<option key=\{c\} value=\{c\}>\{clubFullName\(c\)\}<\/option>/);
});

test('D. Dumfries: CLB mới nhất là Real Madrid từ 2026, mọi thẻ đều có team color Real (2026-12-27)', () => {
  assert.deepEqual(careerOf('D. Dumfries')?.slice(0, 2), [['2026~', 'Real Madrid'], ['2021~2026', 'Inter Milan']]);
  const cards = players.filter(p => p.name === 'D. Dumfries');
  assert.equal(cards.length, 7);
  for (const p of cards) assert.ok(playerClubs(p).includes('Madrid'), String(p.id));
});
