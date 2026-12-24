import { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { adminUpgradeRates } from '../wallet';
import type { UpgradeRateRow } from '../wallet';
import { parseRateInput } from '../upgrade-rates';

// Tỷ lệ đập thẻ từ +14 trở lên (202612220005_fco_upgrade_rates.sql): lưu là máy chủ áp dụng ngay, không cần Đồng bộ dữ liệu.
type Status = { kind: 'ok' | 'error'; text: string } | null;
const pct = (n: number) => `${String(n).replace('.', ',')}%`;
const when = (ms: number) => new Date(ms).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false });
const current = (row: UpgradeRateRow) => row.chance ?? row.base;
const toInputs = (rows: UpgradeRateRow[]) => Object.fromEntries(rows.map(row => [row.level, String(current(row)).replace('.', ',')]));

export default function UpgradeRateAdmin() {
  const [rows, setRows] = useState<UpgradeRateRow[] | null>(null);
  const [inputs, setInputs] = useState<Record<number, string>>({});
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  const run = async (rates: Record<number, number | null> | null, done = '') => {
    setBusy(true); setStatus(null);
    try { const next = await adminUpgradeRates(rates); setRows(next); setInputs(toInputs(next)); if (done) setStatus({ kind: 'ok', text: done }); }
    catch (e) { setStatus({ kind: 'error', text: (e as Error).message }); }
    finally { setBusy(false); }
  };
  useEffect(() => { void run(null); }, []);

  const parsed = (rows ?? []).map(row => ({ row, value: parseRateInput(inputs[row.level] ?? '') }));
  const invalid = parsed.some(p => p.value === null);
  const changed = parsed.filter(p => p.value !== null && p.value !== current(p.row));
  const custom = (rows ?? []).filter(row => row.chance !== null);

  const save = () => {
    const list = changed.map(({ row, value }) => `+${row.level - 1} → +${row.level}: ${pct(current(row))} → ${pct(value!)}`).join('\n');
    if (!confirm(`Đổi tỉ lệ đập thẻ cho mọi người chơi, áp dụng ngay?\n${list}`)) return;
    // Nhập đúng bằng tỷ lệ gốc = bỏ chỉnh, để sau này game đổi tỷ lệ gốc thì cấp đó theo luôn.
    void run(Object.fromEntries(changed.map(({ row, value }) => [row.level, value === row.base ? null : value])), 'Đã lưu. Tỉ lệ mới áp dụng từ lượt đập tiếp theo.');
  };
  const reset = () => {
    if (!confirm('Đưa mọi cấp từ +14 về tỉ lệ gốc của game?')) return;
    void run(Object.fromEntries(custom.map(row => [row.level, null])), 'Đã về tỉ lệ gốc.');
  };

  return <section className="pa-gift" aria-label="Tỉ lệ đập thẻ">
    <div className="pa-form">
      <h2 className="pa-gift-title">Tỉ lệ đập thẻ từ +14 trở lên</h2>
      <p className="pa-gift-note">Tỉ lệ thành công khi đủ 5 vạch năng lượng, áp dụng cho mọi tài khoản ngay sau khi lưu, không cần Đồng bộ dữ liệu. Người chơi thấy tỉ lệ này trong bảng hướng dẫn. Nhập 0–100, tối đa 2 số lẻ; 0 là không thể lên cấp đó. Hệ số riêng từng tài khoản vẫn nhân thêm vào tỉ lệ này.</p>
      {status && <p className={`pa-message is-${status.kind}`} role={status.kind === 'error' ? 'alert' : 'status'}>{status.text}</p>}
      {rows && !rows.length && <p className="pa-empty">Máy chủ chưa có cấp +14. Hãy Đồng bộ dữ liệu ở mục Kho thẻ trước.</p>}
      {parsed.map(({ row, value }) => <div key={row.level} className="pa-gift-item">
        <div><b>+{row.level - 1} → +{row.level}</b>
          <small>Đang áp dụng {pct(current(row))} · gốc {pct(row.base)}{row.at !== null ? ` · chỉnh lúc ${when(row.at)}` : ''}</small></div>
        <label className="pa-field pa-rate-input"><span>Tỉ lệ mới (%)</span><input inputMode="decimal" value={inputs[row.level] ?? ''} disabled={busy} aria-invalid={value === null}
          onChange={e => setInputs(old => ({ ...old, [row.level]: e.target.value.replace(/[^\d.,]/g, '').slice(0, 6) }))}/></label>
      </div>)}
      {rows && invalid && <p className="pa-message is-error" role="alert">Tỉ lệ phải từ 0 đến 100, tối đa 2 số lẻ.</p>}
      <div className="pa-actions">
        <button type="button" className="secondary-button" disabled={busy} onClick={() => void run(null)}><RotateCcw size={15}/>Tải lại</button>
        <button type="button" className="secondary-button" disabled={busy || !custom.length} onClick={reset}>Về tỉ lệ gốc</button>
        <button type="button" className="primary-button" disabled={busy || invalid || !changed.length} onClick={save}><Save size={16}/>Lưu tỉ lệ</button>
      </div>
    </div>
  </section>;
}
