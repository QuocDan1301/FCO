// Đường dẫn tới public/assets kèm base của Vite (vd. /FCO/ khi đưa lên GitHub Pages).
// Bản mothe.html đã thay các đường dẫn này bằng data URL nên được giữ nguyên.
const ENV = (import.meta as { env?: { BASE_URL?: string; VITE_SUPABASE_URL?: string } }).env;
const BASE: string = ENV?.BASE_URL ?? '/';
// '/storage/<bucket>/<file>' = file công khai trên Supabase Storage (ảnh + phim lá Secret của Sổ sưu tầm).
const STORAGE = '/storage/';
export const asset = (url: string) => url.startsWith(STORAGE) ? `${ENV?.VITE_SUPABASE_URL?.trim() ?? ''}/storage/v1/object/public/${url.slice(STORAGE.length)}` : (url.startsWith('/assets/') || url.startsWith('/collection-3d/')) ? BASE + url.slice(1) : url;
