import { useEffect, useState } from 'react';

// Nền trang chủ theo giờ (người dùng 2026-12-09): 18:00–05:59 dùng ảnh cảnh ban đêm, 06:00–17:59 dùng ảnh cảnh ban ngày.
// Tính theo đồng hồ trên máy người chơi (mình tự chọn: không cần hỏi máy chủ, người chơi ở múi giờ nào thì trời tối theo giờ ở đó).
export const HOME_DAY_START = 6;
export const HOME_NIGHT_START = 18;
export const isHomeNight = (at: Date = new Date()) => { const h = at.getHours(); return h >= HOME_NIGHT_START || h < HOME_DAY_START; };
// Số mili giây tới lần đổi nền kế tiếp (06:00 hoặc 18:00 gần nhất phía sau), để trang đang mở tự đổi đúng giờ mà không cần tải lại.
export function msToHomeSwitch(at: Date = new Date()) {
  const next = new Date(at);
  const h = at.getHours();
  next.setHours(h < HOME_DAY_START ? HOME_DAY_START : h < HOME_NIGHT_START ? HOME_NIGHT_START : HOME_DAY_START + 24, 0, 0, 0);
  return next.getTime() - at.getTime();
}

// Trang đang mở qua mốc 06:00 / 18:00 thì tự đổi nền: hẹn giờ tới đúng mốc kế tiếp (+1 giây cho chắc đã qua mốc), và xét lại khi quay lại tab
// (máy ngủ / tab ẩn làm hẹn giờ trễ).
export function useHomeNight() {
  const [night, setNight] = useState(() => isHomeNight());
  useEffect(() => {
    let timer = 0;
    const sync = () => { setNight(isHomeNight()); clearTimeout(timer); timer = window.setTimeout(sync, msToHomeSwitch() + 1000); };
    const onVisible = () => { if (document.visibilityState === 'visible') sync(); };
    sync();
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, []);
  return night;
}
