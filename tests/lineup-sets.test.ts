import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeCard, validateSave } from '../src/game.ts';
import type { Save } from '../src/game.ts';
import { initialSave } from './stocked-save.ts';
import { addToSquad, getLineups, membersOf, normalizeSquad, selectLineup } from '../src/squad.ts';

// Người dùng 2026-12-05: "thêm cầu thủ vào đội hình B, C thì lại không lưu".
const fresh = (): Save => { const b = initialSave(); delete (b as Partial<Save>).squad; delete (b as Partial<Save>).lineups; delete (b as Partial<Save>).squadRules; return { ...b, cards: [...b.cards, ...[10, 11, 12, 13, 14, 15].map(id => makeCard(id))] }; };
const sizes = (s: Save) => getLineups(s).sets.map(x => membersOf(x).length);

test('Bản lưu chưa chuyển đổi (thiếu squadRules): thao tác qua normalizeSquad thì B, C là đội riêng, không dính A', () => {
  const op = (s: Save, f: (s: Save) => Save) => f(normalizeSquad(s));   // như App.squadState()
  let s = fresh(); const ex = s.cards.slice(-6);
  s = op(s, x => addToSquad(x, ex[0].uid)); s = op(s, x => addToSquad(x, ex[1].uid));
  s = op(s, x => selectLineup(x, 1));
  assert.deepEqual(sizes(s), [2, 0, 0], 'chọn B: B trống, không hiện cầu thủ của A');
  s = op(s, x => addToSquad(x, ex[2].uid)); s = op(s, x => addToSquad(x, ex[3].uid));
  s = op(s, x => selectLineup(x, 2)); s = op(s, x => addToSquad(x, ex[4].uid));
  s = op(s, x => selectLineup(x, 0));
  assert.deepEqual(sizes(s), [2, 2, 1], 'A giữ 2, B giữ 2, C giữ 1');
  const back = JSON.parse(JSON.stringify(s)); assert.ok(validateSave(back));
  assert.deepEqual(sizes(back), [2, 2, 1], 'lưu rồi tải lại vẫn đủ');
  assert.deepEqual(membersOf(getLineups(back).sets[1]).sort(), [ex[2].uid, ex[3].uid].sort());
});

test('Không chuyển đổi trước thì bộ B dính bộ A (lỗi cũ) — App phải dùng squadState() cho mọi thao tác đội hình', () => {
  let s = fresh(); const ex = s.cards.slice(-6);
  s = addToSquad(s, ex[0].uid); s = selectLineup(s, 1);
  assert.equal(membersOf(getLineups(s).sets[1]).length, 1, 'dữ liệu cũ: B hiện cầu thủ của A');
  const app = readFileSync('src/App.tsx', 'utf8');
  for (const fn of ['addSquad', 'removeSquad', 'selectSquadSet', 'swapSquad', 'reserveSquad', 'updateLineup']) {
    const line = app.split('\n').find(l => l.includes(`const ${fn} = `)) ?? '';
    assert.match(line, /squadState\(\)/, `${fn} chuyển đổi bản lưu trước`);
    assert.doesNotMatch(line, /latest\.current/, `${fn} không dùng bản chưa chuyển đổi`);
  }
  assert.match(app, /\}, \[view, save\.squadRules\]\);/, 'bản lưu mới từ máy chủ (reset) cũng được chuyển đổi ngay');
});

// Người dùng 2026-12-06 hỏi lại lỗi không lưu đội hình A / B / C. Nguyên nhân còn lại: sau mỗi lần gửi bản lưu (máy chủ giữ kho, gộp),
// CloudSaveStore thay bản trên máy bằng bản đã gộp (thẻ / BP máy chủ vừa đổi, khoá taxVouchers…) mà không báo game → thao tác đội hình kế tiếp
// bị App.commit coi là "tab khác vừa đổi dữ liệu" và bị bỏ (chọn bộ B bị bỏ thì cầu thủ thêm sau rơi vào bộ A).
test('Gửi bản lưu xong mà máy chủ trả bản khác (thẻ / BP đổi ngoài game): game được báo, thao tác đội hình sau không bị bỏ', async () => {
  const { CloudSaveStore } = await import('../src/cloud-save.ts');
  const g = globalThis as Record<string, unknown>;
  const saved = { window: g.window, document: g.document, StorageEvent: g.StorageEvent };
  const win = new EventTarget();
  g.window = win; g.document = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  g.StorageEvent = class extends Event { key: string; constructor(type: string, init: { key: string }) { super(type); this.key = init.key; } };
  try {
    const PROT = ['cards', 'balance', 'unopened', 'opened', 'upgrades', 'taxVouchers'] as const;
    let row: { revision: number; data: Save } | null = null;
    const remote = {
      async load() { return structuredClone(row); },
      async write(data: Save) {
        if (!row) { row = { revision: 1, data: structuredClone(data) }; return structuredClone(row); }
        const next = { ...structuredClone(data) } as Record<string, unknown>;
        for (const k of PROT) next[k] = (row.data as Record<string, unknown>)[k] ?? (k === 'taxVouchers' ? {} : 0);   // như fco_inv_merge
        if (JSON.stringify(next) === JSON.stringify(row.data)) return structuredClone(row);
        row = { revision: row.revision + 1, data: next as Save }; return structuredClone(row);
      },
    };
    const base = { ...fresh(), inv: 1 } as Save;
    await remote.write(base);
    const mem = new Map<string, string>();
    const store = new CloudSaveStore('k', remote, { getItem: k => mem.get(k) ?? null, setItem: (k, v) => { mem.set(k, v); } }, 5);
    await store.initialize();
    // Như App: storedRaw / latest, nghe sự kiện 'storage', commit từ chối khi bản trên máy đổi mà game không biết.
    let storedRaw = store.getItem('k'), latest = JSON.parse(storedRaw!) as Save, rejected = 0;
    win.addEventListener('storage', e => { if ((e as unknown as { key: string }).key !== store.key) return; storedRaw = store.getItem('k'); latest = JSON.parse(storedRaw!); });
    const op = (f: (s: Save) => Save) => { const cur = store.getItem('k'); if (cur !== storedRaw) { rejected++; storedRaw = cur; latest = JSON.parse(cur!); return; } const raw = JSON.stringify(f(normalizeSquad(latest))); store.setItem('k', raw); storedRaw = raw; latest = JSON.parse(raw); };
    const settle = async () => { await new Promise(r => setTimeout(r, 20)); await store.flush(); };
    const ex = latest.cards.slice(-6).map(c => c.uid);
    op(s => addToSquad(s, ex[0])); await settle();
    op(s => selectLineup(s, 1)); await settle();
    row!.data = { ...row!.data, balance: row!.data.balance + 5 };   // máy chủ cộng BP ngoài game (bán trên chợ, quà…)
    op(s => addToSquad(s, ex[1])); await settle();
    op(s => addToSquad(s, ex[2])); await settle();
    op(s => selectLineup(s, 2)); await settle();
    op(s => addToSquad(s, ex[3])); await settle();
    assert.equal(rejected, 0, 'không thao tác nào bị bỏ');
    assert.deepEqual(sizes(row!.data), [1, 2, 1], 'máy chủ lưu đủ A 1, B 2, C 1');
    assert.equal(latest.balance, row!.data.balance, 'game thấy BP máy chủ vừa cộng');
    store.dispose();
  } finally { Object.assign(g, saved); }
});
