import { useCallback, useEffect, useState } from 'react';
import type { Pack } from '../game';
import { fetchPackOdds } from './api';
import type { PackOdds } from './api';

/** Tỷ lệ máy chủ đang dùng cho gói. Chưa tải xong hoặc lỗi thì data = null: không bao giờ hiện tạm tỷ lệ có thể sai. */
export function usePackOdds(pack: Pack, online: boolean, version: number | null = null) {
  const ask = online && !pack.choose && !pack.voucher;
  const [state, setState] = useState<{ data: PackOdds | null; error: string }>({ data: ask ? null : { active: null, lots: [], odds: null }, error: '' });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!ask) { setState({ data: { active: null, lots: [], odds: null }, error: '' }); return; }
    let alive = true;
    setState({ data: null, error: '' });
    fetchPackOdds(pack.id, version).then(data => { if (alive) setState({ data, error: '' }); }, e => { if (alive) setState({ data: null, error: (e as Error).message }); });
    return () => { alive = false; };
  }, [ask, pack.id, version, tries]);
  const retry = useCallback(() => setTries(n => n + 1), []);
  return { ...state, retry };
}
