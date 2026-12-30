import type { ReactNode } from 'react';
import { asset } from '../asset';
import { money } from '../game';
import { TFC_ICON } from '../tfc';

// Khung của hai trang riêng (nap.html, quan-ly-nap.html) và thẻ đăng nhập — tách khỏi phần lấy dữ liệu để xem thử được với dữ liệu giả.
export function NapPage({ email, logout, fc, tfc, children }: { email: string; logout: ReactNode; fc: number | null; tfc?: number; children: ReactNode }) {
  return <div className="sa-page sa-nap"><div className="sa-card">
    <header className="sa-top">
      <div className="sa-brand"><img className="sa-logo" src={asset('/assets/tfc-vip-logo.webp')} alt=""/><div><h1>{tfc === undefined ? 'Nạp FC' : 'Nạp FC, TFC'}</h1><p>{email}</p></div></div>
      <div className="sa-wallet"><img src={asset('/assets/currency-fc.png')} alt=""/><span><small>FC hiện có</small><b>{fc === null ? '…' : money(fc)}</b></span>
        {tfc !== undefined && <><img src={asset(TFC_ICON)} alt=""/><span className="is-tfc"><small>TFC hiện có</small><b>{money(tfc)}</b></span></>}</div>
      {logout}
    </header>
    {children}
  </div></div>;
}

export function AdminPage({ email, logout, children }: { email: string; logout: ReactNode; children: ReactNode }) {
  return <div className="sa-page sa-wide"><div className="sa-card pack-admin-lite">
    <header className="sa-top"><div className="sa-brand"><img className="sa-logo" src={asset('/assets/tfc-vip-logo.webp')} alt=""/><div><h1>Quản lý nạp</h1><p>{email}</p></div></div>{logout}</header>
    {children}
  </div></div>;
}

export function LoginCard({ title, note, identifier = '', password = '', error = '', busy = false, onIdentifier, onPassword, onSubmit }: {
  title: string; note: string; identifier?: string; password?: string; error?: string; busy?: boolean;
  onIdentifier?: (v: string) => void; onPassword?: (v: string) => void; onSubmit?: () => void }) {
  return <div className="sa-page"><form className="sa-card sa-login" onSubmit={e => { e.preventDefault(); onSubmit?.(); }}>
    <img className="sa-logo" src={asset('/assets/tfc-vip-logo.webp')} alt=""/>
    <h1>{title}</h1><p>{note}</p>
    <label><span>Gmail hoặc tên đăng nhập</span><input value={identifier} onChange={e => onIdentifier?.(e.target.value)} autoComplete="username" spellCheck={false}/></label>
    <label><span>Mật khẩu</span><input type="password" value={password} onChange={e => onPassword?.(e.target.value)} autoComplete="current-password"/></label>
    {error && <p className="sa-error" role="alert">{error}</p>}
    <button type="submit" className="primary-button" disabled={busy || !identifier.trim() || !password}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
  </form></div>;
}
