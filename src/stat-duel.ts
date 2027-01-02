export type DuelCard = {
  id: number; name: string; position: string; tier: string; season: string;
  portrait: string; flag: string;
  face?: string; // ảnh mặt thẻ (tải sẵn cho lượt kế)
};
export type DuelPlayer = DuelCard & {
  level: number; overall: number; stats: Record<string, number>;
};
export type DuelPool = {
  cards: DuelCard[];
  maxLevel: number;
  atLevel: (card: DuelCard, level: number) => DuelPlayer;
};
export type DuelRound = { pair: [DuelPlayer, DuelPlayer]; stat: string };
export type Choice = 0 | 1;
export const TOTAL = 10;
// Cùng thứ tự với fco_duel_names() trên máy chủ (202701020005_fco_stat_duel_board.sql).
export const field = ['Tốc độ', 'Tăng tốc', 'Dứt điểm', 'Sút xa', 'Lực sút', 'Chọn vị trí', 'Đánh đầu', 'Rê bóng', 'Giữ bóng', 'Đá phạt', 'Chuyền dài', 'Tầm nhìn', 'Chuyền ngắn', 'Tạt bóng', 'Thể lực', 'Sức mạnh', 'Nhảy', 'Phản ứng', 'Thăng bằng', 'Khéo léo', 'Bình tĩnh', 'Sút xoáy'];
export const keepers = ['Đổ người', 'Bắt bóng', 'Phát bóng', 'Phản xạ', 'Chọn vị trí TM'];

function shuffle<T>(items: T[], random: () => number) {
  for (let i=items.length-1; i>0; i--) {
    const j = Math.floor(random()*(i+1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Rút theo mùa để các mùa ít thẻ cũng xuất hiện. Chỉ tính chỉ số cho các thẻ đang xét.
export function duels(pool: DuelPool, random = Math.random): DuelRound[] {
  const groups = [new Map<string,DuelCard[]>(), new Map<string,DuelCard[]>()];
  for (const card of pool.cards) {
    const group = groups[Number(card.position==='GK')];
    if (!group.has(card.tier)) group.set(card.tier,[]);
    group.get(card.tier)!.push(card);
  }
  const rounds: DuelRound[] = [];
  const names = new Set<string>(), seasons = new Set<string>(), used = new Set<string>();
  const levels = () => shuffle(Array.from({length:pool.maxLevel},(_,i)=>i+1),random);
  const deck = levels();
  const keeperRound = 4 + Math.floor(random()*3);
  for (let i=0; i<TOTAL; i++) {
    if (deck.length<2) deck.push(...levels());
    const left = deck.pop()!, right = deck.pop()!;
    const gk = i===keeperRound;
    const [min,max] = gk ? [1,12] : i<3 ? [6,17] : i<7 ? [3,8] : [1,3];
    const attrs = (gk?keepers:field).filter(stat=>!used.has(stat));
    const group = groups[Number(gk)];
    const tiers = shuffle([...group.keys()].filter(t=>!seasons.has(t)),random);
    let selected: DuelRound | undefined;
    // Ưu tiên OVR gần nhau để mức cộng lớn hơn không tiết lộ ngay đáp án.
    // Thử từng đợt nhỏ, không duyệt mọi cặp của toàn bộ kho.
    for(let pass=0;pass<5 && !selected;pass++){
      const sample: DuelCard[] = [];
      for(const tier of tiers) {
        const cards=group.get(tier)!;
        const start=Math.floor(random()*cards.length);
        for(let j=0;j<cards.length;j++){
          const card=cards[(start+j)%cards.length];
          if(!names.has(card.name)){sample.push(card);break;}
        }
      }
      const candidates:DuelRound[]=[];
      const leftCards=sample.map(c=>pool.atLevel(c,left));
      const rightCards=sample.map(c=>pool.atLevel(c,right));
      for(const a of leftCards){
        for(const b of rightCards){
          if(a.tier===b.tier || a.name===b.name || (pass===0 && Math.abs(a.overall-b.overall)>8)) continue;
          const valid=attrs.filter(stat=>{
            const gap=Math.abs(a.stats[stat]-b.stats[stat]);
            return gap>=min && gap<=max;
          });
          if(valid.length) candidates.push({pair:[a,b],stat:valid[Math.floor(random()*valid.length)]});
        }
        if(candidates.length>=40) break;
      }
      selected=candidates[Math.floor(random()*candidates.length)];
    }
    if(!selected) throw new Error('Không tìm được cặp thẻ có chỉ số khác nhau.');
    for(const p of selected.pair){names.add(p.name);seasons.add(p.tier);}
    used.add(selected.stat);
    rounds.push(selected);
  }
  return rounds;
}

export const winner = ({pair,stat}: DuelRound): Choice => pair[0].stats[stat] > pair[1].stats[stat] ? 0 : 1;
// left: giờ còn lại của lượt (ms) — thưởng tốc độ 1 điểm mỗi 0,1 giây, tối đa 100 (máy chủ: 202701020006_fco_stat_duel_speed.sql).
// Trần một ván: 1.700 + 10 × 100, nhân đôi lượt 300 điểm → 3.000.
export function points(streak: number, boost: boolean, left = 0) {
  return (100 + Math.min(streak, 5) * 20 + Math.floor(Math.max(0, left) / 100)) * (boost ? 2 : 1);
}
