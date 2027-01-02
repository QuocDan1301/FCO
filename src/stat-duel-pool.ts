import { MAX_LEVEL, ovr, players } from './game';
import { isCustomCard } from './custom-cards';
import { allStats, DETAIL_STATS, statDeltas } from './player-stats';
import { flagImageUrl } from './flags';
import { portraitOf } from './portraits';
import { seasonShort } from './badges';
import { field, keepers, type DuelCard, type DuelPool } from './stat-duel';

// Mùa tạm không đưa vào đề (người dùng 2027-01-02: "tạm thời bỏ mùa TFC ra khỏi sự kiện này trước"). Thêm lại: xoá khỏi đây rồi admin Đồng bộ dữ liệu.
export const DUEL_HIDDEN_TIERS: readonly string[] = ['anniv'];

export function createDuelPool(): DuelPool {
  const cards: DuelCard[] = [];
  const labels = new Map<string,string>();
  for(const p of players) {
    if(isCustomCard(p.id) || DUEL_HIDDEN_TIERS.includes(p.tier)) continue;
    const portrait=portraitOf(p.id);
    if(!portrait) continue;
    if(!labels.has(p.tier)) labels.set(p.tier,p.tier==='eternal'?'ICON TM':seasonShort(p.tier));
    cards.push({id:p.id, name:p.name, position:p.pos, tier:p.tier, season:labels.get(p.tier)!,
      portrait, face:p.cardFace, flag:flagImageUrl(p.flag)});
  }
  return {cards,maxLevel:MAX_LEVEL,atLevel(card,level) {
    const overall=ovr({playerId:card.id,level});
    const values=allStats({id:card.id,pos:card.position},overall);
    return {...card,level,overall,stats:Object.fromEntries(values.map(s=>[s.name,s.value]))};
  }};
}

// Bảng chỉ số gửi lên máy chủ khi Đồng bộ dữ liệu (fco_admin_duel_cards): [mã thẻ, mùa, độ lệch so với OVR theo field / keepers].
const FACE = 6; // 6 chỉ số chính đứng trước 34 chỉ số chi tiết
export type DuelCatalogRow = [id: number, tier: string, deltas: number[]];
export function duelCatalog(pool = createDuelPool()): DuelCatalogRow[] {
  const at = (names: string[]) => names.map(name => FACE + DETAIL_STATS.indexOf(name));
  const fieldAt = at(field), keeperAt = at(keepers);
  return pool.cards.map(card => {
    const deltas = statDeltas({ id: card.id, pos: card.position });
    return [card.id, card.tier, (card.position === 'GK' ? keeperAt : fieldAt).map(i => Math.round(deltas[i]))];
  });
}
