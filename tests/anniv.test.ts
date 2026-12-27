// Mùa kỷ niệm TFC VIP: nhập tên cầu thủ (2026-12-25).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { annivClean, annivNameError } from '../src/anniv';

test('mỗi lần đúng 1 cầu thủ, không trùng', () => {
  assert.equal(annivClean('  Nguyễn   Quang Hải '), 'Nguyễn Quang Hải');
  for (const ok of ['Nguyễn Quang Hải', "N'Golo Kanté", '손흥민', 'R. Lewandowski']) assert.equal(annivNameError(ok), '', ok);
  for (const many of ['Messi, Ronaldo', 'Messi/Ronaldo', 'Messi; Ronaldo']) assert.match(annivNameError(many), /chỉ nhập 1 cầu thủ/);
  for (const bad of ['', ' ', 'A', '12345', '???', '<b>Messi', 'x'.repeat(41)]) assert.notEqual(annivNameError(bad), '', bad);
  assert.match(annivNameError('MESSI', [{ id: 1, name: 'Messi', at: 0 }]), /đã gửi/);
});

test('banner chỉ hiện khi admin bật; mục Quản trị có trong trang riêng', () => {
  const app = readFileSync('src/App.tsx', 'utf8'), panel = readFileSync('src/AdminPanel.tsx', 'utf8');
  assert.match(app, /anniv\?\.enabled \? \[\{ key: 'anniv'/);
  assert.match(panel, /\{ id: 'anniv', label: 'Mùa kỷ niệm'/); assert.match(panel, /tab === 'anniv' \? <AnnivAdmin\/>/);
  assert.match(readFileSync('src/standalone/AdminApp.tsx', 'utf8'), /'anniv'/);
});
