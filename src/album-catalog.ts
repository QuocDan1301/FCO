// Canonical album artwork and metadata generated from the collection-3d catalog.
// Run node scripts/sync-album-catalog.mjs to refresh; never hand-edit generated JSON.
import type { AlbumCard, Rarity } from './album';
import catalog from './album-catalog.generated.json';

export const CARD_RARITY: Rarity[] = [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 4, 4, 5];
export type AlbumTheme = { id: string; en: string; vi: string; cards: string[]; notes?: string[] };
// Lá Secret ở đây chỉ có mã: tên + ảnh thật nằm trên máy chủ (private/album-secret, không lên GitHub).
const generated = catalog.map(t => ({ ...t, cards: t.cards as AlbumCard[] }));
const standard = generated.filter(t => !t.secret);
const secret = generated.find(t => t.secret)!;
const toTheme = (t: typeof generated[number]): AlbumTheme => ({ id: t.id, en: t.en, vi: t.vi, cards: t.cards.map(c => c.name) });
export const ALBUM_THEMES = standard.map(toTheme);
export const SECRET_THEME = { ...toTheme(secret), notes: secret.cards.map(c => c.note ?? '') };
export const themeCards = (n: number): AlbumCard[] => standard[n].cards.map(c => ({ ...c }));
export const secretCards = (): AlbumCard[] => secret.cards.map(c => ({ ...c }));
