import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PenaltyPage from '../src/PenaltyPage.tsx';
import { GLOVE_CLEAR, aimToStage, diveStage, fitDive, flightPath, glovePoint, hitsBar, keeperLeft, reboundFrom, toKickResult } from '../src/penalty.ts';
import { DIVES, keeperBox, resolveKick } from '../src/penaltyEngine.ts';
import type { PenaltyRun } from '../src/penalty.ts';

// Penalty kiểu FC Online (người dùng 2026-12-07): bộ máy ở tests/penalty-engine.test.ts, máy chủ chạy thật ở supabase/tests/fco-penalty-fco.pglite.mjs.
const sql = readFileSync(new URL('../supabase/migrations/202612070001_fco_penalty_fco.sql', import.meta.url), 'utf8');
const RUN: PenaltyRun = { outcome: 'goal', shot: { kind: 'normal', power: .7, x: .5, fx: .52, fy: .8 }, dive: { pos: 0, dive: 'left', dt: 0 }, streak: 1, best: 1, over: false };
const props = (extra: object = {}) => ({ online: true, reduced: false, onStart: async () => ({ streak: 0, best: 0 }), onKick: async () => RUN, ...extra });

test('Toạ độ sân: điểm trong khung nằm giữa hai cột / dưới xà, ngoài khung kẹp trong màn; tư thế đổ người đúng phía', () => {
  for (const x of [-1, -.5, 0, .5, 1]) for (const y of [0, .5, 1]) {
    const at = aimToStage(x, y);
    assert.ok(at.left >= 24 && at.left <= 76, `x=${x}`);
    assert.ok(at.top > 20 && at.top < 56, `y=${y}`);
  }
  assert.deepEqual(aimToStage(5, -3), aimToStage(1.9, 0), 'ngoài khung bị kẹp trong màn');
  assert.ok(aimToStage(1.2, .5).left > 76 && aimToStage(0, 1.2).top < 20, 'ra ngoài / vọt xà vẫn vẽ ngoài khung');
  assert.equal(keeperLeft(0), 50);
  assert.ok(keeperLeft(.35) > 50 && keeperLeft(-.35) < 50);
  const l = diveStage('left', 0), r = diveStage('right', 0), up = diveStage('up', 0), stay = diveStage('stay', 0), ul = diveStage('up_left', 0), dl = diveStage('down_left', 0);
  assert.ok(l.left < 40 && r.left > 60 && l.lying && r.lying && !up.lying && !stay.lying);
  assert.ok(up.bottom > stay.bottom, 'bật cao');
  assert.ok(ul.bottom > dl.bottom && ul.rotate < 0, 'đổ cao / thấp');
  assert.ok(diveStage('left', .2).left > l.left, 'đổ người tính từ chỗ thủ môn đang đứng');
});

test('Đường bay + va chạm: cứa lòng cong ra rồi cuộn vào, panenka bổng cao; xà / cột bật đúng hướng', () => {
  const to = aimToStage(.8, .5);
  const normal = flightPath('normal', to), finesse = flightPath('finesse', to), panenka = flightPath('panenka', aimToStage(0, .6));
  assert.ok(finesse.left < (50 + to.left) / 2, 'cứa lòng sang phải thì điểm điều khiển lệch trái (cong vào)');
  assert.ok(panenka.top < normal.top, 'panenka bổng hơn');
  assert.ok(hitsBar(.3, 1.02) && !hitsBar(1.02, .5) && !hitsBar(.3, .5));
  const bar = reboundFrom(aimToStage(.3, 1), true), post = reboundFrom(aimToStage(1, .5), false), postL = reboundFrom(aimToStage(-1, .5), false);
  assert.ok(bar.top < 10 && post.left > 76 && postL.left < 24);
});

test('Hình khớp kết quả (2026-12-07): vào lưới thì găng không chạm bóng; bắt được thì bóng trúng thân / găng rồi bật ra', () => {
  const gap = (a: { left: number; top: number }, b: { left: number; top: number }) => Math.hypot(a.left - b.left, (a.top - b.top) * 10 / 16);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let goals = 0, saves = 0;
  for (let i = 0; i < 4000; i++) {
    const dive = DIVES[i % 8], pos = (rnd() - .5) * .7, fx = rnd() * 2 - 1, fy = rnd();
    const out = resolveKick(fx, fy, .9, keeperBox(dive, pos)), ball = aimToStage(fx, fy), s = diveStage(dive, pos);
    if (out === 'goal') { goals++; const f = fitDive(s, ball, false); assert.ok(gap(glovePoint(f.pose, ball), ball) >= GLOVE_CLEAR - .5, `găng chạm bóng: ${dive} ${fx} ${fy}`); assert.deepEqual(f.ball, ball); }
    if (out === 'saved') { saves++; const f = fitDive(s, ball, true); assert.ok(gap(f.ball, ball) === 0 || gap(f.ball, glovePoint(f.pose, ball)) < 1e-9, 'bóng tới thân hoặc đúng găng'); }
  }
  assert.ok(goals > 500 && saves > 100);
  const page = readFileSync(new URL('../src/PenaltyPage.tsx', import.meta.url), 'utf8');
  assert.match(page, /target = contact && fit\.current \? fit\.current\.ball : real/);
  assert.match(page, /if \(res\.outcome === 'saved'\) \{ const side = diveSide\(res\.dive\.dive\) \|\| Math\.sign\(res\.shot\.fx\) \|\| 1; after = \{ left: clampN\(target\.left \+ side \* 24, 3, 97\), top: 78 \}; \}/, 'bắt được: bóng bật hẳn ra ngoài khung');
});

test('Quả đối kháng cũ (trước 202612070001) vẫn diễn được: đổi về kiểu mới', () => {
  const old = toKickResult({ x: .8, y: .9, kind: 'power' }, { x: .7, y: .8 }, 'save');
  assert.equal(old.outcome, 'saved'); assert.equal(old.shot.kind, 'normal'); assert.equal(old.shot.fx, .8); assert.equal(old.shot.fy, .9);
  assert.equal(old.dive.dive, 'up_right');
  assert.equal(toKickResult({ x: -.5, y: .2, kind: 'curl' }, { x: 0, y: 0 }, 'goal').shot.kind, 'finesse');
  assert.equal(toKickResult({ x: 0, y: 1.2, kind: 'normal' }, { x: 0, y: 0 }, 'miss').outcome, 'miss');
  const fresh = toKickResult({ kind: 'panenka', power: .5, x: 0, fx: .02, fy: .7, res: 'deflected' }, { pos: .1, dive: 'up', dt: 40 }, 'goal');
  assert.deepEqual(fresh, { outcome: 'deflected', shot: { kind: 'panenka', power: .5, x: 0, fx: .02, fy: .7 }, dive: { pos: .1, dive: 'up', dt: 40 } });
});

test('Màn bắt đầu: hướng dẫn kiểu FC Online, phím D / Z + D / Q + D, nút bật cảm ứng; không còn vạch ngắm lắc / nút độ cao cũ', () => {
  const html = renderToStaticMarkup(createElement(PenaltyPage, props()));
  assert.match(html, /Bắt đầu/); assert.match(html, /TFC VIP/);
  assert.match(html, /Cứa lòng<\/b> chậm hơn nhưng chuẩn hơn/);
  assert.match(html, /<kbd>D<\/kbd> giữ: sút thường/); assert.match(html, /<kbd>Z<\/kbd>\+<kbd>D<\/kbd> cứa lòng/); assert.match(html, /<kbd>Q<\/kbd>\+<kbd>D<\/kbd> panenka/);
  assert.match(html, /class="pk-touch-toggle[^"]*"[^>]*>.*Nút cảm ứng/);
  assert.doesNotMatch(html, /Nâng bóng cao hơn|Tốc độ <b>|pk-zones/);
  assert.match(html, /Lượt <b>1<\/b>/); assert.match(html, /Chuỗi <b>0<\/b>/);
  const offline = renderToStaticMarkup(createElement(PenaltyPage, props({ online: false })));
  assert.match(offline, /Hãy đăng nhập/);
});

test('Chọn cầu thủ sút: màn bắt đầu có Messi (chân trái) và Ronaldo (chân phải), mặc định Messi', () => {
  const html = renderToStaticMarkup(createElement(PenaltyPage, props()));
  assert.match(html, /role="radiogroup" aria-label="Chọn cầu thủ sút"/);
  assert.match(html, /aria-checked="true" class="pk-shooter is-messi"[^>]*>[\s\S]*?<b>Messi<\/b><small>Chân trái<\/small>/);
  assert.match(html, /aria-checked="false" class="pk-shooter is-ronaldo"[^>]*>[\s\S]*?<b>Ronaldo<\/b><small>Chân phải<\/small>/);
  assert.match(html, /class="pk-striker is-messi"/);
  assert.match(html, />RONALDO</); assert.match(html, />MESSI</);
});
test('Điệu bộ: cả hai cầu thủ có tay xoay được, tay chống hông và đầu tách nhóm; Messi có ngón trỏ để chỉ lên trời', () => {
  const css = readFileSync(new URL('../src/penalty.css', import.meta.url), 'utf8');
  for (const shooter of ['messi', 'ronaldo']) {
    try { (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => shooter, setItem() {} }; } catch { /* môi trường không cho gán */ }
    const html = renderToStaticMarkup(createElement(PenaltyPage, props()));
    const scene = html.slice(html.indexOf(`class="pk-striker is-${shooter}"`));
    assert.ok(scene.length < html.length, `có cầu thủ ${shooter} trên sân`);
    const art = scene.slice(0, scene.indexOf('</svg>'));
    for (const part of ['pk-arm pk-arm-l', 'pk-arm pk-arm-r', 'pk-arms-akimbo', 'pk-head', 'pk-kick-leg']) assert.ok(art.includes(part), `${shooter}: ${part}`);
    if (shooter === 'messi') assert.ok(art.includes('pk-finger'));
    assert.ok(css.includes(`.pk-striker.is-${shooter}.is-celebrate`), `${shooter}: có điệu ăn mừng`);
  }
  delete (globalThis as { localStorage?: unknown }).localStorage;
  assert.ok(css.includes('.pk-striker.is-sad .pk-arms-akimbo{opacity:1}') && css.includes('.pk-striker.is-sad .pk-head{animation:pk-headshake'));
});
test('Âm thanh sân: không có Web Audio thì không lỗi; nhạc nền tạm dừng ở mục Sút phạt; có nút tắt tiếng khán giả', async () => {
  const { CrowdAudio } = await import('../src/penalty-audio.ts');
  const a = new CrowdAudio(false);
  assert.doesNotThrow(() => { a.start(); a.kick(); a.netHit(); a.postHit(); a.save(); a.setMuted(true); a.pause(); a.dispose(); });
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  // 2026-11-23: người dùng bỏ nút nhạc nền trên thanh trên cùng. 2026-11-24: bật / tắt nhạc nền trong Cài đặt, App dựng BackgroundMusic
  // không có nút loa, vẫn tạm dừng ở Penalty. 2026-12-06: "Tự động bật nhạc" — mặc định bật, tắt trong Cài đặt thì nhớ 'off'.
  assert.match(app, /<BackgroundMusic enabled=\{musicOn\} showButton=\{false\} suspended=\{[^}]*view === 'penalty'/);
  assert.match(app, /localStorage\.getItem\('fco-background-music'\) !== 'off'/, 'mặc định bật nhạc nền');
  // 2026-12-24: nhạc chủ đề đổi sang nhạc BLUE LOCK, bài Dragon Ball cũ đã xoá.
  assert.match(readFileSync('src/BackgroundMusic.tsx', 'utf8'), /theme: \['\/assets\/NhacNenBL\.mp3'\]/);
  assert.ok(existsSync('public/assets/NhacNenBL.mp3') && !existsSync('public/assets/NhacNenDB.mp3'));
  // 2026-12-23: bảng Cài đặt tách sang src/SettingsPanel.tsx (App truyền musicOn / themeMusic / setThemeMusic xuống).
  const settings = readFileSync('src/SettingsPanel.tsx', 'utf8');
  assert.ok(settings.includes('Nhạc nền BLUE LOCK.') && !settings.includes('Nhạc nền Dragon Ball'), 'chữ trong Cài đặt cũng đổi sang BLUE LOCK');
  // 2026-12-06: Nhạc chủ đề mặc định phát, ô "Nhạc chủ đề" trong Cài đặt tắt thì về nhạc gốc theo Loại nhạc nền.
  assert.match(app, /localStorage\.getItem\('fco-theme-music'\) !== 'off'/, 'nhạc chủ đề mặc định bật');
  assert.match(app, /musicType=\{themeMusic \? 'theme' : musicType\}/, 'tắt nhạc chủ đề thì về nhạc gốc');
  assert.match(settings, /aria-label="Nhạc chủ đề" checked=\{themeMusic\} onChange=\{e => setThemeMusic\(e\.target\.checked\)\}/);
  assert.match(app, /<SettingsPanel [^\n]*?musicOn=\{musicOn\} setMusicOn=\{setMusicOn\} themeMusic=\{themeMusic\} setThemeMusic=\{setThemeMusic\}/);
  assert.match(app, /localStorage\.setItem\('fco-background-music', on \? 'on' : 'off'\)/, 'nhớ lựa chọn tắt / bật');
  const bgm = readFileSync(new URL('../src/BackgroundMusic.tsx', import.meta.url), 'utf8');
  assert.match(bgm, /name === 'NotAllowedError'\) gestures\.forEach\(t => document\.addEventListener\(t, retry, true\)\)/, 'trình duyệt chặn tự phát thì phát ở lần chạm đầu');
  assert.match(settings, /aria-label="Bật nhạc nền" checked=\{musicOn\}/);
  const html = renderToStaticMarkup(createElement(PenaltyPage, props()));
  assert.match(html, /class="pk-sound"[^>]*aria-label="Tắt tiếng khán giả"/);
  const page = readFileSync(new URL('../src/PenaltyPage.tsx', import.meta.url), 'utf8');
  for (const call of ['audio.current?.netHit()', 'audio.current?.postHit()', 'audio.current?.save()', 'audio.current?.kick()', 'audio.current?.start()']) assert.ok(page.includes(call), call);
  // Không có tiếng khán giả phản ứng khi vào / không vào (người dùng bỏ).
  assert.ok(!page.includes('cheer()') && !page.includes('groan()'));
});

test('Penalty: đổi vai Cầu thủ sút / Thủ môn khi game có đủ hàm thủ môn; phím thủ môn D + mũi tên', () => {
  const both = props({ onKeepStart: async () => ({ ready: true }), onSave: async () => RUN });
  const html = renderToStaticMarkup(createElement(PenaltyPage, both));
  assert.match(html, /role="radiogroup" aria-label="Vai trò/); assert.match(html, /Cầu thủ sút/); assert.match(html, /Thủ môn/);
  assert.doesNotMatch(renderToStaticMarkup(createElement(PenaltyPage, props())), /aria-label="Vai trò/, 'không có hàm thủ môn thì không hiện nút đổi vai');
  try { (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => k === 'fco-penalty-role' ? 'keeper' : null, setItem() {} }; } catch { /* môi trường không cho gán */ }
  const keeper = renderToStaticMarkup(createElement(PenaltyPage, both));
  delete (globalThis as { localStorage?: unknown }).localStorage;
  assert.match(keeper, /<kbd>D<\/kbd>\+<kbd>←<\/kbd><kbd>→<\/kbd><kbd>↑<\/kbd><kbd>↓<\/kbd> đổ người/);
});

test('Máy chủ tính kết quả (202612070001): game chỉ gửi kiểu / lực / hướng hoặc lựa chọn thủ môn; hàm cũ báo cập nhật', () => {
  for (const fn of ['fco_penalty_kick(p_kind text, p_power double precision, p_x double precision)', 'fco_penalty_keep_start()', 'fco_penalty_save(p_pos double precision, p_dive text, p_dt integer)'])
    assert.ok(sql.includes(`create or replace function public.${fn}`), fn);
  assert.match(sql, /function public\.fco_penalty_shoot[\s\S]*?FCO_PENALTY_UPDATE/); assert.match(sql, /function public\.fco_penalty_keep\([\s\S]*?FCO_PENALTY_UPDATE/);
  assert.match(sql, /grant execute on function public\.fco_penalty_kick\(text, double precision, double precision\), public\.fco_penalty_keep_start\(\), public\.fco_penalty_save\(double precision, text, integer\) to authenticated/);
  const wallet = readFileSync(new URL('../src/wallet.ts', import.meta.url), 'utf8'), app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(wallet, /call<PenaltyRun>\('fco_penalty_kick', \{ p_kind: shot\.kind, p_power: shot\.power, p_x: shot\.x \}\)/);
  assert.match(wallet, /call<PenaltyRun>\('fco_penalty_save', \{ p_pos: d\.pos, p_dive: d\.dive, p_dt: Math\.round\(d\.dt\) \}\)/);
  assert.match(app, /onStart=\{penaltyStart\} onKick=\{penaltyKick\} onKeepStart=\{penaltyKeepStart\} onSave=\{penaltySave\}/);
  const page = readFileSync(new URL('../src/PenaltyPage.tsx', import.meta.url), 'utf8');
  assert.match(page, /else if \(e === 'lock'\) sendShot\(\);/, 'gửi đúng lúc khoá hướng (0,75 đà)');
  assert.ok(!/Math\.random\(\)[^\n]*(outcome|goal|saved)/.test(page), 'game không tự tung kết quả');
  assert.match(readFileSync(new URL('../src/wallet-state.ts', import.meta.url), 'utf8'), /FCO_PENALTY_UPDATE: '/);
});
