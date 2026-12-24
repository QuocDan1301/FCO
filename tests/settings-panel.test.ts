import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import SettingsPanel, { nextOpenMode, openModeOf, type SettingKey } from '../src/SettingsPanel.tsx';
import { initialSave, validateSave } from '../src/game.ts';
import { changePasswordMessage, newPasswordError } from '../src/ChangePassword.tsx';

// Người dùng 2026-12-23: "khi nhấn vào cài đặt, bảng cài đặt sẽ chạy ra và hiện bên phải" rồi "tinh chỉnh lại toàn bộ giao diện, đối với mở thẻ và đập thẻ
// thì sẽ cho lựa chọn bản giảm lag riêng".
const render = (flags: Partial<Record<SettingKey | 'open3d', boolean>>, extra: Record<string, unknown> = {}) => renderToStaticMarkup(createElement(SettingsPanel, {
  flags, audioEnabled: true, onSetting() {}, onOpenMode() {}, musicOn: true, setMusicOn() {}, themeMusic: false, setThemeMusic() {}, musicType: 'vocals', onMusicType() {},
  coachName: 'tester', syncStatus: 'Đã đồng bộ', onHelp() {}, onTerms() {}, onClose() {}, ...extra,
}));
const pressed = (html: string, key: string) => /aria-pressed="true"[^>]*>([^<]+)</.exec(html.slice(html.indexOf(`data-key="${key}"`)))![1];

test('Cài đặt: Mở thẻ và Đập thẻ mỗi phần một lựa chọn Đầy đủ | Giảm lag riêng', () => {
  const off = render({});
  assert.equal(pressed(off, 'light'), 'Đầy đủ'); assert.equal(pressed(off, 'lightUpgrade'), 'Đầy đủ');
  const open = render({ light: true });
  assert.equal(pressed(open, 'light'), 'Giảm lag'); assert.equal(pressed(open, 'lightUpgrade'), 'Đầy đủ', 'bật giảm lag mở thẻ không đụng đập thẻ');
  const up = render({ lightUpgrade: true });
  assert.equal(pressed(up, 'light'), 'Đầy đủ'); assert.equal(pressed(up, 'lightUpgrade'), 'Giảm lag');
  assert.match(up, /Sân khấu vẽ sẵn, không tải và không phát video nền\./);
  assert.match(open, /Đường hầm 2D nhẹ, không phát video hầm và sân khấu\./);
});

test('Cài đặt: Mở thẻ có ba bản — Đầy đủ (video) / Trung bình (đường hầm 3D cũ) / Giảm lag (2D)', () => {
  // Người dùng 2026-12-23: "Thêm bản mở thẻ giảm lag trung bình là bản mở thẻ đường hầm 3d cũ".
  const row = (html: string) => html.slice(html.indexOf('data-key="light"'), html.indexOf('data-key="lightUpgrade"'));
  assert.deepEqual([...row(render({})).matchAll(/<button[^>]*>([^<]+)</g)].map(m => m[1]), ['Đầy đủ', 'Trung bình', 'Giảm lag']);
  assert.equal(pressed(render({ open3d: true }), 'light'), 'Trung bình');
  assert.equal(pressed(render({ open3d: true, light: true }), 'light'), 'Giảm lag', 'light thắng open3d');
  assert.equal(pressed(render({ open3d: true }), 'lightUpgrade'), 'Đầy đủ', 'đập thẻ vẫn chỉ hai bản, không bị kéo theo');
  assert.equal((render({}).slice(render({}).indexOf('data-key="lightUpgrade"')).match(/aria-label="Đập thẻ: chọn bản hiệu ứng">(<button[^>]*>[^<]+<\/button>)+/)![0].match(/<button/g) ?? []).length, 2);
  assert.match(row(render({ open3d: true })), /title="Đường hầm 3D cũ, không tải và không phát video\."/);
  assert.deepEqual([openModeOf({}), openModeOf({ open3d: true }), openModeOf({ light: true })], ['full', 'medium', 'light']);
  assert.deepEqual(['full', 'medium', 'light'].map(m => nextOpenMode(m as 'full')), ['medium', 'light', 'full'], 'nút trong màn mở thẻ xoay vòng ba bản');
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.ok(app.includes("commit({ ...latest.current, light: mode === 'light', open3d: mode === 'medium' })"), 'đổi bản ghi cả hai cờ một lần');
  for (const tag of ['PackStage', 'ReadyTunnel', 'PackOpening']) assert.match(app, new RegExp(`<${tag} [^\\n]*?light=\\{!!save\\.light\\} medium=\\{!!save\\.open3d\\}`), `${tag} nhận bản Trung bình`);
  // Bản Trung bình không dùng video ở cả ba chỗ: hầm (rơi xuống cảnh three.js), sân khấu kết quả, cửa hầm.
  // Điện thoại đủ mạnh cũng chạy bản video khi chọn Đầy đủ (người dùng 2026-12-23): điều kiện máy nằm ở weak / videoCapable, không còn chặn mọi điện thoại.
  assert.ok(readFileSync('src/cinema/PackStage.tsx', 'utf8').includes('const heavy = !reduced && !light && !medium && !weak;'));
  assert.match(readFileSync('src/device.ts', 'utf8'), /videoCapable = \(\) => \{[\s\S]*isTouchPhone\(\) \? cores > 4 && memory > 4 : cores > 2 && memory > 2/);
  assert.ok(!/!isTouchPhone\(\)/.test(readFileSync('src/cinema/PackOpening.tsx', 'utf8') + readFileSync('src/ReadyTunnel.tsx', 'utf8')), 'không còn chỗ nào chặn video chỉ vì là điện thoại');
  assert.match(readFileSync('src/cinema/PackStage.tsx', 'utf8'), /light \|\| weak \|\| fallback \? <LightTunnel \{\.\.\.scene\}\/> : heavy && video && !videoFailed \? <VideoTunnel [^:]*: <StadiumScene /);
  assert.ok(readFileSync('src/cinema/PackOpening.tsx', 'utf8').includes('const noVideo = lightweight || medium;'));
  assert.ok(readFileSync('src/ReadyTunnel.tsx', 'utf8').includes('!light && !medium && !reduced && canUseVideo()'));
});

test('Cài đặt: chia nhóm, công tắc gạt vẫn là ô đánh dấu, giữ đủ mục cũ', () => {
  const html = render({ reduced: true, quick: false }, { onLogout() {}, onDeleteAccount() {}, onAdmin() {} });
  // "bỏ dòng mô tả bên dưới tất cả": mục cài đặt chỉ còn tên, lời giải thích nằm ở title (rê chuột), không có dòng chữ nhỏ hay câu dẫn dưới tên nhóm.
  assert.ok(!/class="setting-row[^"]*"[^>]*>(?:(?!<\/(?:label|div)>).)*<small/.test(html) && !html.includes('st-hint'), 'không còn dòng mô tả');
  assert.match(html, /<label class="setting-row" data-key="quick" title="Rút hoạt cảnh từ khoảng 10 giây xuống 3,5 giây\."><span><b>Mở thẻ nhanh<\/b><\/span>/);
  for (const group of ['Hiệu năng', 'Âm thanh', 'Hiển thị', 'Tài khoản', 'Thông tin']) assert.ok(html.includes(`<span>${group}</span>`), `thiếu nhóm ${group}`);
  for (const key of ['quick', 'reduced', 'sound', 'pitchCards']) assert.match(html, new RegExp(`<label class="setting-row" data-key="${key}"[^>]*>.*?<input class="st-switch" type="checkbox" role="switch"`), key);
  assert.match(html, /data-key="reduced"[^>]*><span><b>Giảm chuyển động<\/b><\/span><input class="st-switch" type="checkbox" role="switch" checked=""/);
  for (const text of ['Bật nhạc nền', 'Nhạc chủ đề', 'Loại nhạc nền', 'Đăng xuất', 'Quản trị FC', 'Thông tin &amp; nguồn ảnh', 'Điều khoản dịch vụ', 'Xóa tài khoản', 'Đóng cài đặt']) assert.ok(html.includes(text), `thiếu ${text}`);
  assert.ok(!render({}).includes('Quản trị FC') && !render({}).includes('Xóa tài khoản') && !render({}).includes('Quản trị gói'), 'mục theo quyền chỉ hiện khi App truyền hàm');
  // Loại nhạc nền khoá khi đang bật Nhạc chủ đề.
  assert.match(render({}, { themeMusic: true }), /aria-label="Loại nhạc nền"><button type="button" disabled=""/);
});

test('Cài đặt: App mở bằng ngăn kéo bên phải, nối đúng hai bản giảm lag', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /<Modal key="settings" className="settings-drawer" still=\{!!save\.reduced\}[^\n]*?><SettingsPanel flags=\{save\}/);
  assert.match(app, /drawer \? \{ x: '100%' \} : \{ opacity: 0, y: 12 \}/, 'bảng trượt từ mép phải vào');
  assert.match(app, /exit=\{drawer \? \{ x: '100%' \}/, 'đóng thì trượt ngược ra');
  assert.match(app, /<UpgradeConfirm [^\n]*?reduced=\{save\.reduced\} light=\{!!save\.lightUpgrade\}/, 'đập thẻ dùng lightUpgrade');
  assert.match(app, /<PackOpening [^\n]*?light=\{!!save\.light\}/, 'mở thẻ dùng light');
  const uc = readFileSync('src/UpgradeConfirm.tsx', 'utf8');
  assert.match(uc, /useState\(!reduced && !light\)/, 'bản giảm lag không dựng video nền');
  const css = readFileSync('src/fixed-screen.css', 'utf8');
  assert.match(css, /\.modal-backdrop\.settings-drawer\{[^}]*justify-content:flex-end/);
  assert.ok(readFileSync('src/main.tsx', 'utf8').indexOf("import './settings-panel.css'") > readFileSync('src/main.tsx', 'utf8').indexOf("import './landscape.css'"), 'settings-panel.css nạp sau luật điện thoại');
});

test('Cài đặt: bản lưu nhận lightUpgrade kiểu boolean, từ chối kiểu khác', () => {
  assert.ok(validateSave(initialSave()), 'bản lưu cũ không có lightUpgrade vẫn hợp lệ');
  assert.ok(validateSave({ ...initialSave(), lightUpgrade: true }) && validateSave({ ...initialSave(), lightUpgrade: false }));
  assert.ok(!validateSave({ ...initialSave(), lightUpgrade: 'yes' }));
  assert.ok(validateSave({ ...initialSave(), open3d: true }) && !validateSave({ ...initialSave(), open3d: 1 }));
});

test('Cài đặt: Đổi mật khẩu trong nhóm Tài khoản; kiểm tra mật khẩu mới, admin cần 12 ký tự + mã Google Authenticator (người dùng 2026-12-24)', () => {
  const html = render({});
  assert.ok(html.indexOf('Đổi mật khẩu') > html.indexOf('<span>Tài khoản</span>') && html.indexOf('Đổi mật khẩu') < html.indexOf('<span>Thông tin</span>'));
  assert.ok(!render({}, { coachName: null }).includes('Đổi mật khẩu'), 'chưa đăng nhập thì không hiện');
  assert.equal(newPasswordError('cu-cu-cu', 'moi-moi-1', 'moi-moi-1', false), '');
  assert.match(newPasswordError('cu', 'ngan', 'ngan', false), /ít nhất 8/); assert.match(newPasswordError('cu', 'moi-moi-1', 'moi-moi-1', true), /ít nhất 12/);
  assert.match(newPasswordError('giong-nhau', 'giong-nhau', 'giong-nhau', false), /khác/); assert.match(newPasswordError('cu', 'moi-moi-1', 'moi-moi-2', false), /chưa khớp/);
  assert.match(newPasswordError('cu', 'ế'.repeat(30), 'ế'.repeat(30), false), /quá dài/);
  assert.match(changePasswordMessage({ ok: false, reason: 'wrong', left: 3 }, false), /Còn 3 lần/); assert.match(changePasswordMessage({ ok: false, reason: 'wait', wait: 9 }, false), /9 phút/);
  const src = readFileSync('src/ChangePassword.tsx', 'utf8');
  assert.ok(src.indexOf('await verifyAdminTotp(factor, code)') < src.indexOf('await changePassword(old, next)'), 'admin nhập mã trước rồi mới đổi');
  assert.doesNotMatch(src, /console\.|localStorage|sessionStorage/, 'không ghi mật khẩu ra ngoài');
});
