import { secureRandom, simulate, simulateSessions } from './engine';
import type { Compiled, DupMode, SimResult } from './engine';

// Mô phỏng mở thẻ chạy nền, không khoá giao diện. Chỉ nhận dữ liệu tỷ lệ, không có kết nối tới máy chủ hay kho của ai.
// sessions: thêm giá trị trung bình 10 và 100 lượt đầu của người chơi mới (dùng cho phần Giá trị kỳ vọng).
export type SimJob = { id: number; compiled: Compiled; modes: DupMode[]; n: number; sessions?: boolean };
export type Session = { size: number; mean: number; se: number };
export type SimDone = { results: SimResult[]; sessions: Session[]; ms: number };
export type SimMessage = { id: number; progress: number } | ({ id: number } & SimDone) | { id: number; error: string };
const post = (m: SimMessage) => (self as unknown as { postMessage: (m: SimMessage) => void }).postMessage(m);
self.onmessage = (event: MessageEvent<SimJob>) => {
  const { id, compiled, modes, n, sessions } = event.data, start = performance.now(), rand = secureRandom();
  try {
    const results = modes.map((mode, i) => simulate({ ...compiled, dup: { ...compiled.dup, mode } }, n, rand, done => post({ id, progress: (i * n + done) / (modes.length * n) })));
    const extra = sessions ? [[10, 4000], [100, 600]].map(([size, players]) => ({ size, ...simulateSessions(compiled, size, players, rand) })) : [];
    post({ id, results, sessions: extra, ms: performance.now() - start });
  } catch (e) { post({ id, error: (e as Error).message }); }
};
