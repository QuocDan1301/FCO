import { useState } from 'react';
import { X } from 'lucide-react';
import { baseTraitDesc, baseTraitIcon, baseTraitName } from './player-extra';
import { PICK_LEVEL, pickChoices, silverTraitDesc, silverTraitIcon, silverTraitName } from './trait-picks';
import type { PickSlot } from './trait-picks';
import type { Card, Player } from './game';

// Bảng chọn chỉ số ẩn tự chọn của thẻ mình (người dùng 2026-12-21): ô xám = chỉ số ẩn thường (từ +5), ô bạc = chỉ số ẩn bạc (từ +8).
// Luật ở src/trait-picks.ts; đổi miễn phí; chỉ số thường thẻ đã có sẵn thì không chọn lại.
export const pickName = (slot: PickSlot, id: number) => slot === 'n' ? baseTraitName(id) : silverTraitName(id);
export const pickDesc = (slot: PickSlot, id: number) => slot === 'n' ? baseTraitDesc(id) : silverTraitDesc(id);
export const pickIcon = (slot: PickSlot, id: number) => slot === 'n' ? baseTraitIcon(id) : silverTraitIcon(id);

export default function TraitPicker({ slot, card, player, native, onChoose }: { slot: PickSlot; card: Card; player: Player; native: number[]; onChoose: (slot: PickSlot, trait: number | null) => Promise<void> | void }) {
  const [busy, setBusy] = useState(false);
  const id = card.pick?.[slot], choices = pickChoices(slot, player.pos);
  const pick = async (trait: number | null) => {
    setBusy(true);
    try { await onChoose(slot, trait); } finally { setBusy(false); }
  };
  return <section className={`pd-goldx pd-pickx is-${slot}`} aria-label={slot === 'n' ? 'Chỉ số ẩn thường tự chọn' : 'Chỉ số ẩn bạc tự chọn'}>
    <span className="pd-goldx-title">{slot === 'n' ? 'Chỉ số ẩn thường tự chọn' : 'Chỉ số ẩn bạc tự chọn'}<small>mở từ +{PICK_LEVEL[slot]} · đổi miễn phí · tụt dưới mốc thì mất</small></span>
    <div className="pd-goldx-slot">
      <b className="pd-goldx-level">+{PICK_LEVEL[slot]}</b>
      {id ? <span className="pd-goldx-chosen" title={pickDesc(slot, id)}><img src={pickIcon(slot, id)} alt="" width={24} height={24}/>{pickName(slot, id)}</span>
        : <span className="pd-goldx-empty">Chưa chọn</span>}
      {id && <span className="pd-goldx-actions">
        <button type="button" className="icon-button" disabled={busy} aria-label="Bỏ chỉ số ẩn đã chọn" onClick={() => void pick(null)}><X size={14}/></button>
      </span>}
      <div className="pd-goldx-grid" role="listbox" aria-label={slot === 'n' ? 'Chọn chỉ số ẩn thường' : 'Chọn chỉ số ẩn bạc'}>
        {choices.map(t => {
          const taken = slot === 'n' && native.includes(t);
          return <button key={t} type="button" role="option" aria-selected={t === id} disabled={busy || taken} className={t === id ? 'is-on' : undefined}
            title={taken ? 'Thẻ đã có sẵn chỉ số ẩn này' : pickDesc(slot, t)} onClick={() => void pick(t === id ? null : t)}>
            <img src={pickIcon(slot, t)} alt="" width={30} height={30}/><span>{pickName(slot, t)}</span></button>;
        })}
      </div>
    </div>
  </section>;
}
