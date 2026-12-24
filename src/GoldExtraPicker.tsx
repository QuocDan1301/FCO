import { useState } from 'react';
import { X } from 'lucide-react';
import { goldChoicesFor, goldSlotOpen, goldSlotsFor, goldTraitDesc, goldTraitIcon, goldTraitId, goldTraitName } from './gold-traits';
import { traitLockIcon } from './player-extra';
import type { GoldSlot } from './gold-traits';
import type { Card, Player } from './game';

// CSA vàng thêm trong chi tiết thẻ (người dùng 2026-11-16): ô +11 và +14 cho mọi thẻ, thêm ô +7 cho ICON TM / INFINITE PRIME / PRIME / EL / NARUTO / MY / DB, ô +5 cho EL / MY / DB / PXR, ô +10 chỉ PXR.
// GK chỉ chọn CSA của GK. Đổi miễn phí bất cứ lúc nào; thẻ tụt dưới mốc thì mất CSA của ô đó.
// only: chỉ hiện đúng 1 ô (bấm ô vàng ở dòng Chỉ số ẩn mới — mỗi ô CSA vàng chọn riêng, người dùng 2026-12-21): danh sách luôn mở, bấm CSA là chọn thẳng cho ô đó
// (không có nút Chọn / Đổi, không chọn sang ô khác); bấm lại CSA đang chọn hoặc nút X để bỏ.
export default function GoldExtraPicker({ card, player, only, onChoose }: { card: Card; player: Player; only?: GoldSlot | null; onChoose: (slot: GoldSlot, trait: string | null) => Promise<void> | void }) {
  const [open, setOpen] = useState<GoldSlot | null>(only ?? null);
  const [busy, setBusy] = useState(false);
  const all = goldSlotsFor(player.tier), slots = only ? all.filter(s => s === only) : all, native = goldTraitId(player.id), choices = goldChoicesFor(player.pos);
  const pick = async (slot: GoldSlot, trait: string | null) => {
    if (busy) return;
    setBusy(true);
    try { await onChoose(slot, trait); setOpen(only ?? null); } finally { setBusy(false); }
  };
  return <section className="pd-goldx" aria-label="CSA vàng thêm">
    <span className="pd-goldx-title">{only ? `CSA vàng thêm ô +${only}` : 'CSA vàng thêm'}<small>{only ? `mở từ +${only}` : `mở ở ${slots.map(s => `+${s}`).join(slots.length > 2 ? ', ' : ' và ').replace(/, ([^,]*)$/, ' và $1')}`} · đổi miễn phí · tụt dưới mốc thì mất</small></span>
    {slots.map(slot => {
      const unlocked = goldSlotOpen(player.tier, card.level, slot), id = unlocked ? card.gold?.[slot] : undefined;
      const other = all.filter(s => s !== slot).map(s => card.gold?.[s]).filter(Boolean);
      return <div key={slot} className={`pd-goldx-slot${unlocked ? '' : ' is-locked'}`}>
        <b className="pd-goldx-level">+{slot}</b>
        {!unlocked ? <span className="pd-goldx-empty"><img src={traitLockIcon('gold')} alt="" width={18} height={18}/>Mở khi thẻ đạt +{slot}</span>
          : id ? <span className="pd-goldx-chosen" title={goldTraitDesc(id)}><img src={goldTraitIcon(id)} alt="" width={24} height={24}/>{goldTraitName(id)}</span>
          : <span className="pd-goldx-empty">Chưa chọn</span>}
        {unlocked && <span className="pd-goldx-actions">
          {!only && <button type="button" className="secondary-button" disabled={busy} aria-expanded={open === slot} onClick={() => setOpen(open === slot ? null : slot)}>{id ? 'Đổi' : 'Chọn'}</button>}
          {id && <button type="button" className="icon-button" disabled={busy} aria-label={`Bỏ CSA ô +${slot}`} onClick={() => void pick(slot, null)}><X size={14}/></button>}
        </span>}
        {(only === slot || open === slot) && <div className="pd-goldx-grid" role="listbox" aria-label={`Chọn CSA vàng ô +${slot}`}>
          {choices.map(t => {
            const taken = t === native || other.includes(t);
            return <button key={t} type="button" role="option" aria-selected={t === id} disabled={busy || taken} className={t === id ? 'is-on' : undefined}
              title={taken ? (t === native ? 'Thẻ đã có sẵn CSA này' : 'Đã chọn ở ô khác') : goldTraitDesc(t)} onClick={() => void pick(slot, t === id ? null : t)}>
              <img src={goldTraitIcon(t)} alt="" width={30} height={30}/><span>{goldTraitName(t)}</span></button>;
          })}
        </div>}
      </div>;
    })}
  </section>;
}
