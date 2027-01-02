import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { Hand, Keyboard, RotateCcw, Swords, Target, Volume2, VolumeX } from 'lucide-react';
import { CrowdAudio, savePenaltyMute, savedPenaltyMute } from './penalty-audio';
import { setUpdateHold } from './update-check';
import { BALL_SPOT, FLIGHT_VISUAL, NEUTRAL_SPOT, aimToStage, bezier, diveStage, fitDive, flightPath, hitsBar, keeperLeft, reboundFrom } from './penalty';
import type { DivePose, KickDive, KickResult, KickShot, PenaltyRole, PenaltyRun, PenaltyStart, Point } from './penalty';
import { DEFAULT_SHOOTER, KeeperMachine, ShooterMachine, TUNING, diveSide, errorRadius, flightSeconds, isGoal, isPressureKick, shotTarget, shotWeakness } from './penaltyEngine';
import type { Dive, KickKind, KickOutcome } from './penaltyEngine';
import { PenaltyInput } from './penaltyInput';
import { PowerGauge, RunHud, TouchControls, TouchToggle, saveTouch, savedTouch } from './penaltyUI';

// Mini game Penalty kiểu FC Online (người dùng 2026-12-07, thay cơ chế vạch ngắm lắc cũ) — nút "Penalty" ở menu trang chủ.
// Ba lớp: src/penaltyEngine.ts (máy trạng thái, công thức, hitbox), src/penaltyInput.ts (bàn phím + cảm ứng), src/penaltyUI.tsx
// (thanh lực, HUD, nút cảm ứng). Trang này nối ba lớp với máy chủ và diễn cảnh trên sân.
//   Vai SÚT: giữ D / Z + D / Q + D (hoặc nút SÚT / CỨA LÒNG / PANENKA) lên lực, thả để chạy đà; ← / → (joystick) chỉnh hướng tới mốc
//   khoá 0,75 → game gửi máy chủ (kiểu, lực, hướng); máy chủ tung sai số + thủ môn máy, trả điểm rơi + kết quả để diễn.
//   Vai BẮT: máy chủ chọn sẵn cú sút (kín); máy chạy đà, người chơi bước ngang (← / →) và đổ người (D + mũi tên / vuốt) tới 250 ms
//   sau khi bóng rời chân; lúc đó máy chủ mới lộ cú sút và phân xử.
// Kết quả do máy chủ quyết (supabase/migrations/202612070001_fco_penalty_fco.sql): mỗi lượt thành công +1 chuỗi, thất bại là hết lượt,
// kỷ lục lên BXH. Hình vẽ bằng SVG riêng của TFC VIP; vị trí tính theo % sân khấu 16:10 (src/penalty.ts).
type Phase = 'idle' | 'starting' | 'aiming' | 'runup' | 'flight' | 'result' | 'over';
type Props = { online: boolean; reduced: boolean; onStart: () => Promise<PenaltyStart>; onKick: (shot: KickShot) => Promise<PenaltyRun>;
  // Vai thủ môn (đấu máy): bước 1 máy chọn sẵn cú sút, bước 2 gửi lựa chọn thủ môn. Không có thì chỉ có vai sút.
  onKeepStart?: () => Promise<unknown>; onSave?: (dive: KickDive) => Promise<PenaltyRun>;
  onPvp?: () => void; pvp?: PvpStage };
// Penalty đối kháng / xem trực tiếp dùng chung sân này: vai của quả hiện tại do trận quyết (role). Người sút chạy đà + khoá hướng như đấu máy,
// thủ môn thấy đối thủ chạy đà và đổ người; chốt xong chờ bên kia, đủ hai bên máy chủ mới tính và cả hai máy diễn cùng một kết quả.
// kick đổi = sang quả mới. Hết giờ (deadline) người sút tự thả lực. pressure: quả thứ 4, 5 / luân lưu của người sút.
export type PvpStage = { role: PenaltyRole; kick: number; deadline: number | null; header: ReactNode; meName: string; oppName: string; overlay?: ReactNode; pressure?: boolean;
  onShoot: (shot: KickShot) => Promise<KickResult>; onKeep: (dive: KickDive) => Promise<KickResult>; onShown: () => void;
  // Xem trực tiếp (src/PenaltyWatch.tsx): không có nút / phím điều khiển; auto đổi key thì diễn lại đúng quả đó (chạy đà, điểm rơi, đổ người).
  spectator?: boolean; auto?: { key: string; result: KickResult } };

const SWING_MS = 300;                 // từ lúc vung chân tới lúc chạm bóng
const PVP_KEEPER_DELAY_MS = 900;      // đối kháng, vai bắt: quả hiện lên → đối thủ bắt đầu chạy đà
const SHADOW_SPOT = { left: 50, top: 89.6 };
const CONFETTI = ['#ffd76a', '#ffffff', '#ff5d3a', '#62c3ff', '#d9ba76', '#7dff9a'];
// Số bóng mờ kéo theo khi bóng bay (vệt màu theo kiểu sút).
const GHOSTS = 6;
// Vai đang chơi (cầu thủ sút / thủ môn), nhớ trên máy này; đổi được giữa hai lượt sút, chuỗi dùng chung.
const ROLE_KEY = 'fco-penalty-role';
const savedRole = (): PenaltyRole => { try { return localStorage.getItem(ROLE_KEY) === 'keeper' ? 'keeper' : 'shooter'; } catch { return 'shooter'; } };
// Cầu thủ sút: chỉ khác ngoại hình và chân sút (không đổi tỷ lệ), nhớ lựa chọn trên máy này.
type Shooter = 'messi' | 'ronaldo';
const SHOOTERS: { id: Shooter; name: string; foot: string }[] = [{ id: 'messi', name: 'Messi', foot: 'Chân trái' }, { id: 'ronaldo', name: 'Ronaldo', foot: 'Chân phải' }];
const SHOOTER_KEY = 'fco-penalty-shooter';
const savedShooter = (): Shooter => { try { return localStorage.getItem(SHOOTER_KEY) === 'ronaldo' ? 'ronaldo' : 'messi'; } catch { return 'messi'; } };

function SharedDefs() {
  return <svg className="pk-defs" width="0" height="0" aria-hidden="true">
    <defs>
      <linearGradient id="pk-gk-shirt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2a2f3a"/><stop offset=".55" stopColor="#171a21"/><stop offset="1" stopColor="#0c0e12"/></linearGradient>
      <linearGradient id="pk-gk-skin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d9a986"/><stop offset="1" stopColor="#a87556"/></linearGradient>
      <radialGradient id="pk-gk-glove" cx=".35" cy=".35" r=".7"><stop offset="0" stopColor="#ffffff"/><stop offset=".55" stopColor="#f3d27a"/><stop offset="1" stopColor="#b8862b"/></radialGradient>
    </defs>
  </svg>;
}

// Thủ môn đứng chờ: khuỵu gối, dang tay; áo than viền vàng, găng trắng vàng.
function KeeperReady() {
  return <svg viewBox="0 0 64 84" aria-hidden="true">
    <ellipse cx="32" cy="81" rx="19" ry="2.6" fill="rgba(0,0,0,.4)"/>
    {/* Chân khuỵu gối */}
    <path d="M23 52 L17 64 L20 79 L26 79 L24 66 L29 56 Z" fill="url(#pk-gk-skin)"/>
    <path d="M41 52 L47 64 L44 79 L38 79 L40 66 L35 56 Z" fill="url(#pk-gk-skin)"/>
    <path d="M17.5 66 L24.5 66 L26 78 L19.6 78 Z" fill="#111318"/><path d="M46.5 66 L39.5 66 L38 78 L44.4 78 Z" fill="#111318"/>
    <rect x="18" y="67.5" width="7" height="1.6" fill="#d9ba76"/><rect x="39" y="67.5" width="7" height="1.6" fill="#d9ba76"/>
    <path d="M17 77 Q22 75.5 27.5 77.5 L27.5 80.5 L16.5 80.5 Z" fill="#f4f1e8"/><path d="M47 77 Q42 75.5 36.5 77.5 L36.5 80.5 L47.5 80.5 Z" fill="#f4f1e8"/>
    {/* Quần + áo */}
    <path d="M20 46 L44 46 L46 58 L35 60 L32 55 L29 60 L18 58 Z" fill="#0f1116"/>
    <path d="M44.6 47 L46 58" stroke="#d9ba76" strokeWidth="1.2"/><path d="M19.4 47 L18 58" stroke="#d9ba76" strokeWidth="1.2"/>
    <path d="M17 22 Q32 16 47 22 L46 48 Q32 51 18 48 Z" fill="url(#pk-gk-shirt)"/>
    <path d="M18.4 21.6 Q32 16.6 45.6 21.6" fill="none" stroke="rgba(255,248,225,.45)" strokeWidth=".8" strokeLinecap="round"/>
    <path d="M22 30 L32 35 L42 30" fill="none" stroke="#d9ba76" strokeWidth="1.6"/><path d="M22 34.5 L32 39.5 L42 34.5" fill="none" stroke="#d9ba76" strokeWidth=".9" opacity=".7"/>
    <path d="M27 20.5 Q32 24 37 20.5" fill="none" stroke="#d9ba76" strokeWidth="1.3"/>
    {/* Tay dang + găng */}
    <path d="M18 23 L8 30 L4 22 L8 19 L10 24 L17 20 Z" fill="url(#pk-gk-shirt)"/><path d="M46 23 L56 30 L60 22 L56 19 L54 24 L47 20 Z" fill="url(#pk-gk-shirt)"/>
    <ellipse cx="5" cy="19" rx="4.2" ry="5" fill="url(#pk-gk-glove)"/><ellipse cx="59" cy="19" rx="4.2" ry="5" fill="url(#pk-gk-glove)"/>
    {/* Đầu */}
    <rect x="29" y="16" width="6" height="5" fill="url(#pk-gk-skin)"/>
    <ellipse cx="32" cy="11" rx="6.6" ry="7.4" fill="url(#pk-gk-skin)"/>
    <path d="M25.4 10 Q25.6 2.6 32 2.4 Q38.6 2.6 38.6 10 Q36 6.8 32 6.6 Q28 6.8 25.4 10 Z" fill="#231a14"/>
    <circle cx="29.6" cy="11.4" r=".75" fill="#1a1410"/><circle cx="34.4" cy="11.4" r=".75" fill="#1a1410"/>
  </svg>;
}

// Thủ môn bay người (sang phải; sang trái thì lật ngang).
function KeeperDive() {
  return <svg viewBox="0 0 110 56" aria-hidden="true">
    <ellipse cx="55" cy="54" rx="34" ry="2.2" fill="rgba(0,0,0,.28)"/>
    <path d="M8 31 L20 27 L22 33 L10 37 Z" fill="#d6a483"/><path d="M6 34 L18 31 L19 36 L7 39 Z" fill="#111318"/>
    <path d="M18 24 L36 22 L37 34 L20 36 Z" fill="#0f1116"/>
    <path d="M34 18 Q55 13 74 18 L74 34 Q55 38 35 34 Z" fill="url(#pk-gk-shirt)"/>
    <path d="M44 20 L50 28 L44 35" fill="none" stroke="#d9ba76" strokeWidth="1.6"/>
    <path d="M72 18 L92 9 L95 14 L75 26 Z" fill="url(#pk-gk-shirt)"/><path d="M73 30 L95 25 L96 30 L75 35 Z" fill="url(#pk-gk-shirt)"/>
    <ellipse cx="97.5" cy="10.5" rx="5" ry="4.2" fill="url(#pk-gk-glove)"/><ellipse cx="99" cy="27.5" rx="5" ry="4.2" fill="url(#pk-gk-glove)"/>
    <rect x="73.5" y="20.5" width="5" height="6" fill="#c99a76"/>
    <ellipse cx="82" cy="22" rx="6.4" ry="6.8" fill="#d6a483"/><path d="M76 20 Q78 14.5 85 15.6 Q88.5 17 88.4 21 Q84.5 18.4 76 20 Z" fill="#231a14"/>
  </svg>;
}

// Cầu thủ sút nhìn từ phía sau, vẽ theo nét nhận ra Messi (người dùng yêu cầu 2026-11-11): áo sọc xanh da trời – trắng số 10 tên MESSI,
// quần đen, tất trắng viền xanh, giày cam, tóc nâu dài vừa, dáng thấp chắc; sút chân trái nên đứng bên phải bóng (CSS .pk-striker).
// Tay (.pk-arm), tay chống hông (.pk-arms-akimbo), đầu (.pk-head), chân (.pk-stand-leg / .pk-kick-leg) tách nhóm để CSS diễn hoạt.
// Hình cách điệu tự vẽ, không dùng logo đội tuyển hay nhà tài trợ.
function Striker() {
  const leg = (x: number) => <>
    <path d={`M${x + 2.2} 74 C${x + 1.4} 79 ${x + 1} 83.6 ${x + 1.4} 87.6 C${x + .2} 91 ${x - .4} 94.2 ${x + .4} 97.4 L${x + 7.4} 97.4 C${x + 8.4} 93.6 ${x + 8.8} 90 ${x + 8.4} 86.8 C${x + 9.2} 82.6 ${x + 9.6} 78.6 ${x + 9.2} 74 Z`} fill="url(#pk-st-leg)"/>
    <path d={`M${x + 2} 88.4 C${x + 3.4} 89.6 ${x + 6.4} 89.6 ${x + 7.8} 88.2`} fill="none" stroke="rgba(90,50,30,.35)" strokeWidth=".55" strokeLinecap="round"/>
    <path d={`M${x + 1.2} 91.4 C${x + .8} 93.4 ${x + 1} 95 ${x + 1.6} 96.4`} fill="none" stroke="rgba(255,235,215,.35)" strokeWidth=".7" strokeLinecap="round"/>
    <path d={`M${x + .2} 96.2 C${x} 100.6 ${x + .2} 104.6 ${x + .4} 108.6 L${x + 7.6} 108.6 C${x + 7.8} 104.6 ${x + 7.8} 100.6 ${x + 7.6} 96.2 Z`} fill="url(#pk-st-sock)"/>
    <rect x={x + .1} y="97.6" width="7.6" height="1.5" fill="#79b4e3"/><rect x={x + .1} y="99.9" width="7.6" height=".8" fill="#79b4e3"/>
    <path d={`M${x + 1} 104.4 C${x + 3} 105.4 ${x + 5.4} 105.2 ${x + 7.2} 104.2 M${x + 1} 106.6 C${x + 3.2} 107.4 ${x + 5.2} 107.2 ${x + 7.2} 106.4`} fill="none" stroke="rgba(120,130,150,.45)" strokeWidth=".45"/>
    <path d={`M${x - 1} 108.4 C${x + 1} 106.6 ${x + 5} 106.4 ${x + 8.6} 107.6 C${x + 9.4} 109 ${x + 9.6} 110.8 ${x + 9.2} 112.4 L${x - 1.4} 112.6 C${x - 1.8} 111 ${x - 1.6} 109.6 ${x - 1} 108.4 Z`} fill="url(#pk-st-boot)"/>
    <path d={`M${x - 1.6} 112 L${x + 9.4} 111.8 L${x + 9.2} 113.2 L${x - 1.4} 113.4 Z`} fill="#20232a"/>
    <path d={`M${x + .4} 108.6 C${x + 2.6} 107.8 ${x + 5.6} 107.8 ${x + 7.6} 108.6`} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth=".6"/>
  </>;
  const arm = (side: 1 | -1) => {
    const s = (x: number) => 32 + side * (x - 32);
    return <>
      <path d={`M${s(14.6)} 28 C${s(11.6)} 32 ${s(9.2)} 37.4 ${s(7.6)} 42.2 L${s(12.8)} 45.2 C${s(14.4)} 41.4 ${s(16.4)} 37.6 ${s(18.4)} 34.6 Z`} fill="url(#pk-st-stripes)"/>
      <path d={`M${s(14.6)} 28 C${s(11.6)} 32 ${s(9.2)} 37.4 ${s(7.6)} 42.2 L${s(12.8)} 45.2 C${s(14.4)} 41.4 ${s(16.4)} 37.6 ${s(18.4)} 34.6 Z`} fill="url(#pk-st-sleeve-shade)"/>
      <path d={`M${s(7.6)} 42.2 L${s(12.8)} 45.2`} stroke="#79b4e3" strokeWidth="1.4" strokeLinecap="round"/>
      <path d={`M${s(8.2)} 43 C${s(7.2)} 46.4 ${s(6)} 50.2 ${s(5.6)} 53.6 C${s(5.4)} 55 ${s(5.6)} 56 ${s(5.8)} 56.8 L${s(9.8)} 57.4 C${s(10.2)} 54.6 ${s(11)} 50.6 ${s(12.2)} 45.2 Z`} fill="url(#pk-st-skin)"/>
      <path d={`M${s(7.4)} 49.2 C${s(8.4)} 49.8 ${s(9.6)} 49.8 ${s(10.6)} 49.2`} fill="none" stroke="rgba(110,65,40,.35)" strokeWidth=".5"/>
      <path d={`M${s(5.4)} 56.4 C${s(4.8)} 58 ${s(5.2)} 59.8 ${s(6.8)} 60.2 C${s(8.6)} 60.4 ${s(10)} 59.4 ${s(10)} 57.6 C${s(9.8)} 56.8 ${s(8.4)} 56.4 ${s(5.4)} 56.4 Z`} fill="#dcab89"/>
      <path d={`M${s(9.6)} 57.2 C${s(10.6)} 57.6 ${s(11)} 58.6 ${s(10.6)} 59.4`} fill="none" stroke="#c8936f" strokeWidth=".9" strokeLinecap="round"/>
    </>;
  };
  // Nắm tay chỉ trời (chỉ hiện khi ăn mừng): ba ngón gập thành đốt, ngón cái ôm vào, ngón TRỎ duỗi ra từ phía ngón cái
  // (phía trong, sát về phía đầu khi giơ tay) chứ không mọc giữa nắm tay, để không bị nhìn thành ngón giữa.
  const point = (side: 1 | -1) => {
    const s = (x: number) => 32 + side * (x - 32);
    return <g className="pk-finger">
      <path d={`M${s(5.4)} 56.6 C${s(4.8)} 58.4 ${s(5.2)} 60.4 ${s(6.8)} 61.2 C${s(8.4)} 61.8 ${s(10)} 61.2 ${s(10.6)} 59.6 C${s(10.9)} 58.2 ${s(10)} 56.8 ${s(8.4)} 56.4 C${s(7.2)} 56.2 ${s(6)} 56.2 ${s(5.4)} 56.6 Z`} fill="#d7a582" stroke="#b17b59" strokeWidth=".35"/>
      <path d={`M${s(5.6)} 60 C${s(6)} 60.8 ${s(6.6)} 61.1 ${s(7.2)} 61 M${s(7.2)} 61 C${s(7.6)} 61.5 ${s(8.2)} 61.6 ${s(8.8)} 61.3`} fill="none" stroke="#a8714f" strokeWidth=".45" strokeLinecap="round"/>
      <path d={`M${s(10.6)} 57.4 C${s(9.6)} 57.9 ${s(9.1)} 58.8 ${s(9.2)} 59.9`} fill="none" stroke="#a8714f" strokeWidth=".55" strokeLinecap="round"/>
      <path d={`M${s(9.6)} 60.6 C${s(9.4)} 62.6 ${s(9.1)} 64.6 ${s(8.7)} 66.4`} fill="none" stroke="#a8714f" strokeWidth="2.1" strokeLinecap="round"/>
      <path d={`M${s(9.6)} 60.6 C${s(9.4)} 62.6 ${s(9.1)} 64.6 ${s(8.7)} 66.4`} fill="none" stroke="#e2b391" strokeWidth="1.45" strokeLinecap="round"/>
      <path d={`M${s(9.3)} 63.4 C${s(9.6)} 63.5 ${s(9.8)} 63.4 ${s(9.9)} 63.2`} fill="none" stroke="#b17b59" strokeWidth=".3"/>
    </g>;
  };  return <svg viewBox="0 0 64 118" aria-hidden="true">
    <defs>
      <pattern id="pk-st-stripes" width="9" height="10" patternUnits="userSpaceOnUse" x="1.5"><rect width="9" height="10" fill="#f7f9fc"/><rect x="0" width="4.6" height="10" fill="#79b4e3"/></pattern>
      <linearGradient id="pk-st-fold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="rgba(10,20,35,.42)"/><stop offset=".2" stopColor="rgba(10,20,35,0)"/><stop offset=".8" stopColor="rgba(10,20,35,0)"/><stop offset="1" stopColor="rgba(10,20,35,.42)"/></linearGradient>
      <linearGradient id="pk-st-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgba(255,255,255,.22)"/><stop offset=".35" stopColor="rgba(255,255,255,0)"/><stop offset=".8" stopColor="rgba(8,14,26,.12)"/><stop offset="1" stopColor="rgba(8,14,26,.32)"/></linearGradient>
      <linearGradient id="pk-st-sleeve-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgba(255,255,255,.15)"/><stop offset="1" stopColor="rgba(8,14,26,.28)"/></linearGradient>
      <linearGradient id="pk-st-skin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#b98462"/><stop offset=".5" stopColor="#e6b897"/><stop offset="1" stopColor="#b17b59"/></linearGradient>
      <linearGradient id="pk-st-leg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ad7856"/><stop offset=".45" stopColor="#e4b592"/><stop offset="1" stopColor="#a87254"/></linearGradient>
      <linearGradient id="pk-st-sock" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#c9d1dc"/><stop offset=".45" stopColor="#ffffff"/><stop offset="1" stopColor="#c3cbd6"/></linearGradient>
      <linearGradient id="pk-st-boot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffa05c"/><stop offset=".6" stopColor="#ff6a2c"/><stop offset="1" stopColor="#c8471a"/></linearGradient>
      <linearGradient id="pk-st-shorts" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0b0c10"/><stop offset=".5" stopColor="#23262e"/><stop offset="1" stopColor="#0b0c10"/></linearGradient>
      <linearGradient id="pk-st-hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7a5030"/><stop offset=".6" stopColor="#5a3820"/><stop offset="1" stopColor="#3a2414"/></linearGradient>
      <radialGradient id="pk-st-neck" cx=".5" cy=".2" r=".9"><stop offset="0" stopColor="#e2b391"/><stop offset="1" stopColor="#a87254"/></radialGradient>
    </defs>
    <ellipse cx="32" cy="114.6" rx="20" ry="3.2" fill="rgba(0,0,0,.5)"/>
    <ellipse cx="32" cy="114.4" rx="13" ry="1.6" fill="rgba(0,0,0,.35)"/>
    <g className="pk-stand-leg">{leg(36)}</g>
    <g className="pk-kick-leg">{leg(19.4)}</g>
    {/* Quần đen: nếp, cạp quần, bóng đổ dưới gấu áo */}
    <path d="M17 60.6 C16.4 66 15.6 71 15.2 76.4 C20 77.6 26 78 30.8 77.8 L32 72.8 L33.2 77.8 C38 78 44 77.6 48.8 76.4 C48.4 71 47.6 66 47 60.6 Z" fill="url(#pk-st-shorts)"/>
    <path d="M17.4 61 L46.6 61 L46.8 64.6 L17.2 64.6 Z" fill="rgba(0,0,0,.45)"/>
    <path d="M21 66 C20.4 70 20 73.4 20.4 76.6 M43 66 C43.6 70 44 73.4 43.6 76.6 M30 66.4 C30.6 69 31.2 71 32 72.6" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth=".7"/>
    <path d="M47.6 62 L48.8 76.4" stroke="#79b4e3" strokeWidth=".9" opacity=".8"/><path d="M16.4 62 L15.2 76.4" stroke="#79b4e3" strokeWidth=".9" opacity=".8"/>
    {/* Tay chống hông (chỉ hiện khi thất vọng). */}
    <g className="pk-arms-akimbo">
      {[1, -1].map(side => { const s = (x: number) => 32 + side * (x - 32); return <g key={side}>
        <path d={`M${s(15.4)} 29 C${s(11.6)} 34 ${s(8.4)} 39.6 ${s(6)} 44.6 L${s(10.2)} 47.4 C${s(12.6)} 43 ${s(15.6)} 39 ${s(18.6)} 35.4 Z`} fill="url(#pk-st-stripes)"/>
        <path d={`M${s(6.6)} 44 C${s(9.6)} 49.4 ${s(12.8)} 55.4 ${s(16)} 60.4 L${s(19.6)} 58 C${s(16.6)} 53.6 ${s(13.4)} 49.6 ${s(10.4)} 46.6 Z`} fill="url(#pk-st-skin)"/>
        <ellipse cx={s(17.8)} cy="60" rx="2.7" ry="2.2" fill="#dcab89"/>
      </g>; })}
    </g>
    {/* Áo sọc: thân + đổ bóng hai bên + ánh sáng từ trên + nếp bả vai / sống lưng / gấu áo */}
    <path d="M14.4 28 C20 23.6 26 22 32 22 C38 22 44 23.6 49.6 28 C49 40 48.6 52 48 63.6 C42 65.4 22 65.4 16 63.6 C15.4 52 15 40 14.4 28 Z" fill="url(#pk-st-stripes)"/>
    <path d="M14.4 28 C20 23.6 26 22 32 22 C38 22 44 23.6 49.6 28 C49 40 48.6 52 48 63.6 C42 65.4 22 65.4 16 63.6 C15.4 52 15 40 14.4 28 Z" fill="url(#pk-st-fold)"/>
    <path d="M14.4 28 C20 23.6 26 22 32 22 C38 22 44 23.6 49.6 28 C49 40 48.6 52 48 63.6 C42 65.4 22 65.4 16 63.6 C15.4 52 15 40 14.4 28 Z" fill="url(#pk-st-light)"/>
    <path d="M20 33 C22.6 36.4 23.4 40 22.6 43.6 M44 33 C41.4 36.4 40.6 40 41.4 43.6" fill="none" stroke="rgba(10,25,45,.22)" strokeWidth="1.1" strokeLinecap="round"/>
    <path d="M32 27 C31.6 38 31.8 50 32.2 62" fill="none" stroke="rgba(10,25,45,.1)" strokeWidth="1.4"/>
    <path d="M18 58.6 C24 60.4 40 60.4 46 58.6 M17.6 61.8 C24 63.6 40 63.6 46.4 61.8" fill="none" stroke="rgba(10,25,45,.18)" strokeWidth=".7"/>
    <path className="pk-rim" d="M15.8 27.8 Q32 21.8 48.2 27.8" fill="none" stroke="rgba(255,250,230,.6)" strokeWidth=".9" strokeLinecap="round"/>
    {/* Tay thả (xoay quanh vai để giơ lên chỉ trời); ngón trỏ chỉ hiện khi ăn mừng. */}
    <g className="pk-arm pk-arm-l">{arm(1)}{point(1)}</g>
    <g className="pk-arm pk-arm-r">{arm(-1)}{point(-1)}</g>
    <g fill="#141a26" stroke="#f7f9fc" strokeWidth=".35" paintOrder="stroke">
      <text x="32" y="36" textAnchor="middle" fontSize="5" fontWeight="800" letterSpacing=".9">MESSI</text>
      <text x="32" y="56.5" textAnchor="middle" fontSize="18" fontWeight="800">10</text>
    </g>
    <path d="M25.6 24.4 C29 27.2 35 27.2 38.4 24.4" fill="none" stroke="#5f9dd0" strokeWidth="1.6" strokeLinecap="round"/>
    {/* Cổ, tai, tóc từng lọn, chân tóc ở gáy */}
    <g className="pk-head">
      <path d="M28 17.4 C27.8 20.4 27.6 23 27.2 25 C30.4 26.4 33.6 26.4 36.8 25 C36.4 23 36.2 20.4 36 17.4 Z" fill="url(#pk-st-neck)"/>
      <path d="M29.4 19 C29.8 21.6 29.8 23.6 29.2 25.2 M34.6 19 C34.2 21.6 34.2 23.6 34.8 25.2" fill="none" stroke="rgba(120,70,45,.4)" strokeWidth=".6"/>
      <path d="M22.4 11 C21.2 11.4 21 14.6 22.2 16 C23 16.8 24 16.4 24.2 15.4 Z" fill="#c9926e"/><path d="M41.6 11 C42.8 11.4 43 14.6 41.8 16 C41 16.8 40 16.4 39.8 15.4 Z" fill="#c9926e"/>
      <path d="M22.6 12.4 C23 13.4 23 14.6 22.8 15.4 M41.4 12.4 C41 13.4 41 14.6 41.2 15.4" fill="none" stroke="#9c6a4c" strokeWidth=".45"/>
      <path d="M23.4 12 C22.8 5.4 26.4 2.4 32 2.2 C37.6 2.4 41.2 5.4 40.6 12 C40.8 16.6 40 19.6 38.6 21.4 C36.6 23 34.6 23.4 32 23.4 C29.4 23.4 27.4 23 25.4 21.4 C24 19.6 23.2 16.6 23.4 12 Z" fill="url(#pk-st-hair)"/>
      <path d="M26 21.2 C26.6 23.4 27.8 24 28.8 22.8 M30.4 23.2 C31 25 33 25 33.6 23.2 M35.2 22.8 C36.2 24 37.4 23.4 38 21.2" fill="none" stroke="#3a2414" strokeWidth="1.3" strokeLinecap="round"/>
      <path d="M26.4 5.4 C29 4.2 34 4 37.6 5.8 M25 8.6 C29 6.8 35 6.8 39 8.8 M24.2 12 C28.6 10.4 35.4 10.4 39.8 12.2 M24.6 15.6 C28.8 14.4 35.4 14.4 39.4 15.8 M25.6 18.8 C29.4 18 34.6 18 38.4 19" fill="none" stroke="rgba(40,24,12,.45)" strokeWidth=".55" strokeLinecap="round"/>
      <path d="M27.4 6.2 C30 5.2 33.6 5.2 36 6.4 M26.6 10 C29.8 9 34 9 37.4 10.2" fill="none" stroke="rgba(255,215,170,.22)" strokeWidth=".55" strokeLinecap="round"/>
      <path className="pk-rim" d="M24.4 8.6 C26.6 3.6 37.4 3.6 39.6 8.6" fill="none" stroke="rgba(255,240,215,.5)" strokeWidth=".9" strokeLinecap="round"/>
    </g>
  </svg>;
}

// Cầu thủ sút vẽ theo nét nhận ra Ronaldo (người dùng yêu cầu 2026-11-11): áo đỏ đậm viền xanh lá, tên RONALDO số 7 vàng,
// quần xanh lá đậm, tất đỏ, giày trắng bạc; tóc đen cắt ngắn trên đỉnh, hai bên cạo sát; dáng cao vai rộng, đứng dạng chân rộng;
// sút chân phải nên đứng bên trái bóng. Cùng các nhóm diễn hoạt như Messi. Hình cách điệu tự vẽ, không logo.
function StrikerRonaldo() {
  // Chân dạng rộng: lean = độ nghiêng (âm = chân trái ngả ra ngoài).
  const leg = (x: number, lean: number) => {
    const p = (dx: number, y: number) => `${x + dx + lean * (y - 74) / 40} ${y}`;
    return <>
      <path d={`M${p(2.4, 74)} C${p(1.4, 79)} ${p(1, 83.6)} ${p(1.4, 87.6)} C${p(.2, 91)} ${p(-.6, 94.2)} ${p(.4, 97.4)} L${p(7.8, 97.4)} C${p(8.8, 93.6)} ${p(9.4, 90)} ${p(9, 86.8)} C${p(9.8, 82.6)} ${p(10.2, 78.6)} ${p(9.8, 74)} Z`} fill="url(#pk-cr-leg)"/>
      <path d={`M${p(2, 88.4)} C${p(3.6, 89.6)} ${p(6.8, 89.6)} ${p(8.4, 88.2)}`} fill="none" stroke="rgba(80,45,25,.38)" strokeWidth=".55" strokeLinecap="round"/>
      <path d={`M${p(1.2, 91.4)} C${p(.8, 93.4)} ${p(1, 95)} ${p(1.6, 96.4)}`} fill="none" stroke="rgba(255,230,205,.3)" strokeWidth=".7" strokeLinecap="round"/>
      <path d={`M${p(.2, 96.2)} C${p(0, 100.6)} ${p(.2, 104.6)} ${p(.4, 108.6)} L${p(8, 108.6)} C${p(8.2, 104.6)} ${p(8.2, 100.6)} ${p(8, 96.2)} Z`} fill="url(#pk-cr-sock)"/>
      <path d={`M${p(.1, 97.6)} L${p(8.1, 97.6)} L${p(8.1, 99.4)} L${p(.1, 99.4)} Z`} fill="#0f7a3a"/>
      <path d={`M${p(1, 104.4)} C${p(3, 105.4)} ${p(5.6, 105.2)} ${p(7.6, 104.2)} M${p(1, 106.6)} C${p(3.2, 107.4)} ${p(5.4, 107.2)} ${p(7.6, 106.4)}`} fill="none" stroke="rgba(60,0,10,.4)" strokeWidth=".45"/>
      <path d={`M${p(-1, 108.4)} C${p(1, 106.6)} ${p(5.2, 106.4)} ${p(9, 107.6)} C${p(9.8, 109)} ${p(10, 110.8)} ${p(9.6, 112.4)} L${p(-1.4, 112.6)} C${p(-1.8, 111)} ${p(-1.6, 109.6)} ${p(-1, 108.4)} Z`} fill="url(#pk-cr-boot)"/>
      <path d={`M${p(-1.6, 112)} L${p(9.8, 111.8)} L${p(9.6, 113.2)} L${p(-1.4, 113.4)} Z`} fill="#30343c"/>
      <path d={`M${p(.4, 108.6)} C${p(2.6, 107.8)} ${p(5.8, 107.8)} ${p(8, 108.6)}`} fill="none" stroke="rgba(255,255,255,.75)" strokeWidth=".6"/>
    </>;
  };
  const arm = (side: 1 | -1) => {
    const s = (x: number) => 32 + side * (x - 32);
    return <>
      <path d={`M${s(11.6)} 27.4 C${s(8.4)} 31.6 ${s(5.6)} 37 ${s(3.6)} 42.6 L${s(9.2)} 46 C${s(11)} 41.8 ${s(13.4)} 37.6 ${s(16)} 34 Z`} fill="url(#pk-cr-shirt)"/>
      <path d={`M${s(11.6)} 27.4 C${s(8.4)} 31.6 ${s(5.6)} 37 ${s(3.6)} 42.6 L${s(9.2)} 46 C${s(11)} 41.8 ${s(13.4)} 37.6 ${s(16)} 34 Z`} fill="url(#pk-cr-sleeve-shade)"/>
      <path d={`M${s(3.6)} 42.6 L${s(9.2)} 46`} stroke="#0f7a3a" strokeWidth="1.6" strokeLinecap="round"/>
      <path d={`M${s(4.2)} 43.4 C${s(3)} 47 ${s(2)} 50.8 ${s(1.6)} 54.2 C${s(1.4)} 55.6 ${s(1.6)} 56.8 ${s(1.8)} 57.6 L${s(6.6)} 58.6 C${s(7.2)} 55.6 ${s(8.2)} 51 ${s(9.6)} 45.8 Z`} fill="url(#pk-cr-skin)"/>
      <path d={`M${s(3.4)} 49.6 C${s(4.8)} 50.4 ${s(6.4)} 50.4 ${s(7.8)} 49.6`} fill="none" stroke="rgba(100,55,30,.4)" strokeWidth=".55"/>
      <path d={`M${s(3.6)} 45.4 C${s(3.2)} 47.4 ${s(2.8)} 49 ${s(2.6)} 50.6`} fill="none" stroke="rgba(255,225,195,.3)" strokeWidth=".7" strokeLinecap="round"/>
      <path d={`M${s(1.4)} 57.2 C${s(.8)} 59 ${s(1.4)} 61 ${s(3.2)} 61.4 C${s(5.2)} 61.6 ${s(6.8)} 60.4 ${s(6.8)} 58.4 C${s(6.6)} 57.6 ${s(5)} 57.2 ${s(1.4)} 57.2 Z`} fill="#c98e66"/>
      <path d={`M${s(6.4)} 58.2 C${s(7.4)} 58.6 ${s(7.8)} 59.8 ${s(7.4)} 60.6`} fill="none" stroke="#b07a55" strokeWidth=".9" strokeLinecap="round"/>
    </>;
  };
  return <svg viewBox="0 0 64 118" aria-hidden="true">
    <defs>
      <linearGradient id="pk-cr-shirt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#5e0713"/><stop offset=".42" stopColor="#c81a32"/><stop offset=".6" stopColor="#b3152b"/><stop offset="1" stopColor="#5e0713"/></linearGradient>
      <linearGradient id="pk-cr-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgba(255,220,220,.2)"/><stop offset=".35" stopColor="rgba(255,255,255,0)"/><stop offset=".8" stopColor="rgba(20,0,5,.15)"/><stop offset="1" stopColor="rgba(20,0,5,.38)"/></linearGradient>
      <linearGradient id="pk-cr-sleeve-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgba(255,230,230,.14)"/><stop offset="1" stopColor="rgba(20,0,5,.32)"/></linearGradient>
      <linearGradient id="pk-cr-skin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#a06a46"/><stop offset=".5" stopColor="#d9a079"/><stop offset="1" stopColor="#99633f"/></linearGradient>
      <linearGradient id="pk-cr-leg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#9a6441"/><stop offset=".45" stopColor="#d79e77"/><stop offset="1" stopColor="#925d3c"/></linearGradient>
      <linearGradient id="pk-cr-sock" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#7c0d1d"/><stop offset=".45" stopColor="#c81a32"/><stop offset="1" stopColor="#7c0d1d"/></linearGradient>
      <linearGradient id="pk-cr-boot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff"/><stop offset=".6" stopColor="#d9dee6"/><stop offset="1" stopColor="#9aa3b2"/></linearGradient>
      <linearGradient id="pk-cr-shorts" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#063d1f"/><stop offset=".5" stopColor="#127540"/><stop offset="1" stopColor="#063d1f"/></linearGradient>
      <linearGradient id="pk-cr-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a1412"/><stop offset=".45" stopColor="#3a2c24"/><stop offset="1" stopColor="rgba(140,105,85,.85)"/></linearGradient>
      <radialGradient id="pk-cr-neck" cx=".5" cy=".2" r=".9"><stop offset="0" stopColor="#d69b73"/><stop offset="1" stopColor="#99633f"/></radialGradient>
    </defs>
    <ellipse cx="32" cy="114.6" rx="24" ry="3.3" fill="rgba(0,0,0,.5)"/>
    <ellipse cx="32" cy="114.4" rx="16" ry="1.7" fill="rgba(0,0,0,.35)"/>
    <g className="pk-stand-leg">{leg(13.4, -4)}</g>
    <g className="pk-kick-leg">{leg(41.2, 4)}</g>
    {/* Quần xanh lá: nếp, cạp, viền đỏ */}
    <path d="M16.2 60.6 C15.4 66.4 14.4 71.6 13.8 77 C19.4 78.6 26.2 79.2 30.8 79 L32 73.6 L33.2 79 C37.8 79.2 44.6 78.6 50.2 77 C49.6 71.6 48.6 66.4 47.8 60.6 Z" fill="url(#pk-cr-shorts)"/>
    <path d="M16.6 61 L47.4 61 L47.6 64.8 L16.4 64.8 Z" fill="rgba(0,0,0,.45)"/>
    <path d="M20.6 66 C19.8 70.4 19.4 74 19.8 77.6 M43.4 66 C44.2 70.4 44.6 74 44.2 77.6 M30 66.4 C30.6 69.4 31.2 71.6 32 73.4" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth=".7"/>
    <path d="M48.6 62 L50.2 77" stroke="#c81a32" strokeWidth="1.4"/><path d="M15.4 62 L13.8 77" stroke="#c81a32" strokeWidth="1.4"/>
    <g className="pk-arms-akimbo">
      {[1, -1].map(side => { const s = (x: number) => 32 + side * (x - 32); return <g key={side}>
        <path d={`M${s(12.4)} 27.6 C${s(8.4)} 32.6 ${s(5)} 38.2 ${s(2.4)} 43.6 L${s(7)} 46.6 C${s(9.6)} 42 ${s(12.8)} 38 ${s(16)} 34.4 Z`} fill="url(#pk-cr-shirt)"/>
        <path d={`M${s(3)} 43 C${s(6.6)} 48.8 ${s(10.6)} 55 ${s(14.4)} 60.4 L${s(18.2)} 57.8 C${s(14.8)} 53.2 ${s(11)} 49 ${s(7.4)} 45.8 Z`} fill="url(#pk-cr-skin)"/>
        <ellipse cx={s(16.2)} cy="60" rx="2.9" ry="2.4" fill="#c98e66"/>
      </g>; })}
    </g>
    {/* Áo đỏ: thân + ánh sáng + nếp bả vai / sống lưng / gấu áo */}
    <path d="M11.6 27.4 C18 22.8 25 21.2 32 21.2 C39 21.2 46 22.8 52.4 27.4 C51.4 40 50 52 49 63.6 C42.6 65.8 21.4 65.8 15 63.6 C14 52 12.6 40 11.6 27.4 Z" fill="url(#pk-cr-shirt)"/>
    <path d="M11.6 27.4 C18 22.8 25 21.2 32 21.2 C39 21.2 46 22.8 52.4 27.4 C51.4 40 50 52 49 63.6 C42.6 65.8 21.4 65.8 15 63.6 C14 52 12.6 40 11.6 27.4 Z" fill="url(#pk-cr-light)"/>
    <path d="M18.4 32.6 C21.6 36.4 22.6 40.4 21.6 44.4 M45.6 32.6 C42.4 36.4 41.4 40.4 42.4 44.4" fill="none" stroke="rgba(40,0,8,.32)" strokeWidth="1.2" strokeLinecap="round"/>
    <path d="M32 26.6 C31.6 38 31.8 50 32.2 62.4" fill="none" stroke="rgba(40,0,8,.16)" strokeWidth="1.5"/>
    <path d="M17 58.8 C24 60.8 40 60.8 47 58.8 M16.6 62 C24 64 40 64 47.4 62" fill="none" stroke="rgba(40,0,8,.25)" strokeWidth=".7"/>
    <path className="pk-rim" d="M12.8 27.2 Q32 20 51.2 27.2" fill="none" stroke="rgba(255,235,220,.55)" strokeWidth=".9" strokeLinecap="round"/>
    <g className="pk-arm pk-arm-l">{arm(1)}</g>
    <g className="pk-arm pk-arm-r">{arm(-1)}</g>
    <g fill="#f2c94c" stroke="#5a0a14" strokeWidth=".45" paintOrder="stroke">
      <text x="32" y="35.6" textAnchor="middle" fontSize="4.4" fontWeight="800" letterSpacing=".5">RONALDO</text>
      <text x="32" y="57" textAnchor="middle" fontSize="20" fontWeight="800">7</text>
    </g>
    <path d="M25 23.8 C28.8 27 35.2 27 39 23.8" fill="none" stroke="#0f7a3a" strokeWidth="1.8" strokeLinecap="round"/>
    {/* Cổ khoẻ, tai, tóc: đỉnh đen vuốt, hai bên cạo chuyển màu xuống gáy */}
    <g className="pk-head">
      <path d="M27.4 17.2 C27 20.4 26.6 23 26 25 C29.8 26.6 34.2 26.6 38 25 C37.4 23 37 20.4 36.6 17.2 Z" fill="url(#pk-cr-neck)"/>
      <path d="M28.8 18.8 C29.4 21.6 29.2 23.8 28.4 25.4 M35.2 18.8 C34.6 21.6 34.8 23.8 35.6 25.4" fill="none" stroke="rgba(100,55,30,.45)" strokeWidth=".65"/>
      <path d="M22 11.2 C20.8 11.6 20.6 14.8 21.8 16.2 C22.6 17 23.6 16.6 23.8 15.6 Z" fill="#c08661"/><path d="M42 11.2 C43.2 11.6 43.4 14.8 42.2 16.2 C41.4 17 40.4 16.6 40.2 15.6 Z" fill="#c08661"/>
      <path d="M22.2 12.6 C22.6 13.6 22.6 14.8 22.4 15.6 M41.8 12.6 C41.4 13.6 41.4 14.8 41.6 15.6" fill="none" stroke="#8f5c3c" strokeWidth=".45"/>
      <path d="M23.2 12.4 C22.8 4.8 26.6 2.4 32 2.2 C37.4 2.4 41.2 4.8 40.8 12.4 C40.8 17.6 39.8 20.4 37.4 21.8 C35.6 22.8 34 23 32 23 C30 23 28.4 22.8 26.6 21.8 C24.2 20.4 23.2 17.6 23.2 12.4 Z" fill="url(#pk-cr-fade)"/>
      <path d="M24.6 10.4 C24.2 4 27.6 1.6 32 1.4 C36.4 1.6 39.8 4 39.4 10.4 C36.6 8.8 34.4 8.4 32 8.4 C29.6 8.4 27.4 8.8 24.6 10.4 Z" fill="#110d0c"/>
      <path d="M26.4 6.4 C29 4.4 35 4.4 37.6 6.4 M25.4 8.8 C28.6 7 35.4 7 38.6 8.8" fill="none" stroke="rgba(255,255,255,.14)" strokeWidth=".5" strokeLinecap="round"/>
      <path d="M27.6 21.4 C30.4 22.4 33.6 22.4 36.4 21.4" fill="none" stroke="rgba(60,40,30,.5)" strokeWidth=".6"/>
      <path className="pk-rim" d="M25.4 7.6 C27.4 2.6 36.6 2.6 38.6 7.6" fill="none" stroke="rgba(255,245,230,.45)" strokeWidth=".9" strokeLinecap="round"/>
    </g>
  </svg>;
}

// Ronaldo nhìn từ phía trước, tư thế tiếp đất sau cú nhảy xoay người: hai chân dạng rộng từ hai bên hông, ưỡn ngực, hai tay duỗi chéo xuống,
// cằm ngẩng, mắt nheo, miệng mở to hét ăn mừng. Mặt vẽ cách điệu (không vẽ chân dung thật), áo không logo. Chỉ hiện khi ăn mừng.
function StrikerRonaldoFront() {
  const leg = (side: 1 | -1) => {
    const s = (x: number) => 32 + side * (x - 32);
    return <g key={side}>
      {/* Đùi bắt đầu từ hông (21,6 … 30,4), không chụm giữa; đầu gối, bắp chân phồng ra ngoài. */}
      <path d={`M${s(21.4)} 73.6 C${s(20)} 79 ${s(18.8)} 84.4 ${s(18.2)} 89.6 C${s(16.4)} 93.6 ${s(15.2)} 98 ${s(14.8)} 102.6 L${s(20.8)} 104.6 C${s(21.6)} 100.6 ${s(22.8)} 96.2 ${s(24.6)} 91.6 C${s(26.6)} 86.2 ${s(28.8)} 80 ${s(30.6)} 73.6 Z`} fill="url(#pk-cf-leg)"/>
      <path d={`M${s(19)} 89 C${s(20.6)} 90.4 ${s(23.4)} 90.8 ${s(25.2)} 90.2`} fill="none" stroke="rgba(90,50,28,.42)" strokeWidth=".6" strokeLinecap="round"/>
      <path d={`M${s(23.6)} 76.6 C${s(23)} 80.4 ${s(22.2)} 84 ${s(21.4)} 87.2`} fill="none" stroke="rgba(255,225,195,.3)" strokeWidth=".8" strokeLinecap="round"/>
      <path d={`M${s(17.2)} 93 C${s(16.6)} 95.6 ${s(16.2)} 98.2 ${s(16)} 100.6`} fill="none" stroke="rgba(255,225,195,.28)" strokeWidth=".7" strokeLinecap="round"/>
      <path d={`M${s(14.6)} 100.8 L${s(21)} 103 L${s(19.4)} 110.4 L${s(12.8)} 108.2 Z`} fill="url(#pk-cf-sock)"/>
      <path d={`M${s(14.4)} 101.6 L${s(20.8)} 103.8 L${s(20.4)} 105.4 L${s(14)} 103.2 Z`} fill="#0f7a3a"/>
      <path d={`M${s(12.2)} 107.6 C${s(14.4)} 106.8 ${s(18.6)} 108 ${s(20.4)} 110 C${s(20.2)} 111.4 ${s(19.4)} 112.6 ${s(18.2)} 113 L${s(8.8)} 112.8 C${s(8.6)} 111 ${s(10.2)} 108.8 ${s(12.2)} 107.6 Z`} fill="url(#pk-cf-boot)"/>
      <path d={`M${s(8.6)} 112.4 L${s(18.6)} 112.6 L${s(18.4)} 113.6 L${s(8.6)} 113.4 Z`} fill="#30343c"/>
    </g>;
  };
  const arm = (side: 1 | -1) => {
    const s = (x: number) => 32 + side * (x - 32);
    return <g key={side}>
      <path d={`M${s(13.4)} 27.4 C${s(10.4)} 30.4 ${s(8.2)} 33.8 ${s(6.6)} 37.6 L${s(11.8)} 41 C${s(13.4)} 37.8 ${s(15.6)} 35 ${s(18)} 32.6 Z`} fill="url(#pk-cf-shirt)"/>
      <path d={`M${s(6.6)} 37.6 L${s(11.8)} 41`} stroke="#0f7a3a" strokeWidth="1.6" strokeLinecap="round"/>
      <path d={`M${s(7.2)} 38.6 C${s(5.6)} 42.4 ${s(3.8)} 46.4 ${s(2.2)} 50.6 L${s(6.6)} 52.6 C${s(8.2)} 48.6 ${s(9.8)} 44.8 ${s(11.4)} 41.2 Z`} fill="url(#pk-cf-skin)"/>
      <path d={`M${s(1.8)} 50.2 C${s(.2)} 52.4 ${s(.4)} 55.4 ${s(2.6)} 56.2 C${s(4.8)} 56.8 ${s(6.8)} 55.2 ${s(7)} 52.8 Z`} fill="#c98e66"/>
      <path d={`M${s(1.4)} 53 L${s(-.6)} 55.6 M${s(2.4)} 55.6 L${s(1)} 58.4 M${s(4)} 56.2 L${s(3.6)} 59.2 M${s(5.6)} 55.6 L${s(5.8)} 58.4`} stroke="#c98e66" strokeWidth="1.1" strokeLinecap="round"/>
    </g>;
  };
  return <svg viewBox="0 0 64 118" aria-hidden="true">
    <defs>
      <linearGradient id="pk-cf-shirt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6a0816"/><stop offset=".5" stopColor="#d01d36"/><stop offset="1" stopColor="#6a0816"/></linearGradient>
      <linearGradient id="pk-cf-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgba(255,225,225,.24)"/><stop offset=".4" stopColor="rgba(255,255,255,0)"/><stop offset="1" stopColor="rgba(20,0,5,.35)"/></linearGradient>
      <linearGradient id="pk-cf-skin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#a06a46"/><stop offset=".5" stopColor="#dca37b"/><stop offset="1" stopColor="#99633f"/></linearGradient>
      <linearGradient id="pk-cf-leg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#925d3c"/><stop offset=".5" stopColor="#d9a079"/><stop offset="1" stopColor="#925d3c"/></linearGradient>
      <linearGradient id="pk-cf-sock" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#7c0d1d"/><stop offset=".5" stopColor="#c81a32"/><stop offset="1" stopColor="#7c0d1d"/></linearGradient>
      <linearGradient id="pk-cf-boot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff"/><stop offset="1" stopColor="#9aa3b2"/></linearGradient>
      <linearGradient id="pk-cf-shorts" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#063d1f"/><stop offset=".5" stopColor="#14804a"/><stop offset="1" stopColor="#063d1f"/></linearGradient>
      <radialGradient id="pk-cf-face" cx=".5" cy=".42" r=".7"><stop offset="0" stopColor="#e9b38c"/><stop offset=".7" stopColor="#c98e66"/><stop offset="1" stopColor="#9e6a48"/></radialGradient>
      <linearGradient id="pk-cf-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#120e0c"/><stop offset=".55" stopColor="#3a2c24"/><stop offset="1" stopColor="rgba(150,110,85,.0)"/></linearGradient>
    </defs>
    <ellipse cx="32" cy="114.4" rx="28" ry="3.4" fill="rgba(0,0,0,.5)"/>
    {leg(1)}{leg(-1)}
    {/* Quần xanh lá phủ hết đầu đùi */}
    <path d="M15.4 60.6 C14.8 65.6 14.2 70.8 13.8 76.2 C19.6 78.2 26.2 78.6 31 78.2 L32 74 L33 78.2 C37.8 78.6 44.4 78.2 50.2 76.2 C49.8 70.8 49.2 65.6 48.6 60.6 Z" fill="url(#pk-cf-shorts)"/>
    <path d="M49 62 L50.2 76.2 M15 62 L13.8 76.2" stroke="#c81a32" strokeWidth="1.4"/>
    <path d="M22 66 C21.4 70 21 73.6 21.2 77 M42 66 C42.6 70 43 73.6 42.8 77" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth=".7"/>
    <text x="43" y="73.6" textAnchor="middle" fontSize="4.4" fontWeight="800" fill="#f2c94c">7</text>
    {arm(1)}{arm(-1)}
    {/* Áo đỏ, ưỡn ngực */}
    <path d="M12.6 27.2 C18.6 23.6 25 22 32 22 C39 22 45.4 23.6 51.4 27.2 C50.6 39.6 49.6 51.6 48.8 63.2 C42.4 65.4 21.6 65.4 15.2 63.2 C14.4 51.6 13.4 39.6 12.6 27.2 Z" fill="url(#pk-cf-shirt)"/>
    <path d="M12.6 27.2 C18.6 23.6 25 22 32 22 C39 22 45.4 23.6 51.4 27.2 C50.6 39.6 49.6 51.6 48.8 63.2 C42.4 65.4 21.6 65.4 15.2 63.2 C14.4 51.6 13.4 39.6 12.6 27.2 Z" fill="url(#pk-cf-light)"/>
    <path d="M19.6 33.4 C23.8 37.4 28.6 38.6 32 38.4 C35.4 38.6 40.2 37.4 44.4 33.4" fill="none" stroke="rgba(255,210,210,.24)" strokeWidth="1.2"/>
    <path d="M22 44 C26 46 38 46 42 44 M18.6 58.6 C25 60.6 39 60.6 45.4 58.6" fill="none" stroke="rgba(40,0,8,.25)" strokeWidth=".8"/>
    <text x="23" y="34" textAnchor="middle" fontSize="5" fontWeight="800" fill="#f2c94c" stroke="#5a0a14" strokeWidth=".35" paintOrder="stroke">7</text>
    <path d="M25.2 23.4 L32 30.6 L38.8 23.4" fill="none" stroke="#0f7a3a" strokeWidth="2" strokeLinejoin="round"/>
    <path d="M26.6 23 L32 28.6 L37.4 23 C35.6 22.4 33.8 22.2 32 22.2 C30.2 22.2 28.4 22.4 26.6 23 Z" fill="url(#pk-cf-skin)"/>
    {/* Cổ khoẻ */}
    <path d="M26.8 16.6 C26.6 19.6 26.2 22.2 25.6 24 C29.6 25.8 34.4 25.8 38.4 24 C37.8 22.2 37.4 19.6 37.2 16.6 Z" fill="url(#pk-cf-skin)"/>
    <path d="M28.4 18 C29.4 20.4 30.2 22.4 30.6 24.6 M35.6 18 C34.6 20.4 33.8 22.4 33.4 24.6" fill="none" stroke="rgba(100,55,30,.45)" strokeWidth=".6"/>
    {/* Tai, mặt quai hàm vuông, cằm ngẩng */}
    <path d="M22 9.6 C20.6 10 20.4 13.6 21.8 15 C22.6 15.8 23.6 15.4 23.8 14.2 Z" fill="#c08661"/><path d="M42 9.6 C43.4 10 43.6 13.6 42.2 15 C41.4 15.8 40.4 15.4 40.2 14.2 Z" fill="#c08661"/>
    <path d="M23.2 10.4 C23 5 26.8 2.6 32 2.4 C37.2 2.6 41 5 40.8 10.4 C40.8 14.6 40 17.4 38 19.6 C36.4 21.2 34.4 21.8 32 21.8 C29.6 21.8 27.6 21.2 26 19.6 C24 17.4 23.2 14.6 23.2 10.4 Z" fill="url(#pk-cf-face)"/>
    <path d="M24.4 15.6 C25.4 18.4 27.4 20.6 30 21.4 M39.6 15.6 C38.6 18.4 36.6 20.6 34 21.4" fill="none" stroke="rgba(120,70,45,.45)" strokeWidth=".55"/>
    {/* Tóc: hai bên cạo sát chuyển màu, đỉnh đen vuốt dựng ra trước */}
    <path d="M23.2 10.2 C22.8 5.2 26 2.4 32 2.2 C38 2.4 41.2 5.2 40.8 10.2 C40 8.4 39.2 7.4 38.4 7 C37 6.4 27 6.4 25.6 7 C24.8 7.4 24 8.4 23.2 10.2 Z" fill="url(#pk-cf-fade)"/>
    <path d="M25.2 6.8 C24.8 3.2 27.6 .2 32.6 -.4 C36.4 -.6 39.6 1 39.2 5 C38.8 6.4 37.8 6.8 36.4 6.6 C33 5.8 29.6 6 26.6 7 C26 7.2 25.4 7.2 25.2 6.8 Z" fill="#0e0b0a"/>
    <path d="M27.6 2.8 C30 .8 34.2 .4 37 1.6 M27 5 C30 3.4 34.4 3.2 37.6 4.2" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth=".5" strokeLinecap="round"/>
    {/* Lông mày đậm chau lại, mắt nheo mạnh */}
    <path d="M25.6 9 L30.4 10.2 M38.4 9 L33.6 10.2" stroke="#1a120e" strokeWidth="1.2" strokeLinecap="round"/>
    <path d="M26.2 11.6 C27.4 10.9 29 11 30 11.8 C29 12.4 27.4 12.4 26.2 11.6 Z M37.8 11.6 C36.6 10.9 35 11 34 11.8 C35 12.4 36.6 12.4 37.8 11.6 Z" fill="#1d1410"/>
    <path d="M30.8 10.6 C31.2 11.8 31 13.4 30.6 14.6 C31.4 15.2 32.6 15.2 33.4 14.6" fill="none" stroke="rgba(110,65,40,.6)" strokeWidth=".55" strokeLinecap="round"/>
    <path d="M27.4 13.4 C28.6 14.6 29.4 15.8 29.6 17 M36.6 13.4 C35.4 14.6 34.6 15.8 34.4 17" fill="none" stroke="rgba(120,70,45,.35)" strokeWidth=".5"/>
    {/* Miệng mở to hét: hàm răng trên, lưỡi */}
    <path d="M28.6 15.8 C29.6 15.2 34.4 15.2 35.4 15.8 C35.6 18.6 34.2 20.4 32 20.6 C29.8 20.4 28.4 18.6 28.6 15.8 Z" fill="#3b0d0e"/>
    <path d="M29 16 C30.4 15.6 33.6 15.6 35 16 L34.8 17 C33.2 16.7 30.8 16.7 29.2 17 Z" fill="#f6efe7"/>
    <ellipse cx="32" cy="19.4" rx="1.9" ry="1" fill="#b4434a"/>
    <path className="pk-rim" d="M24.2 6.4 C26.6 1.6 37.4 1.6 39.8 6.4" fill="none" stroke="rgba(255,245,230,.4)" strokeWidth=".9" strokeLinecap="round"/>
  </svg>;
}

// Bóng 3D: khối cầu đổ bóng, hoạ tiết ngũ giác lặp lại cuộn ngang bên trong (khi bay lớp .pk-ball-panels trượt → trông như bóng xoáy),
// điểm sáng phản chiếu đứng yên phía trên.
function Ball() {
  return <svg viewBox="0 0 40 40" aria-hidden="true">
    <defs>
      <radialGradient id="pk-ball-shade" cx=".36" cy=".3" r=".78"><stop offset="0" stopColor="#ffffff"/><stop offset=".55" stopColor="#eef0f4"/><stop offset=".85" stopColor="#b9c0cc"/><stop offset="1" stopColor="#7e8796"/></radialGradient>
      <radialGradient id="pk-ball-depth" cx=".5" cy=".5" r=".5"><stop offset=".55" stopColor="rgba(0,0,0,0)"/><stop offset="1" stopColor="rgba(10,14,22,.45)"/></radialGradient>
      <pattern id="pk-ball-pattern" width="20" height="20" patternUnits="userSpaceOnUse">
        <polygon points="10,4.4 15.3,8.3 13.3,14.5 6.7,14.5 4.7,8.3" fill="#1b1e24"/>
        <path d="M10 4.4 L10 0 M15.3 8.3 L20 6.6 M13.3 14.5 L16 20 M6.7 14.5 L4 20 M4.7 8.3 L0 6.6" stroke="#3a404b" strokeWidth=".9"/>
        <polygon points="0,16 2.2,17.6 1.4,20 -1.4,20 -2.2,17.6" fill="#1b1e24"/><polygon points="20,16 22.2,17.6 21.4,20 18.6,20 17.8,17.6" fill="#1b1e24"/>
      </pattern>
      <clipPath id="pk-ball-clip"><circle cx="20" cy="20" r="17.6"/></clipPath>
    </defs>
    <circle cx="20" cy="20" r="18" fill="url(#pk-ball-shade)"/>
    <g clipPath="url(#pk-ball-clip)"><rect className="pk-ball-panels" x="-20" y="-1" width="80" height="42" fill="url(#pk-ball-pattern)" opacity=".92"/></g>
    <circle cx="20" cy="20" r="18" fill="url(#pk-ball-depth)"/>
    <circle cx="20" cy="20" r="17.6" fill="none" stroke="#2a2f38" strokeWidth=".8"/>
    <ellipse cx="13.4" cy="10.6" rx="5.4" ry="3.4" fill="rgba(255,255,255,.8)" transform="rotate(-30 13.4 10.6)"/>
    <ellipse cx="11.6" cy="9.6" rx="1.8" ry="1.1" fill="#fff" transform="rotate(-30 11.6 9.6)"/>
  </svg>;
}

// Không khí sân: đèn flash máy ảnh nháy trên khán đài, hạt bụi bay trong hai chùm đèn pha (vị trí cố định để không nhảy khi vẽ lại).
const FLASHES = Array.from({ length: 22 }, (_, i) => ({ left: (i * 37.3 + 11) % 100, top: 5 + ((i * 53.7) % 27), delay: (i * .73) % 5.2, size: 2 + (i % 3) }));
const MOTES = Array.from({ length: 16 }, (_, i) => ({ left: i % 2 ? 80 + (i * 7.1) % 12 : 8 + (i * 6.3) % 12, top: 8 + (i * 11.7) % 44, delay: (i * .9) % 7, dur: 6 + (i % 4) * 1.5, drift: (i % 2 ? -1 : 1) * (6 + (i % 3) * 4) }));
function Atmosphere() {
  return <div className="pk-atmos" aria-hidden="true">
    <div className="pk-haze"/>
    {FLASHES.map((f, i) => <i key={`f${i}`} className="pk-flashbulb" style={{ left: `${f.left}%`, top: `${f.top}%`, width: f.size, height: f.size, animationDelay: `${f.delay}s` }}/>)}
    {MOTES.map((m, i) => <i key={`m${i}`} className="pk-mote" style={{ left: `${m.left}%`, top: `${m.top}%`, animationDelay: `${m.delay}s`, animationDuration: `${m.dur}s`, ['--drift' as string]: `${m.drift}px` }}/>)}
  </div>;
}

// Sân vận động: mái, khán đài 3 tầng, đèn pha, bảng LED, cỏ có vân, khung thành có chiều sâu (viewBox 160 × 100 = sân khấu 16:10).
function Pitch() {
  const tiers = [[3.5, 10.5, 'pk-crowd-a', .55], [11, 21, 'pk-crowd-b', .78], [21.5, 33.5, 'pk-crowd-c', 1]] as const;
  return <svg className="pk-pitch" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="pk-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#03060d"/><stop offset="1" stopColor="#0d1526"/></linearGradient>
      <radialGradient id="pk-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="rgba(255,248,226,.85)"/><stop offset=".25" stopColor="rgba(255,240,200,.35)"/><stop offset="1" stopColor="rgba(255,240,200,0)"/></radialGradient>
      <linearGradient id="pk-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgba(255,246,214,.22)"/><stop offset="1" stopColor="rgba(255,246,214,0)"/></linearGradient>
      {[['a', ['#3b4560', '#5a3f52', '#2f4a5a', '#6b6f80']], ['b', ['#44506e', '#7a4a4a', '#3d6474', '#8a8fa0', '#6a5a2c']], ['c', ['#5a6687', '#9a5550', '#4e8296', '#b9bdc8', '#a8873c', '#3e6a4a']]].map(([id, colors]) =>
        <pattern key={id as string} id={`pk-crowd-${id}`} width="5.2" height="2.6" patternUnits="userSpaceOnUse">
          {(colors as string[]).map((c, i) => <circle key={i} cx={(i * 1.13 + (i % 2) * .4) % 5.2 + .3} cy={i % 2 ? 1.75 : .7} r={.52 + (i % 3) * .08} fill={c}/>)}
          <rect x="0" y="2.25" width="5.2" height=".35" fill="rgba(0,0,0,.35)"/>
        </pattern>)}
      <linearGradient id="pk-crowd-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgba(3,6,13,.75)"/><stop offset="1" stopColor="rgba(3,6,13,.05)"/></linearGradient>
      <linearGradient id="pk-led" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1a1408"/><stop offset=".5" stopColor="#2c220c"/><stop offset="1" stopColor="#120e05"/></linearGradient>
      <linearGradient id="pk-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#164a29"/><stop offset=".45" stopColor="#226b38"/><stop offset="1" stopColor="#2d8746"/></linearGradient>
      <filter id="pk-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.4 .9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .05  0 0 0 0 .2  0 0 0 0 .07  0 0 0 .9 -.25"/></filter>
      <pattern id="pk-net" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0 H2 M0 0 V2" stroke="rgba(236,241,250,.62)" strokeWidth=".16"/></pattern>
      <pattern id="pk-net-far" width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0 H1.6 M0 0 V1.6" stroke="rgba(220,228,240,.4)" strokeWidth=".12"/></pattern>
      <linearGradient id="pk-goal-in" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgba(2,5,10,.55)"/><stop offset="1" stopColor="rgba(2,5,10,.25)"/></linearGradient>
      <linearGradient id="pk-post" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#9aa3b2"/><stop offset=".35" stopColor="#ffffff"/><stop offset=".7" stopColor="#dfe4ec"/><stop offset="1" stopColor="#8b94a3"/></linearGradient>
      <linearGradient id="pk-bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff"/><stop offset=".6" stopColor="#dfe4ec"/><stop offset="1" stopColor="#8b94a3"/></linearGradient>
    </defs>
    <rect width="160" height="46" fill="url(#pk-sky)"/>
    {/* Mái che */}
    <path d="M0 0 H160 V3.2 Q80 6.4 0 3.2 Z" fill="#05080f"/><path d="M0 3.2 Q80 6.4 160 3.2" fill="none" stroke="rgba(255,240,200,.25)" strokeWidth=".35"/>
    <g className="pk-crowd">{tiers.map(([y1, y2, id, light]) => <g key={id}><rect y={y1} width="160" height={y2 - y1} fill={`url(#${id})`} opacity={light}/><rect y={y2 - .5} width="160" height=".5" fill="#05070c"/></g>)}</g>
    <rect y="3" width="160" height="31" fill="url(#pk-crowd-shade)"/>
    {/* Đèn pha + chùm sáng */}
    {[12, 148].map(x => <g key={x}>
      <polygon points={`${x - 3},3 ${x + 3},3 ${x + (x < 80 ? 26 : -6)},60 ${x + (x < 80 ? 6 : -26)},60`} fill="url(#pk-beam)"/>
      <circle cx={x} cy="3.5" r="15" fill="url(#pk-glow)"/>
      {[-2.4, -.8, .8, 2.4].map(dx => <rect key={dx} x={x + dx - .55} y="2.4" width="1.1" height="1.6" rx=".2" fill="#fffaf0"/>)}
    </g>)}
    {/* Bảng LED */}
    <rect y="34" width="160" height="8" fill="#06080c"/>
    {[0, 1, 2, 3].map(i => <g key={i}>
      <rect x={i * 40 + .6} y="34.6" width="38.8" height="6.6" rx=".5" fill="url(#pk-led)" stroke="rgba(217,186,118,.35)" strokeWidth=".2"/>
      <text x={i * 40 + 20} y="39.4" textAnchor="middle" fontSize={i % 2 ? 3 : 3.8} fontWeight="800" letterSpacing=".5" fill={i % 2 ? '#62c3ff' : '#ffd76a'} style={{ filter: `drop-shadow(0 0 .6px ${i % 2 ? '#62c3ff' : '#ffd76a'})` }}>{i % 2 ? 'SÚT PHẠT ĐỀN' : 'TFC VIP'}</text>
    </g>)}
    {/* Cỏ: dải cắt + vân */}
    <rect y="42" width="160" height="58" fill="url(#pk-grass)"/>
    {[42, 45, 49, 54, 60, 67, 75, 85].map((y, i, all) => i % 2 ? <rect key={y} y={y} width="160" height={(all[i + 1] ?? 100) - y} fill="rgba(255,255,255,.05)"/> : null)}
    <rect y="42" width="160" height="58" filter="url(#pk-grain)" opacity=".55"/>
    <g stroke="rgba(255,255,255,.88)" strokeWidth=".6" fill="none" strokeLinejoin="round">
      <line x1="0" y1="56" x2="160" y2="56"/>
      <polyline points="26,56 18,68 142,68 134,56"/>
      <polyline points="6,56 -10,97 170,97 154,56"/>
    </g>
    <ellipse cx="80" cy="89.6" rx="2" ry=".8" fill="rgba(255,255,255,.9)"/>
    {/* Khung thành: nền trong khung, lưới sau / hai bên / nóc, bóng xà trên cỏ, cột + xà phía trước. */}
    <polygon points="45,15 115,15 117,51 43,51" fill="url(#pk-goal-in)"/>
    <polygon points="43,51 117,51 121.6,56 38.4,56" fill="rgba(0,0,0,.28)"/>
    <polygon points="45,15 115,15 117,51 43,51" fill="url(#pk-net-far)"/>
    <polygon points="38.4,20 45,15 43,51 38.4,56" fill="url(#pk-net)"/>
    <polygon points="121.6,20 115,15 117,51 121.6,56" fill="url(#pk-net)"/>
    <polygon points="38.4,20 121.6,20 115,15 45,15" fill="url(#pk-net)"/>
    <g stroke="rgba(236,241,250,.5)" strokeWidth=".25" fill="none"><path d="M45 15 L43 51 M115 15 L117 51 M43 51 L117 51"/></g>
    <rect x="37.3" y="19" width="2.2" height="37.2" rx=".6" fill="url(#pk-post)"/>
    <rect x="120.5" y="19" width="2.2" height="37.2" rx=".6" fill="url(#pk-post)"/>
    <rect x="37.3" y="19" width="85.4" height="2" rx=".6" fill="url(#pk-bar)"/>
    <ellipse cx="38.4" cy="56.4" rx="2.4" ry=".55" fill="rgba(0,0,0,.35)"/><ellipse cx="121.6" cy="56.4" rx="2.4" ry=".55" fill="rgba(0,0,0,.35)"/>
  </svg>;
}


// ---------- Trang ----------
const RUNUP_MS = TUNING.RUNUP_S * 1000;
// Chỗ cầu thủ đứng trước khi chạy đà (dịch theo % cỡ hình cầu thủ): Messi (chân trái) chạy chéo từ phải, Ronaldo (chân phải) từ trái.
const RUN_FROM: Record<Shooter, [number, number]> = { messi: [70, 6], ronaldo: [-70, 6] };
// Đầu cầu thủ ngoái (độ): người chơi sút thì theo hướng đang ngắm; máy / đối thủ thì giả hướng tới mốc khoá 0,75.
const LOOK_DEG = 14;
const msg = (e: unknown) => (e as Error)?.message || 'Có lỗi, hãy thử lại.';
const clampN = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
// Chữ kết quả theo vai người xem (người sút / thủ môn).
function resultText(o: KickOutcome, keeper: boolean, bar: boolean, over: boolean) {
  if (o === 'goal') return keeper ? 'THỦNG LƯỚI!' : 'VÀO!';
  if (o === 'deflected') return keeper ? 'CHẠM TAY · VẪN VÀO' : 'VÀO! · chạm tay';
  if (o === 'saved') return keeper ? 'BẮT ĐƯỢC!' : 'BỊ BẮT!';
  if (o === 'post') return bar ? 'DỘI XÀ!' : 'DỘI CỘT!';
  return over ? 'VỌT XÀ!' : 'RA NGOÀI!';
}

// Số đổi mỗi khung hình (lực, kiểu đang giữ): kho nhỏ để chỉ thanh lực / vòng lực vẽ lại, không vẽ lại cả sân 60 lần mỗi giây.
type LiveValue = { power: number; charging: KickKind | null; kind: KickKind };
function liveStore() {
  let v: LiveValue = { power: 0, charging: null, kind: 'normal' };
  const subs = new Set<() => void>();
  return {
    get: () => v,
    set(power: number, charging: KickKind | null, kind: KickKind) {
      if (Math.abs(power - v.power) < .004 && charging === v.charging && kind === v.kind) return;
      v = { power, charging, kind }; subs.forEach(f => f());
    },
    sub(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  };
}
type Live = ReturnType<typeof liveStore>;
function LiveGauge({ live, active }: { live: Live; active: boolean }) {
  const v = useSyncExternalStore(live.sub, live.get);
  return <PowerGauge power={v.power} kind={v.charging ?? v.kind} active={active}/>;
}
function LiveTouch({ live, ...rest }: Omit<Parameters<typeof TouchControls>[0], 'power' | 'charging'> & { live: Live }) {
  const v = useSyncExternalStore(live.sub, live.get);
  return <TouchControls {...rest} power={v.power} charging={v.charging}/>;
}

// Một lượt sút trên sân: thời điểm chạy đà / chạm bóng, cờ đã gửi, đã đổ người…
type Run = {
  start: number;            // lúc bắt đầu chạy đà (performance.now); 0 = chưa
  auto: boolean;            // cầu thủ sút do máy / đối thủ / bản diễn lại (không phải người chơi điều khiển)
  needResult: boolean;      // đối kháng: dừng ngay trước khi chạm bóng tới khi máy chủ có kết quả
  kicked: boolean; kickAt: number;   // đã vung chân; lúc bóng rời chân thật
  plannedKickAt: number;    // vai bắt: mốc bóng rời chân dự kiến để tính thời điểm đổ người (dt)
  sent: boolean;            // vai bắt: đã gửi lựa chọn
  dove: boolean;            // thủ môn máy / đối thủ đã đổ người trên màn
  fake: number;             // hướng giả của cầu thủ máy (−1 / 1)
  gkPos: number;            // vị trí ngang thủ môn đang vẽ
};
const freshRun = (): Run => ({ start: 0, auto: false, needResult: false, kicked: false, kickAt: 0, plannedKickAt: 0, sent: false, dove: false, fake: Math.random() < .5 ? -1 : 1, gkPos: 0 });

export default function PenaltyPage({ online, reduced, onStart, onKick, onKeepStart, onSave, onPvp, pvp }: Props) {
  const pvpRef = useRef(pvp); pvpRef.current = pvp;
  const api = useRef({ onStart, onKick, onKeepStart, onSave }); api.current = { onStart, onKick, onKeepStart, onSave };
  const spectator = !!pvp?.spectator;
  const [phase, setPhase] = useState<Phase>('idle');
  const phaseRef = useRef<Phase>('idle');
  const go = (p: Phase) => { phaseRef.current = p; setPhase(p); };
  // Đang trong lượt sút: không tải lại sang bản mới giữa chừng.
  useEffect(() => { setUpdateHold('penalty', phase !== 'idle' && phase !== 'over'); return () => setUpdateHold('penalty', false); }, [phase]);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const streakRef = useRef(0); streakRef.current = streak;
  const [shooter, setShooter] = useState<Shooter>(savedShooter);
  const shooterRef = useRef(shooter); shooterRef.current = shooter;
  // Âm thanh sân (src/penalty-audio.ts): khán đài rì rào + tiếng chạm bóng / lưới / cột / găng; nút tắt tiếng nhớ trên máy.
  const [muted, setMuted] = useState(savedPenaltyMute);
  const audio = useRef<CrowdAudio | null>(null);
  if (!audio.current) audio.current = new CrowdAudio(muted);
  const started = useRef(false);
  const wake = () => { audio.current?.start(); started.current = true; };
  const toggleMute = () => { const next = !muted; setMuted(next); savePenaltyMute(next); audio.current?.setMuted(next); if (!next && started.current) audio.current?.start(); };
  useEffect(() => {
    const visible = () => { if (document.visibilityState === 'visible') { if (started.current) audio.current?.start(); } else audio.current?.pause(); };
    document.addEventListener('visibilitychange', visible);
    return () => { document.removeEventListener('visibilitychange', visible); audio.current?.dispose(); };
  }, []);
  const canKeep = !!(onKeepStart && onSave);
  const [roleState, setRole] = useState<PenaltyRole>(() => canKeep ? savedRole() : 'shooter');
  const role: PenaltyRole = pvp ? pvp.role : roleState;
  const roleRef = useRef(role); roleRef.current = role;
  const keeping = role === 'keeper';
  // Nút cảm ứng: mặc định bật trên máy cảm ứng, bật / tắt được (nhớ trên máy).
  const [touch, setTouch] = useState(savedTouch);
  const pickTouch = (on: boolean) => { setTouch(on); saveTouch(on); };
  const pickShooter = (next: Shooter) => { setShooter(next); try { localStorage.setItem(SHOOTER_KEY, next); } catch { /* chỉ nhớ trong phiên này */ } };
  // good: lượt thành công với người chơi (sút vào / bắt được / đối thủ sút hỏng).
  const [message, setMessage] = useState<{ text: string; good: boolean } | null>(null);
  const [error, setError] = useState('');
  const [keepFailed, setKeepFailed] = useState(false);
  // Tư thế thủ môn đã đổ người (src/penalty.ts diveStage / fitDive; null = đứng trên vạch vôi).
  const [dive, setDiveView] = useState<DivePose | null>(null);
  const [kicking, setKicking] = useState(false);
  const [rolling, setRolling] = useState(false);
  // Điệu bộ sau cú sút: celebrate = ăn mừng (Messi chỉ tay lên trời, Ronaldo bật nhảy xoay người), sad = chống hông lắc đầu.
  const [pose, setPose] = useState<'celebrate' | 'sad' | null>(null);
  // Máy quay: zoom dần vào khung thành khi sút, giật zoom khi ghi bàn, lùi nhẹ khi không vào.
  const [camera, setCamera] = useState<'idle' | 'shoot' | 'goal' | 'miss'>('idle');
  const [flying, setFlying] = useState<KickKind | null>(null);
  const [burst, setBurst] = useState<{ id: number; left: number; top: number; net?: boolean } | null>(null);
  const [shake, setShake] = useState(0);
  // Đối kháng: đã chốt, đang chờ đối thủ.
  const [waitOpp, setWaitOpp] = useState(false);
  const waitRef = useRef(false);
  const setWait = (v: boolean) => { if (waitRef.current !== v) { waitRef.current = v; setWaitOpp(v); } };

  const stage = useRef<HTMLDivElement>(null), marker = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null), line = useRef<SVGLineElement>(null);
  const ball = useRef<HTMLDivElement>(null), shadow = useRef<HTMLDivElement>(null), ghosts = useRef<(HTMLDivElement | null)[]>([]);
  const keeperEl = useRef<HTMLDivElement>(null), strikerEl = useRef<HTMLDivElement>(null);
  // Bộ máy (src/penaltyEngine.ts) + điều khiển (src/penaltyInput.ts).
  const sm = useRef(new ShooterMachine()), km = useRef(new KeeperMachine());
  const input = useMemo(() => new PenaltyInput(), []);
  const meter = useMemo(liveStore, []);
  const run = useRef<Run>(freshRun());
  // Kết quả máy chủ của quả hiện tại; gen tăng mỗi lần đặt lại sân để bỏ qua kết quả / hoạt cảnh của quả cũ.
  const result = useRef<KickResult | null>(null);
  const waiters = useRef<((r: KickResult | null) => void)[]>([]);
  const gen = useRef(0);
  // Khớp hình với kết quả (2026-12-07): bắt được / chạm tay vẫn vào thì găng chạm bóng (bóng tới đúng găng); vào lưới / ra ngoài / dội cột
  // thì thủ môn được đẩy ra để găng không chạm bóng. Tính ngay khi có kết quả, trước khi thủ môn máy đổ người / bóng tới.
  const fit = useRef<{ pose: DivePose; ball: Point } | null>(null);
  const takeResult = (r: KickResult) => {
    result.current = r;
    fit.current = fitDive(diveStage(r.dive.dive, r.dive.pos), aimToStage(r.shot.fx, r.shot.fy), r.outcome === 'saved' || r.outcome === 'deflected', shotWeakness(r.shot.kind, r.shot.power));
    // Người chơi làm thủ môn đã thấy mình đổ người: chỉnh tư thế theo lựa chọn máy chủ ghi nhận (không đổ = đứng bắt tại chỗ).
    if (roleRef.current === 'keeper' && !pvpRef.current?.spectator) setDiveView(fit.current.pose);
  };
  const deliver = (g: number, r: KickResult | null) => {
    if (g !== gen.current) return;
    if (r) takeResult(r);
    const w = waiters.current; waiters.current = []; w.forEach(f => f(r));
  };
  const awaitResult = () => result.current ? Promise.resolve(result.current) : new Promise<KickResult | null>(res => { waiters.current.push(res); });

  // Pháo giấy: vị trí / màu / độ trễ cố định theo lượt nổ.
  const confetti = useMemo(() => burst ? Array.from({ length: 36 }, (_, i) => ({
    left: Math.random() * 100, delay: Math.random() * .35, drift: (Math.random() - .5) * 30, color: CONFETTI[i % CONFETTI.length], spin: Math.random() * 720 - 360, size: 5 + Math.random() * 6,
  })) : [], [burst?.id]);

  // ----- Vẽ trực tiếp vào DOM (bóng, thủ môn đứng, cầu thủ chạy đà) để không vẽ lại cả trang mỗi khung hình -----
  const place = (at: Point, scale: number, shadowAt: Point, shadowScale: number) => {
    if (ball.current) { ball.current.style.left = `${at.left}%`; ball.current.style.top = `${at.top}%`; ball.current.style.transform = `translate(-50%, -50%) scale(${scale})`; }
    if (shadow.current) { shadow.current.style.left = `${shadowAt.left}%`; shadow.current.style.top = `${shadowAt.top}%`; shadow.current.style.transform = `translate(-50%, -50%) scale(${shadowScale})`; }
  };
  const hideGhosts = () => ghosts.current.forEach(g => { if (g) g.style.opacity = '0'; });
  const drawKeeperPos = (pos: number) => { run.current.gkPos = pos; if (keeperEl.current) keeperEl.current.style.left = `${keeperLeft(pos)}%`; };
  const drawStriker = (p: number, look: number, running: boolean) => {
    const el = strikerEl.current; if (!el) return;
    const [dx, dy] = RUN_FROM[shooterRef.current], k = 1 - p;
    el.style.translate = `${dx * k}% ${dy * k}%`;
    el.style.setProperty('--look', `${look}deg`);
    el.classList.toggle('is-running', running);
  };
  // Tư thế thủ môn theo hướng đổ người (src/penalty.ts diveStage); đứng thì đặt lại vị trí trên vạch.
  useLayoutEffect(() => {
    const el = keeperEl.current; if (!el) return;
    if (!dive) { el.style.bottom = '44%'; el.style.transform = ''; el.style.left = `${keeperLeft(run.current.gkPos)}%`; return; }
    const s = dive;
    el.style.left = `${s.left}%`; el.style.bottom = `${s.bottom}%`;
    el.style.transform = s.lying ? `translateX(-50%) scaleX(${s.side < 0 ? -1 : 1}) rotate(${s.rotate}deg)` : '';
  }, [dive]);
  useEffect(() => { place(BALL_SPOT, 1, SHADOW_SPOT, 1); drawStriker(0, 0, false); }, []);
  useEffect(() => { drawStriker(sm.current.phase === 'AIMING' && !run.current.start ? 0 : 1, 0, false); }, [shooter]);

  // Bay từ a tới b qua điểm điều khiển c trong duration ms; cỡ bóng / bóng đổ đổi tuyến tính; vệt bóng mờ theo sau.
  const fly = (a: Point, c: Point, b: Point, duration: number, scale: [number, number], shadowTop: [number, number], ease = (t: number) => 1 - (1 - t) ** 2, opts: { trail?: boolean; shadowScale?: [number, number] } = {}) => new Promise<void>(resolve => {
    const trailOn = opts.trail ?? true, sh = opts.shadowScale ?? [1, .5];
    const ms = reduced ? Math.min(220, duration) : duration, trail: Point[] = [];
    let begun = -1, done = false;
    const finish = () => { if (done) return; done = true; place(b, scale[1], { left: b.left, top: shadowTop[1] }, sh[1]); hideGhosts(); resolve(); };
    // Dự phòng: trình duyệt tạm dừng khung hình (chuyển tab, máy yếu) thì vẫn đặt bóng vào đích và đi tiếp, không kẹt lượt.
    const fallback = setTimeout(finish, ms + 250);
    const step = (now: number) => {
      if (done) return;
      if (begun < 0) begun = now;
      const raw = Math.max(0, Math.min(1, (now - begun) / ms)), t = ease(raw), at = bezier(a, c, b, t);
      const s = scale[0] + (scale[1] - scale[0]) * t, st = shadowTop[0] + (shadowTop[1] - shadowTop[0]) * t;
      place(at, s, { left: at.left, top: st }, sh[0] + (sh[1] - sh[0]) * t);
      trail.push(at);
      if (!reduced && trailOn) ghosts.current.forEach((g, i) => {
        const p = trail[trail.length - 1 - (i + 1) * 2];
        if (!g) return;
        if (!p) { g.style.opacity = '0'; return; }
        g.style.left = `${p.left}%`; g.style.top = `${p.top}%`; g.style.opacity = String(.55 * (1 - i / GHOSTS)); g.style.transform = `translate(-50%, -50%) scale(${s * (1 - i * .08)})`;
      });
      if (raw < 1) requestAnimationFrame(step); else { clearTimeout(fallback); finish(); }
    };
    requestAnimationFrame(step);
  });
  const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, reduced ? Math.min(ms, 250) : ms));

  // Đặt lại sân cho quả mới.
  const resetScene = () => {
    gen.current++;
    const w = waiters.current; waiters.current = []; w.forEach(f => f(null));
    sm.current = new ShooterMachine(); km.current = new KeeperMachine(); run.current = freshRun(); result.current = null; fit.current = null;
    input.clear(); meter.set(0, null, 'normal'); setWait(false);
    place(BALL_SPOT, 1, SHADOW_SPOT, 1); hideGhosts();
    drawKeeperPos(0); drawStriker(0, 0, false);
    setDiveView(null); setKicking(false); setPose(null); setCamera('idle'); setFlying(null); setRolling(false); setBurst(null);
  };
  // Sau khi vào: bóng chạm lưới rồi rơi xuống nền trong khung thành, nảy nhẹ một lần, lăn thêm một đoạn rồi dừng.
  const settleInNet = async (at: Point) => {
    const floor = 54.4, shadowTop = 55.2, dir = at.left >= 50 ? 1 : -1;
    const inside = (x: number) => Math.max(27, Math.min(73, x));
    const land = { left: inside(at.left + dir * 1.2), top: floor };
    await fly(at, { left: at.left + dir * .8, top: at.top }, land, Math.max(240, (floor - at.top) * 16), [.42, .4], [shadowTop, shadowTop], t => t * t, { trail: false, shadowScale: [.3, .55] });
    const hop = { left: inside(land.left + dir * 1.6), top: floor };
    await fly(land, { left: land.left + dir * .8, top: floor - 3.2 }, hop, 260, [.4, .4], [shadowTop, shadowTop], t => t, { trail: false, shadowScale: [.55, .55] });
    setRolling(true);
    const rollDir = hop.left > 66 || hop.left < 34 ? (hop.left > 50 ? -1 : 1) : dir;
    const stop = { left: inside(hop.left + rollDir * 4.5), top: floor };
    await fly(hop, { left: (hop.left + stop.left) / 2, top: floor }, stop, 650, [.4, .4], [shadowTop, shadowTop], t => 1 - (1 - t) ** 3, { trail: false, shadowScale: [.55, .55] });
    setRolling(false);
  };

  // ----- Vai BẮT (đấu máy): máy chủ chọn sẵn cú sút, máy chạy đà sau một nhịp -----
  const prepareKeep = async () => {
    const g = gen.current, call = api.current.onKeepStart;
    if (!call) return;
    setKeepFailed(false);
    try { await call(); }
    catch (e) { if (g === gen.current) { setError(msg(e)); setKeepFailed(true); } return; }
    if (g !== gen.current) return;
    const s = performance.now() + (reduced ? 250 : 700);
    Object.assign(run.current, { start: s, auto: true, plannedKickAt: s + RUNUP_MS + SWING_MS });
  };
  // Đối kháng, vai bắt: đối thủ (hình mô phỏng tại máy) chạy đà sau một nhịp; chạm bóng thật chờ máy chủ có kết quả.
  const armPvpKeeper = () => {
    const s = performance.now() + (reduced ? 300 : PVP_KEEPER_DELAY_MS);
    Object.assign(run.current, { start: s, auto: true, needResult: true, plannedKickAt: s + RUNUP_MS + SWING_MS });
  };
  // Gửi thất bại (mạng, máy chủ): đặt lại quả, cho chơi lại quả đó.
  const fail = (g: number, e: unknown) => {
    if (g !== gen.current) return;
    deliver(g, null);
    resetScene(); setError(msg(e)); setMessage(null); go('aiming');
    const live = pvpRef.current;
    if (live) { if (live.role === 'keeper' && !live.spectator) armPvpKeeper(); }
    else if (roleRef.current === 'keeper') void prepareKeep();
  };
  const sendShot = () => {
    const g = gen.current, shot = sm.current.shot, live = pvpRef.current;
    if (live) run.current.needResult = true;
    (live ? live.onShoot(shot) : api.current.onKick(shot)).then(r => deliver(g, r), e => fail(g, e));
  };
  const sendKeep = () => {
    const r = run.current;
    if (r.sent) return;
    r.sent = true;
    const g = gen.current, pick = km.current.pick, live = pvpRef.current;
    const call = live ? live.onKeep(pick) : api.current.onSave?.(pick);
    if (!call) return;
    call.then(res => deliver(g, res), e => fail(g, e));
  };
  // Người chơi làm thủ môn đổ người (bàn phím D + mũi tên, vuốt, nút bấm nhanh).
  const onDive = (d: Dive) => {
    const r = run.current, ph = phaseRef.current;
    if (roleRef.current !== 'keeper' || pvpRef.current?.spectator || r.sent || !r.plannedKickAt || (ph !== 'aiming' && ph !== 'runup' && ph !== 'flight')) return;
    if (!km.current.commit(d, performance.now() - r.plannedKickAt)) return;
    setDiveView(diveStage(d, km.current.pos));
    sendKeep();
  };
  const onDiveRef = useRef(onDive); onDiveRef.current = onDive;

  // ----- Vung chân → bóng rời chân → bay → kết quả -----
  const swing = (now: number) => {
    const r = run.current, g = gen.current;
    r.kicked = true; r.kickAt = now + SWING_MS;
    setKicking(true); setCamera('shoot');
    setTimeout(() => { if (g === gen.current) audio.current?.kick(); }, reduced ? 0 : SWING_MS * .9);
    setTimeout(() => void launch(g), SWING_MS);
  };
  const launch = async (g: number) => {
    if (g !== gen.current) return;
    go('flight');
    let from = BALL_SPOT, res = result.current;
    if (!res) {
      // Chưa có kết quả (vai bắt: thủ môn chưa chốt / mạng chậm): bóng đi thẳng một đoạn, có kết quả thì bẻ về điểm rơi thật.
      setFlying('normal');
      const neutral = fly(BALL_SPOT, { left: 50, top: 82 }, NEUTRAL_SPOT, 240, [1, .82], [SHADOW_SPOT.top, 81], t => t, { shadowScale: [1, .8] });
      res = await awaitResult();
      await neutral;
      from = NEUTRAL_SPOT;
    }
    if (!res || g !== gen.current) return;
    // Bắt được / chạm tay: bóng bay tới găng thủ môn (sát điểm rơi thật); còn lại tới đúng điểm rơi.
    const real = aimToStage(res.shot.fx, res.shot.fy), contact = res.outcome === 'saved' || res.outcome === 'deflected';
    const kind = res.shot.kind, target = contact && fit.current ? fit.current.ball : real, path = flightPath(kind, target, from);
    const ms = flightSeconds(kind, res.shot.power) * 1000 * FLIGHT_VISUAL * (from === BALL_SPOT ? 1 : .75);
    setFlying(kind);
    await fly(from, path, target, ms, [from === BALL_SPOT ? 1 : .82, .42], [from === BALL_SPOT ? SHADOW_SPOT.top : 81, 56.6], undefined, { shadowScale: [from === BALL_SPOT ? 1 : .8, .5] });
    if (g !== gen.current) return;
    setFlying(null);
    await outcome(g, res, target, real);
  };
  const outcome = async (g: number, res: KickResult, target: Point, real: Point) => {
    const keeperView = roleRef.current === 'keeper', live = pvpRef.current;
    // Thủ môn máy / đối thủ chưa kịp đổ người (dt lớn) thì đổ ngay khi bóng tới.
    if (!run.current.dove && !(keeperView && !live?.spectator)) { run.current.dove = true; setDiveView(fit.current?.pose ?? diveStage(res.dive.dive, res.dive.pos)); }
    const goal = isGoal(res.outcome), bar = res.outcome === 'post' && hitsBar(res.shot.fx, res.shot.fy), over = res.outcome === 'miss' && res.shot.fy > 1;
    const good = keeperView ? !goal : goal;
    if (res.outcome === 'deflected') audio.current?.save();
    else if (goal) audio.current?.netHit(); else if (res.outcome === 'saved') audio.current?.save(); else if (res.outcome === 'post') audio.current?.postHit();
    const runRes = live ? null : res as PenaltyRun;
    if (runRes) { setStreak(runRes.streak); setBest(runRes.best); }
    setMessage({ text: resultText(res.outcome, keeperView, bar, over), good });
    setPose(goal ? 'celebrate' : 'sad'); setCamera(goal ? 'goal' : 'miss'); go('result');
    if (goal) {
      // Chạm tay vẫn vào: bóng chạm găng rồi đổi hướng nhẹ vào điểm rơi thật trong lưới.
      if (res.outcome === 'deflected') { await fly(target, { left: (target.left + real.left) / 2, top: Math.min(target.top, real.top) - 1 }, real, 170, [.42, .42], [56.6, 56.6], t => t, { trail: false }); audio.current?.netHit(); }
      setBurst({ id: Date.now(), left: real.left, top: real.top, net: true });
      void settleInNet(real);
    } else {
      setShake(n => n + 1);
      if (good) setBurst({ id: Date.now(), left: target.left, top: target.top });
      let after: Point;
      // Bắt được: thủ môn đẩy bóng bật hẳn ra ngoài khung, về phía trước sân (bóng to dần như lao về phía máy quay).
      if (res.outcome === 'saved') { const side = diveSide(res.dive.dive) || Math.sign(res.shot.fx) || 1; after = { left: clampN(target.left + side * 24, 3, 97), top: 78 }; }
      else if (res.outcome === 'post') after = reboundFrom(target, bar);
      else after = over ? { left: target.left + (target.left - 50) * .3, top: 2 } : { left: clampN(target.left + Math.sign(target.left - 50 || 1) * 9, 2, 98), top: Math.max(4, target.top - 3) };
      const high = after.top < 20, parry = res.outcome === 'saved';
      await fly(target, { left: (target.left + after.left) / 2, top: Math.min(target.top, after.top) - (parry ? 12 : 4) }, after, parry ? 620 : 520, [.42, high ? .3 : parry ? .8 : .55], [56.6, high ? 50 : after.top + 2]);
    }
    await wait(goal ? 1700 : 1000);
    if (g !== gen.current) return;
    if (live) { live.onShown(); return; }
    if (runRes?.over) { go('over'); return; }
    setMessage(null); resetScene();
    await wait(380);
    go('aiming');
    if (roleRef.current === 'keeper') void prepareKeep();
  };

  // ----- Vòng lặp khung hình: đọc điều khiển, chạy máy trạng thái, vẽ cầu thủ / thủ môn / vạch ngắm -----
  const frame = (now: number, dt: number) => {
    const ph = phaseRef.current, r = run.current, live = pvpRef.current, spec = !!live?.spectator, res = result.current;
    const ownShoot = roleRef.current === 'shooter' && !spec, ownKeep = roleRef.current === 'keeper' && !spec;
    const ctl = input.read();
    const active = ph === 'aiming' || ph === 'runup';
    let progress = 0, look = 0, running = false;
    if (ownShoot) {
      const m = sm.current;
      // Đối kháng: hết giờ mà chưa thả nút thì tự thả (đang giữ thì lấy lực hiện tại, chưa giữ thì sút thường lực 70).
      if (live?.deadline && m.phase === 'AIMING' && ph === 'aiming' && Date.now() > live.deadline - 1600) {
        if (!m.charging || m.power < .3) m.power = .7;
        m.kind = m.charging ?? 'normal'; m.charging = null; m.phase = 'RUN_UP'; m.progress = 0;
        r.start = now; go('runup'); wake();
      }
      const hold = r.needResult && !res && m.phase === 'LOCK_AND_KICK' && m.progress >= .9;
      setWait(hold);
      if (active && !hold) for (const e of m.step(dt, ctl)) {
        if (e === 'charge') wake();
        else if (e === 'release') { r.start = now; go('runup'); }
        else if (e === 'lock') sendShot();
        else if (e === 'kick') swing(now);
      }
      meter.set(m.power, m.charging, m.charging ?? m.kind);
      progress = m.phase === 'AIMING' ? 0 : m.progress;
      running = m.phase === 'RUN_UP' || (m.phase === 'LOCK_AND_KICK' && !r.kicked && !hold);
      look = m.aim * LOOK_DEG;
      // Vạch ngắm + vòng sai số (chỉ trước mốc khoá).
      const show = ph === 'aiming' || (ph === 'runup' && m.phase === 'RUN_UP');
      const kind = m.charging ?? m.kind, t = shotTarget(kind, m.power, m.aim), at = aimToStage(t.x, t.y);
      const pressure = live ? !!live.pressure : isPressureKick(streakRef.current + 1);
      const rad = errorRadius(kind, m.power, DEFAULT_SHOOTER, pressure);
      if (marker.current) { marker.current.style.left = `${at.left}%`; marker.current.style.top = `${at.top}%`; marker.current.classList.toggle('is-hidden', !show); }
      if (ring.current) {
        ring.current.style.left = `${at.left}%`; ring.current.style.top = `${at.top}%`;
        ring.current.style.width = `${rad * 2 * 23.5}%`; ring.current.style.height = `${rad * TUNING.ERROR_Y * 2 * 28.5}%`;
        ring.current.classList.toggle('is-hidden', !show);
      }
      if (line.current) { line.current.setAttribute('x2', String(at.left * 1.6)); line.current.setAttribute('y2', String(at.top)); line.current.style.opacity = show ? '1' : '0'; }
    } else if (r.auto && r.start && !r.kicked) {
      // Cầu thủ máy / đối thủ / bản diễn lại: chạy đà theo thời gian, đối kháng thì dừng trước khi chạm bóng tới khi có kết quả.
      if (now >= r.start && ph === 'aiming') go('runup');
      progress = clampN((now - r.start) / RUNUP_MS, 0, 1);
      const hold = r.needResult && !res && progress >= .95;
      setWait(hold && (!ownKeep || r.sent));
      if (hold) progress = .95;
      running = progress > 0 && progress < 1;
      look = (progress < TUNING.LOCK_AT ? r.fake : res ? Math.sign(res.shot.fx) || r.fake : -r.fake) * LOOK_DEG * Math.min(1, progress * 3);
      if (progress >= 1) swing(now);
    } else if (r.kicked || ph === 'result' || ph === 'flight') progress = 1;
    drawStriker(progress, look, running);

    // Thủ môn: người chơi bước ngang; máy / đối thủ nhún qua lại rồi về vị trí máy chủ đã chọn.
    if (ownKeep) {
      if ((ph === 'aiming' || ph === 'runup') && !r.sent) { km.current.step(dt, ctl.stepAxis); drawKeeperPos(km.current.pos); }
      // Hết cửa sổ 250 ms sau khi bóng rời chân mà chưa đổ người: chốt đứng im tại chỗ. Đối kháng sắp hết giờ cũng chốt.
      const late = r.plannedKickAt && now > r.plannedKickAt + TUNING.DIVE_WINDOW_MS;
      const timeUp = live?.deadline && Date.now() > live.deadline - 600;
      if (!r.sent && r.plannedKickAt && (late || timeUp)) sendKeep();
    } else if (active || ph === 'flight') {
      const target = res ? res.dive.pos : Math.sin(now / 420) * .06;
      if (!r.dove) drawKeeperPos(r.gkPos + (target - r.gkPos) * Math.min(1, dt * 6));
      // Đổ người đúng thời điểm máy chủ ghi (dt so với lúc bóng rời chân; âm = đổ trước).
      if (res && !r.dove) {
        const kickAt = r.kicked ? r.kickAt : (r.auto ? r.start + RUNUP_MS : now + (1 - progress) * RUNUP_MS) + SWING_MS;
        if (now >= kickAt + res.dive.dt) { r.dove = true; setDiveView(fit.current?.pose ?? diveStage(res.dive.dive, res.dive.pos)); }
      }
    }
  };
  const frameRef = useRef(frame); frameRef.current = frame;
  useEffect(() => {
    let id = 0, last = performance.now();
    const tick = (now: number) => { const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; frameRef.current(now, dt); id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  // Bàn phím + sự kiện đổ người.
  useEffect(() => { input.enabled = !spectator; }, [input, spectator]);
  useEffect(() => {
    const off = input.attach(window), offDive = input.onDive(d => onDiveRef.current(d));
    return () => { offDive(); off(); };
  }, [input]);

  // Đối kháng: sang quả mới (kick đổi) thì đặt lại sân; vai bắt thì đối thủ bắt đầu chạy đà sau một nhịp.
  useEffect(() => {
    if (!pvp) return;
    resetScene(); setMessage(null); setError(''); go('aiming');
    if (pvp.role === 'keeper' && !pvp.spectator) armPvpKeeper();
  }, [pvp?.kick]);
  // Xem trực tiếp: quả mới có kết quả (auto.key đổi) → chờ sân về tư thế chờ rồi diễn lại đúng quả đó.
  useEffect(() => {
    const a = pvp?.auto;
    if (!a) return;
    let tries = 0;
    const id = setInterval(() => {
      if (phaseRef.current !== 'aiming') { if (++tries > 40) clearInterval(id); return; }
      clearInterval(id);
      takeResult(a.result);
      const s = performance.now();
      Object.assign(run.current, { start: s, auto: true, needResult: false, plannedKickAt: s + RUNUP_MS + SWING_MS });
    }, reduced ? 120 : 600);
    return () => clearInterval(id);
  }, [pvp?.auto?.key]);

  const start = async () => {
    if (pvpRef.current || !online || phaseRef.current === 'starting') return;
    // Bật tiếng khán đài ngay trong lần bấm (trình duyệt chỉ cho phát âm thanh sau thao tác của người chơi).
    wake();
    go('starting'); setError(''); setMessage(null); setKeepFailed(false);
    try {
      const r = await api.current.onStart();
      setStreak(r.streak); setBest(r.best); resetScene();
      go('aiming'); stage.current?.focus();
      if (roleRef.current === 'keeper') void prepareKeep();
    } catch (e) { setError(msg(e)); go('idle'); }
  };
  // Đổi vai: giữa hai lượt, hoặc khi đang chờ quả mới (chưa chạy đà).
  const canSwitch = !pvp && (phase === 'idle' || phase === 'over' || phase === 'aiming');
  const pickRole = (next: PenaltyRole) => {
    if (!canKeep || pvpRef.current || next === roleRef.current) return;
    const ph = phaseRef.current;
    if (!(ph === 'idle' || ph === 'over' || ph === 'aiming')) return;
    setRole(next); roleRef.current = next;
    try { localStorage.setItem(ROLE_KEY, next); } catch { /* chỉ nhớ trong phiên này */ }
    if (ph === 'aiming') { resetScene(); setError(''); if (next === 'keeper') void prepareKeep(); }
  };
  // Enter / Space trên sân lúc chờ: bắt đầu.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'Enter') && (phaseRef.current === 'idle' || phaseRef.current === 'over') && document.activeElement === stage.current) { e.preventDefault(); void start(); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  const ds = dive;
  const playing = phase === 'aiming' || phase === 'runup';
  const pressure = pvp ? !!pvp.pressure : isPressureKick(streak + 1);
  const controls = !spectator && (!!pvp || phase !== 'idle');
  const legend = keeping
    ? <><span><kbd>←</kbd><kbd>→</kbd> bước ngang</span><span><kbd>D</kbd>+<kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> đổ người (chéo: D + ← + ↑)</span><span>Không đổ người = đứng bắt giữa</span></>
    : <><span><kbd>D</kbd> giữ: sút thường</span><span><kbd>Z</kbd>+<kbd>D</kbd> cứa lòng</span><span><kbd>Q</kbd>+<kbd>D</kbd> panenka</span><span><kbd>←</kbd><kbd>→</kbd> hướng (khoá ở 3/4 đà)</span></>;

  return <section className={`workspace penalty-page${reduced ? ' is-reduced' : ''}`} aria-label="Penalty">
    <header className="pk-head">
      {pvp ? pvp.header : <h1><Target aria-hidden="true"/>Penalty</h1>}
      {/* Penalty đối kháng giữa người chơi (src/PenaltyPvp.tsx). */}
      {!pvp && onPvp && <button type="button" className="pk-pvp" onClick={onPvp}><Swords size={16} aria-hidden="true"/>Đấu với người chơi</button>}
      {!pvp && canKeep && <div className="pk-roles" role="radiogroup" aria-label="Vai trò (đổi được giữa hai lượt)">
        <button type="button" role="radio" aria-checked={!keeping} onClick={() => pickRole('shooter')} disabled={!canSwitch}><Target size={15} aria-hidden="true"/>Cầu thủ sút</button>
        <button type="button" role="radio" aria-checked={keeping} onClick={() => pickRole('keeper')} disabled={!canSwitch}><Hand size={15} aria-hidden="true"/>Thủ môn</button>
      </div>}
      {pvp ? <div className="pk-score"><button type="button" className="pk-sound" onClick={toggleMute} aria-pressed={!muted} aria-label={muted ? 'Bật tiếng khán giả' : 'Tắt tiếng khán giả'}>{muted ? <VolumeX size={16}/> : <Volume2 size={16}/>}</button>{pvp.pressure && <span className="pk-pressure">ÁP LỰC</span>}</div>
        : <RunHud kick={streak + 1} streak={streak} best={best} pressure={pressure && phase !== 'idle'}>
          <button type="button" className="pk-sound" onClick={toggleMute} aria-pressed={!muted} aria-label={muted ? 'Bật tiếng khán giả' : 'Tắt tiếng khán giả'} title={muted ? 'Bật tiếng khán giả' : 'Tắt tiếng khán giả'}>{muted ? <VolumeX size={16}/> : <Volume2 size={16}/>}</button>
        </RunHud>}
    </header>
    <div className={`pk-stage${shake ? ` is-shake-${shake % 2}` : ''}${touch && controls ? ' is-touch' : ''}`} ref={stage} tabIndex={0}
      aria-label={keeping ? 'Sân penalty, vai thủ môn: ← → bước ngang, D + mũi tên đổ người' : 'Sân penalty, vai sút: giữ D (Z + D cứa lòng, Q + D panenka) lên lực, thả để chạy đà, ← → chỉnh hướng'}>
      <SharedDefs/>
      <div className={`pk-camera is-${camera}`}>
      <Pitch/>
      <Atmosphere/>
      {burst?.net && <div key={`ripple-${burst.id}`} className="pk-ripple" style={{ left: `${burst.left}%`, top: `${burst.top}%` }} aria-hidden="true"><b className="pk-bulge"/><i/><i/><i/></div>}
      <svg className="pk-aim-line" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true">
        {!keeping && !spectator && <line ref={line} x1={BALL_SPOT.left * 1.6} y1={BALL_SPOT.top - 3} x2="80" y2="80" stroke="#ffd76a" strokeWidth=".7" strokeDasharray="2 1.6" strokeLinecap="round" style={{ opacity: 0 }}/>}
      </svg>
      <div ref={keeperEl} className={`pk-keeper${ds ? ' is-moving' : ''}${ds?.lying ? ' is-diving' : ''}${ds && !ds.lying ? ' is-jump' : ''}`}>{ds?.lying ? <KeeperDive/> : <KeeperReady/>}</div>
      {!keeping && !spectator && <>
        <div className="pk-err-ring is-hidden" ref={ring} aria-hidden="true"/>
        <div className="pk-marker is-hidden" ref={marker} aria-hidden="true"><i/></div>
      </>}
      <div className="pk-ball-shadow" ref={shadow} aria-hidden="true"/>
      {Array.from({ length: GHOSTS }, (_, i) => <div key={i} className={`pk-ghost is-${flying ?? 'normal'}`} ref={el => { ghosts.current[i] = el; }} aria-hidden="true"/>)}
      <div className={`pk-ball${flying ? ` is-flying is-${flying}` : ''}${rolling ? ' is-rolling' : ''}`} ref={ball}><span><Ball/></span></div>
      <div ref={strikerEl} className={`pk-striker is-${shooter}${kicking ? ' is-kicking' : ''}${pose ? ` is-${pose}` : ''}`} aria-hidden="true"><div className="pk-striker-body">{shooter === 'ronaldo' ? <><StrikerRonaldo/><div className="pk-front"><StrikerRonaldoFront/></div></> : <Striker/>}</div></div>
      </div>
      <div className="pk-vignette" aria-hidden="true"/>
      {!keeping && controls && <LiveGauge live={meter} active={phase === 'aiming'}/>}
      {burst && <div key={`confetti-${burst.id}`} className="pk-confetti" aria-hidden="true">{confetti.map((c, i) => <i key={i} style={{ left: `${c.left}%`, animationDelay: `${c.delay}s`, background: c.color, width: c.size, height: c.size * .45, ['--drift' as string]: `${c.drift}px`, ['--spin' as string]: `${c.spin}deg` }}/>)}</div>}
      {message && <div className={`pk-flash is-${message.good ? 'goal' : 'saved'}`} role="status">{message.text}{message.good && !pvp && <small>+1 chuỗi</small>}</div>}
      {message?.good && <><div className="pk-glare" aria-hidden="true"/><div className="pk-flare" aria-hidden="true"><i/><i/><i/></div></>}
      {pvp && <><div className="pk-tag is-keeper" aria-hidden="true"><Hand size={13}/>{keeping ? pvp.meName : pvp.oppName}</div><div className="pk-tag is-striker" aria-hidden="true"><Target size={13}/>{keeping ? pvp.oppName : pvp.meName}</div></>}
      {pvp && waitOpp && <div className="pk-pvp-wait" role="status">Đã chốt · chờ đối thủ…</div>}
      {touch && controls && playing && <LiveTouch live={meter} role={role} input={input} canAim={!keeping} canCharge={!keeping && phase === 'aiming'} canStep={keeping} canDive={keeping}/>}
      {pvp?.overlay && <div className="pk-overlay is-pvp">{pvp.overlay}</div>}
      {!pvp && (phase === 'idle' || phase === 'starting' || phase === 'over') && <div className="pk-overlay">
        {phase === 'over'
          ? <><h2>Hết lượt</h2><p>Chuỗi thành công: <b>{streak}</b>.{streak > 0 && streak >= best ? ' Kỷ lục mới!' : ` Kỷ lục: ${best}.`}</p></>
          : <><h2>Penalty</h2><p>{keeping
            ? <>Làm <b>thủ môn</b>: bước ngang trên vạch vôi, canh lúc cầu thủ chạm bóng rồi đổ người (D + mũi tên hoặc vuốt). Đổ quá sớm dễ bị đánh lừa, quá trễ (hơn 0,22 giây sau khi bóng rời chân) thì với không tới.</>
            : <>Giữ nút sút để lên lực (vạch xanh là lực đẹp, quá đỏ dễ vọt xà, nhẹ quá thì thủ môn kịp với lại), thả để chạy đà, chỉnh hướng tới 3/4 đà. <b>Cứa lòng</b> chậm hơn nhưng chuẩn hơn, <b>Panenka</b> lốp nhẹ vào giữa.</>}
            {' '}Sút vào hay bắt được đều +1 chuỗi; thất bại là hết lượt. Từ lượt 4 có áp lực (sai số tăng).{canKeep ? ' Đổi vai Cầu thủ sút / Thủ môn giữa hai lượt.' : ''}</p></>}
        <div className="pk-shooters" role="radiogroup" aria-label="Chọn cầu thủ sút">
          {SHOOTERS.map(s => <button key={s.id} type="button" role="radio" aria-checked={shooter === s.id} className={`pk-shooter is-${s.id}`} onClick={() => pickShooter(s.id)} disabled={phase === 'starting'}>
            <span className="pk-shooter-art" aria-hidden="true">{s.id === 'ronaldo' ? <StrikerRonaldo/> : <Striker/>}</span>
            <b>{s.name}</b><small>{s.foot}</small>
          </button>)}
        </div>
        {!online && <p className="pk-error">Hãy đăng nhập để chơi và lưu điểm lên BXH.</p>}
        <button type="button" className="primary-button" onClick={() => void start()} disabled={!online || phase === 'starting'}>{phase === 'over' ? <><RotateCcw size={16}/>Chơi lại</> : phase === 'starting' ? 'Đang vào sân…' : 'Bắt đầu'}</button>
      </div>}
    </div>
    {error && <p className="pk-error" role="alert">{error}{keepFailed && <button type="button" className="pk-retry" onClick={() => { setError(''); void prepareKeep(); }}>Thử lại</button>}</p>}
    {!spectator && <div className="pk-controls">
      <p className="pk-legend" aria-label="Phím điều khiển"><Keyboard size={15} aria-hidden="true"/>{legend}</p>
      <TouchToggle on={touch} onChange={pickTouch}/>
    </div>}
  </section>;
}
