import { useEffect, useRef, useState } from 'react';
import { JACKPOT_ROLL_MS, rollTo, rollValue, rollWarm, type JackpotRoll } from './vqtg';

// Số quỹ chạy đều từ số đang hiện tới số mới (luật rollTo / rollValue của quỹ Jackpot). format: cách ghi số (mặc định 1.234.567).
// memo: tên nhớ số quỹ lần trước trong bộ nhớ trang; vào lại sự kiện thì số bắt đầu từ số cũ rồi chạy lên số hiện tại (không đứng im, không nhảy từ 0) — người dùng 2026-11-24.
// warm: chưa có số cũ thì số đầu tiên bắt đầu thấp hơn chừng này (≈ mức quỹ tăng trong 30 giây, rollWarm) rồi chạy lên, khỏi đứng im tới lần hỏi máy chủ sau.
// ms: thời gian chạy tới số mới, đặt xấp xỉ khoảng cách giữa hai lần hỏi máy chủ.
const memos = new Map<string, number>();
export default function RollingNumber({ value, format = n => n.toLocaleString('vi-VN'), memo, warm = 0, ms = JACKPOT_ROLL_MS }: { value: number; format?: (n: number) => string; memo?: string; warm?: number; ms?: number }) {
  const old = memo ? memos.get(memo) : undefined;
  const roll = useRef<JackpotRoll>(old !== undefined && old > 0 && value >= old ? { from: old, to: value, start: Date.now() } : old === undefined && value > 0 && warm > 0 ? rollWarm(value, warm, Date.now()) : { from: value, to: value, start: 0 });
  const [shown, setShown] = useState(() => rollValue(roll.current, Date.now(), ms));
  useEffect(() => {
    // Chưa tải xong (0) mà đã có số cũ: giữ số cũ, chờ số thật.
    if (value === 0 && memo && memos.has(memo)) return;
    const now = Date.now();
    // Số thật đầu tiên (đang hiện 0, chưa nhớ số cũ): chạy lên từ số thấp hơn một chút thay vì nhảy thẳng rồi đứng im.
    roll.current = warm > 0 && value > 0 && rollValue(roll.current, now, ms) <= 0 && !(memo && memos.has(memo)) ? rollWarm(value, warm, now) : rollTo(roll.current, value, now, ms);
    if (memo && value > 0) memos.set(memo, value);
    setShown(rollValue(roll.current, now, ms));
  }, [value, memo, warm, ms]);
  useEffect(() => {
    const id = setInterval(() => { const r = roll.current; if (r.from !== r.to) setShown(rollValue(r, Date.now(), ms)); }, 250);
    return () => clearInterval(id);
  }, [ms]);
  return <>{format(shown)}</>;
}
