import { useState, useSyncExternalStore } from 'react';
import { Download, X } from 'lucide-react';
import { currentInstallWay, onInstallChange, promptInstall } from './install';
import type { InstallWay } from './install';

const HIDE_KEY = 'fco-admin-install-hide';
const STEPS: Record<Exclude<InstallWay, 'done' | 'prompt'>, string[]> = {
  ios: ['Bấm nút Chia sẻ (ô vuông có mũi tên lên) của Safari.', 'Chọn “Thêm vào MH chính”.', 'Bấm Thêm.'],
  'ios-other': ['Bấm nút Chia sẻ ở thanh địa chỉ.', 'Chọn “Thêm vào MH chính”. Không thấy thì mở trang này bằng Safari.', 'Bấm Thêm.'],
  'in-app': ['Bấm nút ba chấm của Zalo / Facebook.', 'Chọn “Mở bằng trình duyệt”.', 'Ở trình duyệt, bấm lại nút Cài về máy.'],
  manual: ['Bấm nút ba chấm ⋮ của trình duyệt.', 'Chọn “Thêm vào màn hình chính” hoặc “Cài đặt ứng dụng”.', 'Bấm Cài đặt.'],
};

// card: thẻ mời cài ở đầu trang (đóng được, nhớ trên máy). Không có card: nút trong trang Tất cả mục / đầu trang máy tính.
export default function AdminInstall({ card = false }: { card?: boolean }) {
  const way = useSyncExternalStore(onInstallChange, currentInstallWay);
  const [steps, setSteps] = useState(false);
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(HIDE_KEY) === '1'; } catch { return false; } });
  if (way === 'done' || (card && hidden)) return null;
  const install = () => { if (way === 'prompt') void promptInstall(); else setSteps(s => !s); };
  const hide = () => { setHidden(true); try { localStorage.setItem(HIDE_KEY, '1'); } catch { /* chỉ ẩn trong phiên */ } };
  const guide = steps && way !== 'prompt' && <ol className="pam-steps">{STEPS[way].map(s => <li key={s}>{s}</li>)}</ol>;
  if (!card) return <div className="pam-install"><button type="button" className="secondary-button" aria-expanded={way === 'prompt' ? undefined : steps} onClick={install}><Download size={16}/>Cài về máy</button>{guide}</div>;
  return <aside className="pam-card" aria-label="Cài trang Quản trị về máy">
    <div><b>Cài Quản trị về máy</b><button type="button" className="primary-button" onClick={install}><Download size={16}/>Cài</button>
      <button type="button" className="icon-button" aria-label="Ẩn lời mời cài" onClick={hide}><X size={18}/></button></div>
    {guide}
  </aside>;
}
