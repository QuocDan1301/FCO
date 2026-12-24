import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { LogOut } from 'lucide-react';
import { accountClient, accountError } from '../account-client';
import { loginIdentity } from '../account-identity';
import { OTHER_DEVICE_EVENT, OTHER_DEVICE_MESSAGE, takeOtherDevice } from '../session-guard';
import { LoginCard } from './pages';

// Đăng nhập cho trang riêng (nap.html, quan-ly-nap.html, quan-tri.html). Đăng nhập / đăng xuất ở đây không đẩy game ở nơi khác ra (session-guard.ts).
// Cùng tên miền với game nên đã đăng nhập trong game là vào thẳng
// (dùng chung phiên Supabase lưu trên trình duyệt). Người dùng tự gõ tài khoản / mật khẩu của mình.
export default function StandaloneAuth({ title, note, children }: { title: string; note: string; children: (session: Session, logout: ReactNode) => ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(takeOtherDevice);
  useEffect(() => {
    if (!accountClient) { setSession(null); return; }
    void accountClient.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = accountClient.auth.onAuthStateChange((_e, s) => setSession(s));
    // 1 tài khoản – 1 thiết bị: bị out vì đăng nhập ở thiết bị khác thì hiện lý do ở ô đăng nhập.
    const kicked = () => { setError(takeOtherDevice() || OTHER_DEVICE_MESSAGE); };
    window.addEventListener(OTHER_DEVICE_EVENT, kicked);
    return () => { data.subscription.unsubscribe(); window.removeEventListener(OTHER_DEVICE_EVENT, kicked); };
  }, []);
  if (!accountClient) return <div className="sa-page"><div className="sa-card"><h1>{title}</h1><p className="sa-error">Chưa cấu hình máy chủ.</p></div></div>;
  if (session === undefined) return <div className="sa-page"><div className="sa-card"><p>Đang tải…</p></div></div>;
  const logout = <button type="button" className="sa-logout" onClick={() => void accountClient!.auth.signOut({ scope: 'local' })}><LogOut size={15}/>Đăng xuất</button>;
  if (session) return <>{children(session, logout)}</>;
  const login = async () => {
    setBusy(true); setError('');
    try {
      const { error: e } = await accountClient!.auth.signInWithPassword({ email: loginIdentity(identifier), password });
      if (e) setError(accountError(e));
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return <LoginCard title={title} note={note} identifier={identifier} password={password} error={error} busy={busy} onIdentifier={setIdentifier} onPassword={setPassword} onSubmit={() => void login()}/>;
}
