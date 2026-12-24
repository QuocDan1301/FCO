import { StrictMode, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Gamepad2 } from 'lucide-react';
import AdminPanel from '../AdminPanel';
import type { AdminTab } from '../AdminPanel';
import AdminMfaGate from '../AdminMfaGate';
import StandaloneAuth from './StandaloneAuth';
import { adminTopupOrders } from '../wallet';
import '../styles.css';
import '../tickbox.css';
import './standalone.css';

// Trang Quản trị riêng (quan-tri.html, người dùng 2026-12-05): toàn bộ Quản trị FC (thống kê, tài khoản, đơn nạp, sổ cái FC, gift code,
// chống gian lận, bất thường, nghi clone, kho thẻ, bảo trì) chạy ở trang này thay vì cửa sổ trong game. Cùng tên miền với game nên
// đã đăng nhập trong game là vào thẳng; phải qua mã 2 lớp (AdminMfaGate) như trước. Máy chủ vẫn kiểm tra quyền admin ở mọi lệnh.
// #guard, #accounts… trên địa chỉ mở thẳng mục đó (nút khiên Chống gian lận trong game mở #guard).
const TABS: AdminTab[] = ['stats', 'accounts', 'topup', 'fc', 'gift', 'verify', 'mycard', 'guard', 'audit', 'clones', 'maintenance', 'inventory', 'odds', 'rates'];
const hashTab = (): AdminTab | undefined => { const h = location.hash.slice(1) as AdminTab; return TABS.includes(h) ? h : undefined; };

function AdminOnly({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'checking' | 'ok' | string>('checking');
  useEffect(() => { void adminTopupOrders('open').then(() => setState('ok')).catch(e => setState(/ADMIN_ONLY|42501/.test(String((e as Error).message)) ? 'Tài khoản này không phải admin.' : (e as Error).message)); }, []);
  if (state === 'checking') return <div className="sa-page"><div className="sa-card"><p>Đang kiểm tra quyền…</p></div></div>;
  if (state !== 'ok') return <div className="sa-page"><div className="sa-card"><p className="sa-error">{state}</p></div></div>;
  return <>{children}</>;
}

function Admin({ email, logout }: { email: string; logout: ReactNode }) {
  // Game mở lại cùng tab với #mục khác (window.open cùng tên): đổi mục theo địa chỉ.
  const [tab, setTab] = useState(() => ({ id: hashTab(), n: 0 }));
  useEffect(() => { const change = () => setTab(t => ({ id: hashTab() ?? t.id, n: t.n + 1 })); addEventListener('hashchange', change); return () => removeEventListener('hashchange', change); }, []);
  const account = <div className="pa-admin-account">
    <span title="Tài khoản admin đang đăng nhập">{email}</span>
    <a className="secondary-button" href={import.meta.env.BASE_URL}><Gamepad2 size={15}/>Vào game</a>
    {logout}
  </div>;
  return <AdminPanel key={tab.n} initialTab={tab.id} account={account}/>;
}

createRoot(document.getElementById('root')!).render(<StrictMode>
  <StandaloneAuth title="Quản trị · TFC VIP" note="Chỉ tài khoản admin vào được.">
    {(session, logout) => <AdminMfaGate><AdminOnly><Admin email={session.user.email?.replace('@players.fco.invalid', '') ?? ''} logout={logout}/></AdminOnly></AdminMfaGate>}
  </StandaloneAuth>
</StrictMode>);
