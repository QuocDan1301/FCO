// Góp ý của người chơi (2026-12-26): nút cạnh hộp quà, bảng gửi, mục Quản trị.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FEEDBACK_MAX, feedbackClean, feedbackError } from '../src/feedback';

test('nội dung góp ý: 10–1.000 ký tự, dọn khoảng trắng và dòng trống', () => {
  assert.equal(feedbackClean('  dòng một\r\n\r\n\r\n\r\n dòng hai \n'), 'dòng một\n\ndòng hai');
  for (const bad of ['', '   ', 'ngắn', ' \n\n ngắn quá', 'x'.repeat(FEEDBACK_MAX + 1)]) assert.notEqual(feedbackError(bad), '', bad.slice(0, 20));
  for (const ok of ['Thêm mùa mới đi', 'x'.repeat(FEEDBACK_MAX)]) assert.equal(feedbackError(ok), '');
});
test('nút góp ý đứng ngay sau hộp quà; mục Quản trị mở được từ trang riêng', () => {
  const app = readFileSync('src/App.tsx', 'utf8'), panel = readFileSync('src/AdminPanel.tsx', 'utf8');
  assert.match(app, /topbar-gift-dot" aria-hidden="true"\/>\}<\/button><button type="button" className="topbar-feedback"/);
  assert.match(panel, /\{ id: 'feedback', label: 'Góp ý'/); assert.match(panel, /tab === 'feedback' \? <FeedbackAdmin/);
  assert.match(readFileSync('src/standalone/AdminApp.tsx', 'utf8'), /'feedback'/);
});
test('nhập tên cầu thủ mùa mới nằm trong bảng Góp ý, chỉ khi admin bật', () => {
  assert.match(readFileSync('src/App.tsx', 'utf8'), /<FeedbackPanel names=\{anniv\?\.enabled \?/);
  assert.match(readFileSync('src/FeedbackPanel.tsx', 'utf8'), /naming \? <AnnivPicks/);
});
test('file gộp 202612260003 giống hệt hai file gốc', () => {
  const sql = (f: string) => readFileSync(`supabase/migrations/${f}`, 'utf8').replace(/\r\n/g, '\n');
  const inner = (f: string) => { const t = sql(f); return t.slice(t.indexOf('create table'), t.lastIndexOf("notify pgrst")).trim(); };
  const all = sql('202612260003_fco_feedback_anniv.sql');
  for (const f of ['202612250008_fco_anniv_names.sql', '202612260002_fco_feedback.sql']) assert.ok(all.includes(inner(f)), f);
});
test('máy chủ và game cùng giới hạn độ dài', () => {
  const sql = readFileSync('supabase/migrations/202612260002_fco_feedback.sql', 'utf8');
  assert.match(sql, new RegExp(`char_length\\(v\\) not between 10 and ${FEEDBACK_MAX}`));
});
