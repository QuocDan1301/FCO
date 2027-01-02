import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { penaltyCases } from '../scripts/penalty-fixture.ts';
import { DIVES, HITBOXES, KeeperMachine, ShooterMachine, TUNING, applyError, bestDive, errorRadius, flightSeconds, isGoal, isPressureKick, keeperBox, powerErrorFactor, resolveKick, shotTarget, shotWeakness } from '../src/penaltyEngine.ts';
import { PenaltyInput, classifySwipe, diveFromArrows } from '../src/penaltyInput.ts';

// Bộ máy Penalty kiểu FC Online (src/penaltyEngine.ts, người dùng 2026-12-07). Máy chủ (202612070001_fco_penalty_fco.sql) có bản SQL giống hệt:
// supabase/tests/fco-penalty-fco.pglite.mjs chạy bộ ca ở supabase/tests/penalty-engine-cases.json qua SQL — ở đây kiểm tra bộ ca vẫn khớp bản TS.

test('Bộ ca so khớp với máy chủ vẫn đúng với bộ máy hiện tại (đổi công thức thì chạy lại npx tsx scripts/penalty-fixture.ts)', () => {
  const saved = JSON.parse(readFileSync(new URL('../supabase/tests/penalty-engine-cases.json', import.meta.url), 'utf8'));
  assert.deepEqual(saved, JSON.parse(JSON.stringify(penaltyCases())));
  const outs = new Set(saved.resolves.map((r: { out: string }) => r.out));
  for (const o of ['goal', 'deflected', 'saved', 'post', 'miss']) assert.ok(outs.has(o), `bộ ca có kết quả ${o}`);
});

test('Điểm ngắm theo kiểu sút: thường cao theo lực ×1,18, cứa lòng ×1,02, panenka 0,45 + lực ×0,35 và hướng ×0,3', () => {
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
  near(shotTarget('normal', .5, 0).y, .59); near(shotTarget('finesse', .5, 0).y, .51); near(shotTarget('panenka', 1, 0).y, .8);
  near(shotTarget('normal', .5, 1).x, TUNING.AIM_REACH); near(shotTarget('panenka', .5, 1).x, TUNING.AIM_REACH * .3);
  assert.ok(shotTarget('normal', 1, 0).y > 1, 'sút thường hết lực là vọt xà');
  assert.ok(shotTarget('finesse', 1, 0).y > 1 && shotTarget('finesse', .95, 0).y < 1, 'cứa lòng chỉ vọt xà khi gần hết lực');
});

test('Sai số: nhỏ nhất ở lực 0,6–0,8, tăng bình phương khi quá lực; cứa lòng −30%; áp lực tăng sai số khi bản lĩnh thấp', () => {
  assert.equal(powerErrorFactor(.6), 1); assert.equal(powerErrorFactor(.8), 1);
  assert.ok(powerErrorFactor(.5) > 1 && powerErrorFactor(.9) > powerErrorFactor(.5));
  assert.ok(powerErrorFactor(1) - powerErrorFactor(.9) > powerErrorFactor(.9) - powerErrorFactor(.8), 'tăng nhanh dần (bình phương)');
  const n = errorRadius('normal', .7), f = errorRadius('finesse', .7);
  assert.ok(Math.abs(f / n - TUNING.FINESSE_ERROR) < 1e-9);
  assert.ok(errorRadius('normal', .7, { penalties: 130, composure: 100 }) < n && errorRadius('normal', .7, { penalties: 60, composure: 100 }) > n, 'chỉ số sút phạt');
  const calm = { penalties: 100, composure: 125 }, nervy = { penalties: 100, composure: 60 };
  assert.ok(errorRadius('normal', .7, nervy, true) > errorRadius('normal', .7, nervy, false), 'áp lực');
  assert.ok(errorRadius('normal', .7, nervy, true) / errorRadius('normal', .7, nervy) > errorRadius('normal', .7, calm, true) / errorRadius('normal', .7, calm), 'bản lĩnh cao ít bị ảnh hưởng');
  assert.ok(!isPressureKick(3) && isPressureKick(4) && isPressureKick(9));
  for (const [u1, u2] of [[0, 0], [1, 0], [.5, .25], [.99, .75]]) {
    const p = applyError({ x: .5, y: .5 }, .2, u1, u2);
    assert.ok(Math.hypot(p.x - .5, (p.y - .5) / TUNING.ERROR_Y) <= .2 + 1e-9, 'trong đĩa sai số');
  }
  assert.ok(applyError({ x: 0, y: .01 }, .3, .9, .75).y >= 0, 'không cắm xuống đất');
  assert.ok(flightSeconds('panenka', .7) > flightSeconds('finesse', .7) && flightSeconds('finesse', .7) > flightSeconds('normal', .7));
  assert.ok(flightSeconds('normal', 1) < flightSeconds('normal', .5), 'mạnh hơn thì nhanh hơn');
});

test('Thủ môn: hitbox theo hướng + vị trí, với xa hơn khi chỉ số cao, đổ người trễ > 220 ms thì co 15–20%; lõi 92% là bắt, viền 8% + lực ≥ 0,85 (trừ panenka) là chạm tay vẫn vào (202612070002)', () => {
  assert.deepEqual(DIVES.sort(), Object.keys(HITBOXES).sort());
  const base = keeperBox('right', 0), moved = keeperBox('right', .2);
  assert.ok(Math.abs(moved.x0 - base.x0 - .2) < 1e-9, 'hitbox đi theo vị trí thủ môn');
  assert.ok(keeperBox('right', 0, { diving: 125, reflexes: 100, height: 188 }).x1 > base.x1, 'đổ người tốt với xa hơn');
  assert.ok(keeperBox('up', 0, { diving: 100, reflexes: 100, height: 200 }).y1 > keeperBox('up', 0).y1, 'cao hơn với cao hơn');
  const late = keeperBox('right', 0, undefined, 400), w = (b: { x0: number; x1: number }) => b.x1 - b.x0;
  const shrink = 1 - w(late) / w(base);
  assert.ok(shrink >= TUNING.SHRINK_MIN - 1e-9 && shrink <= TUNING.SHRINK_MAX + 1e-9, `co ${shrink}`);
  assert.equal(w(keeperBox('right', 0, undefined, 220)), w(base), 'trong 220 ms không bị co');
  assert.ok(Math.abs(1 - w(keeperBox('right', 0, undefined, 230)) / w(base) - .15) < .01, 'vừa trễ: co ~15%');
  assert.ok(Math.abs(1 - w(keeperBox('right', 0, undefined, 2000)) / w(base) - .2) < 1e-9, 'tối đa 20%');
  const b = keeperBox('stay', 0);
  assert.equal(resolveKick(0, .3, .9, b), 'saved', 'giữa hitbox');
  const edgeX = b.x1 - (b.x1 - b.x0) * .02, coreX = b.x1 - (b.x1 - b.x0) * .05;
  assert.equal(resolveKick(edgeX, .3, .9, b), 'deflected', 'viền ngoài 8% + lực mạnh');
  assert.equal(resolveKick(edgeX, .3, .85, b, 'finesse'), 'deflected', 'cứa lòng lực ≥ 0,85 vẫn có thể');
  assert.equal(resolveKick(edgeX, .3, .84, b), 'saved', 'lực < 0,85 ở rìa vẫn bắt');
  assert.equal(resolveKick(edgeX, .3, 1, b, 'panenka'), 'saved', 'panenka không bật qua tay');
  assert.equal(resolveKick(coreX, .3, 1, b), 'saved', 'trong lõi 92% luôn bắt');
  assert.equal(resolveKick(.8, .4, .7, b), 'goal'); assert.equal(resolveKick(1, .4, .7, b), 'post'); assert.equal(resolveKick(1.3, .4, .7, b), 'miss'); assert.equal(resolveKick(.2, 1.3, .7, b), 'miss');
  assert.ok(isGoal('goal') && isGoal('deflected') && !isGoal('saved') && !isGoal('post'));
  assert.equal(bestDive(.8, .9), 'up_right'); assert.equal(bestDive(-.8, .1), 'down_left'); assert.equal(bestDive(0, .7), 'up'); assert.equal(bestDive(.1, .2), 'stay');
});

test('Máy trạng thái người sút: giữ lên lực → thả chạy đà → khoá hướng ở 0,75 → sút ở 1; sau khoá không chỉnh hướng được', () => {
  const m = new ShooterMachine(), dt = 1 / 60;
  const steps = (n: number, input: { aimAxis: number; charge: 'normal' | 'finesse' | 'panenka' | null }) => { const ev: string[] = []; for (let i = 0; i < n; i++) ev.push(...m.step(dt, input)); return ev; };
  assert.deepEqual(steps(1, { aimAxis: 0, charge: 'normal' }), ['charge']);
  steps(41, { aimAxis: 0, charge: 'normal' });
  steps(3, { aimAxis: 0, charge: 'finesse' });
  assert.ok(Math.abs(m.power - 45 / 60 / TUNING.POWER_FILL_S) < 1e-6);
  assert.deepEqual(steps(1, { aimAxis: 0, charge: null }), ['release']);
  assert.equal(m.kind, 'finesse', 'bấm thêm Z giữa chừng thì thành cứa lòng'); assert.equal(m.phase, 'RUN_UP');
  const ev = steps(Math.ceil(TUNING.RUNUP_S * TUNING.LOCK_AT * 60) + 1, { aimAxis: 1, charge: null });
  assert.ok(ev.includes('lock') && !ev.includes('kick'));
  const locked = m.aim;
  assert.ok(locked > .9 && locked <= 1, 'chỉnh hướng được trong lúc chạy đà');
  assert.deepEqual(m.shot, { kind: 'finesse', power: Math.round(m.power * 1000) / 1000, x: Math.round(locked * 1000) / 1000 });
  const rest = steps(60, { aimAxis: -1, charge: 'normal' });
  assert.deepEqual(rest, ['kick']); assert.equal(m.aim, locked, 'đã khoá');
});

test('Máy trạng thái thủ môn: bước ngang giới hạn, đổ người một lần, quá 250 ms sau khi bóng rời chân thì không nhận; không đổ = đứng bắt dt 0', () => {
  const k = new KeeperMachine();
  for (let i = 0; i < 120; i++) k.step(1 / 60, 1);
  assert.equal(k.pos, TUNING.GK_STEP_MAX);
  assert.deepEqual(k.pick, { pos: TUNING.GK_STEP_MAX, dive: 'stay', dt: 0 });
  assert.equal(k.commit('left', 260), false);
  assert.equal(k.commit('left', -120), true); assert.equal(k.commit('right', 0), false, 'chỉ đổ một lần');
  k.step(1, -1); assert.equal(k.pos, TUNING.GK_STEP_MAX, 'đã đổ thì không bước nữa');
  assert.deepEqual(k.pick, { pos: TUNING.GK_STEP_MAX, dive: 'left', dt: -120 });
});

test('Điều khiển: D + mũi tên ra 8 hướng (Shift không còn tác dụng), vuốt 7 hướng; D / Z + D / Q + D lên lực đúng kiểu; giữ D không bước ngang', () => {
  assert.equal(diveFromArrows(true, false, false, false), 'left'); assert.equal(diveFromArrows(true, false, true, false), 'up_left');
  assert.equal(diveFromArrows(false, true, false, true), 'down_right'); assert.equal(diveFromArrows(false, false, true, false), 'up');
  assert.equal(diveFromArrows(false, false, false, true), 'stay'); assert.equal(diveFromArrows(true, true, false, false), 'stay');
  assert.equal(classifySwipe(5, 5), null, 'chạm nhẹ không tính');
  assert.equal(classifySwipe(-80, 0), 'left'); assert.equal(classifySwipe(80, -60), 'up_right'); assert.equal(classifySwipe(-80, 60), 'down_left');
  assert.equal(classifySwipe(0, -80), 'up'); assert.equal(classifySwipe(0, 80), 'stay');
  const fake = () => { const h: Record<string, (e: unknown) => void> = {}; return { h, addEventListener: (t: string, f: (e: unknown) => void) => { h[t] = f; }, removeEventListener() {} }; };
  const w = fake(), inp = new PenaltyInput(), dives: string[] = [];
  const off = inp.attach(w as unknown as Window); inp.onDive(d => dives.push(d));
  const key = (t: 'keydown' | 'keyup', code: string) => w.h[t]({ code, key: code, repeat: false, target: null, preventDefault() {} });
  key('keydown', 'KeyD'); assert.equal(inp.read().charge, 'normal');
  key('keydown', 'KeyQ'); assert.equal(inp.read().charge, 'panenka');
  key('keyup', 'KeyQ'); assert.equal(inp.read().charge, 'panenka', 'đã nâng kiểu thì giữ tới khi thả D');
  key('keyup', 'KeyD'); assert.equal(inp.read().charge, null);
  key('keydown', 'KeyZ'); key('keydown', 'KeyD'); assert.equal(inp.read().charge, 'finesse'); key('keyup', 'KeyD'); key('keyup', 'KeyZ');
  key('keydown', 'ArrowRight'); assert.deepEqual([inp.read().aimAxis, inp.read().stepAxis], [1, 1]);
  key('keydown', 'ShiftLeft'); assert.equal(inp.read().stepAxis, 1, 'Shift không còn là phím đổ người'); key('keyup', 'ShiftLeft'); key('keydown', 'KeyD'); assert.equal(inp.read().stepAxis, 0, 'giữ D để đổ người, không bước');
  inp.setTouchAim(-.4); assert.ok(Math.abs(inp.read().aimAxis - .6) < 1e-9, 'joystick cộng với phím');
  off();
  assert.deepEqual(inp.read(), { aimAxis: 0, charge: null, stepAxis: 0 }, 'gỡ thì nhả hết');
  assert.deepEqual(dives, [], 'đổ người chờ 60 ms để nhận tổ hợp chéo');
});
test('Điều khiển: thủ môn D + ↑ + ← (bấm D trước hay mũi tên trước) đổ chéo trái cao', async () => {
  const fake = () => { const h: Record<string, (e: unknown) => void> = {}; return { h, addEventListener: (t: string, f: (e: unknown) => void) => { h[t] = f; }, removeEventListener() {} }; };
  for (const order of [['KeyD', 'ArrowLeft', 'ArrowUp'], ['ArrowLeft', 'ArrowUp', 'KeyD']]) {
    const w = fake(), inp = new PenaltyInput(), dives: string[] = [];
    const off = inp.attach(w as unknown as Window); inp.onDive(d => dives.push(d));
    for (const code of order) w.h.keydown({ code, key: code, repeat: false, target: null, preventDefault() {} });
    await new Promise(r => setTimeout(r, 90));
    assert.deepEqual(dives, ['up_left'], order.join(' + ')); off();
  }
});

// Người dùng 2027-01-02: "người chơi dùng lực nhẹ đá vòng giữa có tỉ lệ thắng rất cao" (máy chủ: 202701020004_fco_penalty_weak_shots.sql).
test('Bóng yếu (lực < 0,55): thủ môn đã đổ người vẫn với lại được giữa khung; đủ lực thì như cũ', () => {
  assert.equal(shotWeakness('normal', .55), 0); assert.equal(shotWeakness('finesse', .7), 0); assert.equal(shotWeakness('normal', .25), 1); assert.equal(shotWeakness('normal', 0), 1);
  assert.equal(shotWeakness('panenka', .1), 0, 'panenka có luật riêng');
  for (const d of DIVES) assert.deepEqual(keeperBox(d, .1, undefined, 0, false, 0), keeperBox(d, .1), 'đủ lực: hitbox không đổi');
  // Tỉ lệ vào khi thủ môn đổ người sang hai bên (đều 6 hướng), cú sút giữa khung.
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sides = DIVES.filter(d => d.includes('left') || d.includes('right'));
  const rate = (power: number, x: number) => { let g = 0; const n = 3000; for (let i = 0; i < n; i++) { const f = applyError(shotTarget('normal', power, x), errorRadius('normal', power), rnd(), rnd()); if (isGoal(resolveKick(f.x, f.y, power, keeperBox(sides[i % 6], 0, undefined, 0, false, shotWeakness('normal', power))))) g++; } return g / n; };
  for (const p of [.05, .15, .25, .3]) assert.ok(rate(p, 0) < .3, `lực ${p} vào giữa: ${rate(p, 0)}`);
  assert.ok(rate(.7, 0) > .9, 'lực đẹp vào giữa khi thủ môn đổ sang bên: vẫn vào');
  assert.ok(rate(.7, .8) > rate(.2, .8) + .15, 'sút góc đủ lực tốt hơn hẳn sút góc nhẹ');
});
