import { useEffect, useSyncExternalStore } from 'react';
import { RefreshCw } from 'lucide-react';
import { CHECK_EVERY_MS, checkForUpdate, currentBuild, onUpdateChange, reloadToLatest, updateReady } from '../update-check';

// Trang Quản trị cài trên điện thoại hay nằm nền nhiều ngày: có bản mới thì hiện thanh báo. Không tự tải lại vì admin có thể đang nhập dở
// (Kho thẻ và Chống gian lận tự chặn đồng bộ khi đang chạy bản cũ).
export default function AdminUpdate() {
  const ready = useSyncExternalStore(onUpdateChange, updateReady);
  useEffect(() => {
    if (!currentBuild()) return;
    const check = () => { if (document.visibilityState === 'visible') void checkForUpdate(); };
    check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, []);
  if (!ready) return null;
  return <div className="pam-update" role="status"><span>Quản trị có bản mới</span>
    <button type="button" className="primary-button" onClick={() => void reloadToLatest()}><RefreshCw size={16}/>Tải lại</button></div>;
}
