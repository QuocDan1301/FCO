import type { CSSProperties } from 'react';
import { asset } from './asset';
import { PACK_LEVELS } from './game';
import type { Pack } from './game';

// Ảnh gói kèm huy hiệu cấp, cùng luật PackArt (App.tsx): gói ra +1 không gắn; gói nhiều cấp xếp chồng, cấp cao nhất ở trước,
// mỗi cấp thấp hơn lùi một bậc phía sau. Khung theo tỷ lệ ảnh gói (.663) để huy hiệu (.pack-level-badge) nằm đúng chỗ như Shop.
export function packBadgeLevels(pack: Pack) {
  const [min, max] = pack.levels ?? PACK_LEVELS;
  return max > 1 ? Array.from({ length: max - min + 1 }, (_, i) => min + i) : [];
}

// Bản thu nhỏ của ảnh gói (scripts/pack_thumb.py, 2026-12-17): ô quà chỉ 50–120 px mà ảnh gốc tới 1696 × 2528 px (~17 MB RAM mỗi ảnh khi
// giải nén) — trang Bi Lắc hiện ~106 gói cùng lúc (~770 MB) làm Safari / Zalo trên iPhone hết bộ nhớ, văng trang.
// /assets/<x>.webp|png → /assets/thumb/<x>.webp (đường dẫn mới nên không dính cache ảnh cũ). Thiếu bản nhỏ thì quay về ảnh gốc.
export const packThumb = (url: string) => url.replace(/\/assets\/(?!thumb\/)([^?#]+)\.(?:webp|png)$/, '/assets/thumb/$1.webp');

export default function PackImage({ pack, className = '' }: { pack: Pack; className?: string }) {
  const [min, max] = pack.levels ?? PACK_LEVELS;
  const back = pack.back;
  return <span className={`pack-img ${className}`}>
    {back && <img key={back} className={`pack-img-back${pack.backAspect ? ' is-wide' : ''}`} style={pack.backAspect ? { '--ba': pack.backAspect } as CSSProperties : undefined} src={packThumb(back)} decoding="async" alt=""
      onError={event => { const img = event.currentTarget; if (!img.dataset.full) { img.dataset.full = '1'; img.src = back; } }}/>}
    {packBadgeLevels(pack).map(level => <img key={level} className="pack-level-badge" style={{ '--behind': max - level, '--stack': max - min } as CSSProperties} src={asset(`/assets/levels-v2/lv-${level}.webp`)} alt=""/>)}
  </span>;
}