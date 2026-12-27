// Đồng hồ chạy trong Worker cho steady-timer.ts: nhận { id, ms, once } để bật, { id } để tắt; tới giờ thì gửi lại id.
type Ask = { id: number; ms?: number; once?: boolean };
const timers = new Map<number, ReturnType<typeof setInterval>>();
self.onmessage = (e: MessageEvent<Ask>) => {
  const { id, ms, once } = e.data, old = timers.get(id);
  if (old !== undefined) { clearInterval(old); timers.delete(id); }
  if (ms === undefined) return;
  timers.set(id, setInterval(() => { if (once) { clearInterval(timers.get(id)); timers.delete(id); } self.postMessage(id); }, ms));
};
