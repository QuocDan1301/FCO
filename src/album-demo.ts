// Dữ liệu mẫu của Sổ sưu tầm, CHỈ dùng khi chạy thử (npm run dev) lúc ALBUM_ENABLED còn tắt: xem giao diện mà không cần máy chủ.
// Luật giống 202612270011_fco_album.sql + 202612270012_fco_album_trade_confirm.sql; chủ tin mẫu luôn xác nhận sau 2 giây. Tải lại trang là về như đầu.
import { allCards, cardMap, countOf, missionTimes, mixGaps, pageFull, sparesOf } from './album';
import { ALBUM_THEMES, SECRET_THEME, secretCards, themeCards } from './album-catalog';
import fitData from './album-fit.generated.json';
import type { AlbumGear } from './album-gear';
import type { AlbumApi, AlbumCard, AlbumPageData, AlbumDeal, AlbumOffer, AlbumPost, AlbumState } from './album';

const FIT = fitData as Record<string, string[]>, GEAR = { ovr: [.5, 1, 1.5, 2, 2.5, 3], max: 5 };
// 31 chủ đề thường + 1 Secret; quà đủ bộ như 202612300010_fco_album_rewards_secret_50k.sql.
const pages: AlbumPageData[] = ALBUM_THEMES.map((t, p) => ({ id: t.id, name: t.vi, claimed: false, reward: [{ fc: 10_000 }], rewardText: '10.000 FC', cards: themeCards(p).map(c => ({ ...c, fit: FIT[c.id] ?? null })) }));
pages.push({ id: SECRET_THEME.id, name: SECRET_THEME.vi, secret: true, claimed: false, reward: [{ fc: 50_000 }], rewardText: '50.000 FC', cards: secretCards() });

// Tên + ảnh + phim thật của lá Secret chỉ có trên máy (private/album-secret, không lên GitHub): dev server đọc thẳng từ đó, không có thì hiện lá trống.
const localSecrets = async (): Promise<AlbumCard[]> => {
  const env = (import.meta as { env?: { DEV?: boolean; BASE_URL?: string } }).env;
  if (!env?.DEV) return [];
  const dir = `${env.BASE_URL ?? '/'}private/album-secret/`;
  try { return ((await (await fetch(dir + 'cards.json')).json()) as AlbumCard[]).map(c => ({ ...c, image: c.image?.replace('/storage/album-secret/', dir + 'tai-len/') ?? null, fit: FIT[pages.flatMap(p => p.cards).find(x => x.name === c.note?.split(' – ')[1])?.id ?? 0] ?? null })); } catch { return []; }
};

export function demoAlbum(): AlbumApi {
  let s: AlbumState = {
    open: false, sub: false, packs: 12, opened: 0, pages, news: 0, progress: { ranked_win: 3, penalty_hit: 13, upgrade_ok: 4, ranked_match: 27 },
    rules: { size: 10, odds: [61.18, 25, 10, 3, .8, .02], lastOdds: [0, 0, 83.98, 13, 3, .02], free: 1, tfc: { price: 100, limit: 50 },
      missions: [{ id: 'win3', kind: 'ranked_win', need: 3, packs: 1 }, { id: 'pen20', kind: 'penalty_hit', need: 20, packs: 1 }, { id: 'up10', kind: 'upgrade_ok', need: 10, packs: 1 }, { id: 'play10', kind: 'ranked_match', need: 10, packs: 1, max: 5 }],
      trade: { daily: 10, posts: 3, offers: 10, cards: 5, days: 3 }, gear: GEAR },
    day: { free: 0, missions: [], tfc: 0, trades: 0 },
    owned: { ...Object.fromEntries(pages[0].cards.map(c => [c.id, 1])), 101: 4, 107: 3, 111: 2, 201: 2, 202: 1, 203: 3, 207: 1, 211: 1, 213: 1, 301: 1, 308: 2, 315: 1, 3103: 1, 3105: 2, 214: 1, 414: 1, 515: 1, 1412: 1, 2615: 1, 3015: 1 },
  };
  const secrets = localSecrets().then(list => { if (list.length) s = { ...s, pages: s.pages.map(p => p.secret ? { ...p, cards: list } : p) }; });
  const now = Date.now(), H = 3_600_000;
  const post = (id: number, name: string, want: number[], pool: number[], ago: number, any = true): AlbumPost => ({ id, name, want, pool, any, at: now - ago * H, until: now + (72 - ago) * H, offers: [], sent: false });
  let others = [post(1, 'HLV mẫu A', [101, 107, 205], [204, 208, 304], 1), post(2, 'HLV mẫu B', [111, 203], [212, 205, 302, 109, 108, 209], 3, false), post(3, 'HLV mẫu C', [315], [215], 9), post(4, 'HLV mẫu D', [308], [307, 105], 20)];
  let mine: AlbumPost[] = [{ ...post(40, 'Bạn', [204, 208], [], 2), offers: [{ id: 41, post: 40, name: 'HLV mẫu E', give: [204, 208], take: [101, 107], ok: true, status: 'pending', fresh: false, at: now - H }] }];
  let sent: AlbumOffer[] = [], history: AlbumDeal[] = [], nextId = 50;
  s = { ...s, news: 1 };
  // Như máy chủ: lá Secret chưa sở hữu thì không có tên, ảnh, ý nghĩa.
  const veil = (x: AlbumState): AlbumState => ({ ...x, pages: x.pages.map(p => p.secret ? { ...p, cards: p.cards.map(c => countOf(x, c.id) ? c : { id: c.id, name: 'Lá bí mật', rarity: c.rarity, image: null, hidden: true }) } : p) });
  const wait = () => new Promise(r => setTimeout(r, 180));
  const fail = (m: string): never => { throw new Error(m); };
  const add = (id: number, n: number) => { s = { ...s, owned: { ...s.owned, [id]: countOf(s, id) + n } }; };
  const draw = (odds: number[]) => {
    let r = Math.random() * odds.reduce((a, b) => a + b, 0), k = 0;
    while (k < 5 && (r -= odds[k]) >= 0) k++;
    const pool = pages.flatMap(p => p.cards).filter(c => c.rarity === k + 1);
    return pool[Math.floor(Math.random() * pool.length)].id;
  };
  const has = (ids: number[]) => ids.every(id => countOf(s, id) >= 2);
  // Đổi xong: mình đưa `gave`, nhận `got`, thêm một dòng lịch sử.
  const swap = (name: string, gave: number[], got: number[]) => {
    gave.forEach(id => add(id, -1)); got.forEach(id => add(id, 1));
    history = [{ id: nextId++, name, gave, got, at: Date.now() }, ...history]; s = { ...s, day: { ...s.day, trades: s.day.trades + 1 } };
  };
  // Gắn lá: người / đội hình nào cũng nhận, màn Gắn thẻ đã chỉ đưa ra lá hợp.
  let gear: AlbumGear = { ...GEAR, on: [] };
  const list = () => {
    mine = mine.map(p => ({ ...p, pool: sparesOf(s).map(c => c.id).filter(id => !p.want.includes(id) && (p.any || p.pool.includes(id))), offers: p.offers.map(o => ({ ...o, ok: has(o.take) })) }));
    s = { ...s, news: mine.flatMap(p => p.offers).filter(o => o.ok).length + sent.filter(o => o.fresh).length };
    return { mine: [...mine], others: [...others], sent: [...sent], history: [...history], state: veil(s) };
  };
  return {
    gear: async () => ({ gear }),
    attach: async (id, to) => {
      await wait();
      const c = cardMap(s).get(id)!;
      gear = { ...gear, on: [...gear.on.filter(g => g.card !== id && ('uid' in to ? g.uid !== to.uid : g.set !== to.set)), { card: id, name: c.name, ovr: GEAR.ovr[c.rarity - 1], fit: c.fit ?? [], ...to }] };
      return { gear };
    },
    detach: async id => { await wait(); gear = { ...gear, on: gear.on.filter(g => g.card !== id) }; return { gear }; },
    state: async () => { await Promise.all([wait(), secrets]); return { state: veil(s) }; },
    claimPack: async source => {
      await wait();
      const m = s.rules.missions.find(x => x.id === source), times = m ? missionTimes(s, m) : 1, got = times * (m?.packs ?? 1);
      s = { ...s, packs: s.packs + got, day: m ? { ...s.day, missions: [...s.day.missions, ...Array<string>(times).fill(source)] } : { ...s.day, free: 1 } };
      return { got, state: veil(s) };
    },
    buy: async count => {
      await wait();
      if (s.day.tfc + count > s.rules.tfc.limit) fail('Vượt số pack được mua hôm nay.');
      s = { ...s, packs: s.packs + count, day: { ...s.day, tfc: s.day.tfc + count } };
      return { got: count, state: veil(s) };
    },
    open: async count => {
      await wait();
      if (s.packs < count) fail('Bạn đã hết pack.');
      const cards = Array.from({ length: count * 10 }, (_, i) => { const id = draw(i % 10 === 9 ? s.rules.lastOdds : s.rules.odds), isNew = !countOf(s, id); add(id, 1); return { id, isNew }; });
      s = { ...s, packs: s.packs - count, opened: s.opened + count };
      return { cards, state: veil(s) };
    },
    claimPage: async id => {
      await wait();
      const page = s.pages.find(p => p.id === id)!;
      if (!pageFull(s, page)) fail('Trang này chưa đủ bài.');
      s = { ...s, pages: s.pages.map(p => p.id === id ? { ...p, claimed: true } : p) };
      return { rewards: page.reward ?? [], state: veil(s) };
    },
    trades: async () => { await wait(); sent = sent.map(o => ({ ...o, fresh: false })); return list(); },
    post: async (want, give) => {
      await wait();
      if (!has(give)) fail('Chỉ đổi được lá đang có từ 2 bản.');
      if (!want.length || !want.every(id => allCards(s).some(c => c.id === id))) fail('Lựa chọn không hợp lệ.');
      mine = [{ ...post(nextId++, 'Bạn', want, give, 0, !give.length), at: Date.now() }, ...mine];
      return list();
    },
    postCancel: async id => { await wait(); mine = mine.filter(p => p.id !== id); return list(); },
    offer: async (id, give, take) => {
      await wait();
      const p = others.find(m => m.id === id) ?? fail('Tin hoặc đề nghị này không còn nữa.');
      if (!has(give)) fail('Chỉ đổi được lá đang có từ 2 bản.');
      if (!give.length || mixGaps(cardMap(s), give, take).length) fail('Hai bên phải đưa số lá như nhau ở từng độ hiếm.');
      const o: AlbumOffer = { id: nextId++, post: id, name: p.name, give, take, ok: true, status: 'pending', fresh: false, at: Date.now() };
      sent = [o, ...sent]; others = others.map(m => m.id === id ? { ...m, sent: true } : m);
      setTimeout(() => {
        if (sent.find(x => x.id === o.id)?.status !== 'pending' || !has(give)) return;
        swap(p.name, give, take); others = others.filter(m => m.id !== id); sent = sent.map(x => x.id === o.id ? { ...x, status: 'done', fresh: true } : x);
      }, 2000);
      return list();
    },
    offerCancel: async id => {
      await wait();
      const o = sent.find(x => x.id === id && x.status === 'pending') ?? fail('Tin hoặc đề nghị này không còn nữa.');
      sent = sent.map(x => x.id === id ? { ...x, status: 'cancelled' } : x); others = others.map(m => m.id === o.post ? { ...m, sent: false } : m);
      return list();
    },
    answer: async (id, ok) => {
      await wait();
      const p = mine.find(m => m.offers.some(o => o.id === id)) ?? fail('Tin hoặc đề nghị này không còn nữa.'), o = p.offers.find(x => x.id === id)!;
      if (ok && !has(o.take)) fail('Không đổi được nữa: một bên đã hết lá dư hoặc tin đã thay đổi.');
      if (ok) swap(o.name, o.take, o.give);
      mine = mine.map(m => m.id === p.id ? { ...m, want: ok ? m.want.filter(w => !o.give.includes(w)) : m.want, offers: m.offers.filter(x => x.id !== id) } : m).filter(m => m.want.length);
      return list();
    },
  };
}
