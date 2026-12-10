import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { asset } from './asset';

// theme = Nhạc chủ đề: từ 2026-12-09 là nhạc Dragon Ball (người dùng: "Thay nhạc chủ đề Naruto sang nhạc DB", public/assets/NhacNenDB.mp3,
// 1 phút 46 giây, đã tăng 5 dB cho ngang bài Naruto cũ; NhacNenNaruto.mp3 của 2026-12-06 đã xoá). Mặc định phát thay nhạc gốc, tắt ô "Nhạc chủ đề" trong Cài đặt thì về nhạc gốc (instrumental / vocals).
// Một bài nên hết bài thì playNextTrack phát lại từ đầu.
export type MusicType = 'instrumental' | 'vocals' | 'theme';
const tracksByType: Record<MusicType, string[]> = {
  instrumental: ['/assets/NenChill.mp3'],
  vocals: ['/assets/SGD.mp3', '/assets/RTI.mp3', '/assets/background-music.mp3'],
  theme: ['/assets/NhacNenDB.mp3'],
};

// enabled: bật / tắt từ Cài đặt (người dùng 2026-11-24: "Thêm bật nhạc trong cài đặt"); showButton: hiện nút loa riêng (hiện không dùng,
// nút loa trên thanh trên cùng đã bỏ 2026-11-23). Từ 2026-12-06 App mặc định enabled = true nên vào game là tự phát (xem App.tsx musicOn).
export default function BackgroundMusic({ suspended = false, musicType = 'vocals', enabled, showButton = true }: { suspended?: boolean; musicType?: MusicType; enabled?: boolean; showButton?: boolean }) {
  const tracks = tracksByType[musicType];
  const currentType = useRef(musicType);
  const initialSource = useRef(asset(tracks[0]));
  const suspendedRef = useRef(suspended);
  suspendedRef.current = suspended;
  const resumeWanted = useRef(false);
  const trackIndex = useRef(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  // Không tự bật nhạc nữa (người dùng 2026-11-23): chỉ phát khi bấm nút loa.
  const autoStartWanted = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 0.35;
    let active = true;
    let starting = false;
    const removeListeners = () => {
      document.removeEventListener('click', onInteraction, true);
      document.removeEventListener('keydown', onInteraction, true);
    };
    const startMusic = () => {
      if (!active || starting || !autoStartWanted.current || suspendedRef.current) return;
      starting = true;
      void audio.play().then(() => {
        if (active) removeListeners();
      }).catch(() => {
        // Trình duyệt có thể yêu cầu một thao tác trước khi cho phát nhạc.
      }).finally(() => { starting = false; });
    };
    const onInteraction = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('.music-button')) return;
      startMusic();
    };
    document.addEventListener('click', onInteraction, true);
    document.addEventListener('keydown', onInteraction, true);
    startMusic();
    return () => {
      active = false;
      removeListeners();
      audio.pause();
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (suspended) {
      resumeWanted.current = !audio.paused || autoStartWanted.current;
      audio.pause();
    } else if (resumeWanted.current) {
      resumeWanted.current = false;
      void audio.play().catch(() => setError('Không phát được nhạc. Nhấn nút bật nhạc để thử lại.'));
    }
  }, [suspended]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || currentType.current === musicType) return;
    currentType.current = musicType;
    const shouldPlay = !audio.paused || autoStartWanted.current;
    audio.pause();
    trackIndex.current = 0;
    audio.src = asset(tracksByType[musicType][0]);
    audio.load();
    setError('');
    setLoading(false);
    if (shouldPlay && !suspendedRef.current) {
      void audio.play().catch(() => setError('Không phát được nhạc. Nhấn nút bật nhạc để thử lại.'));
    }
  }, [musicType]);

  // Bật / tắt từ Cài đặt, và tự bật khi vào game (enabled = true ngay lúc dựng). Thường đã có thao tác trước đó (nhấn phím bất kì sau intro,
  // đăng nhập) nên trình duyệt cho phát ngay; nếu trình duyệt vẫn chặn tự phát (NotAllowedError) thì chờ lần chạm / bấm phím đầu tiên rồi phát.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || enabled === undefined) return;
    if (!enabled) { resumeWanted.current = false; audio.pause(); return; }
    if (suspendedRef.current) { resumeWanted.current = true; return; }
    if (!audio.paused) return;
    let alive = true;
    const gestures = ['pointerdown', 'pointerup', 'keydown', 'touchend', 'click'] as const;
    const off = () => gestures.forEach(t => document.removeEventListener(t, retry, true));
    const retry = () => {
      off();
      if (!alive || !audio.paused) return;
      if (suspendedRef.current) { resumeWanted.current = true; return; }
      void audio.play().catch(() => setError('Không phát được nhạc. Tắt rồi bật lại nhạc nền trong Cài đặt để thử lại.'));
    };
    setError('');
    setLoading(true);
    void audio.play().catch((e: unknown) => {
      if (!alive) return;
      if ((e as { name?: string } | null)?.name === 'NotAllowedError') gestures.forEach(t => document.addEventListener(t, retry, true));
      else setError('Không phát được nhạc. Tắt rồi bật lại nhạc nền trong Cài đặt để thử lại.');
    }).finally(() => setLoading(false));
    return () => { alive = false; off(); };
  }, [enabled]);

  const toggleMusic = async () => {
    const audio = audioRef.current;
    if (!audio || loading || suspendedRef.current) return;
    autoStartWanted.current = false;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    setError('');
    setLoading(true);
    try {
      await audio.play();
    } catch {
      setError('Không phát được nhạc. Nhấn nút bật nhạc để thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const playNextTrack = async () => {
    const audio = audioRef.current;
    if (!audio || suspendedRef.current) return;
    trackIndex.current = (trackIndex.current + 1) % tracks.length;
    audio.src = asset(tracks[trackIndex.current]);
    setError('');
    setLoading(true);
    try {
      await audio.play();
    } catch {
      setError('Không phát được nhạc. Nhấn nút bật nhạc để thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const label = suspended ? 'Nhạc nền tạm dừng khi đập thẻ, chơi Penalty hoặc đang đá GLXH' : loading ? 'Đang tải nhạc' : playing ? 'Tắt nhạc' : 'Bật nhạc';

  return <>
    <audio ref={audioRef} src={initialSource.current} onEnded={playNextTrack} preload="auto"
      onPlay={() => { if (suspendedRef.current) { audioRef.current?.pause(); return; } setPlaying(true); }} onPause={() => setPlaying(false)}
      onError={() => { setPlaying(false); setLoading(false); setError('Không tải được nhạc. Nhấn nút bật nhạc để thử lại.'); }}/>
    {showButton && <button className="icon-button music-button" type="button" aria-label={label} title={label}
      aria-pressed={playing} aria-busy={loading} disabled={loading || suspended} onClick={toggleMusic}>
      {playing ? <Volume2 size={19}/> : <VolumeX size={19}/>}
    </button>}
    <span className="sr-only" role="status">{error}</span>
  </>;
}
