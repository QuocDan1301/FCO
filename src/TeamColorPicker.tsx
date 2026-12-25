import { useMemo } from 'react';
import { Shield } from 'lucide-react';
import { clubFullName } from './club-names';
import { money, players } from './game';
import { playerClubs } from './squad';
import { clubLogo } from './teamLogos';
import { flagImageUrl } from './flags';
import SearchPicker, { normalizeSearch } from './SearchPicker';
import type { PickerOption } from './SearchPicker';

// Bộ lọc team color ở TTCN: gõ tên CLB / quốc gia (không cần dấu), chọn trong danh sách gợi ý có logo CLB / cờ.
// CLB tính cả CLB cũ (playerClubs, như cách tính team color ở squad.ts). Giá trị: '' | 'club:<tên>' | 'nation:<tên>'.
const collator = new Intl.Collator('vi');

let cache: { options: PickerOption[]; clubsOf: Map<number, readonly string[]> } | null = null;
function teamColorData() {
  if (cache) return cache;
  const clubs = new Map<string, number>(), nations = new Map<string, number>(), flagOf = new Map<string, string>(), clubsOf = new Map<number, readonly string[]>(), keyOf = new Map<string, string>(), logoOf = new Map<string, string>();
  for (const p of players) {
    const list = playerClubs(p); clubsOf.set(p.id, list);
    // Gộp các khoá cùng một CLB (Juventus / Torino, Madrid / Real Madrid… — club-names.ts): một dòng, đếm mỗi cầu thủ một lần, giá trị = khoá gặp đầu tiên.
    for (const full of new Set(list.map(clubFullName))) { const key = keyOf.get(full) ?? list.find(c => clubFullName(c) === full)!; keyOf.set(full, key); clubs.set(key, (clubs.get(key) ?? 0) + 1); }
    for (const c of list) if (clubLogo(c) && !logoOf.has(clubFullName(c))) logoOf.set(clubFullName(c), clubLogo(c)!);
    if (p.nation) { nations.set(p.nation, (nations.get(p.nation) ?? 0) + 1); if (p.flag && !flagOf.has(p.nation)) flagOf.set(p.nation, p.flag); }
  }
  const flag = (name: string) => { const code = flagOf.get(name); return code ? flagImageUrl(code) : undefined; };
  const groups = { club: <>Câu lạc bộ <small>(tính cả CLB cũ)</small></>, nation: <>Quốc gia</> };
  const shown = (kind: 'club' | 'nation', name: string) => kind === 'club' ? clubFullName(name) : name;
  const build = (kind: 'club' | 'nation', m: Map<string, number>): PickerOption[] => [...m].sort((a, b) => collator.compare(shown(kind, a[0]), shown(kind, b[0]))).map(([name, count]) => {
    // CLB chưa có logo nhưng trùng tên đội tuyển (vd. thẻ ghi CLB "Việt Nam") thì dùng cờ.
    const logo = kind === 'club' ? clubLogo(name) ?? logoOf.get(clubFullName(name)) : undefined;
    const src = kind === 'nation' ? flag(name) : logo ?? flag(name), isFlag = kind === 'nation' || !logo;
    return {
      value: `${kind}:${name}`, label: kind === 'club' ? clubFullName(name) : name, key: normalizeSearch(kind === 'club' ? `${clubFullName(name)} ${name}` : name), hint: money(count), group: groups[kind], groupId: kind,
      icon: src ? <img className={`sp-icon${isFlag ? ' is-flag' : ''}`} src={src} alt="" loading="lazy"/> : <span className="sp-icon is-none" aria-hidden="true"><Shield size={14}/></span>,
    };
  });
  return cache = { options: [...build('club', clubs), ...build('nation', nations)], clubsOf };
}

export function matchesTeamColor(p: { id: number; nation?: string }, filter: string) {
  if (!filter) return true;
  const cut = filter.indexOf(':'), kind = filter.slice(0, cut), name = filter.slice(cut + 1);
  return kind === 'nation' ? p.nation === name : (teamColorData().clubsOf.get(p.id) ?? []).some(c => clubFullName(c) === clubFullName(name));
}

// Khoá CLB / quốc gia theo tên hiển thị ('' = không có).
export const teamColorKey = (kind: 'club' | 'nation', label: string) => teamColorData().options.find(o => o.groupId === kind && o.label === label)?.value.slice(kind.length + 1) ?? '';

// kind: chỉ hiện CLB hoặc chỉ quốc gia (bảng Nâng cao chọn loại team color trước); không truyền = cả hai.
// showCount=false: bỏ số cầu thủ + tiêu đề nhóm (mẫu Tạo thẻ, src/MyCardForm.tsx).
export default function TeamColorPicker({ value, onChange, kind, ariaLabel = 'Team color trên thị trường', showCount = true }: { value: string; onChange: (value: string) => void; kind?: 'club' | 'nation'; ariaLabel?: string; showCount?: boolean }) {
  const all = teamColorData().options, options = useMemo(() => { const list = kind ? all.filter(o => o.groupId === kind) : all; return showCount ? list : list.map(o => ({ ...o, hint: undefined, group: undefined })); }, [all, kind, showCount]);
  return <SearchPicker value={value} onChange={onChange} options={options} ariaLabel={ariaLabel}
    placeholder={!showCount ? kind === 'nation' ? 'Chọn hoặc gõ tên quốc gia…' : 'Chọn hoặc gõ tên CLB…' : kind === 'club' ? 'Gõ tên CLB…' : kind === 'nation' ? 'Gõ tên quốc gia…' : 'Gõ tên CLB / quốc gia…'} listLabel={kind === 'club' ? 'CLB' : kind === 'nation' ? 'Quốc gia' : 'CLB / quốc gia'} empty="Không tìm thấy kết quả"/>;
}
