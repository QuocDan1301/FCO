import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { adminMfaError, adminMfaStep, enrollAdminTotp, verifyAdminTotp } from './admin-mfa';
import type { AdminMfaStep } from './admin-mfa';
import './admin/admin-mfa.css';

// Cửa vào trang Quản trị: phải nhập mã Google Authenticator (lần đầu thì cài mã bằng QR) mới hiện các mục admin.
export default function AdminMfaGate({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  const [step, setStep] = useState<AdminMfaStep | null>(null);
  const [enroll, setEnroll] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    adminMfaStep().then(s => { if (alive) setStep(s); }).catch(e => { if (alive) { setError(adminMfaError(e)); setStep({ kind: 'enroll' }); } });
    return () => { alive = false; };
  }, []);
  useEffect(() => { if (!onClose) return; const key = (event: KeyboardEvent) => event.key === 'Escape' && onClose(); addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [onClose]);

  if (step?.kind === 'ok') return <>{children}</>;

  const startEnroll = async () => {
    setBusy(true); setError('');
    try { setEnroll(await enrollAdminTotp()); } catch (e) { setError(adminMfaError(e)); } finally { setBusy(false); }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const factorId = step?.kind === 'verify' ? step.factorId : enroll?.factorId;
    if (!factorId || !/^\d{6}$/.test(code.replace(/\s+/g, ''))) { setError('Nhập đủ 6 số đang hiện trong Google Authenticator.'); return; }
    setBusy(true); setError('');
    try { await verifyAdminTotp(factorId, code); setStep({ kind: 'ok' }); } catch (e) { setError(adminMfaError(e)); setCode(''); } finally { setBusy(false); }
  };
  const codeForm = <form className="amfa-form" onSubmit={submit}>
    <input value={code} onChange={e => setCode(e.target.value.replace(/[^\d\s]/g, '').slice(0, 7))} inputMode="numeric" autoComplete="one-time-code" placeholder="000000" aria-label="Mã 6 số" autoFocus/>
    <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Đang kiểm tra…' : 'Xác nhận'}</button>
  </form>;

  return <div className="amfa" role="dialog" aria-modal="true" aria-label="Xác thực 2 lớp cho admin">
    <div className="amfa-card">
      {onClose && <button className="icon-button amfa-close" onClick={onClose} aria-label="Đóng"><X/></button>}
      <ShieldCheck size={36} className="amfa-icon" aria-hidden="true"/>
      <h1>Xác thực 2 lớp</h1>
      {!step ? <p>Đang kiểm tra…</p>
        : step.kind === 'verify' ? <>
          <p>Mở ứng dụng <b>Google Authenticator</b> trên điện thoại, nhập mã 6 số của <b>TFC VIP</b>.</p>
          {codeForm}
        </>
        : !enroll ? <>
          <p>Mọi thao tác admin giờ cần mã từ điện thoại. Cài một lần: tải <b>Google Authenticator</b> (hoặc Microsoft Authenticator, Authy) rồi bấm nút dưới để lấy mã QR.</p>
          <button className="primary-button" onClick={() => void startEnroll()} disabled={busy}>{busy ? 'Đang tạo…' : 'Lấy mã QR'}</button>
        </>
        : <>
          <p>Trong ứng dụng, bấm <b>+</b> → <b>Quét mã QR</b> và quét ảnh này. Không quét được thì chọn nhập khoá và gõ dòng chữ bên dưới.</p>
          <img className="amfa-qr" src={enroll.qr} alt="Mã QR cài Google Authenticator"/>
          <code className="amfa-secret">{enroll.secret}</code>
          <p className="amfa-note">Không gửi ảnh QR hay khoá này cho ai. Ai có nó sẽ tạo được mã admin.</p>
          <p>Nhập mã 6 số ứng dụng vừa hiện để hoàn tất:</p>
          {codeForm}
        </>}
      {error && <p className="amfa-error" role="alert">{error}</p>}
    </div>
  </div>;
}