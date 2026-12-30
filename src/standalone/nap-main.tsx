import { StrictMode, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import TopUp from '../TopUp';
import StandaloneAuth from './StandaloneAuth';
import { fetchWallet } from '../wallet';
import { NapPage } from './pages';
import './standalone.css';
import './nap.css';

// Trang nạp FC riêng (nap.html): đăng nhập → tạo đơn nạp / theo dõi đơn (src/TopUp.tsx, migration 202611200002_fco_topup_orders.sql).
function Wallet({ email, logout }: { email: string; logout: ReactNode }) {
  const [fc, setFc] = useState<number | null>(null), [tfc, setTfc] = useState<number>();
  const load = () => { void fetchWallet(0).then(w => { setFc(w.fc); setTfc(w.tfc); }).catch(() => {}); };
  useEffect(load, []);
  return <NapPage email={email} logout={logout} fc={fc} tfc={tfc}><TopUp online onCredited={load}/></NapPage>;
}

createRoot(document.getElementById('root')!).render(<StrictMode>
  <StandaloneAuth title="Nạp FC · TFC VIP" note="Đăng nhập bằng tài khoản game để nạp FC.">
    {(session, logout) => <Wallet email={session.user.email?.replace('@players.fco.invalid', '') ?? ''} logout={logout}/>}
  </StandaloneAuth>
</StrictMode>);
