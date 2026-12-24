import { percent } from './engine';
import type { Cand, Described } from './engine';

// CSV bảng cầu thủ: xuất để xem / sửa trong Excel, nhập lại cột trọng số và BP tham chiếu. Dấu phân cách ; (Excel tiếng Việt), có BOM UTF-8.
const HEAD = ['ma_the', 'cap', 'cau_thu', 'mua', 'ovr', 'bp_tham_chieu', 'trong_so_rieng', 'ty_le_phan_tram', 'ty_le_hien_thi'];
// Ô bắt đầu bằng = + - @ bị Excel coi là công thức: thêm ' phía trước.
const cell = (v: string | number) => { const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v); return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function toCsv(rows: Described['sorted'], name: (id: number) => string, season: (id: string) => string, weights: Record<string, number>) {
  return '\ufeff' + [HEAD, ...rows.map(({ item: i, base }) => [i.id, i.level, name(i.id), season(i.season), i.ovr, i.bp, weights[`${i.id}:${i.level}`] ?? weights[String(i.id)] ?? '', (base * 100).toPrecision(15), percent(base)])]
    .map(line => line.map(cell).join(';')).join('\r\n');
}
function split(line: string, sep: string) {
  const out: string[] = []; let cur = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else quoted = false; } else cur += ch; }
    else if (ch === '"') quoted = true; else if (ch === sep) { out.push(cur); cur = ''; } else cur += ch;
  }
  return [...out, cur];
}
const parseNum = (text: string) => { const t = text.trim().replace(',', '.'); return /^\d+(\.\d+)?(e[+-]?\d+)?$/i.test(t) ? Number(t) : NaN; };
/** Đọc CSV: cần cột ma_the, nhận thêm cap, trong_so_rieng, bp_tham_chieu. Sai một dòng là không nhập dòng nào. */
export function fromCsv(text: string, cards: readonly Cand[], maxLevel: number): { weights: Record<string, number>; bp: Record<string, number>; rows: number; errors: string[] } {
  const lines = text.replace(/^\ufeff/, '').split(/\r?\n/).filter(l => l.trim()), errors: string[] = [], weights: Record<string, number> = {}, bp: Record<string, number> = {};
  const sep = lines[0]?.includes(';') ? ';' : ',', head = split(lines[0] ?? '', sep).map(h => h.trim().toLowerCase()), col = (n: string) => head.indexOf(n);
  if (col('ma_the') < 0) return { weights, bp, rows: 0, errors: ['Dòng đầu phải có cột ma_the.'] };
  if (col('trong_so_rieng') < 0 && col('bp_tham_chieu') < 0) return { weights, bp, rows: 0, errors: ['Cần ít nhất một cột trong_so_rieng hoặc bp_tham_chieu.'] };
  const known = new Map(cards.map(c => [c.id, c])), seen = new Set<string>();
  lines.slice(1).forEach((line, n) => {
    const v = split(line, sep), at = `Dòng ${n + 2}`, get = (name: string) => col(name) < 0 ? '' : (v[col(name)] ?? '').trim();
    const id = Number(get('ma_the')), card = known.get(id), level = get('cap') === '' ? null : Number(get('cap'));
    if (!card) { errors.push(`${at}: không có thẻ mã "${get('ma_the')}".`); return; }
    if (level !== null && (!Number.isInteger(level) || level < 1 || level > maxLevel)) { errors.push(`${at}: cấp "${get('cap')}" không hợp lệ.`); return; }
    const key = level === null ? `${id}` : `${id}:${level}`;
    if (seen.has(key)) { errors.push(`${at}: thẻ ${key} bị lặp.`); return; }
    seen.add(key);
    if (get('trong_so_rieng') !== '') { const w = parseNum(get('trong_so_rieng')); if (!Number.isFinite(w)) errors.push(`${at}: trọng số "${get('trong_so_rieng')}" phải là số không âm.`); else weights[key] = w; }
    if (get('bp_tham_chieu') !== '') {
      const b = parseNum(get('bp_tham_chieu'));
      if (!Number.isSafeInteger(b) || b <= 0) errors.push(`${at}: BP "${get('bp_tham_chieu')}" phải là số nguyên dương.`);
      else if (level === null) errors.push(`${at}: sửa BP tham chiếu phải ghi cột cap.`);
      else if (b !== card.prices[level - 1]) bp[key] = b;
    }
  });
  return { weights, bp, rows: seen.size, errors };
}
