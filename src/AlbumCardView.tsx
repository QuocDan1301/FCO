import { asset } from './asset';
import { SECRET, rarityName } from './album';
import type { AlbumCard, Rarity } from './album';
import { useAlbumMaterial } from './album-material';

// Một lá bài sưu tầm. Có ảnh thì dùng ảnh (tỉ lệ 3:4, phủ kín khung); chưa có ảnh thì vẽ tạm chiếc áo đấu, hoạ tiết theo mã lá.
const INKS = ['#d92d3a', '#1f58c7', '#f2b705', '#111c2b', '#0f8f5f', '#7a2fb8', '#e8622a', '#1aa3c4'];
function Shirt({ id }: { id: number }) {
  const a = INKS[id * 5 % INKS.length], b = id % 3 ? '#f7f9fa' : INKS[(id * 5 + 3) % INKS.length], kind = id % 5, clip = `al-shirt-${id}`;
  return <svg className="al-shirt" viewBox="0 0 100 100" aria-hidden="true">
    <defs><clipPath id={clip}><path d="M34 14 12 26l8 20 11-5v45h38V41l11 5 8-20-22-12c-3 7-29 7-32 0z"/></clipPath></defs>
    <g clipPath={`url(#${clip})`}>
      <rect width="100" height="100" fill={a}/>
      {kind === 0 && [22, 40, 58, 76].map(x => <rect key={x} x={x} width="9" height="100" fill={b}/>)}
      {kind === 1 && [22, 44, 66].map(y => <rect key={y} y={y} width="100" height="11" fill={b}/>)}
      {kind === 2 && <path d="M20 0h20l45 100H62z" fill={b}/>}
      {kind === 3 && <rect x="50" width="50" height="100" fill={b}/>}
      {kind === 4 && <path d="M0 34h100v18H0z" fill={b}/>}
    </g>
  </svg>;
}

export default function AlbumCardView({ card, count, isNew, tag = 'Mới', className = '', fx = false }: { card: AlbumCard; count?: number; isNew?: boolean; tag?: string; className?: string; fx?: boolean }) {
  const artwork = !card.hidden && !!card.image;
  const ref = useAlbumMaterial(card, artwork && fx && !className.includes('is-missing'));
  return <span ref={ref} className={`al-card${artwork ? ' is-artwork' : ''} is-r${card.rarity}${card.hidden ? ' is-hidden' : ''} ${className}`}>
    <span className="al-card-art">{card.hidden ? <b className="al-q">?</b> : card.image ? <img src={asset(card.image)} alt={card.name} draggable={false} loading="lazy"/> : <Shirt id={card.id}/>}</span>
    {!artwork && <span className="al-card-foot"><b className={card.name.length > 15 ? 'is-long' : undefined}>{card.name}</b><small>{rarityName(card.rarity)}</small></span>}
    {card.rarity === SECRET && !card.hidden && !artwork && <span className="al-holo" aria-hidden="true"/>}
    {!!count && count > 1 && <span className="al-count">×{count}</span>}
    {isNew && <span className="al-new">{tag}</span>}
  </span>;
}

export const AlbumCardBack = ({ rarity = 1 }: { rarity?: Rarity }) => <span className="al-card al-back is-artwork" aria-hidden="true"><span className="al-card-art"><img src={asset('/collection-3d/assets/tfc-' + rarityName(rarity).toLowerCase() + '-back.webp')} alt="" draggable={false}/></span></span>;
