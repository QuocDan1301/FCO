import { useEffect, useRef, useState } from 'react';
import { clubFullName } from '../club-names';
import type { Card, Pack, Tier } from '../game';
import { defaultPacks, getPlayer, seasons, TIERS } from '../game';
import { byMarketValue, marketQuote } from '../market';
import StadiumScene from './StadiumScene';
import LightTunnel from './LightTunnel';
import VideoTunnel from './VideoTunnel';
import { openVideoUrl, preloadOpenVideo, preloadStageWide } from './openVideos';
import PackFlames from './PackFlames';
import { flameTone } from './flames';
import { getTeamLogo } from '../teamLogos';
import { isTouchPhone } from '../device';

type Props = { preparationId: number; pack: Pack; cards?: Card[]; phase: number; playing: boolean; quick: boolean; reduced: boolean; light: boolean; medium?: boolean; onPrepared: () => void; onReady: () => void };
// Mùa có đường hầm mở thẻ dựng riêng (openVideos.ts): mùa → video.
type SeasonTunnel = 'tunnelBl' | 'tunnelPxr';
const SEASON_TUNNELS: Partial<Record<Tier, SeasonTunnel>> = { bluelock: 'tunnelBl', pxr: 'tunnelPxr' };
export default function PackStage(props: Props) {
  const latest = useRef(props); latest.current = props;
  const playbackStart = useRef<number | null>(null);
  const flamesRef = useRef<HTMLDivElement>(null);
  const [prepared, setPrepared] = useState(false), [fallback, setFallback] = useState(false);
  const { pack, cards, playing, quick, reduced, light, medium = false } = props;
  if (!playing) playbackStart.current = null;
  // Thông tin trong hầm là của cầu thủ giá trị nhất; mở hỗn hợp nhiều gói thì nền hầm / màu LED theo mùa của cầu thủ đó.
  const best = cards?.length ? byMarketValue(cards)[0] : undefined;
  const player = best ? getPlayer(best) : undefined;
  const theme = (player && defaultPacks.find(p => p.weights[TIERS.indexOf(player.tier)] === 100)) || pack;
  // Máy phun lửa trong hầm theo giá cầu thủ đó (thường từ 1M, bạc từ 100M, tím từ 1B); bật từ lúc qua cửa hầm (mốc 1) tới khi ra sân khấu (mốc 6),
  // gỡ hẳn từ mốc 7 (màn trắng chuyển cảnh đang che) để hoạt cảnh ẩn không chạy tiếp sau khi hiện thẻ.
  const tone = best ? flameTone(marketQuote(best).price) : null;
  const phone = isTouchPhone();
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const weak = navigator.hardwareConcurrency <= 2 || (memory ?? 8) <= 2 || (phone && (navigator.hardwareConcurrency <= 4 || (memory ?? 8) <= 4));
  // Đường hầm video dựng sẵn (máy tính / máy bảng đủ mạnh): tải trước cả hai video của hoạt cảnh; chưa tải xong thì lượt này vẫn dùng cảnh three.js,
  // tải xong thì đổi sang video ở lúc đang chờ (không đổi giữa lượt đang chạy). Điện thoại giữ cảnh cũ cho nhẹ bộ nhớ.
  // medium = bản mở thẻ "Trung bình" trong Cài đặt (người dùng 2026-12-23: "bản mở thẻ giảm lag trung bình là bản mở thẻ đường hầm 3d cũ"): không tải,
  // không phát video — rơi xuống nhánh StadiumScene (đường hầm three.js) bên dưới; máy yếu vẫn dùng hầm 2D.
  // Điện thoại đủ mạnh (trên 4 nhân, trên 4 GB — đã tính trong weak) cũng dùng bản video khi chọn "Đầy đủ" (người dùng 2026-12-23).
  const heavy = !reduced && !light && !medium && !weak;
  const [video, setVideo] = useState(() => heavy && !!openVideoUrl('tunnel')), [videoFailed, setVideoFailed] = useState(false);
  useEffect(() => {
    if (!heavy) return;
    let alive = true;
    void preloadOpenVideo('stage'); preloadStageWide();
    void preloadOpenVideo('tunnel').then(ok => { if (ok && alive && !latest.current.playing) setVideo(true); });
    return () => { alive = false; };
  }, [heavy]);
  useEffect(() => { if (heavy && !playing && !video && openVideoUrl('tunnel')) setVideo(true); }, [heavy, playing, video, props.preparationId]);
  // Đường hầm riêng mùa BLUE LOCK: khi thẻ giá trị nhất của lượt (chưa có thẻ thì gói đang chờ mở) là mùa này. Tải riêng lúc cần; chỉ đổi video lúc đang chờ
  // (đổi giữa lượt sẽ giật), chưa tải xong thì lượt này vẫn chạy đường hầm chung nhuộm màu mùa.
  // Đường hầm riêng của mùa (SEASON_TUNNELS): dùng khi thẻ giá trị nhất thuộc mùa đó, hoặc lúc chờ với gói chỉ ra thẻ mùa đó — gói mùa
  // (trọng số 100) hoặc gói tự tạo có seasons toàn mùa đó (vd. gói BLUE LOCK trong kho người chơi).
  const seasonOf = (tier: Tier) => pack.seasons?.length ? pack.seasons.every(season => season === tier) : pack.weights[TIERS.indexOf(tier)] === 100;
  const wanted: SeasonTunnel | null = !heavy ? null : player ? SEASON_TUNNELS[player.tier] ?? null : (Object.keys(SEASON_TUNNELS) as Tier[]).filter(seasonOf).map(tier => SEASON_TUNNELS[tier])[0] ?? null;
  const [source, setSource] = useState<'tunnel' | SeasonTunnel>(() => wanted && openVideoUrl(wanted) ? wanted : 'tunnel');
  useEffect(() => {
    if (!wanted) { if (!latest.current.playing) setSource('tunnel'); return; }
    let alive = true;
    void preloadOpenVideo(wanted).then(ok => { if (ok && alive && !latest.current.playing) setSource(wanted); });
    return () => { alive = false; };
  }, [wanted, playing, props.preparationId]);
  useEffect(() => {
    if (prepared || reduced) latest.current.onPrepared();
    if (reduced && playing) latest.current.onReady();
  }, [prepared, reduced, playing, props.preparationId]);
  const scene = {
    phase: playing ? props.phase : 0, playing, quick,
    season: player ? seasons[player.tier] : seasons[pack.id as Tier] || pack.name,
    nation: player?.nation || '', position: player?.pos || '', flag: player?.flag || '', back: theme.back, intro: theme.tunnel, accent: theme.accent, stage: theme.stage,
    teamLogo: player ? getTeamLogo(player) : undefined,
    flames: tone ? flamesRef : undefined,
    team: player ? player.tier === 'eternal' ? 'ICON The Moment' : player.tier === 'prime' ? 'Infinite Prime' : player.tier === 'vietnam' ? player.nation : clubFullName(player.club) : '',
    getElapsed: () => playbackStart.current === null ? 0 : performance.now() - playbackStart.current,
    onPrepared: () => setPrepared(true), onReady: () => { if (playbackStart.current === null) { playbackStart.current = performance.now(); latest.current.onReady(); } },
  };
  return <div className="opening-scene persistent-pack-scene" data-prepared={prepared || reduced} data-playing={playing} aria-hidden="true">
    {!reduced && (light || weak || fallback ? <LightTunnel {...scene}/> : heavy && video && !videoFailed ? <VideoTunnel key={source} {...scene} source={source} onFallback={() => setVideoFailed(true)}/> : <StadiumScene {...scene} onFallback={() => setFallback(true)}/>)}
    {!reduced && tone && playing && props.phase < 7 && <PackFlames tone={tone} active={props.phase >= 1 && props.phase < 6} rootRef={flamesRef}/>}
  </div>;
}
