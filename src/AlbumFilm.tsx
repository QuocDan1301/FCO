import { useEffect, useRef, useState } from 'react';
import { asset } from './asset';

// Phim ngắn riêng của từng lá Secret (scripts/album-film: prep.py → film.html → render.mjs). Tên file cố ý không đọc ra được cầu thủ:
// lá Secret chưa sở hữu thì không lộ danh tính. Phim cùng mã với ảnh (card-<mã>.webp → film-<mã>.mp4), mà máy chủ chỉ gửi đường dẫn ảnh khi đã
// sở hữu lá đó: KHÔNG ghi mã vào mã nguồn game. Cả hai nằm trên Supabase Storage (bucket album-secret), không có trong kho GitHub.
export const filmOf = (image?: string | null) => {
  const film = image?.replace(/\/card-([0-9a-f]{10})\.webp$/, '/film-$1.mp4');
  return film && film !== image ? film : null;
};

export default function AlbumFilm({ film, name, onDone }: { film: string; name: string; onDone: () => void }) {
  const video = useRef<HTMLVideoElement>(null), over = useRef(false), done = useRef(onDone); done.current = onDone;
  const [leaving, setLeaving] = useState(false);
  const end = () => { if (over.current) return; over.current = true; setLeaving(true); window.setTimeout(() => done.current(), 380); };
  useEffect(() => {
    const el = video.current!;
    el.play().catch(() => end());
    // Mạng yếu: sau 8 giây mà phim chưa chạy thì bỏ qua để không kẹt màn mở pack.
    const stuck = window.setTimeout(() => { if (el.currentTime < .05) end(); }, 8000);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); end(); } };
    window.addEventListener('keydown', key, true);
    return () => { window.clearTimeout(stuck); window.removeEventListener('keydown', key, true); };
  }, []);
  return <div className={`al-film${leaving ? ' is-leaving' : ''}`} role="group" aria-label={`Phim về ${name}`}>
    <video ref={video} src={asset(film)} muted playsInline autoPlay preload="auto" disablePictureInPicture onEnded={end} onError={end}/>
    <button type="button" className="al-btn is-quiet al-skip" onClick={end}>Bỏ qua phim</button>
  </div>;
}
