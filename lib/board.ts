// Assembling the board: score every candidate, rank it, attach its farm plan, and shape the
// dashboard's data from the same rows so the page and board.json can never disagree.

import { farmPlan } from './farm.ts';
import { classify, impliedValue, peerMultiples, type Multiples, type Universe } from './model.ts';
import type { Snapshot, SnapshotProtocol } from './snapshot.ts';

/** One row of board.json: the gate's five fields, plus the record and the model behind them. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  implied_value_usd: number;
  farm_steps: string[];
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  watchlist: boolean;
  model: {
    peer_multiple: number;
    peer_count: number;
    momentum_pct: number;
    momentum_multiplier: number;
    longevity_multiplier: number;
  };
}

/** The dashboard's copy of one board row: everything the page renders, farm plan included. */
export interface DashRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  watchlist: boolean;
  implied_value_usd: number;
  peer_multiple: number;
  peer_count: number;
  momentum_multiplier: number;
  longevity_multiplier: number;
  farm_steps: string[];
}

/** A live protocol as the dashboard's peer view shows it: the market's own figures. */
export interface DashLive {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  mcap_usd: number | null;
  ratio: number | null;
  change_7d: number | null;
}

/** A set-aside protocol as the dashboard shows it: the record and why it is not ranked. */
export interface DashAside {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  reason: string;
}

/** Everything the dashboard renders, computed once by the program and shipped as data.js. */
export interface DashboardData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  stats: {
    protocols: number;
    live: number;
    aside: number;
    board: number;
    watchlist: number;
    watchlist_covered: number;
  };
  multiples: { category: string; peers: number; median_ratio: number | null; multiple: number }[];
  global_median: number;
  ratio_cap: number;
  rows: DashRow[];
  live: DashLive[];
  aside: DashAside[];
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** The ranked board: every candidate scored, sorted by implied value, ranks 1..n. */
export function buildBoard(snapshot: Snapshot, universe: Universe, multiples: Multiples): BoardRow[] {
  const watch = new Set(snapshot.watchlist);
  const scored = universe.candidates.map((p) => ({ p, value: impliedValue(p, snapshot.as_of, multiples) }));
  scored.sort(
    (a, b) =>
      b.value.implied_value_usd - a.value.implied_value_usd ||
      b.p.tvl_usd - a.p.tvl_usd ||
      (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0),
  );
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    implied_value_usd: s.value.implied_value_usd,
    farm_steps: farmPlan(s.p, s.value.age_days),
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    listed_at: s.p.listed_at,
    age_days: s.value.age_days,
    watchlist: watch.has(s.p.slug),
    model: {
      peer_multiple: round4(s.value.peer_multiple),
      peer_count: s.value.peer_count,
      momentum_pct: s.value.momentum_pct,
      momentum_multiplier: round4(s.value.momentum_multiplier),
      longevity_multiplier: round4(s.value.longevity_multiplier),
    },
  }));
}

/** How many live protocols the peer view carries: enough to show where multiples come from. */
const LIVE_VIEW_ROWS = 80;

/** The dashboard's whole dataset, from the same board the gate reads. */
export function dashboardData(
  snapshot: Snapshot,
  universe: Universe,
  multiples: Multiples,
  board: BoardRow[],
): DashboardData {
  const rows: DashRow[] = board.map((r) => ({
    rank: r.rank,
    slug: r.slug,
    name: r.name,
    category: r.category,
    chains: r.chains,
    tvl_usd: r.tvl_usd,
    change_7d: r.change_7d,
    listed_at: r.listed_at,
    age_days: r.age_days,
    watchlist: r.watchlist,
    implied_value_usd: r.implied_value_usd,
    peer_multiple: r.model.peer_multiple,
    peer_count: r.model.peer_count,
    momentum_multiplier: r.model.momentum_multiplier,
    longevity_multiplier: r.model.longevity_multiplier,
    farm_steps: r.farm_steps,
  }));
  const live: DashLive[] = [...universe.live]
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1))
    .slice(0, LIVE_VIEW_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      ratio: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
      change_7d: p.change_7d,
    }));
  const aside: DashAside[] = universe.aside
    .map(({ protocol: p, reason }) => ({ slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd, reason }))
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1));
  const multipleRows = [...multiples.by_category.values()]
    .map((m) => ({ category: m.category, peers: m.peers, median_ratio: m.median_ratio === null ? null : round4(m.median_ratio), multiple: round4(m.multiple) }))
    .sort((a, b) => b.peers - a.peers || (a.category < b.category ? -1 : 1));
  return {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: 'peer-multiple-1',
    stats: {
      protocols: snapshot.protocols.length,
      live: universe.live.length,
      aside: universe.aside.length,
      board: board.length,
      watchlist: snapshot.watchlist.length,
      watchlist_covered: board.filter((r) => r.watchlist).length,
    },
    multiples: multipleRows,
    global_median: round4(multiples.global_median),
    ratio_cap: round4(multiples.ratio_cap),
    rows,
    live,
    aside,
  };
}

/**
 * Why a board is not one the gate will take, or null. Mirrors the gate's own rows — coverage,
 * ranks exactly 1..n, value never rising as rank ascends, no single shared value, farm steps
 * of 3..12 strings of 20..600 trimmed characters, values positive whole dollars under the cap,
 * slugs drawn from the snapshot, once each — so the program refuses a bad board itself instead
 * of handing one in.
 */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `the board holds ${board.length} rows, outside 100..4000`;
  const known = new Set(snapshot.protocols.map((p) => p.slug));
  const seen = new Set<string>();
  for (const r of board) {
    if (!known.has(r.slug)) return `${r.slug} is not one of the snapshot's protocols`;
    if (seen.has(r.slug)) return `${r.slug} appears twice`;
    seen.add(r.slug);
    if (r.name.length === 0) return `${r.slug} has an empty name`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 100_000_000_000_000) {
      return `${r.slug} has implied value ${r.implied_value_usd}`;
    }
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm steps`;
    for (const s of r.farm_steps) {
      const t = s.trim();
      if (t.length < 20 || t.length > 600) return `${r.slug} has a farm step of ${t.length} trimmed characters`;
    }
  }
  const missing = snapshot.watchlist.filter((s) => !seen.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slugs: ${missing.slice(0, 5).join(', ')}`;
  const byRank = [...board].sort((a, b) => a.rank - b.rank);
  for (let i = 0; i < byRank.length; i++) {
    if (byRank[i]!.rank !== i + 1) return `rank ${i + 1} is held by ${byRank[i]!.slug} with rank ${byRank[i]!.rank}`;
    if (i > 0 && byRank[i]!.implied_value_usd > byRank[i - 1]!.implied_value_usd) {
      return `rank ${i + 1} (${byRank[i]!.slug}) outvalues rank ${i} (${byRank[i - 1]!.slug})`;
    }
  }
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return 'every row shares one implied value: a board that ranks nothing by value is not a ranking';
  }
  return null;
}

/** The dashboard's data as one script: window.RADAR, with `<` escaped for the script tag. */
export function dataScript(data: DashboardData): string {
  return `window.RADAR=${JSON.stringify(data).replace(/</g, '\\u003c')};\n`;
}
