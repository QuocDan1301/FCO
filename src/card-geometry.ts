import type { Tier } from './game';

export type Rect = Readonly<{ x: number; y: number; width: number; height: number }>;
export type Point = Readonly<{ x: number; y: number }>;
export type CardAnchor = 'ovr' | 'position' | 'portrait' | 'salary' | 'enhancement' | 'season' | 'name' | 'nationality' | 'club';
export type FrameCalibration = Readonly<{
  asset: readonly [number, number];
  body: Rect;
  offset: Point;
  scale: number;
  origin: Point;
  overflow: Rect;
  portraitMask?: string;
  anchors: Readonly<Record<CardAnchor, Point>>;
  information: 'native-artwork';
  note: string;
}>;

// Existing standard: the 259 × 282 season canvas, with a 175 × 258
// structural panel. Side ornaments and the pointed cap are outside this panel.
// Keep the historical canvas width contract so existing page sizes still work.
export const CARD_CANVAS = Object.freeze({ width: 259, height: 282 });
export const CARD_PANEL: Rect = Object.freeze({ x: 42, y: 20, width: 175, height: 258 });
export const CARD_ANCHORS: Readonly<Record<CardAnchor, Point>> = Object.freeze({
  ovr: { x: .20, y: .14 }, position: { x: .20, y: .27 },
  portrait: { x: .62, y: .43 }, salary: { x: .20, y: .37 },
  enhancement: { x: .20, y: .64 }, season: { x: .31, y: .78 },
  name: { x: .56, y: .78 }, nationality: { x: .38, y: .88 }, club: { x: .68, y: .88 },
});

// Authored structural panel calibration, NOT alpha bounds. The height landmarks
// are the top shoulder of the main panel and its base, excluding crowns, wings,
// dragons and flames. Width follows the reference panel's aspect ratio; the
// surrounding bevel/ornament remains intact. Values were reviewed on contact
// sheets of all 56 shipped seasons. No network/image decoding is involved.
function frame(w: number, h: number, top: number, bottom: number, center = .5, note = 'Original baked information anchors retained'): FrameCalibration {
  const height = (bottom - top) * h;
  const width = height * CARD_PANEL.width / CARD_PANEL.height;
  return Object.freeze({
    asset: [w, h] as const,
    body: Object.freeze({ x: center * w - width / 2, y: top * h, width, height }),
    offset: { x: 0, y: 0 }, scale: 1, origin: { x: .5, y: 1 },
    // Includes native artwork and a safety gutter for CSS particles and glows.
    overflow: { x: -.15 * w, y: -.15 * h, width: 1.3 * w, height: 1.3 * h },
    anchors: CARD_ANCHORS, information: 'native-artwork', note,
  });
}

export const FRAME_CALIBRATIONS = {
  origin: frame(256,279,.075,.975),
  stellar: frame(281,306,.09,.975),
  eternal: frame(270,294,.10,.975,.5,'Gold projections outside the central ivory panel; native badge/portrait positions'),
  prime: frame(288,314,.12,.965,.49,'Exclude the upper phoenix plume and outer wing; animated IP frame uses the same placement'),
  vietnam: frame(254,276,.065,.985),
  prm: frame(270,294,.10,.975), mdl: frame(254,276,.065,.985), amb: frame(254,276,.065,.985),
  uc: frame(297,323,.12,.975,.5,'Exclude purple crystals and side ornament'),
  wg: frame(272,296,.095,.975), ut: frame(259,282,.07,.985), cu: frame(259,282,.07,.985),
  gru: frame(259,282,.07,.985), rtn: frame(259,282,.07,.985), dc: frame(259,282,.07,.985),
  cc: frame(259,282,.07,.985), bld: frame(259,282,.07,.985), wb: frame(259,282,.07,.985),
  spt: frame(272,296,.10,.975), bdo: frame(259,282,.07,.985), hw23: frame(259,282,.07,.985),
  ep24: frame(259,282,.07,.985), ptg: frame(259,282,.07,.985), le: frame(259,282,.07,.985),
  hg: frame(259,282,.07,.985), spl: frame(259,282,.07,.985), ln: frame(259,282,.07,.985),
  fa: frame(259,282,.07,.985), lol: frame(259,282,.07,.985), cap: frame(259,282,20/282,278/282),
  boe21: frame(259,282,.07,.985), btb: frame(259,282,.07,.985), ebs: frame(259,282,.07,.985),
  juventus: frame(259,282,.07,.985), jnm: frame(259,282,.07,.985), hr25: frame(259,282,.07,.985),
  up26: frame(259,282,.07,.985), live: frame(259,282,.07,.985), hr24: frame(259,282,.07,.985),
  chelsea: frame(259,282,.07,.985), hr26: frame(259,282,.07,.985), ld: frame(259,282,.07,.985),
  ws: frame(266,287,.08,.975),
  el: frame(273,293,.10,.975,.5,'Exclude the gold wing and flame; native EL name plate remains attached to the artwork'),
  tsubasa: frame(264,310,.12,.955), ch: frame(298,373,.12,.965),
  naruto: frame(555,684,.15,.94,.5,'Exclude leaf crest, floating leaves and chakra trails'),
  dcb: frame(371,423,.10,.975), tkl: frame(548,656,.12,.95), dr: frame(380,414,.08,.975),
  ts25: frame(300,414,.09,.97), ty26: frame(483,537,.09,.975), ml: frame(756,822,.075,.975),
  my: frame(427,572,.14,.94,.5,'Marble frame backbone; crown and moving side wings overflow independently'),
  db: frame(1052,1494,.18,.93,.5,'Blue frame backbone through its base; Shenron and surrounding aura overflow'),
  ucl25: frame(390,528,.09,.975),
  fac: frame(394,630,.045,.965), ty26n: frame(394,630,.045,.965),
  pxr: frame(504,752,.20,.89,.5,'Shield backbone through its pointed base; phoenix wings and fire overflow'),
  bluelock: frame(504,756,.19,.85,.5,'Steel shield backbone from its top shoulder to the bottom plate; chains, shards and energy trails overflow'),
} as const satisfies Record<Tier, FrameCalibration>;

export function frameFor(tier: string): FrameCalibration {
  return FRAME_CALIBRATIONS[tier as Tier] ?? FRAME_CALIBRATIONS.cap;
}

export function framePlacement(config: FrameCalibration) {
  const { body, asset, offset, scale } = config;
  const fit = Math.min(CARD_PANEL.width / body.width, CARD_PANEL.height / body.height) * scale;
  const width = asset[0] * fit, height = asset[1] * fit;
  const left = CARD_PANEL.x + CARD_PANEL.width / 2 - (body.x + body.width / 2) * fit + offset.x;
  const top = CARD_PANEL.y + CARD_PANEL.height - (body.y + body.height) * fit + offset.y;
  return { fit, width, height, left, top,
    body: { x: left + body.x * fit, y: top + body.y * fit, width: body.width * fit, height: body.height * fit },
    visual: { x: left + config.overflow.x * fit, y: top + config.overflow.y * fit,
      width: config.overflow.width * fit, height: config.overflow.height * fit },
  };
}

export function panelPoint(point: Point): Point {
  return { x: CARD_PANEL.x + point.x * CARD_PANEL.width, y: CARD_PANEL.y + point.y * CARD_PANEL.height };
}

export function geometryStyle(tier: string) {
  const f = frameFor(tier), p = framePlacement(f);
  return {
    '--art-x': `${p.left / CARD_CANVAS.width * 100}%`,
    '--art-y': `${p.top / CARD_CANVAS.height * 100}%`,
    '--art-w': `${p.width / CARD_CANVAS.width * 100}%`,
    '--art-ratio': `${f.asset[0]} / ${f.asset[1]}`,
    '--art-origin': `${f.origin.x * 100}% ${f.origin.y * 100}%`,
    '--portrait-clip': f.portraitMask ?? 'none',
    // Containers can fit the full decorated frame without changing its artwork.
    '--card-art-fit-w': String(p.width / CARD_CANVAS.width),
    '--card-art-fit-h': String(p.height / CARD_CANVAS.width),
    '--card-art-center-x': String((p.left + p.width / 2) / CARD_CANVAS.width),
    '--card-art-center-y': String((p.top + p.height / 2) / CARD_CANVAS.height),
  };
}
