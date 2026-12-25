import { StrictMode, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './install';
import AdminApp from './AdminApp';
import AdminMfaGate from '../AdminMfaGate';
import StandaloneAuth from './StandaloneAuth';
import { adminTopupOrders } from '../wallet';
import '../styles.css';
import '../tickbox.css';
import './standalone.css';

// Trang Quản trị riêng (quan-tri.html, người dùng 2026-12-05): toàn bộ Quản trị FC (thống kê, tài khoản, đơn nạp, sổ cái FC, gift code,
// chống gian lận, bất thường, nghi clone, kho thẻ, bảo trì) chạy ở trang này thay vì cửa sổ trong game. Cùng tên miền với game nên
// đã đăng nhập trong game là vào thẳng; phải qua mã 2 lớp (AdminMfaGate) như trước. Máy chủ vẫn kiểm tra quyền admin ở mọi lệnh.
// #guard, #accounts… trên địa chỉ mở thẳng mục đó (AdminApp.tsx). Có bố cục điện thoại (admin-mobile.css) và cài về máy được (install.ts).
function AdminOnly({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'checking' | 'ok' | string>('checking');
  useEffect(() => { void adminTopupOrders('open').then(() => setState('ok')).catch(e => setState(/ADMIN_ONLY|42501/.test(String((e as Error).message)) ? 'Tài khoản này không phải admin.' : (e as Error).message)); }, []);
  if (state === 'checking') return <div className="sa-page"><div className="sa-card"><p>Đang kiểm tra quyền…</p></div></div>;
  if (state !== 'ok') return <div className="sa-page"><div className="sa-card"><p className="sa-error">{state}</p></div></div>;
  return <>{children}</>;
}

createRoot(document.getElementById('root')!).render(<StrictMode>
  <StandaloneAuth title="Quản trị · TFC VIP" note="Chỉ tài khoản admin vào được.">
    {(session, logout) => <AdminMfaGate><AdminOnly><AdminApp email={session.user.email?.replace('@players.fco.invalid', '') ?? ''} logout={logout}/></AdminOnly></AdminMfaGate>}
  </StandaloneAuth>
</StrictMode>);
