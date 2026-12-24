// Huy hiệu vương miện cạnh tên HLV hạng Imperial (nạp đủ 500.000 FC, migration 202612230004_fco_imperial.sql) ở các bảng xếp hạng, đội hình, tin LIVE.
// Các bảng chỉ trả tên + hiệu ứng nên game hỏi riêng danh sách tên công khai của HLV Imperial (fco_imperial_names) rồi tra theo tên;
// nhờ vậy không phải sửa hơn chục hàm bảng xếp hạng trên máy chủ. Danh sách tải khi huy hiệu đầu tiên xuất hiện, làm mới sau mỗi 5 phút.
// Máy chủ chưa chạy migration (hoặc chưa đăng nhập) thì lệnh lỗi → coi như chưa có ai, không báo gì.
// Tên đang dùng hiệu ứng Imperial đã có vương miện trước tên (name-effects.css .fx-im) nên CSS ẩn huy hiệu này để khỏi trùng.
import { useEffect, useSyncExternalStore } from 'react';
import { fetchImperialNames } from './wallet';

const STALE_MS = 5 * 60_000;
let names: ReadonlySet<string> = new Set();
let triedAt = 0, loading = false;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

export const setImperialNames = (list: unknown) => {
  names = new Set(Array.isArray(list) ? list.filter((n): n is string => typeof n === 'string' && n !== '') : []);
  listeners.forEach(fn => fn());
};
export const isImperialName = (name: unknown) => typeof name === 'string' && names.has(name);
// force: tải lại ngay (ví dụ chính mình vừa lên Imperial); mặc định bỏ qua khi lần tải gần nhất chưa quá 5 phút.
export function refreshImperialNames(force = false, load: () => Promise<unknown> = fetchImperialNames, now = Date.now()) {
  if (loading || (!force && triedAt && now - triedAt < STALE_MS)) return;
  loading = true; triedAt = now;
  void load().then(setImperialNames).catch(() => {}).finally(() => { loading = false; });
}

export function ImperialCrown({ name }: { name: string | null | undefined }) {
  const set = useSyncExternalStore(subscribe, () => names, () => names);
  useEffect(() => { refreshImperialNames(); }, []);
  return name && set.has(name) ? <i className="im-crown" role="img" aria-label="Hạng Imperial" title="Hạng Imperial"/> : null;
}
