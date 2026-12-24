import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Copy, ImagePlus, Plus, RotateCcw, Save, Search, Trash2, X } from 'lucide-react';
import { TIERS, customPack, defaultPacks, fixedLevel, money, ovr, packOdds, seasons } from '../game';
import type { CustomPackData, Pack, Tier } from '../game';
import { marketQuote } from '../market';
import { seasonShort } from '../badges';
import { MAX_PACK_LEVEL, PACK_ID, customArtPath } from './pack-rules';
import { SHOP_GROUP, VOUCHER_GROUP, copyId, groupPacks, matchesFilter, matchesSearch, packGroup } from './pack-groups';
import type { PackFilter } from './pack-groups';
import './pack-admin.css';

// Trang quản trị gói: chỉ nạp khi chạy `npm run dev` (App.tsx bọc trong import.meta.env.DEV), bản build cho người chơi không có.
// Mọi gói bán trong Shop (kể cả 9 gói mặc định) nằm ở src/packs.json và sửa như nhau; lưu = ghi file qua máy chủ dev
// (scripts/pack-admin.ts). Ảnh gói giữ ảnh gốc của mùa đầu tiên cho tới khi ghép lại (scripts/compose-pack.py, quy tắc MULTI CLASS).

type Props = { renderArt: (pack: Pack) => ReactNode; onClose: () => void };
type Config = { packs: CustomPackData[] };
type Status = { kind: 'ok' | 'error'; text: string } | null;
type Persist = (next: Config, done: string) => Promise<boolean>;

const API = '/__pack-admin';
// Giá gợi ý = giá trị trung bình mỗi gói × tỉ lệ giá / giá trị của nhóm 26TS (26TS và 26TS +5 đều ~0,078).
const PRICE_RATIO = .078;
const HASH = '#quan-tri';
const NEW = 'new';
// Nhân bản (2026-12-09): chọn COPY + mã gói nguồn → mở form gói mới điền sẵn như gói nguồn.
const COPY = 'copy:';
const LEAVE = 'Gói đang sửa chưa lưu. Bỏ các thay đổi?';
const FILTERS: ReadonlyArray<readonly [PackFilter, string]> = [['all', 'Tất cả'], ['shop', 'Shop'], ['gift', 'Quà'], ['draft', 'Nháp'], ['voucher', 'Phiếu']];
// Mùa mới nhất lên đầu ô chọn mùa (TIERS xếp theo thứ tự thêm mùa).
const NEWEST_TIERS = [...TIERS].reverse();
const foldText = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
// Mã gói mặc định không dùng lại cho gói mới (bản lưu người chơi còn số gói theo mã này); chữ in trên ảnh gốc để ghép lại khi cần.
const defaultIds = new Set(defaultPacks.map(pack => pack.id));
const DEFAULT_TITLES: Record<string, string> = { bluelock: 'BLUE LOCK', ty26n: '26 TOTY NOMINEE', fac: 'FAC', ucl25: '25 UCL', pxr: 'PHOENIX RISING', db: 'DRAGON BALL', my: 'MYTHIC', ml: 'MYTHICAL LEGEND', ty26: '26 TEAM OF THE YEAR', ts25: '25 TEAM OF THE SEASON', dr: 'DERBY RIVALS', tkl: 'THREE KINGDOMS LEGEND', dcb: 'DRAMATIC COMEBACKS', naruto: 'NARUTO SHIPPUDEN', ch: 'CONTINENTAL HEROES', tsubasa: 'CAPTAIN TSUBASA', el: 'ETERNAL LEGENDS', ws: 'WINNING STREAK', ld: 'LAST DANCE', hr26: '26 HEROES', hr24: '24 HEROES', chelsea: 'AMBASSADOR CHELSEA FC', eternal: 'THE MOMENT', stellar: '26 TOTS', stellar5: '26 TOTS', origin: 'NUMBER 7', prime: 'INFINITE PRIME', vietnam: 'VIET NAM', prm: 'PRIME', mdl: 'MEDALIST', amb: 'FC AMBASSADOR', uc: 'UC', wg: 'WG', ut: 'UT', cu: 'CU', gru: 'GRU', rtn: 'RTN', dc: 'DC', cc: 'CC', bld: 'BEST LEGENDS', wb: 'WONDERBOYS', spt: 'SPARTAN', bdo: 'BALLON D’OR', hw23: '23 HARD WORKER', ep24: '24 ENERGETIC PLAYER', ptg: 'PATH TO GLORY', le: 'LEGEND OF EUROPA', hg: 'HOME GROWN', spl: 'SPOTLIGHT', ln: 'LEGENDARY NUMBERS', fa: 'FREE AGENT', lol: 'LEGEND OF THE LOAN', cap: 'CAPTAIN CLASS', boe21: 'BEST OF EUROPE 21', btb: 'BACK TO BACK', ebs: 'EUROPEAN BEST STARS', juventus: 'AMBASSADOR JUVENTUS', jnm: 'JOURNEYMAN', hr25: '25 HEROES', up26: '26 UP', live: 'LIVE' };
const percent = (value: number) => `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: value < .1 ? 2 : 1 }).format(value * 100)}%`;
const round3 = (value: number) => { if (value <= 0) return 0; const step = 10 ** Math.max(0, Math.floor(Math.log10(value)) - 2); return Math.round(value / step) * step; };
const slug = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
const levelLabel = ([min, max]: [number, number]) => max <= 1 ? '' : min === max ? ` +${max}` : ` (+${min}~+${max})`;
const levelText = ([min, max]: [number, number]) => max <= 1 ? '' : min === max ? `, thẻ +${max}` : `, thẻ +${min} đến +${max}`;
const levelOptions = Array.from({ length: MAX_PACK_LEVEL }, (_, i) => i + 1);
const setHash = (id: string) => history.replaceState(null, '', `${location.pathname}${location.search}${HASH}/${id}`);

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(API + path, { ...init, headers: { 'Content-Type': 'application/json' } });
  const data = await response.json().catch(() => ({ error: `Máy chủ dev trả lỗi ${response.status}.` }));
  if (!response.ok) throw new Error(data.error ?? `Lỗi ${response.status}`);
  return data as T;
}

// Số liệu xem trước của một gói: số cầu thủ, khoảng OVR theo khoảng cấp, tỷ lệ theo mùa / cấp, giá trị trung bình, dễ ra nhất.
function packStats(pack: Pack) {
  const { pool, levels } = packOdds(pack);
  const tiers = pack.seasons ?? TIERS.filter((_, i) => pack.weights[i] > 0);
  if (!pool.length) return { count: 0, range: '', ev: 0, levels, shares: tiers.map(tier => ({ tier, share: 0 })), likeliest: [] as typeof pool };
  let ev = 0;
  for (const { player, chance } of pool) for (const level of levels) ev += chance * level.chance * (marketQuote({ playerId: player.id, level: fixedLevel(pack, player) ?? level.level }).price ?? 0);
  const low = levels[0].level, high = levels[levels.length - 1].level;
  const range = `${Math.min(...pool.map(r => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? low })))}–${Math.max(...pool.map(r => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? high })))}`;
  const shares = tiers.map(tier => ({ tier, share: pool.filter(r => r.player.tier === tier).reduce((sum, r) => sum + r.chance, 0) }));
  return { count: pool.length, range, ev, levels, shares, likeliest: [...pool].sort((a, b) => b.chance - a.chance).slice(0, 5) };
}

// Gói mặc định đã xoá → mục dữ liệu như lúc đầu (ảnh gốc của mùa, khoảng OVR tính lại).
function defaultEntry(pack: Pack): CustomPackData {
  const levels = pack.levels ?? [1, 1];
  return { id: pack.id, name: pack.name, short: pack.short, title: DEFAULT_TITLES[pack.id] ?? pack.short, seasons: TIERS.filter((_, i) => pack.weights[i] > 0), minOvr: null, levels, price: pack.price, description: pack.description, range: packStats({ ...pack, levels }).range, back: null, published: true };
}

// eventOnly: không bán trong Shop (chỉ làm quà / sự kiện / gift code). choose: gói chỉ định, topPrice = số cầu thủ người chơi chọn vào danh sách.
type Form = { id: string; title: string; name: string; short: string; seasons: Tier[]; minOvr: string; topPrice: string; levels: [number, number]; price: string; description: string; published: boolean; eventOnly: boolean; choose: boolean; voucher: string; seasonLevels?: CustomPackData['seasonLevels'] };
type Touched = Partial<Record<'id' | 'name' | 'short' | 'description' | 'title', boolean>>;
// Form gọn (người dùng 2026-12-13 "Thay đổi cơ chế tạo gói để tạo dễ dàng hơn" → chọn "Form gọn hơn"): chữ in trên ảnh tự điền theo mùa —
// 1 mùa = tên đầy đủ của mùa, nhiều mùa = MULTI CLASS (quy tắc ghép ảnh gói tùy biến). Sửa tay ở mục Nâng cao thì giữ chữ đã sửa.
const autoTitle = (list: readonly Tier[]) => !list.length ? '' : list.length > 1 ? 'MULTI CLASS' : (DEFAULT_TITLES[list[0]] ?? seasons[list[0]]).toUpperCase().slice(0, 24);
const emptyForm = (): Form => ({ id: '', title: '', name: '', short: '', seasons: [], minOvr: '', topPrice: '', levels: [1, 1], price: '', description: '', published: false, eventOnly: false, choose: false, voucher: '' });
const toForm = (data: CustomPackData): Form => ({ ...data, minOvr: data.minOvr === null ? '' : String(data.minOvr), topPrice: data.topPrice == null ? '' : String(data.topPrice), price: String(data.price), eventOnly: !!data.eventOnly, choose: !!data.choose, voucher: data.voucher ? String(data.voucher) : '' });
// Ô OVR để trống = không giới hạn OVR (ảnh gói không in góc ▲OVR).
const parseMinOvr = (text: string) => text.trim() === '' ? null : Number(text);
const artKey = (form: Form) => JSON.stringify([form.id, form.title.trim().toUpperCase(), form.seasons, form.minOvr, form.topPrice, form.voucher]);

type EditorProps = { data: CustomPackData | null; copyFrom: CustomPackData | null; usage: string[] | undefined; config: Config; renderArt: Props['renderArt']; status: Status; setStatus: (status: Status) => void; persist: Persist; onDone: (id: string | null) => void; onCopy: () => void; onDirty: (dirty: boolean) => void };

function Editor({ data, copyFrom, usage, config, renderArt, status, setStatus, persist, onDone, onCopy, onDirty }: EditorProps) {
  const taken = (id: string) => defaultIds.has(id) || config.packs.some(pack => pack.id === id);
  // Bản sao: giữ mọi thông tin của gói nguồn, mã mới chưa dùng, tên thêm "(bản sao)", để nháp; ảnh ghép lại khi lưu.
  const [form, setForm] = useState<Form>(() => data ? toForm(data)
    : copyFrom ? { ...toForm(copyFrom), id: copyId(copyFrom.id, taken), name: `${copyFrom.name} (bản sao)`.slice(0, 60), published: false } : emptyForm());
  // Mốc so sánh để biết form đã sửa mà chưa lưu (đổi gói / đóng trang thì hỏi lại).
  const [baseline, setBaseline] = useState(() => JSON.stringify(form));
  const dirty = JSON.stringify(form) !== baseline;
  useEffect(() => { onDirty(dirty); }, [dirty]);
  useEffect(() => () => onDirty(false), []);
  const [seasonQuery, setSeasonQuery] = useState('');
  // Loại vật phẩm (người dùng 2026-12-01: "Cho phép tạo phiếu giảm giá thuế … tạo như tạo gói", admin tự nhập %): gói cầu thủ hoặc phiếu giảm thuế.
  // Phiếu: chỉ cần mức giảm (1–100 %), tên, giá; ảnh = thẻ coupon in số % (scripts/compose-voucher.py). Mua / tặng / gift code như gói,
  // người chơi bấm Dùng ở Vật phẩm thì nhận phiếu vào phiếu bán cầu thủ.
  const [kind, setKind] = useState<'pack' | 'voucher'>(() => (data ?? copyFrom)?.voucher ? 'voucher' : 'pack');
  const isVoucher = kind === 'voucher';
  const [touched, setTouched] = useState<Touched>(() => data || copyFrom ? { id: true, name: true, short: true, description: true, title: true } : {});
  // Ảnh đang xem: ảnh đã lưu (ảnh gốc của mùa hoặc ảnh đã ghép, kèm ?v để không dùng bản cũ trong bộ nhớ đệm) hoặc ảnh vừa ghép thử.
  const [art, setArt] = useState<{ url: string; key: string; composed: boolean } | null>(() => data ? { url: `${customPack(data).back}?v=${Date.now()}`, key: artKey(toForm(data)), composed: data.back !== null } : null);
  const [busy, setBusy] = useState<'' | 'compose' | 'save' | 'delete'>('');
  const isDefault = !!data && defaultIds.has(data.id);

  // Ô chưa sửa tay tự điền theo chữ in / mùa / OVR / cấp (chỉ gói mới).
  const update = (patch: Partial<Form>, edited?: keyof Touched, asVoucher = isVoucher) => {
    const next = { ...form, ...patch }, mark = edited ? { ...touched, [edited]: true } : touched;
    if (edited) setTouched(mark);
    if (asVoucher) {
      const pct = next.voucher;
      next.title = pct ? `${pct}%` : '';
      if (!mark.name) next.name = pct ? `Phiếu giảm thuế ${pct}%` : '';
      if (!mark.short) next.short = pct ? `Phiếu ${pct}%` : '';
      if (!mark.id && !data) { const base = pct ? `phieu-thue-${pct}` : ''; let id = base, n = 2; while (id && taken(id)) id = `${base}-${n++}`; next.id = id; }
      if (!mark.description) next.description = pct ? `Phiếu giảm giá thuế các mùa ${pct}%: bấm Dùng ở Vật phẩm để nhận phiếu, khi bán cầu thủ thuế bán giảm ${pct}% (một lần bán).` : '';
      setForm({ ...next, seasons: [], minOvr: '', topPrice: '', levels: [1, 1], choose: false });
      return;
    }
    if (!mark.title) next.title = autoTitle(next.seasons);
    const title = next.title.trim().toUpperCase(), minOvr = parseMinOvr(next.minOvr), topPrice = parseMinOvr(next.topPrice);
    if (!mark.name) next.name = title ? `${title}${next.choose ? ` chỉ định${topPrice ? ` ${topPrice}` : ''}` : topPrice ? ` ${topPrice}` : minOvr ? ` ${minOvr}+` : ''}${levelLabel(next.levels)}` : '';
    if (!mark.short) next.short = title.split(/\s+/)[0]?.slice(0, 12) ?? '';
    if (!mark.id && !data) {
      const base = [slug(title), next.levels[1] > 1 ? (next.levels[0] === next.levels[1] ? `${next.levels[1]}` : `${next.levels[0]}-${next.levels[1]}`) : ''].filter(Boolean).join('-');
      let id = base, n = 2;
      while (id && taken(id)) id = `${base}-${n++}`;
      next.id = id;
    }
    if (!mark.description) next.description = !next.seasons.length ? '' : next.choose && topPrice === null
      ? `Gói chỉ định ${next.seasons.map(seasonShort).join(' · ')}: mở gói nhận ngẫu nhiên 1 trong tất cả cầu thủ${minOvr ? ` OVR từ ${minOvr}` : ''}, mọi cầu thủ cùng tỷ lệ${levelText(next.levels)}.`
      : next.choose
      ? `Gói chỉ định ${next.seasons.map(seasonShort).join(' · ')}: tự chọn ${topPrice ?? 'N'} cầu thủ${minOvr ? ` OVR từ ${minOvr}` : ''}, mở gói nhận ngẫu nhiên 1 người trong danh sách${levelText(next.levels)}.`
      : `Gói ${next.seasons.length > 1 ? 'hỗn hợp ' : ''}${next.seasons.map(seasonShort).join(' · ')}${topPrice ? `, ${topPrice} cầu thủ giá cao nhất` : ''}${minOvr ? `, cầu thủ OVR từ ${minOvr}` : ''}${levelText(next.levels)}.`;
    setForm(next);
  };

  const minOvr = parseMinOvr(form.minOvr), topPrice = parseMinOvr(form.topPrice);
  const stats = useMemo(() => !isVoucher && form.seasons.length && (minOvr === null || Number.isInteger(minOvr)) ? packStats(customPack({ ...form, voucher: undefined, minOvr, topPrice, price: 0, range: '', back: null, published: false })) : null, [form.seasons, form.levels, minOvr, topPrice, form.choose, form.eventOnly, isVoucher]);
  const suggested = stats ? round3(stats.ev * PRICE_RATIO) : 0;
  // Ô giá để trống = dùng giá gợi ý (gói cầu thủ); phiếu giảm thuế không có gợi ý nên phải nhập.
  const price = form.price || (suggested ? String(suggested) : '');
  const pct = Number(form.voucher);
  const problems = isVoucher ? [
    !(Number.isInteger(pct) && pct >= 1 && pct <= 100) && 'Nhập mức giảm thuế: số nguyên 1–100 (%).',
    !form.name.trim() && 'Nhập tên phiếu.', !form.short.trim() && 'Nhập tên ngắn.',
    !PACK_ID.test(form.id) && 'Mã chỉ gồm chữ thường, số, gạch nối (2–32 ký tự).',
    !data && taken(form.id) && 'Mã đã có, hãy đổi mã khác.',
    !/^\d+$/.test(price) && 'Nhập giá FC (số nguyên).',
  ].filter(Boolean) as string[] : [
    !form.title.trim() && 'Nhập chữ in trên ảnh.',
    !form.name.trim() && 'Nhập tên gói.', !form.short.trim() && 'Nhập tên ngắn.',
    !PACK_ID.test(form.id) && 'Mã gói chỉ gồm chữ thường, số, gạch nối (2–32 ký tự).',
    !data && taken(form.id) && 'Mã gói đã có (hoặc là mã gói mặc định), hãy đổi mã khác.',
    !form.seasons.length && 'Chọn ít nhất một mùa.',
    minOvr !== null && !(Number.isInteger(minOvr) && minOvr >= 0 && minOvr <= 200) && 'OVR tối thiểu là số nguyên 0–200 hoặc để trống.',
    topPrice !== null && !(Number.isInteger(topPrice) && topPrice >= 1 && topPrice <= 9999) && (form.choose ? 'Số cầu thủ chỉ định là số nguyên 1–9999.' : 'Top price là số nguyên 1–9999 hoặc để trống.'),
    form.choose && stats && topPrice !== null && stats.count > 0 && topPrice > stats.count && `Gói chỉ có ${stats.count} cầu thủ hợp lệ: số cầu thủ chỉ định tối đa ${stats.count}.`,
    !/^\d+$/.test(price) && 'Nhập giá FC (số nguyên).',
  ].filter(Boolean) as string[];
  // Có lỗi ở ô thuộc mục Nâng cao (chữ in, tên, mã, OVR, Top price) thì tự mở mục đó.
  const advIssue = (isVoucher ? Number.isInteger(pct) && pct >= 1 : form.seasons.length > 0) && (!form.name.trim() || !form.short.trim() || !PACK_ID.test(form.id) || (!data && taken(form.id))
    || (!isVoucher && (!form.title.trim() || (minOvr !== null && !(Number.isInteger(minOvr) && minOvr >= 0 && minOvr <= 200)) || (topPrice !== null && !(Number.isInteger(topPrice) && topPrice >= 1 && topPrice <= 9999)))));
  const [advOpen, setAdvOpen] = useState(false);
  // Chưa có cầu thủ nào đủ điều kiện (mùa mới chưa thêm thẻ, hoặc OVR tối thiểu quá cao): vẫn lưu được, Shop hiện "Sắp ra mắt".
  const empty = stats?.count === 0;
  const artFresh = art?.key === artKey(form);

  const compose = async () => {
    setBusy('compose'); setStatus(null);
    try {
      const result = await call<{ url: string }>('/compose', { method: 'POST', body: JSON.stringify(isVoucher ? { id: form.id, title: `${pct}%`, voucher: pct } : { id: form.id, title: form.title.trim().toUpperCase(), seasons: form.seasons, minOvr, topPrice, choose: form.choose }) });
      setArt({ url: result.url, key: artKey(form), composed: true });
      return true;
    } catch (error) { setStatus({ kind: 'error', text: `Ghép ảnh lỗi: ${(error as Error).message}` }); return false; }
    finally { setBusy(''); }
  };
  const save = async () => {
    if (problems.length || (!stats && !isVoucher)) return;
    // Đổi chữ in / mùa / OVR tối thiểu thì ghép lại ảnh; chỉ đổi tên, giá, cấp… thì giữ ảnh đang có.
    if (!artFresh && !(await compose())) return;
    setBusy('save');
    const composed = artFresh ? !!art?.composed : true;
    const entry: CustomPackData = { id: form.id, name: form.name.trim(), short: form.short.trim(), title: form.title.trim().toUpperCase(), seasons: form.seasons, minOvr, topPrice, levels: form.levels, price: Number(price), description: form.description.trim(), range: stats?.range ?? '', back: composed ? customArtPath(form.id) : null, published: form.published, ...(form.eventOnly ? { eventOnly: true } : {}), ...(isVoucher ? { voucher: pct } : form.choose ? { choose: true } : {}), ...(form.seasonLevels ? { seasonLevels: form.seasonLevels } : {}) };
    // Bản sao nằm ngay sau gói nguồn (cùng nhóm, dễ tìm); gói mới khác thêm cuối danh sách.
    const after = copyFrom ? config.packs.findIndex(pack => pack.id === copyFrom.id) : -1;
    const packs = data ? config.packs.map(pack => pack.id === data.id ? entry : pack)
      : after >= 0 ? [...config.packs.slice(0, after + 1), entry, ...config.packs.slice(after + 1)] : [...config.packs, entry];
    const ok = await persist({ packs }, entry.published ? `Đã lưu ${entry.name}.${data ? '' : ' Gói đã vào danh sách gói có sẵn.'} Người chơi thấy sau khi đưa lên git.` : `Đã lưu ${entry.name} ở dạng nháp: chỉ thấy khi chạy npm run dev.`);
    setBusy('');
    if (ok) setBaseline(JSON.stringify(form));
    if (ok && !data) onDone(entry.id);
  };
  // Ctrl+S (⌘S) lưu gói đang sửa.
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); saveRef.current(); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);
  const remove = async () => {
    const used = usage?.length ? `\n\n⚠ Gói đang được dùng ở ${usage.length} tệp (${usage.slice(0, 4).join(', ')}${usage.length > 4 ? '…' : ''}). Xoá thì quà / sự kiện trỏ tới mã này sẽ hỏng.` : '';
    if (!data || !confirm(`Xoá gói ${data.name} khỏi Shop?${isDefault ? ' Gói mặc định khôi phục lại được ở mục "Gói mặc định đã xoá".' : ' Ảnh gói cũng bị xoá.'} Người chơi đã mở gói này vẫn giữ thẻ.${used}`)) return;
    setBusy('delete');
    const ok = await persist({ packs: config.packs.filter(pack => pack.id !== data.id) }, `Đã xoá ${data.name}.`);
    setBusy('');
    if (ok) onDone(null);
  };
  const seasonWords = foldText(seasonQuery).split(/\s+/).filter(Boolean);
  const seasonChoices = NEWEST_TIERS.filter(tier => !form.seasons.includes(tier)
    && seasonWords.every(word => foldText(`${seasons[tier]} ${seasonShort(tier)} ${tier} ${DEFAULT_TITLES[tier] ?? ''}`).includes(word)));
  const moveSeason = (index: number, delta: number) => {
    const next = [...form.seasons];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    update({ seasons: next });
  };
  const preview = isVoucher ? (art ? customPack({ ...form, minOvr: null, topPrice: null, voucher: pct, price: Number(price) || 0, range: '', back: art.url, published: form.published }) : null)
    : stats && art ? customPack({ ...form, voucher: undefined, minOvr, topPrice, price: Number(price) || 0, range: stats.range, back: art.url, published: form.published }) : null;

  return <>
    <section className="pa-form" aria-label="Thông tin gói">
      {copyFrom && <p className="pa-copy-note"><Copy size={14}/>Bản sao của <b>{copyFrom.name}</b> · sửa rồi bấm Lưu gói mới (gói mới để nháp).</p>}
      <p className="pa-kind">{!data ? 'Gói mới' : isDefault ? 'Gói mặc định' : 'Gói tự tạo'} · {art?.composed ? 'ảnh ghép từ khung mùa đầu tiên' : data ? 'ảnh gốc của mùa (đổi chữ in / mùa / OVR thì ghép lại)' : 'ảnh ghép từ khung mùa đầu tiên'}{data && <> · mã <code>{data.id}</code></>}{dirty && <b className="pa-dirty"> · chưa lưu</b>}</p>
      {data && usage !== undefined && (usage.length
        ? <details className="pa-usage"><summary>Đang dùng ở {usage.length} tệp — sửa mùa / cấp sẽ đổi quà của sự kiện đó</summary><ul>{usage.map(file => <li key={file}><code>{file}</code></li>)}</ul></details>
        : <p className="pa-usage is-free">Không thấy mã gói này trong mã nguồn hay migration (gift code / admin tặng quà lưu trên máy chủ nên không quét được).</p>)}
      {!data && !copyFrom && <div className="pa-type" role="radiogroup" aria-label="Loại vật phẩm">{([['pack', 'Gói cầu thủ'], ['voucher', 'Phiếu giảm thuế']] as const).map(([k, label]) =>
        <button key={k} type="button" role="radio" aria-checked={kind === k} className={kind === k ? 'is-on' : ''} onClick={() => { if (kind === k) return; setKind(k); setTouched({}); setArt(null); setForm(emptyForm()); }}>{label}</button>)}</div>}
      {isVoucher && <label className="pa-field"><span>Mức giảm thuế (%) <small>· 1–100, giảm theo % của thuế bán (thuế 40% + phiếu 30% → 28%); 100 = miễn thuế một lần bán</small></span><input inputMode="numeric" placeholder="VD: 50" value={form.voucher} onChange={e => update({ voucher: e.target.value.replace(/\D/g, '').slice(0, 3) })}/></label>}
      {!isVoucher && <>
      <fieldset className="pa-field pa-seasons">
        <legend>Mùa <small>· mùa đầu tiên làm khung ảnh, huy hiệu xếp từ dưới lên theo thứ tự</small></legend>
        <ol>{form.seasons.map((tier, index) => <li key={tier}>
          <b>{index === 0 ? 'Khung' : index + 1}</b><span>{seasons[tier]}</span>
          <button aria-label={`Đưa ${seasons[tier]} lên`} disabled={index === 0} onClick={() => moveSeason(index, -1)}><ArrowUp size={14}/></button>
          <button aria-label={`Đưa ${seasons[tier]} xuống`} disabled={index === form.seasons.length - 1} onClick={() => moveSeason(index, 1)}><ArrowDown size={14}/></button>
          <button aria-label={`Bỏ ${seasons[tier]}`} onClick={() => update({ seasons: form.seasons.filter(item => item !== tier) })}><X size={14}/></button>
        </li>)}</ol>
        <div className="pa-season-search"><Search size={14}/><input value={seasonQuery} placeholder="Tìm mùa: EL, MY, 26TOTS… (mùa mới nhất đứng đầu)" onChange={e => setSeasonQuery(e.target.value)}
          onKeyDown={e => { if (e.key !== 'Enter') return; e.preventDefault(); const first = seasonChoices[0]; if (first) { update({ seasons: [...form.seasons, first] }); setSeasonQuery(''); } }}/></div>
        <div className="pa-chips">{seasonChoices.map(tier => <button key={tier} onClick={() => update({ seasons: [...form.seasons, tier] })}><Plus size={12}/>{seasons[tier]}</button>)}
          {!seasonChoices.length && <span className="pa-empty">Không có mùa khớp.</span>}</div>
      </fieldset>

      <div className="pa-row">
        <label className="pa-field"><span>Cấp thẻ từ</span><select value={form.levels[0]} onChange={e => { const min = Number(e.target.value); update({ levels: [min, Math.max(min, form.levels[1])] }); }}>{levelOptions.map(l => <option key={l} value={l}>+{l}</option>)}</select></label>
        <label className="pa-field"><span>đến</span><select value={form.levels[1]} onChange={e => { const max = Number(e.target.value); update({ levels: [Math.min(form.levels[0], max), max] }); }}>{levelOptions.map(l => <option key={l} value={l}>+{l}</option>)}</select></label>
      </div>
      </>}
      <div className="pa-row pa-price">
        <label className="pa-field"><span>Giá (FC) <small>{isVoucher ? '' : '· để trống = giá gợi ý'}</small></span><input inputMode="numeric" value={form.price} placeholder={suggested ? String(suggested) : ''} onChange={e => update({ price: e.target.value.replace(/\D/g, '').slice(0, 13) })}/></label>
        {suggested > 0 && <button className="pa-suggest" onClick={() => update({ price: String(suggested) })}>Dùng giá gợi ý {money(suggested)}</button>}
      </div>
      <label className="pa-publish"><input type="checkbox" checked={form.eventOnly} onChange={e => update({ eventOnly: e.target.checked })}/><span><b>Không bán trong Shop</b><small>Gói chỉ dùng làm quà: admin tặng, gift code, quà sự kiện / mốc. Người chơi không mua được ở Shop.</small></span></label>
      <label className="pa-publish"><input type="checkbox" checked={form.published} onChange={e => update({ published: e.target.checked })}/><span><b>Hiện cho người chơi</b><small>Tắt = gói nháp, chỉ thấy khi chạy npm run dev. Bật rồi đưa lên git thì người chơi mới thấy gói.</small></span></label>
      <details className="pa-advanced" open={advOpen || advIssue} onToggle={e => setAdvOpen(e.currentTarget.open)}>
        <summary><b>Nâng cao</b><small>{isVoucher ? '' : <>chữ in <code>{form.title || '—'}</code> · </>}tên <code>{form.name || '—'}</code> · mã <code>{data?.id ?? (form.id || '—')}</code>{!isVoucher && minOvr !== null ? <> · OVR từ {minOvr}</> : ''}{!isVoucher && topPrice !== null ? <> · {form.choose ? 'chỉ định' : 'Top'} {topPrice}</> : !isVoucher && form.choose ? <> · chỉ định</> : ''}</small></summary>
        {!isVoucher && <label className="pa-field"><span>Chữ in trên ảnh <small>· tự điền theo mùa (nhiều mùa = MULTI CLASS)</small></span><input value={form.title} maxLength={24} placeholder="VD: MULTI CLASS" onChange={e => update({ title: e.target.value }, 'title')}/></label>}
        <div className="pa-row">
          <label className="pa-field"><span>Tên gói trong Shop</span><input value={form.name} maxLength={60} onChange={e => update({ name: e.target.value }, 'name')}/></label>
          <label className="pa-field pa-narrow"><span>Tên ngắn</span><input value={form.short} maxLength={12} onChange={e => update({ short: e.target.value }, 'short')}/></label>
        </div>
        {!data && <label className="pa-field"><span>Mã gói <small>(không đổi được sau khi tạo)</small></span><input value={form.id} maxLength={32} onChange={e => update({ id: e.target.value.toLowerCase() }, 'id')}/></label>}
        {!isVoucher && <>
        <div className="pa-row">
          <label className="pa-field"><span>OVR tối thiểu (theo +1) <small>· để trống = không giới hạn</small></span><input inputMode="numeric" placeholder="Không giới hạn" value={form.minOvr} onChange={e => update({ minOvr: e.target.value.replace(/\D/g, '').slice(0, 3) })}/></label>
          <label className="pa-field">{form.choose
            ? <span>Số cầu thủ chỉ định <small>· người chơi chọn ngần ấy cầu thủ, mở gói nhận ngẫu nhiên 1 người; để trống = ngẫu nhiên 1 trong tất cả cầu thủ, cùng tỷ lệ</small></span>
            : <span>Top price <small>· số cầu thủ giá cao nhất, trống = gói thường</small></span>}<input inputMode="numeric" placeholder={form.choose ? 'Trống = tất cả' : 'Không'} value={form.topPrice} onChange={e => update({ topPrice: e.target.value.replace(/\D/g, '').slice(0, 4) })}/></label>
        </div>
        <label className="pa-publish"><input type="checkbox" checked={form.choose} onChange={e => update({ choose: e.target.checked })}/><span><b>Gói chỉ định</b><small>Có số ở ô "Số cầu thủ chỉ định": người chơi tự chọn đúng ngần ấy cầu thủ (từ mọi cầu thủ hợp lệ của gói), mở gói nhận ngẫu nhiên 1 người trong danh sách. Để trống ô đó: không phải chọn, mở gói nhận ngẫu nhiên 1 trong tất cả cầu thủ của gói, mọi cầu thủ cùng tỷ lệ.</small></span></label>
        </>}
        <label className="pa-field"><span>Mô tả</span><textarea rows={2} maxLength={160} value={form.description} onChange={e => update({ description: e.target.value }, 'description')}/></label>
      </details>

      {problems.length > 0 && <ul className="pa-problems">{problems.map(problem => <li key={problem}>{problem}</li>)}</ul>}
      {empty && <p className="pa-warning">Chưa có cầu thủ nào đủ điều kiện: gói vẫn lưu được và hiện "Sắp ra mắt" trong Shop cho tới khi có thẻ.</p>}
      {status && <p className={`pa-message is-${status.kind}`} role="status">{status.text}</p>}
      <div className="pa-actions">
        <button className="secondary-button" disabled={!!busy || problems.some(p => !p.startsWith('Nhập giá'))} onClick={compose}><ImagePlus size={16}/>{busy === 'compose' ? 'Đang ghép…' : 'Ghép ảnh'}</button>
        <button className="primary-button" disabled={!!busy || problems.length > 0} onClick={save}><Save size={16}/>{busy === 'save' ? 'Đang lưu…' : data ? 'Lưu gói' : 'Lưu gói mới'}<kbd>Ctrl S</kbd></button>
        {data && <button className="secondary-button" disabled={!!busy} onClick={onCopy} title="Tạo gói mới giống gói này rồi sửa tiếp"><Copy size={16}/>Nhân bản</button>}
        {data && <button className="pa-delete" disabled={!!busy} onClick={remove}><Trash2 size={16}/>Xoá gói</button>}
      </div>
    </section>

    <section className="pa-preview" aria-label="Xem trước">
      <div className={`pa-art ${art && !artFresh ? 'is-stale' : ''}`}>
        {preview ? renderArt(preview) : <p>Chọn mùa rồi bấm <b>Ghép ảnh</b> để xem ảnh gói.</p>}
        {art && !artFresh && <span className="pa-stale">Ảnh chưa theo thay đổi mới · bấm Ghép ảnh (Lưu cũng tự ghép)</span>}
      </div>
      {stats && <dl className="pa-stats">
        <div><dt>Cầu thủ</dt><dd>{stats.count}</dd></div>
        <div><dt>OVR</dt><dd>{stats.range || '—'}</dd></div>
        <div><dt>Giá trị TB / gói</dt><dd>{money(Math.round(stats.ev))}</dd></div>
      </dl>}
      {stats && <div className="pa-block"><h3>Tỷ lệ theo mùa</h3>{stats.shares.map(({ tier, share }) => <div key={tier} className={`pa-share ${share ? '' : 'is-empty'}`}>
        <span>{seasons[tier]}</span><i style={{ width: `${share * 100}%` }}/><b>{share ? percent(share) : 'Không có thẻ đủ OVR'}</b>
      </div>)}</div>}
      {stats && <div className="pa-block"><h3>Tỷ lệ cấp</h3><p className="pa-levels">{stats.levels.map(({ level, chance }) => <span key={level}>+{level} <b>{percent(chance)}</b></span>)}</p></div>}
      {stats && stats.likeliest.length > 0 && <div className="pa-block"><h3>Dễ ra nhất</h3><ol className="pa-likely">{stats.likeliest.map(({ player, chance }) => <li key={player.id}><span>{player.name}</span><small>{seasonShort(player.tier)} · {ovr({ playerId: player.id, level: form.levels[0] })}</small><b>{percent(chance)}</b></li>)}</ol></div>}
    </section>
  </>;
}

export default function PackAdmin({ renderArt, onClose }: Props) {
  const [config, setConfig] = useState<Config | null>(null);
  const [selected, setSelected] = useState(''); // id gói đang sửa, NEW = gói mới, COPY + id = bản sao
  const [status, setStatus] = useState<Status>(null);
  const [version, setVersion] = useState(() => Date.now()); // ?v cho ảnh nhỏ trong danh sách, đổi mỗi lần lưu
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PackFilter>('all');
  const [open, setOpen] = useState<Set<string>>(() => new Set([SHOP_GROUP, VOUCHER_GROUP]));
  const [usage, setUsage] = useState<Record<string, string[]> | null>(null);
  const dirty = useRef(false);

  // Mở nhóm chứa gói đang chọn để thấy nó trong danh sách.
  useEffect(() => {
    const pack = config?.packs.find(item => item.id === selected);
    if (pack) setOpen(prev => prev.has(packGroup(pack)) ? prev : new Set(prev).add(packGroup(pack)));
  }, [selected, config]);
  const select = (id: string) => {
    if (id === selected || (dirty.current && !confirm(LEAVE))) return;
    dirty.current = false;
    setSelected(id); setStatus(null); setHash(id.startsWith(COPY) ? NEW : id);
  };
  const close = () => { if (!dirty.current || confirm(LEAVE)) onClose(); };
  const loadUsage = () => call<{ usage: Record<string, string[]> }>('/usage').then(data => setUsage(data.usage)).catch(() => setUsage(null));
  useEffect(() => {
    call<Config>('/packs').then(data => {
      const next = { packs: data.packs ?? [] };
      setConfig(next);
      const wanted = location.hash.slice(HASH.length + 1);
      const first = wanted === NEW || next.packs.some(pack => pack.id === wanted) ? wanted : next.packs[0]?.id ?? NEW;
      setSelected(first);
    }).catch(error => setStatus({ kind: 'error', text: `Không đọc được danh sách gói: ${error.message}. Trang quản trị chỉ chạy với npm run dev.` }));
    loadUsage();
  }, []);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => { const key = (event: KeyboardEvent) => event.key === 'Escape' && closeRef.current(); addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, []);

  const persist: Persist = async (next, done) => {
    try {
      await call('/packs', { method: 'PUT', body: JSON.stringify(next) });
      setConfig(next); setVersion(Date.now()); setStatus({ kind: 'ok', text: done });
      loadUsage();
      return true;
    } catch (error) { setStatus({ kind: 'error', text: `Lưu lỗi: ${(error as Error).message}` }); return false; }
  };
  // Khôi phục gói mặc định đã xoá: đặt lại đúng chỗ theo thứ tự gói mặc định.
  const restore = async (pack: Pack) => {
    if (!config) return;
    const order = defaultPacks.map(item => item.id), at = order.indexOf(pack.id);
    const index = config.packs.findIndex(item => !order.includes(item.id) || order.indexOf(item.id) > at);
    const packs = [...config.packs];
    packs.splice(index < 0 ? packs.length : index, 0, defaultEntry(pack));
    if (await persist({ packs }, `Đã khôi phục ${pack.name}.`)) { setSelected(pack.id); setHash(pack.id); }
  };

  const deleted = config ? defaultPacks.filter(pack => !config.packs.some(item => item.id === pack.id)) : [];
  const copyFrom = selected.startsWith(COPY) ? config?.packs.find(pack => pack.id === selected.slice(COPY.length)) ?? null : null;
  const data = config?.packs.find(pack => pack.id === selected) ?? null;
  const all = config?.packs ?? [];
  const counts = Object.fromEntries(FILTERS.map(([key]) => [key, all.filter(pack => matchesFilter(pack, key)).length])) as Record<PackFilter, number>;
  const shown = all.filter(pack => matchesFilter(pack, filter) && matchesSearch(pack, query));
  const groups = groupPacks(shown);
  const searching = query.trim() !== '';
  const toggle = (label: string) => setOpen(prev => { const next = new Set(prev); if (next.has(label)) next.delete(label); else next.add(label); return next; });
  const tag = (pack: CustomPackData) => pack.voucher ? `Phiếu ${pack.voucher}%` : pack.choose ? 'Chỉ định' : pack.topPrice ? `Top ${pack.topPrice}` : '';

  return <div className="pack-admin" role="dialog" aria-modal="true" aria-label="Quản trị gói">
    <header className="pa-header">
      <div><h1>Quản trị gói</h1><p>{config ? <>{all.length} gói · {counts.shop} bán trong Shop · {counts.gift} gói quà · {counts.draft} nháp · </> : null}Chỉ có khi chạy <code>npm run dev</code> — bản đưa lên git không có trang này và không có gói nháp.</p></div>
      <button className="icon-button" onClick={close} aria-label="Đóng trang quản trị"><X/></button>
    </header>
    <div className="pa-body">
      <aside className="pa-list" aria-label="Danh sách gói">
        <button className="pa-new" onClick={() => select(NEW)} aria-pressed={selected === NEW}><Plus size={16}/>Tạo gói mới</button>
        <div className="pa-search"><Search size={14}/><input type="search" value={query} placeholder="Tìm tên, mã, mùa…" onChange={e => setQuery(e.target.value)} aria-label="Tìm gói"/></div>
        <div className="pa-filters" role="radiogroup" aria-label="Lọc gói">{FILTERS.map(([key, label]) =>
          <button key={key} role="radio" aria-checked={filter === key} className={filter === key ? 'is-on' : ''} onClick={() => setFilter(key)}>{label}<small>{counts[key] ?? 0}</small></button>)}</div>
        {config && !shown.length && <p className="pa-empty">Không có gói khớp.</p>}
        {/* Gói chia nhóm theo sự kiện (tiền tố mã); nhóm thu gọn được, đang tìm thì mở hết nhóm có kết quả. */}
        {groups.map(({ label, packs }) => {
          const expanded = searching || open.has(label);
          return <section key={label} className="pa-group">
            <button className="pa-group-head" aria-expanded={expanded} onClick={() => toggle(label)}>
              {expanded ? <ChevronDown size={14}/> : <ChevronRight size={14}/>}<span>{label}</span><small>{packs.length}</small>
            </button>
            {expanded && packs.map(pack => <button key={pack.id} className="pa-item" aria-pressed={selected === pack.id} onClick={() => select(pack.id)}>
              <img src={pack.back ? `${customPack(pack).back}?v=${version}` : customPack(pack).back} alt="" loading="lazy"/>
              <span><b>{pack.name}</b><small>
                <em className={!pack.published ? 'is-hidden' : pack.eventOnly ? '' : 'is-live'}>{!pack.published ? 'Nháp' : pack.eventOnly ? 'Quà' : 'Đang bán'}</em>
                {tag(pack) && <> · {tag(pack)}</>}{!pack.eventOnly && <> · {money(pack.price)} FC</>}
                {usage && !usage[pack.id] && pack.eventOnly && !pack.voucher && <> · <i className="pa-unused" title="Không thấy mã gói trong mã nguồn / migration: có thể chỉ dùng cho gift code / admin tặng quà (lưu trên máy chủ), hoặc là gói thừa">không thấy trong mã</i></>}
              </small></span>
            </button>)}
          </section>;
        })}
        {deleted.length > 0 && <><h2>Gói mặc định đã xoá</h2>{deleted.map(pack => <div key={pack.id} className="pa-deleted">
          <span>{pack.name}</span><button onClick={() => restore(pack)}><RotateCcw size={13}/>Khôi phục</button>
        </div>)}</>}
      </aside>
      {!config ? <section className="pa-form">{status && <p className={`pa-message is-${status.kind}`}>{status.text}</p>}</section>
        : <Editor key={selected} data={selected === NEW || copyFrom ? null : data} copyFrom={copyFrom} usage={data ? usage?.[data.id] ?? (usage ? [] : undefined) : undefined}
            config={config} renderArt={renderArt} status={status} setStatus={setStatus} persist={persist}
            onDirty={value => { dirty.current = value; }} onCopy={() => data && select(COPY + data.id)}
            onDone={id => { dirty.current = false; const next = id ?? config.packs.find(pack => pack.id !== selected)?.id ?? NEW; setSelected(next); setHash(next); }}/>}
    </div>
  </div>;
}
