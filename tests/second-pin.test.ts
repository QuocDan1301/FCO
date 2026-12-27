import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

// Intro + mật khẩu cấp 2 sau đăng nhập (người dùng 2026-12-05).
const store = () => {
  const mem = new Map<string, string>();
  return {
    get length() { return mem.size; }, key: (i: number) => [...mem.keys()][i] ?? null, getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); }, clear: () => mem.clear(),
  } as Storage;
};
(globalThis as { sessionStorage?: Storage }).sessionStorage = store();
(globalThis as { localStorage?: Storage }).localStorage = store();
const pin = await import('../src/second-pin.ts');

test('Đã nhập đúng mật khẩu cấp 2: nhớ theo tài khoản trên máy, đăng xuất thì xoá', () => {
  assert.equal(pin.isPinOk('u1'), false);
  pin.markPinOk('u1');
  assert.equal(pin.isPinOk('u1'), true); assert.equal(pin.isPinOk('u2'), false, 'tài khoản khác vẫn phải nhập');
  pin.setIntroPending(true); assert.equal(pin.introPending(), true);
  pin.clearPinOk();
  assert.equal(pin.isPinOk('u1'), false);
  assert.equal(pin.introPending(), true, 'xoá mật khẩu không đụng cờ intro');
  pin.setIntroPending(false); assert.equal(pin.introPending(), false);
});

test('Luồng: bấm Đăng nhập → intro → mật khẩu cấp 2 → mới dựng game', () => {
  const app = readFileSync('src/AccountApp.tsx', 'utf8');
  const login = app.slice(app.indexOf('const login = () => run('), app.indexOf('const register = () => run('));
  assert.ok(login.indexOf('setIntroPending(true)') < login.indexOf('signInWithPassword'), 'đặt cờ intro trước khi gửi đăng nhập');
  assert.match(login, /if \(error\) setIntroPending\(false\)/, 'đăng nhập lỗi thì bỏ cờ intro');
  const gate = app.indexOf('if (user && !closedForUser && (!isPinOk(user.id) || !introSeenThisLoad())) return verifyBlocks(maintenance)'), game = app.indexOf('if (user) return <SavedGame');
  assert.ok(gate > 0 && gate < game, 'chưa qua mật khẩu cấp 2 thì chưa dựng SavedGame (chưa tải kho)');
  assert.match(app, /if \(!session\) clearPinOk\(\)/, 'đăng xuất / bị out thì lần sau phải nhập lại');
  const sp = readFileSync('src/SecondPin.tsx', 'utf8');
  assert.match(sp, /asset\('\/assets\/intro-bluelock\.mp4'\)/);
  assert.ok(!existsSync('public/assets/intro-db.mp4'), 'intro cũ đã xoá (người dùng 2026-12-24)');
  assert.match(sp, /muted playsInline/, 'video tự phát được trên điện thoại (không tiếng, phát trong trang)');
  assert.ok(existsSync('public/assets/intro-bluelock.mp4') && statSync('public/assets/intro-bluelock.mp4').size < 4_000_000, 'video intro nhẹ (< 4 MB)');
});

test('Đang bảo trì / tài khoản bị tạm dừng: người chơi không thấy intro, vào thẳng màn bảo trì (2026-12-10)', () => {
  const app = readFileSync('src/AccountApp.tsx', 'utf8');
  assert.match(app, /const closedForUser = maintenanceBlocks\(maintenance\) \|\| !!maintenance\?\.paused;/, 'admin (bypass) không bị chặn nên vẫn xem intro');
  const root = app.slice(app.indexOf('export default function AccountApp('));
  assert.ok(root.indexOf('const closedForUser') < root.indexOf(': <EntryGate'), 'xét bảo trì trước cổng intro');
  const saved = app.slice(app.indexOf('function SavedGame('), app.indexOf('function EntryGate('));
  assert.ok(saved.indexOf('maintenanceBlocks(maintenance)) return') < saved.indexOf('<App '), 'SavedGame tự hiện màn bảo trì thay cho game');
  assert.ok(saved.indexOf('maintenance?.paused) return') < saved.indexOf('<App '));
});

test('Bảng mật khẩu kiểu FC Online: chỉ bấm chuột, 10 số 0–9 xếp ngẫu nhiên 5×2, nút ← / xáo lại, đủ số tự kiểm tra', async () => {
  const sp = readFileSync('src/SecondPin.tsx', 'utf8');
  const pad = sp.slice(sp.indexOf('export function PinPad('));
  assert.doesNotMatch(pad, /keydown|keyup|keypress|onKey/, 'bảng mật khẩu không nhận phím từ bàn phím (chỉ lời nhắc sau video mới bắt phím)');
  assert.match(sp, /<PinBoxes label="Mật khẩu cấp 2 mới"/);
  assert.match(sp, /<PinBoxes label="Nhập lại mật khẩu cấp 2 mới"/);
  assert.match(sp, /\{keys\.map\(d => <button key=\{d\}/, 'phím số vẽ theo thứ tự đã xáo');
  assert.match(sp, /onClick=\{\(\) => setKeys\(shuffledDigits\(\)\)\}/, 'nút xáo lại');
  assert.match(sp, /if \(next\.length < PIN_LENGTH\) return;/);
  assert.match(sp, /if \(creating && active === 0\) \{ setActive\(1\); return; \}/, 'tạo mới: đủ hàng đầu thì sang hàng nhập lại');
  assert.match(sp, /setTimeout\(\(\) => complete\(nextRows\), 150\);/, 'đủ 4 số tự kiểm tra, không cần bấm Xác nhận');
  assert.doesNotMatch(sp, />Xác nhận</, 'không còn nút Xác nhận');
  assert.match(readFileSync('src/account.css', 'utf8'), /\.pin-grid\{[^}]*grid-template-columns:repeat\(5,1fr\)/, 'ô số 5 cột × 2 hàng');
  const app = readFileSync('src/AccountApp.tsx', 'utf8');
  const gate = app.slice(app.indexOf('function EntryGate('), app.indexOf('export default function AccountApp('));
  assert.doesNotMatch(gate, /AccountFrame/, 'hết intro không quay về khung màn đăng nhập cũ');
  const { shuffledDigits } = await import('../src/SecondPin.tsx');
  const seen = new Set<string>();
  for (let n = 0; n < 50; n++) {
    const k = shuffledDigits();
    assert.deepEqual([...k].sort(), ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], 'đủ 10 số 0–9, không trùng');
    seen.add(k.join(''));
  }
  assert.ok(seen.size > 40, 'thứ tự đổi mỗi lần');
  assert.deepEqual(shuffledDigits(() => 0.999999), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']);
  assert.deepEqual(shuffledDigits(() => 0), ['2', '3', '4', '5', '6', '7', '8', '9', '0', '1']);
});

test('Tải lại trang khi đang đăng nhập: chạy lại intro, không hỏi lại mật khẩu cấp 2 đã nhập trong tab', () => {
  assert.equal(pin.introSeenThisLoad(), false, 'mỗi lần tải trang bắt đầu chưa xem intro');
  pin.markIntroSeen();
  assert.equal(pin.introSeenThisLoad(), true);
  const app = readFileSync('src/AccountApp.tsx', 'utf8');
  assert.match(app, /const \[withVideo\] = useState\(\(\) => introPending\(\) \|\| !introSeenThisLoad\(\)\);/);
  assert.match(app, /useState<'video' \| 'loading' \| 'press' \| 'pin'>\(withVideo \? 'video' : 'pin'\)/);
  // Video chạy hết → "Nhấn phím bất kì" → bảng mật khẩu (người dùng 2026-12-05).
  assert.match(app, /<IntroVideo onEnded=\{\(\) => setPhase\(p => \(p === 'video' \? \(mustWatch \? 'loading' : 'press'\) : p\)\)\}\/>/, 'hết video mới hiện lời nhắc nhấn phím; vừa đăng nhập / đăng ký thì qua logo đang tải trước');
  assert.match(app, /\{phase === 'loading' && <LogoLoading onDone=\{\(\) => setPhase\(p => \(p === 'loading' \? 'press' : p\)\)\}\/>\}/);
  assert.match(readFileSync('src/SecondPin.tsx', 'utf8'), /export const LOGO_LOADING_MS = 3000;/, 'logo đang tải khoảng 3 giây');
  assert.match(app, /\{phase === 'press' && <PressAnyKey onPress=\{proceed\}\/>\}/);
  assert.match(app, /const \[mustWatch\] = useState\(\(\) => introPending\(\)\);/);
  assert.match(app, /\{phase === 'video' && !mustWatch && <button type="button" className="intro-skip"/, 'vừa đăng nhập / đăng ký: không có nút Bỏ qua, xem hết video');
  assert.match(app, /\{phase === 'pin' && <PinPad /, 'bảng mật khẩu chỉ hiện sau khi nhấn phím');
  const ret = app.slice(app.indexOf('{withVideo && <IntroVideo'));
  assert.ok(ret.length > 0 && ret.indexOf('<IntroVideo') < ret.indexOf('<PinPad'), 'video đứng trước bảng, cùng một chỗ trong cây → không phát lại');
  const sp = readFileSync('src/SecondPin.tsx', 'utf8');
  assert.match(sp, /addEventListener\('keydown', go\); addEventListener\('click', go\)/, 'nhấn phím bất kì hoặc chạm/bấm màn hình');
  assert.doesNotMatch(sp, /className="intro-video"[^>]*\bloop\b/, 'phát 1 lần, hết thì đứng khung cuối');
  assert.doesNotMatch(app, /useEffect\(\(\) => \{ markIntroSeen\(\); setIntroPending\(false\); \}, \[\]\)/, 'không đánh dấu đã xem intro ngay lúc dựng cổng');
  assert.match(app, /useEffect\(\(\) => \{ if \(phase !== 'video'\) seen\(\); \}, \[phase\]\)/, 'hết video / bỏ qua mới tính là đã xem');
  const m = readFileSync('src/maintenance.ts', 'utf8');
  assert.match(m, /return \{ state, checked: checkedFor === key \}/, 'vừa đăng nhập: cờ kiểm tra bảo trì lúc chưa đăng nhập không được dùng (cổng intro bị gỡ rồi dựng lại)');
  const done = app.slice(app.indexOf('const proceed = () => {'), app.indexOf("setPhase('pin');", app.indexOf('const proceed = () => {')));
  assert.ok(done.length > 0);
  assert.match(done, /if \(isPinOk\(user\.id\)\) \{ window\.dispatchEvent\(new Event\('fco-pin-ok'\)\); return; \}/, 'mật khẩu còn hạn → nhấn phím sau intro là vào game');
  assert.match(readFileSync('src/second-pin.ts', 'utf8'), /getAttribute\('data-fs-frame'\) === 'inner'/, 'iframe toàn màn hình không phát intro lần 2');
});

test('Off quá 5 giờ thì phải nhập lại mật khẩu cấp 2; còn online thì giờ được gia hạn', () => {
  const H = 60 * 60 * 1000, t0 = Date.parse('2026-12-05T08:00:00Z');
  pin.clearPinOk();
  pin.markPinOk('u1', t0);
  assert.equal(pin.isPinOk('u1', t0 + 5 * H), true, 'off đúng 5 giờ vẫn vào thẳng');
  assert.equal(pin.isPinOk('u1', t0 + 5 * H + 1), false, 'off trên 5 giờ phải nhập lại');
  assert.equal(pin.touchPinOk('u1', t0 + 6 * H), false, 'đã hết hạn thì không gia hạn được');
  pin.markPinOk('u1', t0);
  assert.equal(pin.touchPinOk('u1', t0 + 4 * H), true, 'đang online: ghi lại giờ');
  assert.equal(pin.isPinOk('u1', t0 + 8 * H), true, 'tính 5 giờ từ lần online cuối, không phải từ lúc nhập');
  assert.equal(pin.isPinOk('u1', t0 + 9 * H + 1), false);
  assert.equal(pin.isPinOk('u1', t0 - H), false, 'đồng hồ máy bị chỉnh lùi: bắt nhập lại');
  sessionStorage.setItem('fco-pin-ok:u9', '1'); localStorage.setItem('fco-pin-ok:u9', String(t0)); localStorage.setItem('khac', 'x');
  pin.clearPinOk();
  assert.equal(sessionStorage.getItem('fco-pin-ok:u9'), null, 'xoá cả cờ kiểu cũ theo tab');
  assert.equal(localStorage.getItem('fco-pin-ok:u9'), null); assert.equal(localStorage.getItem('khac'), 'x', 'không đụng dữ liệu khác');
  assert.equal(pin.PIN_IDLE_MS, 5 * H);
  const app = readFileSync('src/AccountApp.tsx', 'utf8');
  assert.match(app, /const ok = touchPinOk\(uid\);\r?\n\s+if \(!ok && pinWasOk\.current\) setUser/, 'đang trong game mà hết hạn → hiện lại bảng mật khẩu');
  assert.match(app, /window\.addEventListener\('pagehide', unload\)/, 'rời trang thì ghi giờ online cuối');
});

test('Máy chủ giữ mã băm, khoá khi sai 5 lần; admin có nút xoá mật khẩu cấp 2', () => {
  const sql = readFileSync('supabase/migrations/202612050005_fco_second_pin.sql', 'utf8');
  assert.match(sql, /extensions\.crypt\(p_pin, extensions\.gen_salt\('bf'/);
  assert.match(sql, /r\.fails \+ 1 >= 5/); assert.match(sql, /interval '15 minutes'/);
  assert.match(sql, /revoke all on public\.fco_second_pins from public, anon, authenticated/);
  assert.match(readFileSync('src/Accounts.tsx', 'utf8'), /adminPinReset\(account\.id\)/);
});

// Người dùng 2026-12-09: "nút bỏ qua intro, nhấn phím bất kì để tiếp tục và khung nhập mật khẩu cấp 2 bị nhỏ trên điện thoại".
// Điện thoại chạy khung PC thu nhỏ (screen-fit trong index.html đặt --fit-inv = 1 / tỉ lệ) → phóng bù các phần này; máy tính --fit-inv = 1 nên không đổi.
test('màn intro + mật khẩu cấp 2 phóng bù trên điện thoại theo --fit-inv', () => {
  const css = readFileSync('src/account.css', 'utf8');
  assert.match(css, /\.intro-skip\{scale:var\(--fit-inv,1\);transform-origin:100% 100%\}/);
  assert.match(css, /\.intro-press>span\{scale:min\(var\(--fit-inv,1\),1\.6\);/);
  assert.match(css, /\.pin-panel\{scale:min\(var\(--fit-inv,1\),1\.28\)\}/, 'tối đa ×1,28: bảng 620 px vừa khít chiều cao 826 của khung PC');
  assert.match(readFileSync('index.html', 'utf8'), /setProperty\("--fit-inv", \(1 \/ \(scale \|\| 1\)\)\.toFixed\(4\)\)/);
});
