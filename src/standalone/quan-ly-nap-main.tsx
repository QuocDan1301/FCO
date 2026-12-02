import { StrictMode, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import TopupOrdersAdmin from '../admin/TopupOrdersAdmin';
import StandaloneAuth from './StandaloneAuth';
import AdminMfaGate from '../AdminMfaGate';
import { AdminPage } from './pages';
import { adminTopupOrders } from '../wallet';
// Kiểu của bảng quản lý nạp nằm trong chính component (admin/topup-admin.css), trang chỉ cần khung chung.
import './standalone.css';

// Trang quản lý nạp riêng cho admin (quan-ly-nap.html): duyệt / từ chối đơn nạp, sửa mốc khuyến mãi (src/admin/TopupOrdersAdmin.tsx).
// Máy chủ tự chặn tài khoản không phải admin (fco_require_admin); trang chỉ báo cho dễ hiểu.
function AdminOnly({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'checking' | 'ok' | string>('checking');
  useEffect(() => { void adminTopupOrders('open').then(() => setState('ok')).catch(e => setState(/ADMIN_ONLY|42501/.test(String((e as Error).message)) ? 'Tài khoản này không phải admin.' : (e as Error).message)); }, []);
  if (state === 'checking') return <p>Đang kiểm tra quyền…</p>;
  if (state !== 'ok') return <p className="sa-error">{state}</p>;
  return <>{children}</>;
}

createRoot(document.getElementById('root')!).render(<StrictMode>
  <StandaloneAuth title="Quản lý nạp · TFC VIP" note="Chỉ tài khoản admin vào được.">
    {(session, logout) => <AdminPage email={session.user.email?.replace('@players.fco.invalid', '') ?? ''} logout={logout}><AdminMfaGate><AdminOnly><TopupOrdersAdmin/></AdminOnly></AdminMfaGate></AdminPage>}
  </StandaloneAuth>
</StrictMode>);
