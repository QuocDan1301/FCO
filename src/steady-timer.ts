// Hẹn giờ vẫn chạy đều khi tab bị ẩn (người dùng 2026-12-26: "khi ẩn tab game thì GLXH cũng dừng lại").
// Tab ẩn: requestAnimationFrame ngừng hẳn, setTimeout / setInterval của trang bị hãm còn 1 lần / giây rồi 1 lần / phút. Đồng hồ trong Worker thì không.
// Không tạo được Worker thì dùng hẹn giờ thường. (Điện thoại khoá màn / chuyển ứng dụng thì hệ điều hành dừng cả trang, không chạy nền được.)
type Entry = { fn: () => void; ms: number; once: boolean; local?: number };
const entries = new Map<number, Entry>();
let worker: Worker | null | undefined, nextId = 0;

function fire(id: number) {
  const entry = entries.get(id);
  if (!entry) return;   // đã huỷ trong lúc tin nhắn đang trên đường
  if (entry.once) entries.delete(id);
  entry.fn();
}
const runLocal = (id: number, entry: Entry) => { entry.local = entry.once ? window.setTimeout(() => fire(id), entry.ms) : window.setInterval(() => fire(id), entry.ms); };
function getWorker() {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./steady-timer.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<number>) => fire(e.data);
    // Tệp Worker không tải được: chuyển mọi hẹn giờ đang chờ sang trang.
    worker.onerror = () => { worker?.terminate(); worker = null; for (const [id, entry] of entries) if (entry.local === undefined) runLocal(id, entry); };
  } catch { worker = null; }
  return worker;
}
function add(fn: () => void, ms: number, once: boolean) {
  const id = ++nextId, entry: Entry = { fn, ms, once }, w = getWorker();
  entries.set(id, entry);
  if (w) w.postMessage({ id, ms, once }); else runLocal(id, entry);
  return () => {
    if (!entries.delete(id)) return;
    if (entry.local !== undefined) { clearTimeout(entry.local); clearInterval(entry.local); } else worker?.postMessage({ id });
  };
}
/** Như setInterval / setTimeout nhưng chạy đúng giờ cả khi tab ẩn; trả hàm huỷ. */
export const steadyInterval = (fn: () => void, ms: number) => add(fn, ms, false);
export const steadyTimeout = (fn: () => void, ms: number) => add(fn, ms, true);
