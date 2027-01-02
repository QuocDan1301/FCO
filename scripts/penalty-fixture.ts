// Bộ ca mẫu so khớp bộ máy Penalty TS (src/penaltyEngine.ts) với bản SQL trên máy chủ (fco_pk_*, 202612070001_fco_penalty_fco.sql).
// Chạy: npx tsx scripts/penalty-fixture.ts  → ghi supabase/tests/penalty-engine-cases.json.
// tests/penalty-engine.test.ts kiểm tra file này còn khớp engine (đổi TUNING / HITBOXES mà quên chạy lại thì test lỗi);
// supabase/tests/fco-penalty-fco.pglite.mjs kiểm tra các hàm SQL cho ra đúng các số này.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DIVES, KICK_KINDS, bestDive, errorRadius, keeperBox, resolveKick, shotTarget, shotWeakness } from '../src/penaltyEngine';

export function penaltyCases() {
  let seed = 20261207;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  const targets = [], radii = [], boxes = [], resolves = [], dives = [], weak = [];
  for (const kind of KICK_KINDS) for (const power of [0, .3, .6, .7, .8, .85, .95, 1]) for (const x of [-1, -.5, 0, .4, 1]) targets.push({ kind, power, x, out: shotTarget(kind, power, x) });
  for (const kind of KICK_KINDS) for (const power of [.2, .6, .75, .8, .9, 1]) for (const [pen, comp] of [[100, 100], [130, 60], [40, 125]]) for (const pressure of [false, true])
    radii.push({ kind, power, pen, comp, pressure, out: errorRadius(kind, power, { penalties: pen, composure: comp }, pressure) });
  for (const dive of DIVES) for (const [pos, div, ref, h, dt, slow] of [[0, 100, 100, 188, 0, false], [.2, 120, 80, 195, 200, false], [-.35, 70, 125, 180, 420, true], [.1, 100, 100, 188, 160, true], [0, 100, 100, 188, 219, false], [0, 100, 100, 188, 221, false], [.05, 100, 100, 188, 600, false]] as const)
    boxes.push({ dive, pos, div, ref, h, dt, slow, weak: 0, out: keeperBox(dive, pos, { diving: div, reflexes: ref, height: h }, dt, slow) });
  // Bóng yếu (202701020004): tầm với nới qua giữa khung.
  for (const kind of KICK_KINDS) for (const power of [0, .1, .25, .3, .4, .5, .549, .55, .7, 1]) weak.push({ kind, power, out: shotWeakness(kind, power) });
  for (const dive of DIVES) for (const w of [.2, .5, 1]) for (const [pos, dt] of [[0, 0], [-.2, 400]]) boxes.push({ dive, pos, div: 110, ref: 95, h: 190, dt, slow: false, weak: w, out: keeperBox(dive, pos, { diving: 110, reflexes: 95, height: 190 }, dt, false, w) });
  for (let i = 0; i < 400; i++) {
    const dive = DIVES[Math.floor(rnd() * DIVES.length)];
    const box = keeperBox(dive, r3((rnd() - .5) * .7), { diving: 70 + rnd() * 60, reflexes: 70 + rnd() * 60, height: 180 + rnd() * 15 }, Math.round(rnd() * 500 - 150), rnd() < .3);
    const fx = r3(rnd() * 2.4 - 1.2), fy = r3(rnd() * 1.25), power = r3(rnd()), kind = KICK_KINDS[Math.floor(rnd() * KICK_KINDS.length)];
    resolves.push({ fx, fy, power, kind, box: [box.x0, box.x1, box.y0, box.y1], out: resolveKick(fx, fy, power, box, kind) });
  }
  // Điểm rơi sát viền / trong lõi hitbox (phủ nhánh chạm tay vẫn vào + bắt được); lực quanh ngưỡng 0,85, đủ 3 kiểu sút.
  for (let i = 0; i < 240; i++) {
    const dive = DIVES[Math.floor(rnd() * DIVES.length)];
    const box = keeperBox(dive, r3((rnd() - .5) * .7), { diving: 100, reflexes: 100, height: 188 }, 0, false);
    const u = rnd() < .6 ? rnd() * .06 : .06 + rnd() * .8, v = rnd();
    const fx = r3(box.x0 + (box.x1 - box.x0) * (rnd() < .5 ? u : 1 - u)), fy = r3(box.y0 + (box.y1 - box.y0) * v);
    const power = i % 2 ? [.84, .849, .85, .851][(i >> 1) % 4] : r3(.5 + rnd() * .5), kind = KICK_KINDS[Math.floor(rnd() * KICK_KINDS.length)];
    resolves.push({ fx, fy, power, kind, box: [box.x0, box.x1, box.y0, box.y1], out: resolveKick(fx, fy, power, box, kind) });
  }
  for (const x of [-1, -.31, -.3, 0, .3, .31, 1]) for (const y of [0, .32, .33, .49, .5, .65, .66, 1]) dives.push({ x, y, out: bestDive(x, y) });
  return { targets, radii, boxes, resolves, dives, weak };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = new URL('../supabase/tests/penalty-engine-cases.json', import.meta.url);
  writeFileSync(out, JSON.stringify(penaltyCases()) + '\n');
  console.log('đã ghi', fileURLToPath(out));
}
