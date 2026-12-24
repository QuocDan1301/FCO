import { rpcCall } from '../wallet';
import { MISSING_FUNCTION } from '../wallet-state';
import { catalogVersion } from '../inventory-catalog';
import { fromWire, toWire } from './engine';
import type { Compiled, DupMode, Past, Rules, Wire } from './engine';

// Tỷ lệ mở thẻ trên máy chủ (supabase/migrations/202612240009_fco_pack_odds.sql).
type RawOdds = Wire & { version: number; at: number; rules: Pick<Rules, 'ovrType' | 'minOvr' | 'maxOvr' | 'top'>; recent: [number, number, string][]; taken: [number, number][] };
export type PlayerOdds = { version: number; at: number; rules: RawOdds['rules']; compiled: Compiled; recent: Past[]; taken: Set<string> };
/** active / version null = tỷ lệ gốc của game. lots: gói đang giữ vẫn mở theo phiên bản cũ. */
export type PackOdds = { active: number | null; lots: { version: number | null; count: number }[]; odds: PlayerOdds | null };
const NONE: PackOdds = { active: null, lots: [], odds: null };
/** Tỷ lệ máy chủ đang dùng cho gói. Máy chủ chưa chạy migration thì mọi gói đều theo tỷ lệ gốc. */
export async function fetchPackOdds(pack: string, version: number | null = null): Promise<PackOdds> {
  let raw: Omit<PackOdds, 'odds'> & { odds: RawOdds | null };
  try { raw = await rpcCall('fco_pack_odds', { p_pack: pack, p_version: version }); }
  catch (e) { if ((e as Error).message === MISSING_FUNCTION) return NONE; throw e; }
  const o = raw.odds;
  return { ...raw, odds: o && { version: o.version, at: o.at, rules: o.rules, compiled: fromWire(o), recent: o.recent.map(([id, level, key]) => ({ id, level, key })), taken: new Set(o.taken.map(([id, level]) => `${id}:${level}`)) } };
}

// ===== Admin =====
export type OddsVersion = { version: number; at: number; note: string; cards: number; mode: DupMode; pool: string; source: number | null; catalog: string; admin: string | null };
export type AdminOdds = { pack: string; active: number | null; draft: { rules: Rules; at: number } | null; held: number; versions: OddsVersion[] };
export type AdminOddsList = Record<string, { active: number | null; latest: number | null; draft: boolean }>;
export const adminOddsList = () => rpcCall<AdminOddsList>('fco_admin_odds_list');
export const adminOddsGet = (pack: string) => rpcCall<AdminOdds>('fco_admin_odds_get', { p_pack: pack });
export const adminOddsRules = (pack: string, version: number) => rpcCall<Rules>('fco_admin_odds_rules', { p_pack: pack, p_version: version });
export const adminOddsDraft = (pack: string, rules: Rules | null) => rpcCall<AdminOdds>('fco_admin_odds_draft', { p_pack: pack, p_rules: rules });
export async function adminOddsPublish(pack: string, rules: Rules, compiled: Compiled, base: number, note: string) {
  const wire = toWire(compiled);
  return rpcCall<AdminOdds>('fco_admin_odds_publish', { p_pack: pack, p_catalog: await catalogVersion(), p_base: base, p_pool: rules.pool, p_rules: rules, p_dup: wire.dup, p_groups: wire.groups, p_items: wire.items, p_note: note }, 120_000);
}
export const adminOddsRestore = (pack: string, version: number, base: number, note: string) => rpcCall<AdminOdds>('fco_admin_odds_restore', { p_pack: pack, p_version: version, p_base: base, p_note: note }, 120_000);
export const adminOddsDisable = (pack: string) => rpcCall<AdminOdds>('fco_admin_odds_disable', { p_pack: pack }, 120_000);
