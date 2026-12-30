import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { narutoPlayers } from '../src/narutoPlayers.ts';

// Người dùng 2026-12-30: thẻ PXR Cambiasso "CDM" bị chữ mới đè lên phần chữ in sẵn còn sót — vùng xoá phải trùm chữ in sẵn ba ký tự.
const src = readFileSync('src/UniformCardInformation.tsx', 'utf8');
const firstClear = (tier: string) => new RegExp(`${tier}: \\{[^\\n]*clear:\\[\\[(\\d+),(\\d+),(\\d+),(\\d+)\\]`).exec(src)!.slice(1).map(Number);
const covers = (box: number[], text: number[]) => box[0] < text[0] && box[1] < text[1] && box[2] > text[2] && box[3] > text[3];

test('Lớp chữ chung: vùng xoá trùm hết chữ vị trí in sẵn của PXR và NARUTO', () => {
  assert.ok(covers(firstClear('pxr'), [138, 277, 194, 298]));
  assert.ok(covers(firstClear('naruto'), [116, 216, 168, 244]));
});
test('Lớp chữ chung: nền sạch NARUTO dựng cùng vùng xoá, đủ cho mọi thẻ', () => {
  const build = /boxes = \[\((\d+),(\d+),(\d+),(\d+)\)/.exec(readFileSync('scripts/build-naruto-info-patches.py', 'utf8'))!.slice(1).map(Number);
  assert.deepEqual(build, firstClear('naruto'));
  const rev = /info-frames\/naruto-\$\{player\.id\}(-v\d+)\.webp/.exec(src)![1];
  for (const p of narutoPlayers) if (p.id !== 4346) assert.ok(existsSync(`public/assets/info-frames/naruto-${p.id}${rev}.webp`), `${p.id}`);
});
