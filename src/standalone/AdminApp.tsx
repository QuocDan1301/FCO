import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Gamepad2 } from 'lucide-react';
import AdminPanel from '../AdminPanel';
import type { AdminTab } from '../AdminPanel';
import AdminInstall from './AdminInstall';
import AdminUpdate from './AdminUpdate';

// Nội dung trang Quản trị sau khi đã qua đăng nhập + mã 2 lớp (quan-tri-main.tsx). #guard, #accounts… trên địa chỉ mở thẳng mục đó.
const TABS: AdminTab[] = ['stats', 'accounts', 'topup', 'fc', 'gift', 'verify', 'mycard', 'anniv', 'feedback', 'guard', 'audit', 'clones', 'maintenance', 'inventory', 'odds', 'rates'];
const hashTab = (): AdminTab | undefined => { const h = location.hash.slice(1) as AdminTab; return TABS.includes(h) ? h : undefined; };

export default function AdminApp({ email, logout }: { email: string; logout: ReactNode }) {
  // Game mở lại cùng tab với #mục khác (window.open cùng tên), hoặc bấm Quay lại: đổi mục theo địa chỉ.
  const [tab, setTab] = useState(() => ({ id: hashTab(), n: 0 }));
  useEffect(() => { const change = () => setTab(t => ({ id: hashTab() ?? t.id, n: t.n + 1 })); addEventListener('hashchange', change); return () => removeEventListener('hashchange', change); }, []);
  const account = <div className="pa-admin-account">
    <span title="Tài khoản admin đang đăng nhập">{email}</span>
    <AdminInstall/>
    <a className="secondary-button" href={import.meta.env.BASE_URL}><Gamepad2 size={15}/>Vào game</a>
    {logout}
  </div>;
  return <><AdminPanel key={tab.n} initialTab={tab.id} account={account} notice={<AdminInstall card/>}/><AdminUpdate/></>;
}
