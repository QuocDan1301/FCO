import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PROD_SUPABASE_REF, devEnvInfo, devEnvText } from '../src/dev-env-banner.ts';

// Dải cảnh báo bản dev (npm run dev): nối Supabase thật (đỏ) hay dự án test có nhãn VITE_ENV_LABEL (xanh).
test('Không nối Supabase thì không có dải', () => {
  assert.equal(devEnvInfo({}), null);
  assert.equal(devEnvInfo({ VITE_SUPABASE_URL: '   ' }), null);
});

test('Có địa chỉ mà không có nhãn → dải đỏ "dữ liệu thật" kèm địa chỉ máy chủ', () => {
  const info = devEnvInfo({ VITE_SUPABASE_URL: 'https://abc123.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'k' })!;
  assert.deepEqual(info, { kind: 'real', host: 'abc123.supabase.co', label: '' });
  assert.match(devEnvText(info), /ĐANG NỐI DỮ LIỆU THẬT · abc123\.supabase\.co/);
  assert.equal(devEnvInfo({ VITE_SUPABASE_URL: 'https://abc123.supabase.co', VITE_ENV_LABEL: '  ' })!.kind, 'real');
});

test('Có nhãn → dải xanh "bản test"; địa chỉ lạ vẫn hiện nguyên chuỗi', () => {
  const info = devEnvInfo({ VITE_SUPABASE_URL: 'https://test999.supabase.co', VITE_ENV_LABEL: 'TEST' })!;
  assert.deepEqual(info, { kind: 'test', host: 'test999.supabase.co', label: 'TEST' });
  assert.match(devEnvText(info), /^BẢN TEST · TEST · test999\.supabase\.co/);
  assert.equal(devEnvInfo({ VITE_SUPABASE_URL: 'không-phải-url', VITE_ENV_LABEL: 'TEST' })!.host, 'không-phải-url');
});

test('File mẫu .env.development.local.example đủ 3 biến, để trống khoá; .env.development.local được gitignore', () => {
  const sample = readFileSync('.env.development.local.example', 'utf8');
  for (const key of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY']) assert.match(sample, new RegExp(`^${key}=$`, 'm'));
  assert.match(sample, /^VITE_ENV_LABEL=TEST$/m);
  assert.doesNotMatch(sample, /qjxwgvcedzbdzsktyyof|eyJ|sb_publishable/);
  assert.match(readFileSync('.gitignore', 'utf8'), /^\.env\.\*\.local$/m);
});

test('Có nhãn TEST nhưng địa chỉ là dự án thật → vẫn đỏ, chữ báo rõ phải chạy lại npm run dev', () => {
  const info = devEnvInfo({ VITE_SUPABASE_URL: `https://${PROD_SUPABASE_REF}.supabase.co`, VITE_ENV_LABEL: 'TEST' })!;
  assert.equal(info.kind, 'real');
  assert.match(devEnvText(info), /ĐANG NỐI DỮ LIỆU THẬT .*nhãn TEST nhưng địa chỉ là dự án thật/);
  assert.equal(devEnvInfo({ VITE_SUPABASE_URL: `https://${PROD_SUPABASE_REF}.supabase.co` })!.kind, 'real');
  assert.match(readFileSync('.env', 'utf8'), new RegExp(PROD_SUPABASE_REF), 'PROD_SUPABASE_REF phải khớp dự án trong .env');
});