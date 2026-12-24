import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, LogOut, Repeat, SkipForward } from 'lucide-react';
import { asset } from './asset';
import { PIN_LENGTH } from './second-pin';

// Intro mùa BLUE LOCK (người dùng 2026-12-24: Videos/introBL.mp4 → public/assets/intro-bluelock.mp4, 14,8 giây, 720p 30fps, không tiếng vì bản gốc
// câm; thay intro Dragon Ball 2026-12-09, file intro-db.mp4 đã xoá). Khung cuối NỀN TRẮNG nên bảng mật khẩu có lớp phủ tối. Thứ tự:
// video chạy hết trước → đứng ở khung cuối, hiện "Nhấn phím bất kì để tiếp tục" → người chơi nhấn mới hiện bảng mật khẩu cấp 2
// (trên khung cuối của video) hoặc vào game. Video lỗi / quá 30 giây cũng coi như đã hết. Video nằm cố định một chỗ trong cây React
// (EntryGate) để không bị dựng lại — đổi bước không làm video phát lại từ đầu.
export function IntroVideo({ onEnded }: { onEnded: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const fired = useRef(false);
  const end = () => { if (!fired.current) { fired.current = true; onEnded(); } };
  // Lưới an toàn (vừa đăng nhập thì không có nút Bỏ qua): 15 giây chưa phát được (mạng chậm, trình duyệt chặn tự phát) thì coi như hết;
  // đã phát thì chờ hết video, tối đa 60 giây kể từ lúc mở.
  const startTimer = useRef(0);
  useEffect(() => {
    void ref.current?.play().catch(() => { /* Trình duyệt chặn tự phát: hết 15 giây tự qua. */ });
    startTimer.current = window.setTimeout(end, 15000);
    const cap = setTimeout(end, 60000);
    return () => { clearTimeout(startTimer.current); clearTimeout(cap); };
  }, []);
  return <div className="intro-screen" aria-hidden="true">
    <video ref={ref} className="intro-video" src={asset('/assets/intro-bluelock.mp4')} autoPlay muted playsInline preload="auto" onEnded={end} onError={end}
      onPlaying={() => clearTimeout(startTimer.current)}/>
  </div>;
}

// Vừa đăng nhập / đăng ký: hết video thì hiện logo TFC VIP "đang tải" khoảng 3 giây rồi mới tới lời nhắc nhấn phím (người dùng 2026-12-05).
// Logo nằm ĐÚNG CHỖ dòng "Nhấn phím bất kì" (giữa, phía dưới, trên khung cuối video — không phủ tối cả màn), hết 3 giây dòng nhắc thay vào.
// Giống màn tải game (index.html .boot-mark): logo xám mờ, vàng dâng từ dưới lên trong 3 giây, vệt sáng lướt.
export const LOGO_LOADING_MS = 3000;
export function LogoLoading({ onDone }: { onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, LOGO_LOADING_MS); return () => clearTimeout(t); }, []);
  const logo = asset('/assets/tfc-vip-logo.webp');
  return <div className="logo-load" role="status" aria-label="Đang tải">
    <div className="logo-load-mark" style={{ '--logo': `url("${logo}")`, '--ms': `${LOGO_LOADING_MS}ms` } as React.CSSProperties}>
      <img className="logo-load-base" src={logo} alt=""/>
      <img className="logo-load-fill" src={logo} alt=""/>
      <span className="logo-load-shine"/>
    </div>
  </div>;
}

// Hết video: chờ người chơi nhấn phím bất kì (điện thoại / chuột: chạm hoặc bấm vào màn hình). Bắt sau 300 ms để cú bấm "Bỏ qua"
// hay phím đang giữ không bị tính luôn. Bắt 'click' (không phải pointerdown) để cú chạm này không rơi xuống nút của bảng mật khẩu.
export function PressAnyKey({ onPress }: { onPress: () => void }) {
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  useEffect(() => {
    let done = false;
    const go = () => { if (!done) { done = true; onPress(); } };
    const t = setTimeout(() => { addEventListener('keydown', go); addEventListener('click', go); }, 300);
    return () => { clearTimeout(t); removeEventListener('keydown', go); removeEventListener('click', go); };
  }, []);
  return <div className="intro-press" role="status"><span>{touch ? 'Chạm vào màn hình để tiếp tục' : 'Nhấn phím bất kì để tiếp tục'}</span></div>;
}

const PIN_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
export function shuffledDigits(rand: () => number = Math.random): string[] {
  const a = [...PIN_DIGITS];
  for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(rand() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; }
  return a;
}

const ShieldLock = () => <svg className="pin-shield" viewBox="0 0 120 140" aria-hidden="true">
  <path d="M60 4 112 20v50c0 34-22 56-52 66C30 126 8 104 8 70V20Z" fill="currentColor"/>
  <path d="M43 66V53a17 17 0 0 1 34 0v13" fill="none" stroke="#f6f6f2" strokeWidth="9"/>
  <rect x="34" y="64" width="52" height="42" rx="3" fill="#f6f6f2"/>
  <circle cx="60" cy="85" r="5.5" fill="currentColor"/>
</svg>;

function PinBoxes({ label, count, active, onPick }: { label?: string; count: number; active: boolean; onPick?: () => void }) {
  return <div className={active ? 'pin-field active' : 'pin-field'} onClick={onPick}>
    {label && <span className="pin-label">{label}</span>}
    <div className="pin-squares" role="status" aria-label={`${label ?? 'Mật khẩu cấp 2'}: đã nhập ${count} / ${PIN_LENGTH} số`}>
      {Array.from({ length: PIN_LENGTH }, (_, i) => <span key={i} className={i < count ? 'on' : undefined}/>)}
    </div>
  </div>;
}

// mode 'verify': đã có mật khẩu → 1 hàng ô. mode 'create': chưa có → hàng "Mật khẩu cấp 2 mới" + hàng "Nhập lại mật khẩu cấp 2 mới",
// khớp nhau mới gửi tạo. mode null: đang hỏi máy chủ (hoặc lỗi, có nút Thử lại). locked: sai 5 lần, đang bị khoá.
export function PinPad({ mode, busy, error, notice, locked, onSubmit, onSignOut, onRetry, help, overVideo }: {
  mode: 'verify' | 'create' | null; busy: boolean; error: string; notice?: string; locked: boolean;
  onSubmit: (pin: string) => void; onSignOut: () => void; onRetry?: () => void; help: React.ReactNode; overVideo?: boolean;
}) {
  const [rows, setRows] = useState<[string, string]>(['', '']);
  const [active, setActive] = useState<0 | 1>(0);
  const [keys, setKeys] = useState(shuffledDigits);
  const [mismatch, setMismatch] = useState(false);
  const creating = mode === 'create';
  const disabled = busy || locked || !mode;
  const reset = () => { setRows(['', '']); setActive(0); setKeys(shuffledDigits()); };
  useEffect(() => { reset(); setMismatch(false); }, [mode]);
  // Đủ số thì tự kiểm tra, không cần bấm Xác nhận (người dùng 2026-12-05): nhập mật khẩu đủ 4 số → gửi luôn;
  // tạo mới: đủ hàng "Mật khẩu cấp 2 mới" → sang hàng nhập lại, đủ hàng nhập lại → so khớp rồi gửi.
  // Chờ 150 ms cho ô thứ 4 kịp sáng; không gọi gửi trong hàm cập nhật state (StrictMode chạy 2 lần → gửi 2 lần).
  const push = (d: string) => {
    if (disabled || rows[active].length >= PIN_LENGTH) return;
    setMismatch(false);
    const next = rows[active] + d;
    const nextRows: [string, string] = active === 0 ? [next, rows[1]] : [rows[0], next];
    setRows(nextRows);
    if (next.length < PIN_LENGTH) return;
    if (creating && active === 0) { setActive(1); return; }   // đủ 4 số mật khẩu mới → sang hàng nhập lại
    setTimeout(() => complete(nextRows), 150);
  };
  // ←: xoá số cuối của hàng đang nhập; hàng nhập lại còn trống thì quay về sửa hàng mật khẩu mới.
  const back = () => {
    if (disabled) return;
    if (active === 1 && !rows[1]) { setActive(0); setRows([rows[0].slice(0, -1), '']); return; }
    setRows(active === 0 ? [rows[0].slice(0, -1), rows[1]] : [rows[0], rows[1].slice(0, -1)]);
  };
  const complete = ([pin, again]: [string, string]) => {
    reset();
    if (creating && pin !== again) { setMismatch(true); return; }
    onSubmit(pin);
  };
  const title = creating ? 'Tạo mật khẩu cấp 2' : 'Nhập mật khẩu cấp 2';
  const sub = creating
    ? `Tài khoản chưa có mật khẩu cấp 2. Chọn ${PIN_LENGTH} số rồi nhập lại để xác nhận trước khi truy cập vào game.`
    : 'Bạn phải nhập mật khẩu cấp 2 trước khi truy cập vào game.';
  const message = mismatch ? 'Hai lần nhập không khớp. Hãy nhập lại mật khẩu cấp 2 mới.' : error;
  // overVideo: nền trong suốt để thấy khung cuối của video intro bên dưới (chỉ phủ lớp tối nhẹ).
  return <div className={overVideo ? 'pin-screen has-video' : 'pin-screen'} role="dialog" aria-modal="true" aria-label={title}>
    <div className="pin-panel">
      <aside className="pin-side">
        <strong>Mật khẩu cấp 2</strong>
        <ShieldLock/>
        <div className="pin-side-foot">
          <p>{help}</p>
          <button type="button" onClick={onSignOut}><LogOut size={14}/>Đăng xuất</button>
        </div>
      </aside>
      <section className="pin-main">
        <h2>{title}</h2>
        <p className="pin-sub">{sub}</p>
        <div className="pin-entry">
          <div className="pin-fields">
            {creating ? <>
              <PinBoxes label="Mật khẩu cấp 2 mới" count={rows[0].length} active={active === 0} onPick={() => { if (!disabled) setActive(0); }}/>
              <PinBoxes label="Nhập lại mật khẩu cấp 2 mới" count={rows[1].length} active={active === 1} onPick={() => { if (!disabled && rows[0].length === PIN_LENGTH) setActive(1); }}/>
            </> : <PinBoxes count={rows[0].length} active/>}
          </div>
          <div className="pin-tools">
            <button type="button" disabled={disabled || (!rows[0] && !rows[1])} onClick={back} aria-label="Xoá số vừa nhập" title="Xoá số vừa nhập"><ArrowLeft size={18}/></button>
            <button type="button" disabled={disabled} onClick={() => setKeys(shuffledDigits())} aria-label="Xáo lại vị trí các số" title="Xáo lại vị trí các số"><Repeat size={17}/></button>
          </div>
        </div>
        <div className="pin-grid" role="group" aria-label="Bàn số (vị trí các số thay đổi ngẫu nhiên)">
          {keys.map(d => <button key={d} type="button" disabled={disabled} onClick={() => push(d)}>{d}</button>)}
        </div>
        <div className="pin-msg">
          {busy && <p className="pin-note" role="status">{mode ? 'Đang kiểm tra…' : 'Đang kiểm tra tài khoản…'}</p>}
          {message && <p className="pin-error" role="alert">{message}</p>}
          {notice && !message && <p className="pin-note" role="status">{notice}</p>}
        </div>
        {!mode && error && onRetry && <button type="button" className="pin-confirm" onClick={onRetry}>Thử lại</button>}
      </section>
    </div>
  </div>;
}
