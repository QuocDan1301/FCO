// Giao diện Penalty kiểu FC Online (người dùng 2026-12-07): thanh lực, HUD tỉ số luân lưu, cụm nút cảm ứng cho điện thoại.
// Chỉ vẽ + chuyển thao tác vào PenaltyInput (src/penaltyInput.ts); luật / kết quả nằm ở src/penaltyEngine.ts + máy chủ.
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Hand, Smartphone } from 'lucide-react';
import { DIVE_LABEL, KIND_LABEL, TUNING } from './penaltyEngine';
import type { Dive, KickKind } from './penaltyEngine';
import { classifySwipe } from './penaltyInput';
import type { PenaltyInput } from './penaltyInput';

// ---------- Bật / tắt nút cảm ứng (mặc định bật trên máy cảm ứng; PC bật được để thử) ----------
const TOUCH_KEY = 'fco-penalty-touch';
export const isTouchDevice = () => typeof window !== 'undefined' && ((window.matchMedia?.('(pointer: coarse)').matches ?? false) || (navigator.maxTouchPoints ?? 0) > 0);
export const savedTouch = () => { try { const v = localStorage.getItem(TOUCH_KEY); return v === 'on' ? true : v === 'off' ? false : isTouchDevice(); } catch { return isTouchDevice(); } };
export const saveTouch = (on: boolean) => { try { localStorage.setItem(TOUCH_KEY, on ? 'on' : 'off'); } catch { /* chỉ nhớ trong phiên */ } };
export function TouchToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return <button type="button" className={`pk-touch-toggle${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => onChange(!on)} title="Bật / tắt cụm nút cảm ứng (để thử trên PC)">
    <Smartphone size={15} aria-hidden="true"/>Nút cảm ứng {on ? 'BẬT' : 'TẮT'}</button>;
}

// ---------- Thanh lực ----------
// Vạch xanh: vùng lực tối ưu (sai số nhỏ nhất); vùng đỏ: dễ vọt xà / sai số tăng mạnh.
export function PowerGauge({ power, kind, active }: { power: number; kind: KickKind; active: boolean }) {
  const lo = TUNING.POWER_SWEET_LO * 100, hi = TUNING.POWER_SWEET_HI * 100;
  const danger = power > .85;
  return <div className={`pk-power is-${kind}${active ? ' is-active' : ''}${danger ? ' is-danger' : ''}`} role="meter" aria-label="Lực sút" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(power * 100)}>
    <div className="pk-power-track">
      <i className="pk-power-sweet" style={{ bottom: `${lo}%`, height: `${hi - lo}%` }}/>
      <i className="pk-power-over" style={{ bottom: '85%' }}/>
      <b className="pk-power-fill" style={{ height: `${power * 100}%` }}/>
    </div>
    <span>{Math.round(power * 100)}</span>
    <small>{KIND_LABEL[kind]}</small>
  </div>;
}

// ---------- HUD tỉ số luân lưu ----------
export type KickMark = 'goal' | 'fail' | undefined;
export type ShootoutSide = { name: ReactNode; sub?: ReactNode; score: number; kicks: KickMark[] };
// Hai bên + giữa (lượt, đồng hồ) + dãy ô diễn biến từng quả (xanh = vào, đỏ = hỏng). Dùng cho đối kháng và xem trực tiếp.
export function ShootoutHud({ left, right, label, timer, hurry, slots, watch }: { left: ShootoutSide; right: ShootoutSide; label: ReactNode; timer?: ReactNode; hurry?: boolean; slots: number; watch?: boolean }) {
  const dots = (kicks: KickMark[]) => Array.from({ length: Math.max(slots, kicks.length) }, (_, i) => <i key={i} className={kicks[i] === 'goal' ? 'is-goal' : kicks[i] ? 'is-fail' : ''}/>);
  return <div className={`pvp-sb${watch ? ' is-watch' : ''}`}>
    <span className="pvp-sb-name is-me">{left.name}{left.sub !== undefined && <small>{left.sub}</small>}</span>
    <b>{left.score}</b>
    <div className="pvp-sb-mid">
      <span>{label}</span>
      {timer !== undefined && <strong className={hurry ? 'is-hurry' : undefined}>{timer}</strong>}
      <div className="pvp-dots" aria-label="Diễn biến từng quả"><div>{dots(left.kicks)}</div><div>{dots(right.kicks)}</div></div>
    </div>
    <b>{right.score}</b>
    <span className="pvp-sb-name is-opp">{right.name}{right.sub !== undefined && <small>{right.sub}</small>}</span>
  </div>;
}
// HUD đấu máy: lượt thứ mấy, chuỗi, kỷ lục, dấu ÁP LỰC (lượt 4 trở đi sai số tăng nếu bản lĩnh thấp).
export function RunHud({ kick, streak, best, pressure, children }: { kick: number; streak: number; best: number; pressure: boolean; children?: ReactNode }) {
  return <div className="pk-score" role="status">
    {children}
    <span>Lượt <b>{kick}</b></span>
    {pressure && <span className="pk-pressure" title="Từ lượt 4: áp lực làm tăng sai số">ÁP LỰC</span>}
    <span title="Sút vào hoặc bắt được đều +1">Chuỗi <b>{streak}</b></span>
    <span>Kỷ lục <b>{best}</b></span>
  </div>;
}

// ---------- Nút cảm ứng ----------
// Giữ một nút: bấm thì gọi down, nhả / kéo ra ngoài / bị huỷ thì gọi up (bắt con trỏ để không kẹt khi ngón tay trượt).
const hold = (down: () => void, up: () => void) => ({
  onPointerDown: (e: ReactPointerEvent<HTMLElement>) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); down(); },
  onPointerUp: up, onPointerCancel: up, onLostPointerCapture: up,
  onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
});

// Joystick ảo: kéo ngang trong vòng tròn, biên độ −1…1 = tốc độ chỉnh hướng (như giữ ← / →).
function Joystick({ input, disabled }: { input: PenaltyInput; disabled: boolean }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState(0);
  const start = useRef<number | null>(null);
  const RANGE = 42;   // px kéo tối đa
  const move = (clientX: number) => {
    if (start.current === null) return;
    const v = Math.max(-1, Math.min(1, (clientX - start.current) / RANGE));
    setKnob(v); input.setTouchAim(v);
  };
  const end = () => { start.current = null; setKnob(0); input.setTouchAim(0); };
  useEffect(() => { if (disabled) end(); }, [disabled]);
  return <div ref={base} className={`pk-joy${disabled ? ' is-off' : ''}`} aria-label="Kéo ngang để chỉnh hướng sút"
    onPointerDown={e => { if (disabled) return; e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); const r = base.current!.getBoundingClientRect(); start.current = r.left + r.width / 2; move(e.clientX); }}
    onPointerMove={e => move(e.clientX)} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
    <i className="pk-joy-arrows" aria-hidden="true"><ArrowLeft size={14}/><ArrowRight size={14}/></i>
    <b className="pk-joy-knob" style={{ transform: `translateX(${knob * RANGE}px)` }}/>
  </div>;
}

// Vòng lực trên nút đang giữ.
function Ring({ value }: { value: number }) {
  const c = 2 * Math.PI * 22;
  return <svg className="pk-ring" viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="22" className="pk-ring-bg"/>
    <circle cx="25" cy="25" r="22" className={`pk-ring-fg${value > .85 ? ' is-danger' : value >= TUNING.POWER_SWEET_LO && value <= TUNING.POWER_SWEET_HI ? ' is-sweet' : ''}`} strokeDasharray={c} strokeDashoffset={c * (1 - value)}/></svg>;
}

const QUICK: { d: Dive; cls: string }[] = [
  { d: 'up_left', cls: 'tl' }, { d: 'up', cls: 'tc' }, { d: 'up_right', cls: 'tr' },
  { d: 'left', cls: 'ml' }, { d: 'stay', cls: 'mc' }, { d: 'right', cls: 'mr' },
  { d: 'down_left', cls: 'bl' }, { d: 'down_right', cls: 'br' },
];
// Vùng vuốt: vuốt theo 7 hướng (trái / phải × cao / trung / thấp, vuốt lên) để đổ người ngay; vuốt xuống = đứng bắt.
export function SwipePad({ input, disabled, className = 'pk-swipe', children }: { input: PenaltyInput; disabled: boolean; className?: string; children?: ReactNode }) {
  const from = useRef<{ x: number; y: number } | null>(null);
  return <div className={`${className}${disabled ? ' is-off' : ''}`}
    onPointerDown={e => { if (disabled) return; from.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture?.(e.pointerId); }}
    onPointerUp={e => { const f = from.current; from.current = null; if (!f || disabled) return; const d = classifySwipe(e.clientX - f.x, e.clientY - f.y); if (d) input.dive(d); }}
    onPointerCancel={() => { from.current = null; }}>{children}</div>;
}

export function TouchControls({ role, input, power, charging, canAim, canCharge, canStep, canDive, quick = true }: {
  role: 'shooter' | 'keeper'; input: PenaltyInput; power: number; charging: KickKind | null;
  canAim: boolean; canCharge: boolean; canStep: boolean; canDive: boolean; quick?: boolean;
}) {
  if (role === 'shooter') return <div className="pk-touch is-shooter" aria-label="Nút cảm ứng: người sút">
    <Joystick input={input} disabled={!canAim}/>
    <div className="pk-touch-kicks">
      {(['finesse', 'normal', 'panenka'] as KickKind[]).map(k => <button key={k} type="button" className={`pk-hold is-${k}${charging === k ? ' is-charging' : ''}`} disabled={!canCharge && charging !== k}
        {...hold(() => input.setTouchCharge(k), () => input.setTouchCharge(null))}>
        {charging === k && <Ring value={power}/>}
        <b>{k === 'normal' ? 'SÚT' : k === 'finesse' ? 'CỨA LÒNG' : 'PANENKA'}</b>
      </button>)}
    </div>
  </div>;
  return <div className="pk-touch is-keeper" aria-label="Nút cảm ứng: thủ môn">
    <div className="pk-touch-steps">
      <button type="button" className="pk-step" aria-label="Bước sang trái" disabled={!canStep} {...hold(() => input.setTouchStep(-1), () => input.setTouchStep(0))}><ArrowLeft/></button>
      <button type="button" className="pk-step" aria-label="Bước sang phải" disabled={!canStep} {...hold(() => input.setTouchStep(1), () => input.setTouchStep(0))}><ArrowRight/></button>
    </div>
    <SwipePad input={input} disabled={!canDive}><Hand size={18} aria-hidden="true"/><span>Vuốt để đổ người</span></SwipePad>
    {quick && <div className="pk-quick" role="group" aria-label="Bấm nhanh hướng đổ người">
      {QUICK.map(q => <button key={q.d} type="button" className={`is-${q.cls}`} disabled={!canDive} onPointerDown={e => { e.preventDefault(); input.dive(q.d); }} title={DIVE_LABEL[q.d]} aria-label={DIVE_LABEL[q.d]}/>)}
    </div>}
  </div>;
}
