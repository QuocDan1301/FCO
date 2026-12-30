import { useState } from 'react';
import { ArrowRight, Minus, Plus, X } from 'lucide-react';
import { asset } from './asset';
import { money } from './game';
import { FC_PER_TFC, TFC_ICON, maxTfc, tfcCost } from './tfc';
import './tfc.css';

type Props = { fc: number; tfc: number; onExchange: (tfc: number) => Promise<boolean>; onClose: () => void };

// Bảng đổi FC sang TFC, mở từ ô TFC trên thanh trên cùng.
export default function TfcExchange({ fc, tfc, onExchange, onClose }: Props) {
  const max = maxTfc(fc);
  const [text, setText] = useState('1');
  const [busy, setBusy] = useState(false);
  const count = Math.min(Number(text) || 0, max), cost = tfcCost(count);
  const submit = async () => {
    if (busy || count < 1) return;
    setBusy(true);
    try { if (await onExchange(count)) setText('1'); } finally { setBusy(false); }
  };
  return <form className="tfc-exchange" onSubmit={e => { e.preventDefault(); void submit(); }}>
    <div className="modal-heading"><h2>Đổi FC sang TFC</h2><button type="button" className="icon-button" aria-label="Đóng" onClick={onClose}><X size={20}/></button></div>
    <div className="tfc-have">
      <div><img src={asset('/assets/currency-fc.png')} alt=""/><span>FC đang có</span><b>{money(fc)}</b></div>
      <ArrowRight size={22} aria-hidden="true"/>
      <div><img className="is-tfc" src={asset(TFC_ICON)} alt=""/><span>TFC đang có</span><b>{money(tfc)}</b></div>
    </div>
    <label htmlFor="tfc-count">Số TFC muốn đổi ({FC_PER_TFC} FC = 1 TFC)</label>
    <div className="tfc-count">
      <button type="button" aria-label="Bớt 1" disabled={busy || count <= 1} onClick={() => setText(String(count - 1))}><Minus size={18}/></button>
      <input id="tfc-count" inputMode="numeric" autoComplete="off" disabled={busy || !max} value={max ? text : '0'} onChange={e => { const n = e.target.value.replace(/\D/g, '').slice(0, 6); setText(n && Number(n) > max ? String(max) : n); }}/>
      <button type="button" aria-label="Thêm 1" disabled={busy || count >= max} onClick={() => setText(String(count + 1))}><Plus size={18}/></button>
      <button type="button" className="tfc-max" disabled={busy || count >= max} onClick={() => setText(String(max))}>Tối đa</button>
    </div>
    <p className="tfc-note">{max ? 'TFC chỉ dùng để mua pack Sổ sưu tầm, không đổi ngược lại thành FC được.' : `Cần ít nhất ${FC_PER_TFC} FC để đổi 1 TFC.`}</p>
    <button type="submit" className="primary-button" disabled={busy || count < 1}>{busy ? 'Đang đổi…' : count < 1 ? 'Đổi TFC' : `Đổi ${money(cost)} FC lấy ${money(count)} TFC`}</button>
  </form>;
}
