import { useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronRight, KeyRound } from 'lucide-react';
import { adminMfaError, adminTotpFactor, verifyAdminTotp } from './admin-mfa';
import { changePassword } from './wallet';
import type { ChangePasswordResult } from './wallet-state';

// Cài đặt → Tài khoản → Đổi mật khẩu (người dùng 2026-12-24). Máy chủ: 202612240029_fco_change_password.sql — kiểm mật khẩu hiện tại, admin phải qua
// mã Google Authenticator, đổi xong thì các máy khác bị đăng xuất, máy này chơi tiếp.
export const PASSWORD_MIN = 8, ADMIN_PASSWORD_MIN = 12, PASSWORD_MAX_BYTES = 72;
export function newPasswordError(old: string, next: string, again: string, admin: boolean): string {
  const min = admin ? ADMIN_PASSWORD_MIN : PASSWORD_MIN;
  if ([...next].length < min) return `Mật khẩu mới cần ít nhất ${min} ký tự.`;
  if (new TextEncoder().encode(next).length > PASSWORD_MAX_BYTES) return 'Mật khẩu mới quá dài. Hãy đặt ngắn hơn.';
  if (next === old) return 'Mật khẩu mới phải khác mật khẩu hiện tại.';
  if (next !== again) return 'Mật khẩu nhập lại chưa khớp.';
  return '';
}
export function changePasswordMessage(r: ChangePasswordResult, admin: boolean): string {
  switch (r.reason) {
    case 'wrong': return r.left ? `Mật khẩu hiện tại chưa đúng. Còn ${r.left} lần thử.` : 'Mật khẩu hiện tại chưa đúng. Hãy đợi 15 phút rồi thử lại.';
    case 'wait': return `Nhập sai quá nhiều lần. Hãy đợi ${r.wait ?? 15} phút rồi thử lại.`;
    case 'mfa': return 'Cần nhập mã Google Authenticator trước khi đổi mật khẩu.';
    case 'same': return 'Mật khẩu mới phải khác mật khẩu hiện tại.';
    case 'long': return 'Mật khẩu mới quá dài. Hãy đặt ngắn hơn.';
    case 'short': return `Mật khẩu mới cần ít nhất ${admin ? ADMIN_PASSWORD_MIN : PASSWORD_MIN} ký tự.`;
    default: return 'Chưa đổi được mật khẩu. Hãy thử lại.';
  }
}

export default function ChangePassword({ admin = false }: { admin?: boolean }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [visible, setVisible] = useState(false);
  const [old, setOld] = useState(''), [next, setNext] = useState(''), [again, setAgain] = useState(''), [code, setCode] = useState('');
  const [error, setError] = useState(''), [done, setDone] = useState(false);
  const clear = () => { setOld(''); setNext(''); setAgain(''); setCode(''); setVisible(false); };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const wrong = newPasswordError(old, next, again, admin);
    if (wrong) { setError(wrong); return; }
    if (admin && code.length !== 6) { setError('Nhập đủ 6 số đang hiện trong Google Authenticator.'); return; }
    setBusy(true); setError('');
    try {
      if (admin) {
        try {
          const factor = await adminTotpFactor();
          if (!factor) { setError('Tài khoản admin chưa cài Google Authenticator. Mở trang Quản trị để cài mã trước.'); return; }
          await verifyAdminTotp(factor, code);
        } catch (e) { setCode(''); setError(adminMfaError(e)); return; }
      }
      const r = await changePassword(old, next);
      if (!r.ok) { setCode(''); if (r.reason === 'wrong') setOld(''); setError(changePasswordMessage(r, admin)); return; }
      clear(); setDone(true); setOpen(false);
    } catch (e) { setCode(''); setError(e instanceof Error ? e.message : 'Chưa đổi được mật khẩu. Hãy thử lại.'); } finally { setBusy(false); }
  };
  const field = (label: string, value: string, set: (v: string) => void, auto: string) => <label>{label}
    <input type={visible ? 'text' : 'password'} autoComplete={auto} required maxLength={72} value={value} onChange={e => set(e.target.value)}/></label>;
  return <div className="st-password">
    <button type="button" className="settings-help" aria-expanded={open} onClick={() => { setOpen(v => !v); setDone(false); setError(''); clear(); }}><KeyRound size={17}/>Đổi mật khẩu<ChevronRight size={16}/></button>
    {done && <p className="st-password-done" role="status">Đã đổi mật khẩu. Các máy khác đã bị đăng xuất.</p>}
    {open && <form onSubmit={e => void submit(e)}>
      {field('Mật khẩu hiện tại', old, setOld, 'current-password')}
      {field(`Mật khẩu mới (từ ${admin ? ADMIN_PASSWORD_MIN : PASSWORD_MIN} ký tự)`, next, setNext, 'new-password')}
      {field('Nhập lại mật khẩu mới', again, setAgain, 'new-password')}
      {admin && <label>Mã Google Authenticator (6 số)
        <input inputMode="numeric" autoComplete="one-time-code" required maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}/></label>}
      <label className="st-password-show"><input type="checkbox" checked={visible} onChange={e => setVisible(e.target.checked)}/>Hiện mật khẩu</label>
      {error && <p className="st-password-error" role="alert">{error}</p>}
      <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Đang đổi…' : 'Đổi mật khẩu'}</button>
    </form>}
  </div>;
}
