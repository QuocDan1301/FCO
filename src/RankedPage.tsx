import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ovrStyle } from './ovr-color';
import type { CSSProperties } from 'react';
import { CheckCircle2, FerrisWheel, Gift, LoaderCircle, Medal, RefreshCw, Repeat, Shield, Swords, Trophy, Users, Volume2, VolumeX, X } from 'lucide-react';
import { getPlayer, money, players } from './game';
import type { Save, Tier } from './game';
import { steadyInterval, steadyTimeout } from './steady-timer';
import { seasonShort } from './badges';
import LineupViewer from './LineupViewer';
import { teamRating } from './ranked-ratings';
import type { LineupBoardId, PublicLineupView } from './public-lineup';
import RankedModes from './RankedModes';
import WeeklyLineup, { WeeklyBans } from './WeeklyLineup';
import { marketNow } from './market';
import { FORMATIONS, DEFAULT_FORMATION } from './squad';
import { RANKED_AUTO_DELAY, RANKED_INTRO_FOUND, RANKED_INTRO_SEARCH, RANKED_START, RANKED_TRAIT_HINT, RANKED_WAGE_CAP, autoLeft, rankedPlayed, nextTier, rankedTeam, saveRankedAuto, savedRankedAuto, tierById, tierOf } from './ranked';
import { RANKED_WEEKLY_ENABLED, weeklyLineup } from './ranked';
import type { RankedBoard, RankedEntry, RankedFinish, RankedMatch, RankedSlot, RankedState, WeeklyDraft } from './ranked';
import { slotTraits, MatchSim, ballAt, minuteAt, statsAt } from './ranked-sim';
import type { SimEvent, SimSlot, TraitEvent } from './ranked-sim';
import { isNameEffect, nameEffectClass, isLuxuryEffect, isRoyalEffect, isSupremeEffect, isImperialEffect } from './name-effects';
import { ImperialCrown } from './imperial';
import type { NameEffect } from './name-effects';
import { clubLogoUrl } from './club-logo';
import { cardGoldTraits, goldTraitIcon, goldTraitId, goldTraitName } from './gold-traits';
// CSA vàng của cầu thủ đội mình cho bộ mô phỏng: gốc + CSA thêm (danh sách tính sẵn trong info).
const mineTraits = (m: { pid: number; gold?: string[] } | null | undefined) => m ? { trait: goldTraitId(m.pid), traits: m.gold ?? (goldTraitId(m.pid) ? [goldTraitId(m.pid)!] : []) } : {};
import RankedIntro, { sheetsOf } from './RankedIntro';
import { CrowdAudio, saveRankedMute, savedRankedMute } from './penalty-audio';
import { fitScale } from './device';
import { walletMessage } from './wallet-state';
import GlxhWheel from './GlxhWheel';
import type { WheelTurn } from './GlxhWheel';
import { WHEEL_DAILY_CAP } from './glxh-wheel';
import type { WheelHistRow, WheelState } from './glxh-wheel';

// Xếp hạng giả lập: máy chủ ghép đối thủ + quyết định kết quả (fco_ranked_play), trang này diễn lại trận trên sân 2D:
// đội mình ở dưới (chấm xanh, có tên), đối thủ ở trên (chấm đỏ, không tên). Không giới hạn số trận.
type Props = {
  save: Save; online: boolean;
  board: RankedBoard; onBoard: (board: RankedBoard) => void; draftKey: string;
  load: (board: RankedBoard) => Promise<RankedState>;
  play: (team: RankedEntry) => Promise<RankedMatch>;
  // Hết trận: máy chủ tính điểm (chỉ nhận khi đã đá đủ thời gian). Bỏ dở = xử thua.
  finish: () => Promise<RankedFinish>;
  // Bỏ trận (người chơi tự bấm): xử thua 0 – 3.
  abandon: () => Promise<RankedFinish>;
  onLineup: () => void;
  // Đang mở trận (App tắt nhạc nền, chỉ còn tiếng khán đài + còi).
  onMatchChange?: (active: boolean) => void;
  // Bấm HLV trên BXH GLXH để xem đội hình đang dùng.
  viewLineup?: (board: LineupBoardId, rank: number) => Promise<PublicLineupView | null>;
  levelBadge?: (level: number) => string;
  // Vòng quay quà GLXH (202612170002_fco_glxh_wheel.sql): mỗi trận thắng +1 lượt, tối đa 30 lượt / ngày (202612170006), cộng dồn.
  wheel?: { load: () => Promise<WheelState>; spin: (count: number) => Promise<WheelTurn | null>; history?: () => Promise<WheelHistRow[]> };
};
const knownPlayers = new Set(players.map(p => p.id));

const ME = '#38c6ff', OPP = '#ff5b5b';
const fmt = (n: number) => new Intl.NumberFormat('vi-VN').format(n);
const date = (ms: number) => new Date(ms).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function TierBadge({ id, points }: { id: string; points?: number }) {
  const tier = tierById(id);
  return <span className="rkd-tier" style={{ '--tier': tier.color } as CSSProperties}><Medal size={14}/>{tier.name}{points !== undefined && <b>{fmt(points)}</b>}</span>;
}

type Fx = { me: NameEffect | null; opp: NameEffect | null };
type Ctx = CanvasRenderingContext2D & { createConicGradient?: (angle: number, x: number, y: number) => CanvasGradient; roundRect?: (x: number, y: number, w: number, h: number, r: number) => void };
// Màu chấm cầu thủ: sáng (điểm bóng) → chính → tối (viền dưới).
const PAL = { me: ['#d2f5ff', '#2bb5f5', '#0a5a8c'], opp: ['#ffdada', '#f04848', '#951a1a'], meGK: ['#fff6c4', '#ffcc1f', '#a17700'], oppGK: ['#e8dcff', '#9b6bff', '#4b27a0'] } as const;

const conic = (ctx: Ctx, x: number, y: number, rot: number, colors: string[]) => {
  if (!ctx.createConicGradient) return colors[1];
  const g = ctx.createConicGradient(rot, x, y);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
};
// Màu vòng hiệu ứng độc quyền Royal trên sân GLXH (khớp name-effects.css).
const ROYAL_RING = {
  emperor: { colors: ['#fff2b0', '#ffc93c', '#c4161c', '#ffc93c', '#fff2b0'], glow: '#ffb43c', spark: '#fff2b0', speed: 2.2 },
  nebula: { colors: ['#ff6ad5', '#c774e8', '#5a7bff', '#8ef6ff', '#ff6ad5'], glow: '#c774e8', spark: '#ffffff', speed: 1.4 },
  thunder: { colors: ['#ffffff', '#6ae3ff', '#2f6bff', '#6ae3ff', '#ffffff'], glow: '#6ae3ff', spark: '#ffffff', speed: 4.2 },
  sakura: { colors: ['#fff0f6', '#ffb7d5', '#ff6fa8', '#ffb7d5', '#fff0f6'], glow: '#ff8fc0', spark: '#ffe3ef', speed: 1.2 },
  obsidian: { colors: ['#ffe9a0', '#1b1b1f', '#e0b13a', '#1b1b1f', '#ffe9a0'], glow: '#e0b13a', spark: '#ffe9a0', speed: 1.8 },
  celestial: { colors: ['#ffffff', '#fff3c4', '#e8c35a', '#fff3c4', '#ffffff'], glow: '#fff6d8', spark: '#ffffff', speed: 1.6 },
} satisfies Record<string, { colors: string[]; glow: string; spark: string; speed: number }>;
// Vòng hiệu ứng độc quyền Supreme (202612100017_fco_supreme.sql): như Royal + đôi cánh vàng vỗ hai bên chấm cầu thủ (wing = màu cánh vàng / lông).
const SUPREME_RING = {
  seraph: { colors: ['#fff6cf', '#f4cd62', '#7a5cff', '#5fc2ff', '#fff6cf'], glow: '#a98bff', spark: '#ffffff', speed: 2.4, wing: ['#f4cd62', '#7a5cff'] },
  astral: { colors: ['#ffffff', '#dfeaf7', '#2f8bff', '#5ff0d2', '#ffffff'], glow: '#7fe8ff', spark: '#ffffff', speed: 2.2, wing: ['#ffffff', '#4fd6ff'] },
  inferno: { colors: ['#fff2b8', '#ffbf45', '#e8261c', '#ff7a1a', '#fff2b8'], glow: '#ff7a1a', spark: '#fff2b0', speed: 2.8, wing: ['#ffbf45', '#e8261c'] },
  abyss: { colors: ['#ffe9a0', '#f0c75a', '#6a2bd6', '#ff5fd8', '#ffe9a0'], glow: '#c06bff', spark: '#ffe9a0', speed: 2, wing: ['#f0c75a', '#6a2bd6'] },
} satisfies Record<string, { colors: string[]; glow: string; spark: string; speed: number; wing: [string, string] }>;
// Vòng hiệu ứng độc quyền Imperial (202612230004_fco_imperial.sql): như Royal + hai con rồng uốn lượn đuổi nhau quanh chấm cầu thủ và vương miện phía trên
// (body = màu thân rồng sáng / tối, khớp scripts/make-imperial-frames.py).
const IMPERIAL_RING = {
  kimlong: { colors: ['#fff8d6', '#ffd75a', '#c98a1a', '#ff4a3c', '#fff8d6'], glow: '#ffc94a', spark: '#fff6c8', speed: 2.6, body: ['#ffd75a', '#c98a1a'] },
  xichlong: { colors: ['#ffd9c2', '#ff5a3c', '#b3161f', '#3fe08a', '#ffd9c2'], glow: '#ff5a3c', spark: '#ffe9a0', speed: 2.8, body: ['#ff5a3c', '#b3161f'] },
  thanhlong: { colors: ['#e9fbff', '#5fd0ff', '#1b6fd6', '#ffc94a', '#e9fbff'], glow: '#5fc8ff', spark: '#e6fbff', speed: 2.4, body: ['#5fd0ff', '#1b6fd6'] },
  tulong: { colors: ['#f4e3ff', '#b06bff', '#5a1fb8', '#ff6fd0', '#f4e3ff'], glow: '#b47bff', spark: '#ffe9a0', speed: 2.2, body: ['#b06bff', '#5a1fb8'] },
} satisfies Record<string, { colors: string[]; glow: string; spark: string; speed: number; body: [string, string] }>;
const RX_RING: Record<string, { colors: string[]; glow: string; spark: string; speed: number }> = { ...ROYAL_RING, ...SUPREME_RING, ...IMPERIAL_RING };
// Viền Premium / Luxury / Royal quanh chấm cầu thủ, cùng kiểu hiệu ứng avatar chủ đội đã chọn.
function premiumRing(ctx: Ctx, x: number, y: number, r: number, fx: NameEffect, t: number, seed: number) {
  const R = r * 1.3, lw = Math.max(2, r * .26);
  ctx.save();
  if (fx === 'gold') { ctx.shadowColor = '#ffd75e'; ctx.shadowBlur = r * .9; ctx.strokeStyle = conic(ctx, x, y, t * 2.4, ['#fff4b8', '#d9a321', '#fff4b8', '#b8860b', '#fff4b8']); }
  else if (fx === 'fire') { const f = .7 + .3 * Math.sin(t * 13 + seed); ctx.shadowColor = '#ff5a1f'; ctx.shadowBlur = r * (.7 + .7 * f); ctx.strokeStyle = conic(ctx, x, y, -t * 3, ['#ffe066', '#ff7a00', '#e8261c', '#ff7a00', '#ffe066']); }
  else if (fx === 'ice') { ctx.shadowColor = '#8fe8ff'; ctx.shadowBlur = r * .8; ctx.strokeStyle = conic(ctx, x, y, t * 1.5, ['#ffffff', '#7fdcff', '#2f9bff', '#7fdcff', '#ffffff']); }
  else if (fx === 'neon') { const h = (t * 120 + seed * 40) % 360; ctx.shadowColor = `hsl(${h},100%,60%)`; ctx.shadowBlur = r; ctx.strokeStyle = conic(ctx, x, y, t * 3, [0, 90, 180, 270, 360].map(d => `hsl(${(h + d) % 360},100%,60%)`)); }
  else if (fx === 'galaxy') { ctx.shadowColor = '#8a5cff'; ctx.shadowBlur = r * .9; ctx.strokeStyle = conic(ctx, x, y, t * 1.8, ['#4b2bd6', '#c86bff', '#3fb5ff', '#c86bff', '#4b2bd6']); }
  // Luxury: màu riêng + vòng ngoài mảnh + hạt sáng bay quanh.
  else if (fx === 'diamond') { ctx.shadowColor = '#c8f0ff'; ctx.shadowBlur = r * 1.1; ctx.strokeStyle = conic(ctx, x, y, t * 3, ['#ffffff', '#bfeaff', '#f2d4ff', '#7fc8ff', '#ffffff']); }
  else if (fx === 'aurora') { const h = 140 + 60 * Math.sin(t * .7 + seed); ctx.shadowColor = `hsl(${h},100%,62%)`; ctx.shadowBlur = r * 1.1; ctx.strokeStyle = conic(ctx, x, y, t * 1.2, ['#45ffb4', '#61d9ff', '#b07bff', '#ff7ad9', '#45ffb4']); }
  else if (fx === 'phoenix') { const f = .7 + .3 * Math.sin(t * 15 + seed); ctx.shadowColor = '#ff4a1a'; ctx.shadowBlur = r * (1 + .8 * f); ctx.strokeStyle = conic(ctx, x, y, -t * 3.6, ['#ffd34a', '#ff7a1a', '#ff2d2e', '#ff2d6e', '#ffd34a']); }
  // Royal (độc quyền, nạp đủ 100.000 FC): vòng chính + 2 vòng mảnh quay ngược nhau + 6 hạt sáng (vẽ ở dưới).
  else if (fx in RX_RING) { const c = RX_RING[fx], f = fx === 'thunder' ? (Math.sin(t * 31 + seed) > .55 ? 1.9 : 1) : 1; ctx.shadowColor = c.glow; ctx.shadowBlur = r * 1.25 * f; ctx.strokeStyle = conic(ctx, x, y, t * c.speed, c.colors); }
  else if (fx === 'royal') { ctx.shadowColor = '#b48cff'; ctx.shadowBlur = r; ctx.strokeStyle = conic(ctx, x, y, t * 2, ['#ffd76a', '#fff4c7', '#8b4dff', '#c9a0ff', '#ffd76a']); }
  else { const h = (t * 160 + seed * 30) % 360; ctx.shadowColor = `hsl(${h},100%,70%)`; ctx.shadowBlur = r; ctx.strokeStyle = conic(ctx, x, y, t * 3.4, [0, 60, 120, 180, 240, 300, 360].map(d => `hsl(${(h + d) % 360},100%,62%)`)); }
  ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke();
  if (isRoyalEffect(fx) || isSupremeEffect(fx) || isImperialEffect(fx)) {
    const c = RX_RING[fx];
    for (const [k, dir] of [[1.15, -1], [1.75, 1]] as const) { ctx.lineWidth = Math.max(1, lw * .38); ctx.globalAlpha = .85; ctx.strokeStyle = conic(ctx, x, y, dir * t * c.speed * 1.4, c.colors); ctx.beginPath(); ctx.arc(x, y, R + lw * k, 0, Math.PI * 2); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.shadowBlur = r * .7; ctx.fillStyle = c.spark;
    for (let k = 0; k < 6; k++) { const ang = (k % 2 ? 1 : -1) * t * 2.2 + k * Math.PI / 3 + seed, rr = R + lw * (k % 2 ? 1.75 : 1.15); ctx.globalAlpha = .5 + .5 * Math.sin(t * 7 + k * 1.3 + seed); ctx.beginPath(); ctx.arc(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr, lw * .5, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  // Imperial: hai con rồng (chuỗi đốt nhỏ dần từ đầu tới đuôi, thân gợn sóng) bay vòng đối xứng + vương miện vàng trên đỉnh.
  if (isImperialEffect(fx)) {
    const body = IMPERIAL_RING[fx as keyof typeof IMPERIAL_RING].body;
    ctx.shadowBlur = r * .8; ctx.globalAlpha = 1;
    for (const side of [0, 1]) for (let k = 9; k >= 0; k--) {
      const ang = t * 1.7 + seed + side * Math.PI - k * .17, rr = R + lw * (2.7 + .42 * Math.sin(k * 1.15 - t * 6 + side * 2));
      ctx.fillStyle = k === 0 ? '#ffffff' : k % 2 ? body[0] : body[1]; ctx.shadowColor = body[0];
      ctx.beginPath(); ctx.arc(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr, lw * (k === 0 ? .62 : .82 - k * .065), 0, Math.PI * 2); ctx.fill();
    }
    const cw = r * .62, cy = y - R - lw * 3.9, bob = Math.sin(t * 2.6 + seed) * lw * .25;
    ctx.shadowColor = '#ffd75a'; ctx.shadowBlur = r * .7; ctx.fillStyle = '#ffd75a'; ctx.strokeStyle = '#fff8d6'; ctx.lineWidth = Math.max(1, lw * .22); ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x - cw, cy + cw * .55 + bob); ctx.lineTo(x - cw * 1.1, cy - cw * .35 + bob); ctx.lineTo(x - cw * .5, cy + cw * .08 + bob); ctx.lineTo(x, cy - cw * .7 + bob);
    ctx.lineTo(x + cw * .5, cy + cw * .08 + bob); ctx.lineTo(x + cw * 1.1, cy - cw * .35 + bob); ctx.lineTo(x + cw, cy + cw * .55 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // Supreme: đôi cánh hai bên (3 nhánh lông mỗi bên, vỗ nhẹ theo thời gian).
  if (isSupremeEffect(fx)) {
    const w = SUPREME_RING[fx as keyof typeof SUPREME_RING].wing, flap = Math.sin(t * 3.4 + seed) * .12;
    ctx.shadowBlur = r * .9; ctx.globalAlpha = .95; ctx.lineCap = 'round';
    for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
      const base = side < 0 ? Math.PI : 0, a0 = base - side * (.55 + flap - k * .32), a1 = base - side * (-.15 + flap - k * .32), rr = R + lw * (2.4 + k * .55);
      ctx.strokeStyle = k === 0 ? w[0] : w[1]; ctx.shadowColor = k === 0 ? w[0] : w[1]; ctx.lineWidth = Math.max(1, lw * (.9 - k * .2));
      ctx.beginPath(); ctx.arc(x, y, rr, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (isLuxuryEffect(fx)) {
    ctx.lineWidth = Math.max(1, lw * .4); ctx.globalAlpha = .8; ctx.beginPath(); ctx.arc(x, y, R + lw * 1.1, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.shadowBlur = r * .6; ctx.fillStyle = fx === 'phoenix' ? '#ffd34a' : '#ffffff';
    for (let k = 0; k < 4; k++) { const ang = -t * 2.6 + k * Math.PI / 2 + seed, rr = R + lw * 1.1; ctx.globalAlpha = .55 + .45 * Math.sin(t * 6 + k + seed); ctx.beginPath(); ctx.arc(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr, lw * .45, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  if (fx === 'ice' || fx === 'galaxy') {
    ctx.shadowBlur = 0; ctx.fillStyle = '#fff';
    for (let k = 0; k < 3; k++) { const ang = t * (fx === 'ice' ? 1.6 : 2.2) + k * 2.094 + seed; ctx.beginPath(); ctx.arc(x + Math.cos(ang) * R, y + Math.sin(ang) * R, lw * .5, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

// Sân dọc 68 × 105: cỏ cắt sọc, vạch kẻ đầy đủ (vòng cấm, cung 11 m, chấm phạt đền, cung phạt góc), khung thành có lưới, tối dần ở mép.
function drawPitch(ctx: Ctx, w: number, h: number, pad: number, pw: number, ph: number) {
  const X = (x: number) => pad + x / 100 * pw, Y = (y: number) => pad + y / 100 * ph;
  for (let k = 0; k < 14; k++) { ctx.fillStyle = k % 2 ? '#2c8744' : '#33964d'; ctx.fillRect(0, k * h / 14, w, h / 14 + 1); }
  for (let k = 0; k < 6; k++) if (k % 2) { ctx.fillStyle = 'rgba(255,255,255,.035)'; ctx.fillRect(k * w / 6, 0, w / 6, h); }
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.hypot(w, h) / 2);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.34)'); ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  const lw = Math.max(1.5, w / 240);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = lw; ctx.shadowColor = 'rgba(255,255,255,.35)'; ctx.shadowBlur = lw * 2;
  ctx.strokeRect(pad, pad, pw, ph);
  ctx.beginPath(); ctx.moveTo(pad, Y(50)); ctx.lineTo(pad + pw, Y(50)); ctx.stroke();
  const cr = pw * .135;
  ctx.beginPath(); ctx.arc(X(50), Y(50), cr, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(X(50), Y(50), lw * 1.6, 0, Math.PI * 2); ctx.fill();
  const corner = pw * .016;
  for (const [cx, cy, a0] of [[pad, pad, 0], [pad + pw, pad, Math.PI / 2], [pad + pw, pad + ph, Math.PI], [pad, pad + ph, Math.PI * 1.5]] as const) {
    ctx.beginPath(); ctx.arc(cx, cy, corner, a0, a0 + Math.PI / 2); ctx.stroke();
  }
  for (const top of [true, false]) {
    ctx.strokeRect(X(20.5), Y(top ? 0 : 84.3), pw * .59, ph * .157);
    ctx.strokeRect(X(36.5), Y(top ? 0 : 94.8), pw * .27, ph * .052);
    const spotY = Y(top ? 10.5 : 89.5), boxY = Y(top ? 15.7 : 84.3);
    ctx.beginPath(); ctx.arc(X(50), spotY, lw * 1.5, 0, Math.PI * 2); ctx.fill();
    const a0 = Math.asin(Math.min(1, Math.abs(boxY - spotY) / cr));
    ctx.beginPath();
    if (top) ctx.arc(X(50), spotY, cr, a0, Math.PI - a0); else ctx.arc(X(50), spotY, cr, Math.PI + a0, Math.PI * 2 - a0);
    ctx.stroke();
  }
  ctx.restore();
  // Khung thành + lưới.
  const gw = pw * .12, gd = pad * .62;
  for (const top of [true, false]) {
    const gx = X(44), gy = top ? pad - gd : pad + ph;
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(gx, gy, gw, gd);
    ctx.strokeStyle = 'rgba(255,255,255,.32)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 1; k < 10; k++) { ctx.moveTo(gx + gw * k / 10, gy); ctx.lineTo(gx + gw * k / 10, gy + gd); }
    for (let k = 1; k < 3; k++) { ctx.moveTo(gx, gy + gd * k / 3); ctx.lineTo(gx + gw, gy + gd * k / 3); }
    ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = lw * 1.4; ctx.strokeRect(gx, gy, gw, gd);
  }
}

// Vẽ sân và cầu thủ lên canvas (toạ độ sân 0–100). Chấm cầu thủ nổi khối có ký hiệu vị trí; đội mình hiện tên trong nhãn,
// đối thủ không hiện tên; đội có chủ Premium thì cầu thủ có viền hiệu ứng.
// ui: hệ số phóng chữ / chấm khi màn bị thu nhỏ (điện thoại).
// Nhãn CSA vàng: thời gian hiện, ảnh biểu tượng tải một lần.
const TRAIT_POP = 1.6;
const traitImgs = new Map<string, HTMLImageElement>();
const traitImage = (id: string) => { let im = traitImgs.get(id); if (!im) { im = new Image(); im.src = goldTraitIcon(id); traitImgs.set(id, im); } return im; };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const TRAIT_FEED_KEY = 'fco-ranked-trait-feed';
function draw(ctx: Ctx, w: number, h: number, sim: MatchSim, fx: Fx, now: number, ui = 1) {
  const pad = Math.round(w * .045), pw = w - pad * 2, ph = h - pad * 2;
  const X = (x: number) => pad + x / 100 * pw, Y = (y: number) => pad + y / 100 * ph;
  ctx.clearRect(0, 0, w, h);
  drawPitch(ctx, w, h, pad, pw, ph);
  const s = sim.state(), r = Math.max(6, w * .024) * Math.min(1.3, ui), t = now / 1000;
  const holderKey = s.holder ? `${s.holder.side}${s.holder.i}` : '';
  const sides = ['opp', 'me'] as const;
  for (const side of sides) {
    const effect = fx[side];
    sim.pos[side].forEach((p, i) => {
      const x = X(p.x), y = Y(p.y), gk = sim.teams[side][i].role === 'GK', held = holderKey === `${side}${i}`;
      const pal = side === 'me' ? (gk ? PAL.meGK : PAL.me) : (gk ? PAL.oppGK : PAL.opp);
      ctx.beginPath(); ctx.ellipse(x, y + r * .62, r * .95, r * .42, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fill();
      if (effect) premiumRing(ctx, x, y, r, effect, t, i);
      const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
      g.addColorStop(0, pal[0]); g.addColorStop(.55, pal[1]); g.addColorStop(1, pal[2]);
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = Math.max(1.2, r * .12); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.stroke();
      if (held) { ctx.beginPath(); ctx.arc(x, y, r + r * .28 + Math.sin(now / 130) * r * .08, 0, Math.PI * 2); ctx.lineWidth = Math.max(2, r * .18); ctx.strokeStyle = '#fff'; ctx.stroke(); }
      // Ký hiệu vị trí trong chấm.
      const role = sim.teams[side][i].role;
      ctx.font = `800 ${Math.round(r * (role.length > 2 ? .62 : .75))}px "Roboto Condensed", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = gk && side === 'me' ? '#3a2a00' : '#fff'; ctx.fillText(role, x, y + r * .05);
      // Mũi tên hướng chạy / hướng nhìn ngay ngoài chấm (ngoài viền Premium nếu có).
      const f = sim.face[side][i], ax = f.x * pw, ay = f.y * ph, al = Math.hypot(ax, ay) || 1, ux = ax / al, uy = ay / al;
      const out = effect ? r * 1.45 : r + 1.5, tipX = x + ux * (out + r * .85), tipY = y + uy * (out + r * .85), bx = x + ux * out, by = y + uy * out, half = r * .5;
      ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(bx - uy * half, by + ux * half); ctx.lineTo(bx + uy * half, by - ux * half); ctx.closePath();
      ctx.fillStyle = side === 'me' ? '#e9fbff' : '#ffe1e1'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.stroke();
    });
  }
  // Trọng tài: chấm đen viền vàng chữ TT, có mũi tên hướng chạy.
  {
    const x = X(sim.ref.x), y = Y(sim.ref.y), rr = r * .82;
    ctx.beginPath(); ctx.ellipse(x, y + rr * .62, rr * .95, rr * .42, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fill();
    const g = ctx.createRadialGradient(x - rr * .35, y - rr * .4, rr * .1, x, y, rr);
    g.addColorStop(0, '#5a5f66'); g.addColorStop(.6, '#1b1e22'); g.addColorStop(1, '#050607');
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = Math.max(1.5, rr * .2); ctx.strokeStyle = '#f5d90a'; ctx.stroke();
    ctx.font = `800 ${Math.round(rr * .7)}px "Roboto Condensed", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f5d90a'; ctx.fillText('TT', x, y + rr * .05);
    const f = sim.refFace, ax = f.x * pw, ay = f.y * ph, al = Math.hypot(ax, ay) || 1, ux = ax / al, uy = ay / al, out = rr + 1.5, half = rr * .5;
    ctx.beginPath(); ctx.moveTo(x + ux * (out + rr * .85), y + uy * (out + rr * .85)); ctx.lineTo(x + ux * out - uy * half, y + uy * out + ux * half); ctx.lineTo(x + ux * out + uy * half, y + uy * out - ux * half); ctx.closePath();
    ctx.fillStyle = '#f5d90a'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.stroke();
  }
  // Tên cầu thủ đội mình trong nhãn nền tối phía trên chấm (người cầm bóng nhãn xanh); đối thủ không hiện tên.
  const fs = Math.round(Math.max(10, w * .024) * ui);
  ctx.font = `700 ${fs}px "Roboto Condensed", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  sim.pos.me.forEach((p, i) => {
    const name = sim.teams.me[i].name; if (!name) return;
    const tw = ctx.measureText(name).width, bw = tw + fs * .8, bh = fs * 1.35;
    const x = X(p.x), y = Y(p.y) - (fx.me ? r * 1.35 : r) - bh / 2 - r * .35;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - bw / 2, y - bh / 2, bw, bh, bh / 2); else ctx.rect(x - bw / 2, y - bh / 2, bw, bh);
    ctx.fillStyle = holderKey === `me${i}` ? 'rgba(20,130,200,.92)' : 'rgba(4,10,18,.68)'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(name, x, y + 1);
  });
  // CSA vàng vừa kích hoạt: nhãn vàng (biểu tượng + tên) bay lên trên đầu cầu thủ ~1,6 giây, cả hai đội.
  for (const e of sim.tl.traits) {
    if (e.t > sim.t) break;
    const age = sim.t - e.t; if (age > TRAIT_POP) continue;
    const p = sim.pos[e.side][e.i], label = goldTraitName(e.trait); if (!p || !label) continue;
    // Bật lên: phóng từ 60 % lên hơi quá cỡ rồi về cỡ thường trong 0,25 s, bay lên, mờ dần rồi tắt.
    const u = Math.min(1, age / .25), pop = u < 1 ? .6 + .4 * u + Math.sin(u * Math.PI) * .18 : 1;
    const a = Math.min(1, age / .12, (TRAIT_POP - age) / .4), lf = Math.max(6, Math.round(fs * .92 * pop));
    ctx.save(); ctx.globalAlpha = a;
    ctx.font = `800 ${lf}px "Roboto Condensed", Arial, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const ic = lf * 1.3, tw = ctx.measureText(label).width, bw = ic + tw + lf * 1.1, bh = lf * 1.6;
    const named = e.side === 'me' && !!sim.teams.me[e.i].name, x = X(p.x), y = Y(p.y) - r * 1.2 - (named ? fs * 1.6 : 0) - bh / 2 - age * r * .9;
    const x0 = clamp(x - bw / 2, 2, w - bw - 2);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x0, y - bh / 2, bw, bh, bh / 2); else ctx.rect(x0, y - bh / 2, bw, bh);
    ctx.fillStyle = 'rgba(14,10,2,.88)'; ctx.fill();
    const gl = ctx.createLinearGradient(x0, 0, x0 + bw, 0); gl.addColorStop(0, '#ffe58a'); gl.addColorStop(.5, '#d9a520'); gl.addColorStop(1, '#ffe58a');
    ctx.lineWidth = Math.max(1.5, lf * .12); ctx.strokeStyle = gl; ctx.stroke();
    const img = traitImage(e.trait);
    if (img.complete && img.naturalWidth) ctx.drawImage(img, x0 + lf * .35, y - ic / 2, ic, ic);
    ctx.fillStyle = '#ffd95a'; ctx.fillText(label, x0 + lf * .45 + ic, y + 1);
    ctx.restore();
  }
  // Bóng: vệt bay mờ dần, bóng đổ, quả bóng có hoa văn xoay theo quãng đường lăn.
  // Bóng bổng (chuyền dài, tạt bóng): quả bóng to hơn, bóng đổ lệch xa theo độ cao.
  const b = s.ball, lift = s.lift ?? 0, br = Math.max(4, w * .0135) * (1 + lift * .5);
  for (let k = 6; k >= 1; k--) {
    const q = ballAt(sim.tl, Math.max(0, sim.t - k * .03)).ball;
    if (Math.hypot(X(q.x) - X(b.x), Y(q.y) - Y(b.y)) < br * .6) continue;
    ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), br * (1 - k * .1), 0, Math.PI * 2); ctx.fillStyle = `rgba(255,255,255,${.22 * (1 - k / 7)})`; ctx.fill();
  }
  const bx = X(b.x), by = Y(b.y);
  ctx.beginPath(); ctx.ellipse(bx + br * (.3 + lift * 1.6), by + br * (.7 + lift * 2.2), br * (1 - lift * .25), br * .5 * (1 - lift * .25), 0, 0, Math.PI * 2); ctx.fillStyle = `rgba(0,0,0,${.35 - lift * .15})`; ctx.fill();
  const bg = ctx.createRadialGradient(bx - br * .35, by - br * .35, br * .1, bx, by, br);
  bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#cfd5dc');
  ctx.save();
  ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fillStyle = bg; ctx.fill(); ctx.clip();
  const spin = (b.x + b.y) * .45;
  ctx.fillStyle = '#1d232b';
  ctx.beginPath();
  for (let k = 0; k < 5; k++) { const ang = spin + k * Math.PI * 2 / 5; const px = bx + Math.cos(ang) * br * .38, py = by + Math.sin(ang) * br * .38; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
  ctx.closePath(); ctx.fill();
  for (let k = 0; k < 5; k++) { const ang = spin + Math.PI / 5 + k * Math.PI * 2 / 5; ctx.beginPath(); ctx.arc(bx + Math.cos(ang) * br * 1.02, by + Math.sin(ang) * br * 1.02, br * .3, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.stroke();
}

// Một dòng thống kê: số đội mình · tên · số đối thủ, thanh tỉ lệ bên dưới.
function StatRow({ label, a, b, pct }: { label: string; a: number; b: number; pct?: boolean }) {
  const share = a + b > 0 ? a / (a + b) * 100 : 50;
  return <div className="rkd-stat"><b>{a}{pct ? '%' : ''}</b><span>{label}</span><b>{b}{pct ? '%' : ''}</b><i style={{ '--share': `${share}%` } as CSSProperties}/></div>;
}
const roleLine = (role: string) => role === 'GK' ? 'gk' : /B$/.test(role) ? 'df' : /M/.test(role) ? 'mf' : 'fw';

// info: mùa + cấp thẻ cầu thủ đội mình (theo mã thẻ) để danh sách đội hình hiện giống đội đối thủ.
// gold: mọi CSA vàng có hiệu lực của thẻ (gốc + CSA thêm +7 / +11).
type MineInfo = Map<string, { tier: Tier; level: number; pid: number; gold?: string[] } | null>;
function MatchView({ match, names: liveNames, info: liveInfo, onClose, onAgain, finish, abandon, auto, onAuto }: { match: RankedMatch; names: Map<string, string>; info: MineInfo; onClose: () => void; onAgain: () => void; finish: () => Promise<RankedFinish>; abandon: () => Promise<RankedFinish>; auto: boolean; onAuto: (on: boolean) => void }) {
  // Tên / thẻ đội mình chốt lúc mở trận (2026-11-16): bản lưu đổi trong trận (làm mới ví khi quay lại tab, hỏi quà mỗi 60 giây…) làm
  // names / info thành đối tượng mới → teams → MatchSim dựng lại, thời gian về 0 → trận chiếu lại từ đầu. Trong trận đội hình không đổi.
  const [{ names, info }] = useState(() => ({ names: liveNames, info: liveInfo }));
  const teams = useMemo(() => {
    const paceOf = (s: { pace?: number; ovr: number }) => s.pace !== undefined ? s.pace - s.ovr : undefined;
    // Chỉ số ô (OVR, tấn công, sáng tạo, phòng ngự) đưa vào engine: tốc độ, chạm bóng, độ chính xác chuyền / sút.
    const stats = (s: RankedSlot) => ({ ovr: s.ovr, att: s.att, cre: s.cre, def: s.def });
    // CSA vàng (chỉ đổi cách diễn trận, tỉ số vẫn do máy chủ): đội mình theo thẻ trong kho, đối thủ theo mã cầu thủ máy chủ gửi.
    const me: SimSlot[] = match.me.slots.map(s => ({ role: s.role, fx: s.x ?? 50, fy: s.y ?? 50, name: s.uid ? names.get(s.uid) : undefined, pace: paceOf(s), ...stats(s), ...mineTraits(s.uid ? info.get(s.uid) : null) }));
    const base = FORMATIONS[match.opp.formation ?? ''] ?? FORMATIONS['4-3-3'] ?? FORMATIONS[DEFAULT_FORMATION];
    const opp: SimSlot[] = match.opp.slots.map((s, i) => ({ role: s.role, fx: s.x ?? base[i]?.x ?? 50, fy: s.y ?? base[i]?.y ?? 50, pace: paceOf(s), ...stats(s), trait: goldTraitId(s.pid), traits: [...(goldTraitId(s.pid) ? [goldTraitId(s.pid)!] : []), ...(s.gx ?? []).filter(id => id !== goldTraitId(s.pid))] }));
    return { me, opp };
  }, [match, names, info]);
  // Cầu thủ đối thủ (người thật) chỉ hiện ở danh sách đội hình + diễn biến, trên sân vẫn là chấm không tên.
  const oppPlayers = useMemo(() => match.opp.slots.map(s => s.pid && knownPlayers.has(s.pid) ? getPlayer({ playerId: s.pid }) : null), [match]);
  const sim = useMemo(() => new MatchSim(teams, match.goals, match.seed), [teams, match]);
  // Viền Premium của chủ mỗi đội (máy chủ chỉ gửi khi Premium còn hạn).
  const fx = useMemo<Fx>(() => ({ me: isNameEffect(match.me.effect) ? match.me.effect : null, opp: isNameEffect(match.opp.effect) ? match.opp.effect : null }), [match]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [minute, setMinute] = useState(0);
  const [outcome, setOutcome] = useState<RankedFinish | null>(null);
  const [saveError, setSaveError] = useState('');
  const [quitting, setQuitting] = useState<'ask' | 'busy' | null>(null);
  const [abandoned, setAbandoned] = useState(false);
  // Lỗi khi bấm Bỏ trận: hiện ngay cạnh nút (khung kết quả chỉ mở khi hết trận nên lỗi để ở saveError sẽ không ai thấy).
  const [quitError, setQuitError] = useState('');
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [log, setLog] = useState<SimEvent[]>([]);
  // CSA vàng đã kích hoạt tới thời điểm đang diễn (diễn biến + số lần dùng ở danh sách đội hình).
  const [traitLog, setTraitLog] = useState<TraitEvent[]>([]);
  const shownTraits = useRef(0);
  const [banner, setBanner] = useState<SimEvent | null>(null);
  const [finished, setFinished] = useState(false);
  const shown = useRef(0);
  // Chế độ gọn: màn hiển thị thật nhỏ. fitScale < 0,8 = điện thoại / máy bảng đang thu nhỏ khung PC (chữ thật bị nhỏ đi).
  const compactNow = () => fitScale() < .8 || window.innerWidth < 1100 || window.innerHeight < 720;
  const [compact, setCompact] = useState(compactNow);
  const [zoom, setZoom] = useState(() => Math.min(2, Math.max(1, .85 / fitScale())));
  const [tab, setTab] = useState<'log' | 'stats' | 'team'>('log');
  const uiScale = useRef(1);
  uiScale.current = compact ? Math.min(1.6, zoom) : 1;
  useEffect(() => {
    const on = () => { setCompact(compactNow()); setZoom(Math.min(2, Math.max(1, .85 / fitScale()))); };
    window.addEventListener('resize', on); window.visualViewport?.addEventListener('resize', on);
    return () => { window.removeEventListener('resize', on); window.visualViewport?.removeEventListener('resize', on); };
  }, []);
  const stopped = useRef(false);
  // Âm thanh trận: tiếng khán đài rì rào + còi trọng tài (không nhạc nền). Trình duyệt chặn tự phát thì bật ở lần chạm đầu tiên.
  const [muted, setMuted] = useState(savedRankedMute);
  const audio = useRef<CrowdAudio | null>(null);
  useEffect(() => {
    const a = new CrowdAudio(savedRankedMute()); audio.current = a;
    if (document.visibilityState === 'visible') a.start();
    const unlock = () => a.start();
    const visible = () => { if (document.visibilityState === 'visible') a.start(); else a.pause(); };
    document.addEventListener('pointerdown', unlock, { once: true });
    document.addEventListener('visibilitychange', visible);
    return () => { document.removeEventListener('pointerdown', unlock); document.removeEventListener('visibilitychange', visible); a.dispose(); audio.current = null; };
  }, [match]);
  const toggleMute = () => { const next = !muted; setMuted(next); saveRankedMute(next); audio.current?.setMuted(next); if (!next) audio.current?.start(); };
  // Auto: kết quả đã lưu (không phải bỏ trận) → đếm ngược RANKED_AUTO_DELAY giây rồi tự đá trận tiếp.
  const [autoAt, setAutoAt] = useState<number | null>(null);
  const [autoNow, setAutoNow] = useState(() => Date.now());
  const autoReady = auto && !!outcome && !abandoned;
  useEffect(() => { setAutoAt(autoReady ? Date.now() : null); }, [autoReady]);
  useEffect(() => {
    if (autoAt === null) return;
    const stop = steadyInterval(() => { const now = Date.now(); setAutoNow(now); if (autoLeft(autoAt, now) <= 0) { stop(); onAgain(); } }, 250);
    return stop;
  }, [autoAt, onAgain]);
  // Hết trận: khán đài nhỏ dần sau tiếng còi mãn cuộc.
  useEffect(() => { if (!finished) return; const t = window.setTimeout(() => audio.current?.pause(), 4000); return () => clearTimeout(t); }, [finished]);
  // Giao bóng ở giữa sân (đầu trận / sau bàn thắng / đầu hiệp 2) → còi.
  // Còi giao bóng: lúc hết dàn quân giao bóng (đầu trận, đầu hiệp 2, sau bàn thắng) — mốc 'setpiece' của đoạn có sp kickoff.
  const kicks = useMemo(() => sim.tl.keys.filter((k, j) => k.kind === 'setpiece' && sim.tl.keys[j - 1]?.sp?.type === 'kickoff').map(k => k.t), [sim]);
  // Tiếng chạm bóng: sút to, chuyền / cướp bóng vừa, nhận bóng và dắt bóng nhẹ. Bỏ qua lúc bóng được đưa về giữa sân / về thủ môn phát bóng.
  const touches = useMemo(() => {
    const keys = sim.tl.keys, out: { t: number; level: number }[] = [];
    keys.forEach((k, j) => {
      const next = keys[j + 1];
      if (!k.holder && next && next.kind !== 'reset' && (k.kind === 'shot' || k.kind === 'pass' || k.kind === 'win')) out.push({ t: k.t, level: k.kind === 'shot' ? 1 : k.kind === 'pass' ? .55 : .45 });
      else if (k.holder && k.kind === 'pass') out.push({ t: k.t, level: .3 });
      else if (k.holder && k.kind === 'run' && next?.holder && next.kind === 'run') out.push({ t: k.t, level: .2 });
    });
    return out;
  }, [sim]);
  // Trận chạy theo đồng hồ thật (không tua, không dừng), bắt đầu từ chỗ máy chủ báo trận đã diễn (mở lại sau khi tải lại tab / tắt máy).
  // Ẩn tab thì trận vẫn chạy bằng đồng hồ nền (steady-timer.ts): hết trận vẫn lưu kết quả, Auto vẫn đá tiếp; lúc quay lại trận đã trôi tới đúng thời điểm. Chỉ nút Bỏ trận mới bị xử thua.
  // 2026-11-29 (lỗi "bấm huỷ không được"): trước đây dừng hình trận NGAY khi bấm rồi mới hỏi máy chủ; máy chủ từ chối thì trận đứng yên,
  // lỗi bị giấu, bấm lại vẫn vậy. Giờ trận chạy tiếp tới khi máy chủ nhận bỏ trận; trận đã được máy chủ tính xong
  // (FCO_RANKED_NO_MATCH: mở GLXH ở tab / máy khác sau mốc giờ tối thiểu) thì lấy kết quả đã lưu và kết thúc trận luôn.
  const quit = () => {
    setQuitting('busy'); setQuitError('');
    abandon().then(r => { stopped.current = true; setAbandoned(true); setOutcome(r); setFinished(true); }).catch(e => {
      const msg = (e as Error).message;
      if (msg === walletMessage('FCO_RANKED_NO_MATCH')) {
        finish().then(r => { stopped.current = true; setOutcome(r); setFinished(true); }).catch(e2 => { setQuitError((e2 as Error).message); setQuitting('ask'); });
        return;
      }
      setQuitError(msg); setQuitting('ask');
    });
  };
  // Hết trận → gửi kết quả; máy chủ chưa nhận (đồng hồ lệch vài giây) thì thử lại.
  useEffect(() => {
    if (!finished || outcome || abandoned) return;
    let alive = true, tries = 0;
    const send = () => { finish().then(r => { if (alive) setOutcome(r); }).catch(e => {
      if (!alive) return;
      if (tries++ < 20) { setSaveError('Đang lưu kết quả…'); steadyTimeout(send, 3000); } else setSaveError((e as Error).message);
    }); };
    send();
    return () => { alive = false; };
  }, [finished, outcome, abandoned, finish]);
  useEffect(() => {
    // Chỉ dùng performance.now cho giờ trận (đồng hồ rAF có thể lệch, dt âm làm trận đứng yên). Tính từ lúc mở trận chứ không từ khung hình đầu:
    // trận Auto mở lúc tab ẩn chưa có khung hình nào vẫn phải chạy.
    let raf = 0, last = performance.now(), over = false;
    const start = last, offset = rankedPlayed(match.elapsed);
    // paint = false: nhịp nền lúc tab ẩn, chỉ đẩy giờ trận + diễn biến, không vẽ sân và không phát tiếng.
    const tick = (now: number, paint: boolean) => {
      last = performance.now();
      const target = offset + Math.max(0, (last - start) / 1000);
      const before = sim.t;
      if (target > sim.t) sim.step(target - sim.t);
      // Còi: chỉ cho sự kiện vừa xảy ra (mở lại giữa trận không thổi bù các pha đã qua).
      const justNow = (at: number) => paint && at > before && at <= sim.t && sim.t - at < .6;
      for (const at of kicks) if (justNow(at)) audio.current?.whistle('kickoff');
      for (const h of touches) if (justNow(h.t)) audio.current?.kick(h.level);
      for (const e of sim.tl.events) if (justNow(e.t)) {
        if (e.kind === 'foul' || e.kind === 'offside') audio.current?.whistle('foul'); else if (e.kind === 'half') audio.current?.whistle('half'); else if (e.kind === 'end') audio.current?.whistle('full');
        else if (e.kind === 'goal') audio.current?.netHit(); else if (e.kind === 'save') audio.current?.save();
      }
      const c = paint ? canvas.current : null, wrap = c?.parentElement;
      if (c && wrap) {
        // Sân dọc tỉ lệ 68 × 105, co vừa cả chiều ngang lẫn chiều dọc của khung (không để CSS tự tính chiều cao theo bề ngang).
        const boxW = wrap.clientWidth, boxH = wrap.clientHeight;
        const cssH = Math.max(120, Math.min(boxH, boxW * 105 / 68)), cssW = cssH * 68 / 105;
        if (c.style.height !== `${Math.round(cssH)}px`) { c.style.height = `${Math.round(cssH)}px`; c.style.width = `${Math.round(cssW)}px`; }
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        const ctx = c.getContext('2d'); if (ctx) draw(ctx, w, h, sim, fx, now, uiScale.current);
      }
      setMinute(minuteAt(sim.tl, sim.t));
      const events = sim.tl.events.filter(e => e.t <= sim.t);
      if (events.length !== shown.current) {
        const fresh = events.slice(shown.current); shown.current = events.length;
        setLog(events.filter(e => e.kind !== 'end' && e.kind !== 'foul'));
        setScore([events.filter(e => e.kind === 'goal' && e.side === 'me').length, events.filter(e => e.kind === 'goal' && e.side === 'opp').length]);
        // Chỉ bàn vừa ghi (2 giây gần đây): mở lại trận đang dở / quay lại tab thì không hiện lại băng rôn bàn cũ.
        const goal = [...fresh].reverse().find(e => e.kind === 'goal' && sim.t - e.t < 2);
        if (paint && goal && !sim.done) setBanner(goal);
      }
      let nt = shownTraits.current; const tr = sim.tl.traits;
      while (nt < tr.length && tr[nt].t <= sim.t) nt++;
      if (nt !== shownTraits.current) { shownTraits.current = nt; setTraitLog(tr.slice(0, nt)); }
      if (sim.done || stopped.current) { over = true; if (sim.done) setFinished(true); setBanner(null); stopIdle(); }
    };
    const frame = (now: number) => { tick(now, true); if (!over) raf = requestAnimationFrame(frame); };
    // Hơn 0,9 giây không có khung hình nào (tab ẩn, cửa sổ bị che kín) thì đồng hồ nền đẩy trận đi tiếp.
    const stopIdle = steadyInterval(() => { if (!over && performance.now() - last > 900) tick(performance.now(), false); }, 1000);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); stopIdle(); };
  }, [sim, fx, kicks, touches]);
  useEffect(() => { if (!banner) return; const t = window.setTimeout(() => setBanner(null), 2200); return () => clearTimeout(t); }, [banner]);
  const who = (e: SimEvent, i: number | null | undefined) => i === null || i === undefined ? '' : e.side === 'me' ? teams.me[i]?.name ?? '' : oppPlayers[i]?.name ?? 'Cầu thủ đối phương';
  const result = match.score[0] > match.score[1] ? 'win' : match.score[0] < match.score[1] ? 'loss' : 'draw';
  // Thống kê cập nhật mỗi phút trận; bàn thắng theo cầu thủ đội mình (đã diễn).
  const stats = useMemo(() => statsAt(sim.tl, sim.t), [sim, minute, finished]); // eslint-disable-line react-hooks/exhaustive-deps
  const goalsBy = useMemo(() => { const m = new Map<number, number>(); for (const e of log) if (e.kind === 'goal' && e.side === 'me' && e.scorer !== undefined) m.set(e.scorer, (m.get(e.scorer) ?? 0) + 1); return m; }, [log]);
  const oppGoals = useMemo(() => { const m = new Map<number, number>(); for (const e of log) if (e.kind === 'goal' && e.side === 'opp' && e.scorer !== undefined && e.scorer !== null) m.set(e.scorer, (m.get(e.scorer) ?? 0) + 1); return m; }, [log]);
  const myKeeper = teams.me.find(s => s.role === 'GK')?.name ?? 'Thủ môn';
  // Số lần mỗi cầu thủ đã kích hoạt CSA vàng trong trận (theo đội + vị trí ô).
  const traitUses = useMemo(() => { const m = new Map<string, number>(); for (const e of traitLog) m.set(e.side + e.i, (m.get(e.side + e.i) ?? 0) + 1); return m; }, [traitLog]);
  // Ô CSA vàng ở danh sách đội hình: biểu tượng (rê chuột xem tên + mô tả), số nhỏ = số lần đã kích hoạt.
  // Mọi CSA vàng của cầu thủ (gốc + CSA thêm): mỗi CSA một biểu tượng; số lần kích hoạt tính chung cho cầu thủ.
  const goldCell = (side: 'me' | 'opp', i: number) => {
    const slot = teams[side][i], ids = slot ? slotTraits(slot) : [], used = traitUses.get(side + i) ?? 0;
    if (!ids.length) return <span className="rkd-gold"/>;
    const names = ids.map(goldTraitName).filter(Boolean).join(', ');
    return <span className={`rkd-gold${used ? ' is-used' : ''}${ids.length > 1 ? ' is-multi' : ''}`} title={`Chỉ số ẩn vàng: ${names}${used ? ` · đã kích hoạt ${used} lần` : ''}`}>
      {ids.map(id => <img key={id} src={goldTraitIcon(id)} alt={`Chỉ số ẩn vàng: ${goldTraitName(id)}`}/>)}{used > 0 && <i>{used}</i>}</span>;
  };
  // CSA vàng trong Diễn biến (2026-11-16: một dòng mỗi lần kích hoạt làm diễn biến toàn CSA): các lần kích hoạt liền nhau (giữa hai
  // sự kiện chính) gộp thành MỘT dòng — mỗi cầu thủ một ô (biểu tượng, tên, ×số lần); nút bật / tắt hiện CSA (nhớ theo máy).
  const [showTraits, setShowTraits] = useState(() => { try { return localStorage.getItem(TRAIT_FEED_KEY) !== '0'; } catch { return true; } });
  const toggleTraits = () => setShowTraits(on => { try { localStorage.setItem(TRAIT_FEED_KEY, on ? '0' : '1'); } catch { /* chỉ là tuỳ chọn hiển thị */ } return !on; });
  const traitName = (e: TraitEvent) => e.side === 'me' ? teams.me[e.i]?.name ?? 'Cầu thủ đội bạn' : oppPlayers[e.i]?.name ?? 'Cầu thủ đối phương';
  const traitGroup = (g: TraitEvent[]) => {
    const chips = new Map<string, { e: TraitEvent; n: number }>();
    for (const e of g) { const k = `${e.side}${e.i}${e.trait}`, c = chips.get(k); if (c) c.n++; else chips.set(k, { e, n: 1 }); }
    const m0 = minuteAt(sim.tl, g[0].t), m1 = minuteAt(sim.tl, g[g.length - 1].t);
    return <li key={`tr${g[0].t}`} className="is-trait"><span>{m0 === m1 ? m0 : `${m0}–${m1}`}'</span>
      <span className="rkd-trait-chips">{[...chips.values()].map(({ e, n }) => <span key={`${e.side}${e.i}${e.trait}`} className={`rkd-trait-chip is-${e.side}`} title={`${traitName(e)} kích hoạt ${goldTraitName(e.trait)}${n > 1 ? ` (${n} lần)` : ''}`}>
        <img src={goldTraitIcon(e.trait)} alt={goldTraitName(e.trait)}/>{traitName(e)}{n > 1 && <b>×{n}</b>}</span>)}</span></li>;
  };
  // Diễn biến = sự kiện trận + (nếu bật) CSA vàng gộp nhóm, xếp theo thời điểm.
  type FeedItem = { t: number; e: SimEvent } | { t: number; group: TraitEvent[] };
  const feed = useMemo(() => {
    const items = [...log.map(e => ({ t: e.t, e })), ...(showTraits ? traitLog.map(tr => ({ t: tr.t, tr })) : [])].sort((a, b) => a.t - b.t);
    const out: FeedItem[] = [];
    for (const it of items) {
      const last = out[out.length - 1];
      if ('e' in it) out.push(it);
      else if (last && 'group' in last) { last.group.push(it.tr); last.t = it.t; }
      else out.push({ t: it.t, group: [it.tr] });
    }
    return out;
  }, [log, traitLog, showTraits]);
  const line = (e: SimEvent) => {
    const at = <span>{e.minute >= 0 ? e.minute : minuteAt(sim.tl, e.t)}'</span>;
    if (e.kind === 'half') return <li key={`h${e.t}`} className="is-half">Hết hiệp 1</li>;
    if (e.kind === 'corner') return <li key={`c${e.t}`} className={`is-chance ${e.side === 'me' ? 'is-me' : 'is-opp'}`}>{at}⛳ Phạt góc cho {e.side === 'me' ? 'đội bạn' : 'đối phương'}</li>;
    if (e.kind === 'freekick') return <li key={`f${e.t}`} className={`is-chance ${e.side === 'me' ? 'is-me' : 'is-opp'}`}>{at}🎯 Đá phạt trực tiếp cho {e.side === 'me' ? 'đội bạn' : 'đối phương'}</li>;
    if (e.kind === 'offside') return <li key={`o${e.t}`} className={`is-chance ${e.side === 'me' ? 'is-me' : 'is-opp'}`}>{at}🚩 {e.side === 'me' ? 'Đội bạn' : 'Đối phương'} việt vị</li>;
    if (e.kind === 'goal') return <li key={`g${e.t}`} className={`is-goal ${e.side === 'me' ? 'is-me' : 'is-opp'}`}>{at}⚽ {who(e, e.scorer)}{e.side === 'me' && e.assist !== null && e.assist !== undefined ? <small> · kiến tạo {who(e, e.assist)}</small> : null}</li>;
    const text = e.kind === 'save' ? (e.side === 'me' ? 'Thủ môn đối phương cản phá' : `${myKeeper} cứu thua`) : e.side === 'me' ? 'Đội bạn dứt điểm chệch khung thành' : 'Đối phương sút ra ngoài';
    return <li key={`${e.kind}${e.t}`} className={`is-chance ${e.side === 'me' ? 'is-me' : 'is-opp'}`}>{at}{e.kind === 'save' ? '🧤' : '↗'} {text}</li>;
  };
  const statsBox = <div className="rkd-stats">
        <h3>Thống kê trận</h3>
        {/* CSA vàng và Giá cầu thủ không hiện ở đây (người dùng 2026-12-25); cả hai vẫn tính vào kết quả trên máy chủ. */}
        <StatRow label="OVR đội" a={match.me.ovr} b={match.opp.ovr}/>
        {match.me.attack !== undefined && match.opp.attack !== undefined && <StatRow label="Tấn công" a={Math.round(match.me.attack)} b={Math.round(match.opp.attack)}/>}
        {match.me.defense !== undefined && match.opp.defense !== undefined && <StatRow label="Phòng ngự" a={Math.round(match.me.defense)} b={Math.round(match.opp.defense)}/>}
        <StatRow label="Kiểm soát bóng" a={stats.possession[0]} b={stats.possession[1]} pct/>
        <StatRow label="Sút bóng" a={stats.shots[0]} b={stats.shots[1]}/>
        <StatRow label="Sút trúng đích" a={stats.onTarget[0]} b={stats.onTarget[1]}/>
        <StatRow label="Chuyền thành công" a={stats.passes[0]} b={stats.passes[1]}/>
        <StatRow label="Cướp bóng" a={stats.tackles[0]} b={stats.tackles[1]}/>
        <StatRow label="Phạt góc" a={stats.corners[0]} b={stats.corners[1]}/>
        <StatRow label="Việt vị" a={stats.offsides[0]} b={stats.offsides[1]}/>
  </div>;
  const traitToggle = traitLog.length > 0 && <button type="button" className={`rkd-trait-toggle${showTraits ? ' is-on' : ''}`} aria-pressed={showTraits} onClick={toggleTraits}
    title={showTraits ? 'Ẩn chỉ số ẩn vàng khỏi diễn biến' : 'Hiện chỉ số ẩn vàng trong diễn biến'}>CSA vàng: {showTraits ? 'hiện' : 'ẩn'}</button>;
  const logBox = <ol className="rkd-log">
        {feed.length === 0 && <li className="is-empty">Trận đấu bắt đầu…</li>}
        {[...feed].reverse().map(x => 'e' in x ? line(x.e) : traitGroup(x.group))}
  </ol>;
  const lineupBox = <>
      <section>
        <h3 className="is-me">{clubLogoUrl(match.me.club) && <img src={clubLogoUrl(match.me.club)!} alt=""/>}<span className={nameEffectClass(fx.me).trim() || undefined}>Đội bạn</span><small>{match.me.formation}</small></h3>
        <ol>{teams.me.map((s, i) => { const uid = match.me.slots[i]?.uid, m = uid ? info.get(uid) : null; return <li key={i}><span className={`rkd-role is-${roleLine(s.role)}`}>{s.role}</span><span className="rkd-pname">{m && <b className={`squad-season season-tag-${m.tier}`}>{seasonShort(m.tier)}</b>}{s.name}{m ? <small className="rkd-lv">+{m.level}</small> : null}{goalsBy.get(i) ? <em> ⚽{goalsBy.get(i)! > 1 ? `×${goalsBy.get(i)}` : ''}</em> : null}</span>{goldCell('me', i)}<b>{match.me.slots[i]?.ovr}</b></li>; })}</ol>
      </section>
      <section>
        <h3 className="is-opp">{clubLogoUrl(match.opp.club) && <img src={clubLogoUrl(match.opp.club)!} alt=""/>}<span className={nameEffectClass(fx.opp).trim() || undefined}>{match.opp.name}</span><ImperialCrown name={match.opp.bot ? null : match.opp.name}/><small>{match.opp.formation ?? '4-3-3'}</small></h3>
        <ol>{match.opp.slots.map((s, i) => { const p = oppPlayers[i]; return <li key={i}><span className={`rkd-role is-${roleLine(s.role)}`}>{s.role}</span>{p
          ? <span className="rkd-pname"><b className={`squad-season season-tag-${p.tier}`}>{seasonShort(p.tier)}</b>{p.name}{s.lv ? <small className="rkd-lv">+{s.lv}</small> : null}{oppGoals.get(i) ? <em> ⚽{oppGoals.get(i)! > 1 ? `×${oppGoals.get(i)}` : ''}</em> : null}</span>
          : <span className="rkd-pname is-hidden">{match.opp.bot ? 'Cầu thủ máy' : 'Cầu thủ đối phương'}</span>}{goldCell('opp', i)}<b>{s.ovr}</b></li>; })}</ol>
      </section>
  </>;
  // Màn nhỏ (điện thoại / máy tính bảng thu nhỏ khung PC, cửa sổ hẹp hoặc thấp): ưu tiên tỉ số + diễn biến cỡ lớn bên trái,
  // thống kê và đội hình chuyển vào tab; chữ phóng theo mức thu nhỏ của màn (--z).
  return <div className={`rkd-match${compact ? ' is-compact' : ''}`} style={compact ? { '--z': zoom } as CSSProperties : undefined} role="dialog" aria-label="Trận GLXH">
    <aside className="rkd-match-side">
      {/* Bảng tỉ số: đội bạn · tỉ số + phút · đối thủ (đội không có logo hiện khiên). */}
      <div className="rkd-board">
        <div className="rkd-board-team">{clubLogoUrl(match.me.club) ? <img className="rkd-board-club" src={clubLogoUrl(match.me.club)!} alt=""/> : <Shield className="rkd-board-club is-me"/>}<span className={`rkd-team is-me${nameEffectClass(fx.me)}`}>Đội bạn</span></div>
        <div className="rkd-board-score" aria-label={`Tỉ số ${score[0]} – ${score[1]}`}><b>{score[0]}</b><i>–</i><b>{score[1]}</b><span className="rkd-minute">{finished ? 'Hết giờ' : `${minute}'`}</span></div>
        <div className="rkd-board-team">{clubLogoUrl(match.opp.club) ? <img className="rkd-board-club" src={clubLogoUrl(match.opp.club)!} alt=""/> : <Shield className="rkd-board-club is-opp"/>}<span className={`rkd-team is-opp${nameEffectClass(fx.opp)}`}>{match.opp.name}{match.opp.bot ? ' (máy)' : ''}</span></div>
      </div>
      <div className="rkd-progress" aria-hidden><i style={{ width: `${finished ? 100 : Math.min(100, minute / 90 * 100)}%` }}/></div>
      {compact ? <>
        <div className="rkd-tabs" role="tablist" aria-label="Thông tin trận">
          {([['log', 'Diễn biến'], ['stats', 'Thống kê'], ['team', 'Đội hình']] as const).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'is-active' : undefined} onClick={() => setTab(id)}>{label}</button>)}
        </div>
        {tab === 'log' ? <>{traitToggle && <div className="rkd-log-head">{traitToggle}</div>}{logBox}</> : tab === 'stats' ? statsBox : <div className="rkd-lineups">{lineupBox}</div>}
      </> : <>
        {statsBox}
        <div className="rkd-log-head"><h3 className="rkd-log-title">Diễn biến</h3>{traitToggle}</div>
        {logBox}
      </>}
      <div className="rkd-side-actions">
        <button type="button" className={`rkd-sound rkd-auto-toggle${auto ? ' is-on' : ''}`} onClick={() => onAuto(!auto)} aria-pressed={auto} title={auto ? 'Tắt tự đá: hết trận này sẽ dừng' : `Bật tự đá: hết trận tự tìm trận mới sau ${RANKED_AUTO_DELAY} giây`}><Repeat size={16}/>{auto ? 'Auto: bật' : 'Auto: tắt'}</button>
        <button type="button" className="rkd-sound" onClick={toggleMute} aria-pressed={!muted} title={muted ? 'Bật tiếng khán đài và còi' : 'Tắt tiếng'}>{muted ? <VolumeX size={16}/> : <Volume2 size={16}/>}{muted ? 'Tiếng: tắt' : 'Tiếng: bật'}</button>
        {!finished && (quitting === null ? <button type="button" className="rkd-quit" onClick={() => setQuitting('ask')}>Bỏ trận</button>
        : <div className="rkd-quit-ask"><span>Bỏ trận sẽ bị xử thua 0 – 3. Chắc chắn?</span><button type="button" className="rkd-quit" disabled={quitting === 'busy'} onClick={quit}>{quitting === 'busy' ? 'Đang bỏ trận…' : 'Bỏ trận, chịu thua'}</button><button type="button" className="secondary-button" disabled={quitting === 'busy'} onClick={() => { setQuitting(null); setQuitError(''); }}>Đá tiếp</button>{quitError && <p className="rkd-quit-error" role="alert">{quitError}</p>}</div>)}
      </div>
    </aside>
    <div className="rkd-pitch-wrap">
      <canvas ref={canvas} className="rkd-pitch" aria-label="Sân bóng: đội bạn ở dưới, đối thủ ở trên"/>
      {/* Nút loa trên góc sân (người dùng 2026-11-27): luôn thấy kể cả màn nhỏ, chung trạng thái với nút "Tiếng" ở cột trái. */}
      <button type="button" className={`rkd-pitch-sound${muted ? ' is-off' : ''}`} onClick={toggleMute} aria-pressed={!muted} aria-label={muted ? 'Bật âm thanh trận' : 'Tắt âm thanh trận'} title={muted ? 'Bật tiếng khán đài và còi' : 'Tắt tiếng'}>{muted ? <VolumeX size={18}/> : <Volume2 size={18}/>}</button>
      {banner && <div className={`rkd-banner ${banner.side === 'me' ? 'is-me' : 'is-opp'}`}>VÀOOO! <b>{banner.minute}'</b> {who(banner, banner.scorer)}</div>}
      {finished && <div className={`rkd-result is-${result}`}>
        <h2>{abandoned ? 'Bỏ trận · Thua 0 – 3' : `${result === 'win' ? 'Thắng' : result === 'loss' ? 'Thua' : 'Hoà'} ${match.score[0]} – ${match.score[1]}`}</h2>
        {outcome ? <><p className={outcome.delta >= 0 ? 'is-up' : 'is-down'}>{outcome.delta >= 0 ? '+' : ''}{outcome.delta} điểm · {fmt(outcome.points)} điểm</p>
          <TierBadge id={outcome.tier}/>
          {outcome.tierReward?.length ? <p className="rkd-tier-gain">Lên {outcome.tierReward.map(t => tierById(t.tier).name).join(', ')} lần đầu vòng này · <b>+{fmt(outcome.tierReward.reduce((a, t) => a + t.fc, 0))} FC</b></p> : null}
          {outcome.stale && <p className="rkd-stale">Trận thuộc vòng đã chốt nên không tính điểm vào vòng mới.</p>}
          {autoAt !== null && <p className="rkd-auto-next" role="status">Tự đá trận tiếp sau <b>{autoLeft(autoAt, autoNow)}</b> giây</p>}
          <div className="rkd-result-actions"><button type="button" className="primary-button" onClick={onAgain}><Swords size={16}/>{autoAt !== null ? 'Đá ngay' : 'Đá tiếp'}</button>{autoAt !== null
            ? <button type="button" className="secondary-button" onClick={() => onAuto(false)}>Dừng auto</button>
            : <button type="button" className="secondary-button" onClick={onClose}>Đóng</button>}</div></>
          : <p className="rkd-saving">{saveError || 'Đang lưu kết quả…'}</p>}
      </div>}
    </div>
    {!compact && <aside className="rkd-match-side rkd-lineups">{lineupBox}</aside>}
    {outcome && <button type="button" className="icon-button rkd-close" aria-label="Đóng trận" onClick={onClose}><X/></button>}
  </div>;
}

export default function RankedPage({ save, online, board, onBoard, draftKey, load, play, finish, abandon, onLineup, onMatchChange, viewLineup, levelBadge, wheel }: Props) {
  const [viewing, setViewing] = useState<{ rank: number; name: string } | null>(null);
  const [state, setState] = useState<RankedState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [match, setMatch] = useState<RankedMatch | null>(null);
  const [auto, setAutoState] = useState(savedRankedAuto);
  // Lượt vòng quay: tải khi mở trang và mỗi lần hết trận (trận thắng vừa cộng lượt). App tạo lại object wheel mỗi lần dựng → giữ qua ref.
  const [wheelState, setWheelState] = useState<WheelState | null>(null);
  const [wheelOpen, setWheelOpen] = useState(false);
  const wheelRef = useRef(wheel); wheelRef.current = wheel;
  const loadWheel = useCallback(() => { if (online) wheelRef.current?.load().then(setWheelState).catch(() => {}); }, [online]);
  useEffect(() => { if (!match) loadWheel(); }, [match, loadWheel]);
  const setAuto = useCallback((on: boolean) => { setAutoState(on); saveRankedAuto(on); }, []);
  const weekly = board === 'weekly';
  const rules = weekly ? state?.weekly : null;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<WeeklyDraft | null>(() => {
    if (!weekly) return null;
    try { return JSON.parse(localStorage.getItem(draftKey) ?? 'null'); } catch { return null; }
  });
  const changeDraft = (next: WeeklyDraft) => {
    setDraft(next);
    try { localStorage.setItem(draftKey, JSON.stringify(next)); } catch { /* Vẫn dùng được trong phiên này. */ }
  };
  const lineup = useMemo(() => rules ? weeklyLineup(save, rules, draft) : null, [save, rules, draft]);
  const team = useMemo(() => lineup?.team ?? rankedTeam(save), [save, lineup]);
  // Khi mở lại trận, bản nháp trên máy này có thể khác đội đã gửi.
  const playing = match?.me.slots ?? team.slots;
  const names = useMemo(() => {
    const cards = new Map(save.cards.map(c => [c.uid, c]));
    return new Map(playing.map(s => {
      const card = s.uid && cards.get(s.uid);
      return [s.uid ?? '', card ? getPlayer(card).name : ''];
    }));
  }, [playing, save.cards]);
  // Sức công / thủ đội hình đang dùng (chỉ số cầu thủ, giống máy chủ tính khi đá).
  const rating = useMemo(() => { if (!team.ready) return null; const byUid = new Map(save.cards.map(c => [c.uid, c])); return teamRating(team.slots.map(s => { const c = byUid.get(s.uid); return { role: s.role, ovr: s.ovr, pid: c?.playerId ?? null, pos: c ? getPlayer(c).pos : null }; })); }, [save, team]);
  const info = useMemo<MineInfo>(() => { const byUid = new Map(save.cards.map(c => [c.uid, c])); return new Map(playing.map(s => { const c = s.uid && byUid.get(s.uid); if (!c) return [s.uid ?? '', null]; const pl = getPlayer(c); return [c.uid, { tier: pl.tier, level: c.level, pid: c.playerId, gold: cardGoldTraits(c, pl.tier, pl.pos) }]; })); }, [save, playing]);
  // Số CSA vàng của 11 người đá chính (máy chủ đếm y hệt khi tính kết quả, 202612230007).
  const myTraits = useMemo(() => { let n = 0; for (const m of info.values()) n += new Set(m?.gold ?? []).size; return n; }, [info]);
  // Có trận đang diễn (tải lại tab / tắt máy giữa trận) thì mở lại để xem tiếp.
  // Vào trận: "Đang tìm đối thủ" (đồng hồ) → "Đã tìm thấy đối thủ" hiện ngay trên nút Tìm trận → sơ đồ hai đội (RankedIntro, có ảnh cầu thủ)
  // → mở MatchView. foundAt = lúc máy chủ trả trận (sau tối thiểu RANKED_INTRO_SEARCH giây tìm).
  const [intro, setIntro] = useState<{ startedAt: number; match: RankedMatch | null; foundAt?: number } | null>(null);
  const introRef = useRef(intro); introRef.current = intro;
  const [introNow, setIntroNow] = useState(() => Date.now());
  const introPhase = !intro ? null : !intro.match || !intro.foundAt ? 'search' : introNow - intro.foundAt < RANKED_INTRO_FOUND * 1000 ? 'found' : 'preview';
  useEffect(() => {
    if (introPhase !== 'search' && introPhase !== 'found') return;
    return steadyInterval(() => setIntroNow(Date.now()), 200);
  }, [introPhase]);
  const introClock = (() => { if (!intro) return ''; const sec = Math.max(0, Math.floor(((intro.foundAt ?? introNow) - intro.startedAt) / 1000)); return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; })();
  const request = useRef(0);
  const refresh = useCallback(() => {
    if (!online) return;
    const id = ++request.current;
    load(board).then(s => {
      if (id !== request.current) return;
      if (s.activeBoard && s.activeBoard !== board) { onBoard(s.activeBoard); return; }
      // GLXH 2.0 đã bỏ: chỉ mở lại để đá nốt trận dở, xong thì về GLXH thường.
      if (board === 'weekly' && !RANKED_WEEKLY_ENABLED && !s.live) { onBoard('ranked'); return; }
      setState(s);
      if (s.live && !introRef.current) setMatch(m => m ?? s.live!);
    }).catch(e => { if (id === request.current) setError((e as Error).message); });
  }, [load, online, board, onBoard]);
  useEffect(() => { refresh(); return () => { request.current++; }; }, [refresh]);
  useEffect(() => {
    if (!rules || match || intro || !online) return;
    const roll = () => {
      if (marketNow() < rules.endsAt) return;
      setEditing(false);
      setState(null);
      refresh();
    };
    const timer = window.setTimeout(roll, Math.max(0, rules.endsAt - marketNow()) + 500);
    window.addEventListener('focus', roll);
    return () => { window.clearTimeout(timer); window.removeEventListener('focus', roll); };
  }, [rules, match, intro, online, refresh]);
  // fromAuto: trận do chế độ tự đá mở — đội hình không hợp lệ hoặc máy chủ báo lỗi thì tắt auto và báo lý do.
  const find = async (fromAuto = false) => {
    if (busy) return;
    if (weekly && !RANKED_WEEKLY_ENABLED) { onBoard('ranked'); return; }
    if (weekly && (!rules || marketNow() >= rules.endsAt)) {
      if (fromAuto) setAuto(false);
      setError('Đã sang tuần mới. Kiểm tra lại đội hình trước khi tìm trận.');
      refresh();
      return;
    }
    if (!team.ready || team.overWage) { if (fromAuto) { setAuto(false); setError('Đã dừng tự đá: đội hình chưa đủ 11 người hoặc vượt mức lương.'); } return; }
    setBusy(true); setError('');
    const startedAt = Date.now();
    setIntroNow(startedAt);
    setIntro({ startedAt, match: null });
    try {
      // Hiện "Đang tìm đối thủ" tối thiểu vài giây (đồng hồ chạy), máy chủ ghép trận song song.
      const wait = new Promise<void>(done => steadyTimeout(done, (RANKED_INTRO_SEARCH + Math.random() * 1.5) * 1000));
      const [found] = await Promise.all([play({ board, week: rules?.week, set: team.set, formation: team.formation, slots: team.slots.map(({ uid, role, x, y, ovr }) => ({ uid, role, x: x ?? 50, y: y ?? 50, ovr })) }), wait]);
      const foundAt = Date.now();
      setIntroNow(foundAt);
      setIntro({ startedAt, match: found, foundAt });
    }
    catch (e) { setIntro(null); if (fromAuto) setAuto(false); setError(`${fromAuto ? 'Đã dừng tự đá: ' : ''}${(e as Error).message}`); refresh(); }
    finally { setBusy(false); }
  };
  const introSheets = useMemo(() => intro?.match ? sheetsOf(intro.match, names, info) : null, [intro, names, info]);
  // Tải sẵn ảnh 22 cầu thủ ngay khi tìm thấy đối thủ (lúc nút hiện "Đã tìm thấy") để sơ đồ hai đội hiện đủ ảnh.
  useEffect(() => { for (const sheet of introSheets ?? []) for (const p of sheet.players) if (p.face) { const im = new Image(); im.decoding = 'async'; im.src = p.face; } }, [introSheets]);
  const enterMatch = useCallback(() => { const m = introRef.current?.match; if (!m) return; setIntro(null); setMatch(m); }, []);
  const close = () => { setMatch(null); refresh(); };
  // Hàm ổn định cho MatchView (đếm ngược auto phụ thuộc onAgain); luôn gọi find mới nhất.
  const findRef = useRef(find); findRef.current = find;
  const autoRef = useRef(auto); autoRef.current = auto;
  const againRef = useCallback(() => { setMatch(null); void findRef.current(autoRef.current); }, []);
  // Báo App đang mở trận (tắt nhạc nền); rời trang GLXH thì bật lại.
  useEffect(() => { onMatchChange?.(!!match || !!intro); }, [match, intro, onMatchChange]);
  useEffect(() => () => onMatchChange?.(false), [onMatchChange]);
  const me = state?.me ?? { points: RANKED_START, tier: tierOf(RANKED_START).id, wins: 0, draws: 0, losses: 0, rank: null };
  const next = nextTier(me.points);
  return <section className="workspace ranked-page" aria-labelledby="ranked-title">
    <div className="rk-head rkd-head"><h1 id="ranked-title"><Trophy/>GLXH</h1>
      <RankedModes board={board} onBoard={onBoard} disabled={busy || !!intro || !!match}/>
      <button type="button" className="rk-refresh" onClick={() => { setError(''); refresh(); }} disabled={!online || busy || !!intro}><RefreshCw/>Làm mới</button></div>
    {!online && <p className="rkd-error">Hãy đăng nhập để đá GLXH.</p>}
    {error && <p className="rkd-error" role="alert">{error}</p>}
    {rules && <WeeklyBans rules={rules}/>}
    {weekly && online && !rules && !error && <p className="rkd-next" role="status">Đang tải danh sách mùa bị cấm…</p>}
    <div className="rkd-grid">
      <article className="rkd-card rkd-me">
        <h2>Mùa giải của bạn</h2>
        <TierBadge id={me.tier} points={me.points}/>
        <p className="rkd-next">{next ? `Còn ${fmt(next.need)} điểm lên ${next.tier.name}` : 'Bậc cao nhất'}{me.rank ? ` · Hạng ${fmt(me.rank)}` : ''}</p>
        <dl className="rkd-record"><div><dt>Thắng</dt><dd>{me.wins}</dd></div><div><dt>Hoà</dt><dd>{me.draws}</dd></div><div><dt>Thua</dt><dd>{me.losses}</dd></div></dl>
        {state?.tierRewards?.length ? <div className="rkd-tier-gifts">
          <h3><Gift size={15}/>Quà lên bậc · mỗi vòng 1 lần</h3>
          <ul>{state.tierRewards.map(t => <li key={t.tier} className={t.done ? 'is-done' : undefined} style={{ '--tier': tierById(t.tier).color } as CSSProperties} title={t.done ? 'Đã nhận ở vòng này' : `Đạt ${fmt(t.min)} điểm để nhận`}>
            <span>{tierById(t.tier).name}</span><b>{fmt(t.fc)} FC</b>{t.done && <CheckCircle2 size={13} aria-label="Đã nhận"/>}</li>)}</ul>
        </div> : null}
        {(!weekly || lineup) && <div className="rkd-team-box">
          <h3><Users size={15}/>Đội hình thi đấu {team.formation ? `· ${team.formation}` : ''}</h3>
          {team.ready ? <><p>OVR đội <b style={ovrStyle(team.ovr)}>{team.ovr}</b> {weekly ? '(GLXH 2.0)' : '(bộ đội hình đang dùng)'} · Lương <b className={team.overWage ? 'rkd-over' : undefined}>{team.wage}/{RANKED_WAGE_CAP}</b></p>
            {rating && <p className="rkd-rating" title="Từ chỉ số cầu thủ: xếp đúng người đúng chỗ, công thủ cân bằng thì có lợi thế (tối đa ~27% cơ hội ghi bàn)">Tấn công <b>{Math.round(rating.attack)}</b> · Phòng ngự <b>{Math.round(rating.defense)}</b> · <span className="rkd-traits" title={RANKED_TRAIT_HINT}>CSA vàng <b>{myTraits}</b></span></p>}<p className="rkd-names">{team.slots.map(s => s.name).join(' · ')}</p>
            {team.overWage && <p className="rkd-warn">Đội hình vượt mức lương {team.wage - RANKED_WAGE_CAP}. Giảm lương xuống tối đa {RANKED_WAGE_CAP} để thi đấu.</p>}</>
            : <p className="rkd-warn">{weekly ? `Có ${team.filled}/11 cầu thủ hợp lệ. Chọn thêm ${11 - team.filled} người để thi đấu.` : `Bộ đội hình đang dùng mới có ${team.filled}/11 cầu thủ. Xếp đủ 11 người ở mục Đội hình để thi đấu.`}</p>}
          {weekly ? <button type="button" className="secondary-button" disabled={busy || !!intro} onClick={() => setEditing(true)}>Chọn cầu thủ</button>
            : (!team.ready || team.overWage) && <button type="button" className="secondary-button" onClick={onLineup}>Đến Đội hình</button>}
        </div>}
        <button type="button" className={`rkd-find${introPhase ? ` is-${introPhase === 'preview' ? 'found' : introPhase}` : ''}`} disabled={!online || !state || (weekly && !rules) || !team.ready || team.overWage || busy || !!intro} onClick={() => void find()} aria-live="polite">
          {introPhase === 'search' ? <><LoaderCircle size={20} className="rkd-find-spin"/>Đang tìm đối thủ…<span className="rkd-find-clock">{introClock}</span></>
            : introPhase ? <><CheckCircle2 size={20}/><span className="rkd-find-text">Đã tìm thấy đối thủ!<small>Chuẩn bị vào trận · {introClock}</small></span></>
            : <><Swords size={20}/>Tìm trận</>}
        </button>
        <label className="rkd-auto"><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)}/><span><b>Tự đá liên tục (Auto)</b><small>Hết trận tự tìm trận mới sau {RANKED_AUTO_DELAY} giây, tới khi bạn tắt. Mỗi trận vẫn đá đủ thời gian thật; bỏ trận thì dừng.</small></span></label>
        {wheel && <button type="button" className="rkd-wheel" onClick={() => { setWheelOpen(true); loadWheel(); }} disabled={!online}><FerrisWheel size={24}/><span>Vòng quay quà<small>Thắng 1 trận = 1 lượt · hôm nay {wheelState?.earnedToday ?? 0}/{wheelState?.cap ?? WHEEL_DAILY_CAP}</small></span><b>{wheelState?.spins ?? 0} lượt</b></button>}
      </article>
      <article className="rkd-card">
        <h2>Bảng xếp hạng{weekly && ' · GLXH 2.0'}</h2>
        <ol className="rkd-top">
          {(state?.top ?? []).map((t, k) => <li key={k} className={`${t.mine ? 'is-mine' : ''}${viewLineup && levelBadge ? ' is-link' : ''}`.trim() || undefined}
            {...(viewLineup && levelBadge ? { role: 'button', tabIndex: 0, title: `Xem đội hình của ${t.name}`, onClick: () => setViewing({ rank: k + 1, name: t.name }), onKeyDown: (e: { key: string; preventDefault: () => void }) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setViewing({ rank: k + 1, name: t.name }); } } } : {})}><span className="rkd-rank">{k + 1}</span><span className={`rkd-name${nameEffectClass(t.effect as never)}`}>{clubLogoUrl(t.club) && <img className="rkd-club" src={clubLogoUrl(t.club)!} alt=""/>}{t.name}</span><ImperialCrown name={t.name}/><TierBadge id={t.tier} points={t.points}/><small>{t.wins}T {t.draws}H {t.losses}B</small></li>)}
          {state && !state.top.length && <li className="is-empty">Chưa có ai thi đấu.</li>}
        </ol>
      </article>
      <article className="rkd-card">
        <h2>Trận gần đây</h2>
        <ol className="rkd-history">
          {(state?.history ?? []).map((m, k) => <li key={k} className={m.for > m.against ? 'is-win' : m.for < m.against ? 'is-loss' : 'is-draw'}>
            <b>{m.for} – {m.against}</b><span>{m.opponent}</span><span className={m.delta >= 0 ? 'is-up' : 'is-down'}>{m.delta >= 0 ? '+' : ''}{m.delta}</span><small>{date(m.time)}</small></li>)}
          {state && !state.history.length && <li className="is-empty">Chưa đá trận nào.</li>}
        </ol>
      </article>
    </div>
    {editing && rules && lineup && <WeeklyLineup rules={rules} lineup={lineup} onDraft={changeDraft} onClose={() => setEditing(false)} onLineup={onLineup}/>}
    {wheelOpen && wheel && <GlxhWheel state={wheelState} spin={wheel.spin} history={wheel.history} onState={setWheelState} onClose={() => setWheelOpen(false)}/>}
    {viewing && viewLineup && levelBadge && <LineupViewer board={board} rank={viewing.rank} name={viewing.name} load={viewLineup} levelBadge={levelBadge} onClose={() => setViewing(null)}/>}
    {introPhase === 'preview' && intro?.match && introSheets && !match && <RankedIntro key={intro.match.seed} match={intro.match} sheets={introSheets} onDone={enterMatch}/>}
    {match && <MatchView key={`${match.seed}`} match={match} names={names} info={info} finish={finish} abandon={abandon} onClose={close} auto={auto} onAuto={setAuto} onAgain={againRef}/>}
  </section>;
}
