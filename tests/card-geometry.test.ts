import test from 'node:test';
import assert from 'node:assert/strict';
import { CARD_CANVAS, CARD_PANEL, CARD_ANCHORS, FRAME_CALIBRATIONS, frameFor, framePlacement, geometryStyle, panelPoint } from '../src/card-geometry';
import { seasons, players } from '../src/game';

test('every shipped season has an explicit calibration and a real representative asset', () => {
  assert.deepEqual(Object.keys(FRAME_CALIBRATIONS).sort(), Object.keys(seasons).sort());
  for (const tier of Object.keys(seasons)) {
    assert.ok(players.some(p => p.tier === tier && p.cardFace), tier);
    const f = frameFor(tier);
    assert.ok(f.body.width > 0 && f.body.height > 0);
    assert.ok(f.body.x >= 0 && f.body.y >= 0);
    assert.ok(f.body.x + f.body.width <= f.asset[0], tier);
    assert.ok(f.body.y + f.body.height <= f.asset[1], tier);
  }
});

test('all structural panels share the reference size, center and bottom at every display size', () => {
  for (const f of Object.values(FRAME_CALIBRATIONS)) for (const size of [80,160,259]) {
    const b = framePlacement(f).body, s = size / CARD_CANVAS.width;
    for (const key of ['x','y','width','height'] as const) assert.ok(Math.abs((b[key] - CARD_PANEL[key]) * s) < 1e-8);
    assert.ok(Math.abs((b.y + b.height - CARD_PANEL.y - CARD_PANEL.height) * s) < 1e-8);
  }
});

test('frame placement uses one uniform scale and retains the complete artwork/overflow', () => {
  for (const f of Object.values(FRAME_CALIBRATIONS)) {
    const p = framePlacement(f);
    assert.ok(Math.abs(p.width / f.asset[0] - p.height / f.asset[1]) < 1e-10);
    assert.ok(p.visual.x <= p.left && p.visual.y <= p.top);
    assert.ok(p.visual.x + p.visual.width >= p.left + p.width);
    assert.ok(p.visual.y + p.visual.height >= p.top + p.height);
  }
});

test('decorative canvas size does not change structural scale or alignment', () => {
  const base = frameFor('cap'), a = framePlacement(base);
  const bigger = { ...base, asset: [base.asset[0] + 100, base.asset[1] + 60] as const,
    body: { ...base.body, x: base.body.x + 35, y: base.body.y + 20 } };
  const b = framePlacement(bigger);
  assert.equal(a.fit, b.fit);
  assert.deepEqual(a.body, b.body);
});

test('anchors have one normalized coordinate system and unknown seasons retain a safe fallback', () => {
  for (const point of Object.values(CARD_ANCHORS)) {
    const p = panelPoint(point);
    assert.ok(p.x >= CARD_PANEL.x && p.x <= CARD_PANEL.x + CARD_PANEL.width);
    assert.ok(p.y >= CARD_PANEL.y && p.y <= CARD_PANEL.y + CARD_PANEL.height);
  }
  assert.equal(frameFor('future-season'), frameFor('cap'));
  assert.ok(Object.values(geometryStyle('my')).every(v => !v.includes('NaN')));
});
