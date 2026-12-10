import { useState } from 'react';
import type { FormEvent } from 'react';
import { ShieldCheck } from 'lucide-react';
import { asset } from './asset';
import { ZALO_GROUP } from './config';
import ZaloIcon from './ZaloIcon';
import { MAINTENANCE_CHANGED } from './maintenance-state';
import { formatVerifyCode, normalizeVerifyCode, verifyCodeComplete, verifyResultMessage } from './account-verify';
import { verifyRedeem } from './wallet';

// Popup chặn ngay khi vào game (người dùng 2026-12-10): tài khoản chưa xác nhận phải nhập mã admin cấp; có nút Zalo để xin mã.
// Nhập đúng → báo useMaintenance hỏi lại máy chủ → verified = true → đi tiếp intro / mật khẩu cấp 2 / game.
export default function VerifyGate({ name, onSignOut }: { name: string; onSignOut: () => Promise<void> }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!verifyCodeComplete(code)) { setError('Mã gồm 10 ký tự (chữ và số), dạng XXXXX-XXXXX.'); return; }
    setBusy(true); setError('');
    try {
      const result = await verifyRedeem(normalizeVerifyCode(code));
      if (result.ok) { window.dispatchEvent(new Event(MAINTENANCE_CHANGED)); return; }
      setError(verifyResultMessage(result));
    } catch (e) { setError((e as Error).message || 'Không kết nối được máy chủ. Hãy thử lại.'); }
    finally { setBusy(false); }
  }
  async function signOut() {
    if (signingOut) return;
    setSigningOut(true); setError('');
    try { await onSignOut(); }
    catch { setError('Chưa đăng xuất được. Kiểm tra kết nối rồi thử lại.'); setSigningOut(false); }
  }
  return <main className="account-screen account-paused-screen" data-ui="account">
    <img className="account-background" src={asset('/assets/login-background.webp')} alt="" aria-hidden="true"/>
    <form className="account-paused account-verify" role="alertdialog" aria-modal="true" aria-labelledby="account-verify-title" aria-describedby="account-verify-text" onSubmit={e => void submit(e)}>
      <ShieldCheck className="account-verify-icon" size={34} aria-hidden="true"/>
      <h2 id="account-verify-title">Xác nhận tài khoản</h2>
      <p id="account-verify-text">Chào <b>{name}</b>! Tài khoản cần <b>mã xác nhận do admin cấp</b> mới vào được game. Nhắn admin qua Zalo để nhận mã, rồi nhập vào ô dưới đây.</p>
      <label className="account-verify-field" htmlFor="account-verify-code">Mã xác nhận
        <input id="account-verify-code" value={code} onChange={e => setCode(formatVerifyCode(e.target.value))} placeholder="XXXXX-XXXXX" maxLength={14}
          autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} autoFocus disabled={busy}/>
      </label>
      {error && <p role="alert" className="account-error">{error}</p>}
      <button className="account-primary" type="submit" disabled={busy || !verifyCodeComplete(code)}>{busy ? 'Đang kiểm tra…' : 'Xác nhận'}</button>
      <a className="account-verify-zalo" href={ZALO_GROUP} target="_blank" rel="noopener noreferrer"><ZaloIcon size={26}/><span>Liên hệ admin qua Zalo</span></a>
      <button className="account-guest" type="button" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</button>
    </form>
  </main>;
}
