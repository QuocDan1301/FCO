import { useCallback, useEffect, useRef, useState } from 'react';
import type { SimDone, SimJob, SimMessage } from './sim.worker';

// Một luồng mô phỏng chạy nền; gọi run() lần nữa hoặc đóng trang thì bỏ lần đang chạy.
export function useSim() {
  const worker = useRef<Worker | null>(null), job = useRef(0);
  const [state, setState] = useState<{ busy: boolean; progress: number; done: SimDone | null; error: string }>({ busy: false, progress: 0, done: null, error: '' });
  const stop = useCallback(() => { worker.current?.terminate(); worker.current = null; job.current++; }, []);
  const cancel = useCallback(() => { stop(); setState(s => ({ ...s, busy: false })); }, [stop]);
  const run = useCallback((task: Omit<SimJob, 'id'>) => {
    stop();
    const id = job.current, w = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w; setState({ busy: true, progress: 0, done: null, error: '' });
    w.onmessage = ({ data }: MessageEvent<SimMessage>) => {
      if (data.id !== job.current) return;
      if ('progress' in data) return setState(s => ({ ...s, progress: data.progress }));
      stop(); setState('error' in data ? { busy: false, progress: 0, done: null, error: data.error } : { busy: false, progress: 1, done: data, error: '' });
    };
    w.onerror = () => { if (id !== job.current) return; stop(); setState({ busy: false, progress: 0, done: null, error: 'Trình duyệt không chạy được mô phỏng. Hãy tải lại trang.' }); };
    w.postMessage({ ...task, id } satisfies SimJob);
  }, [stop]);
  useEffect(() => stop, [stop]);
  return { ...state, run, cancel };
}
