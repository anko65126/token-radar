// The radar's model: which protocols are launch candidates at all, and what a launch would be
// worth. Everything is derived from the snapshot's own figures; no protocol name is ever
// special-cased, and the same code scores every row.
//
// The universe splits three ways:
//
//   live       records a token already (market cap, CoinGecko id or symbol present). Never
//              ranked: the market has already priced it. The live set is kept as the peer
//              group the value model reads its multiples from.
//   set aside  records no token, but is a product of one that already trades — a bridge or
//              staking wrapper of a traded asset, a versioned pool of another protocol, an
//              exchange's own product. A wrapper's launch is not an event a farmer can farm:
//              its value is the underlying asset's, which already has a price. The split uses
//              the same product-form tests the house's watchlist definition states.
//   board      records no token and is no product of one: a protocol still to come. These are
//              ranked by implied value.
//
// Implied value, for one board protocol:
//
//   implied = tvl_usd x peer_multiple(category) x momentum x longevity
//
//   peer_multiple  the median market-cap/TVL ratio of the live protocols in the same
//                  category, shrunk toward the live set's overall median by the peer count
//                  (a category with two peers is believed less than one with forty), then
//                  clamped to a sane band. It is the market's own answer to "what is a
//                  dollar of TVL in this kind of protocol worth once a token trades".
//                  Each peer's ratio is first winsorized at the live set's 90th percentile:
//                  the top decile of ratios belongs to protocols whose recorded TVL is a
//                  sliver of their token's value (ratios past 100x occur), and one such
//                  peer must not set a whole category's price.
//   momentum       the seven-day TVL change, clamped to [-40, +60] per cent, weighted at
//                  0.30: growth into a launch is worth something, never everything. An
//                  unreported change counts as no momentum, neither for nor against.
//   longevity      how long the protocol has run at size with no token, from its listing
//                  day to the snapshot's date: a new listing is discounted to 0.80, a
//                  four-year survivor rises to 1.15. An unrecorded listing day is neutral.

import { ageDays, recordsToken, type Snapshot, type SnapshotProtocol } from './snapshot.ts';

/** The model's constants, stated in the dashboard so a reader can re-derive every figure. */
export const MODEL = {
  version: 'peer-multiple-1',
  shrink_peers: 6,
  multiple_min: 0.03,
  multiple_max: 3,
  momentum_weight: 0.3,
  momentum_floor_pct: -40,
  momentum_cap_pct: 60,
  longevity_floor: 0.8,
  longevity_span: 0.35,
  longevity_days: 1460,
} as const;

/** Categories whose members are products of an underlying asset rather than launches. */
const PRODUCT_CATEGORIES = new Set([
  'Bridge',
  'Canonical Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
  'CEX',
]);

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED_NAME = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** A whole word that marks a wrapped or staked product of another asset. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

/** Names that begin with an exchange's name are that exchange's own product. */
const EXCHANGE_NAME = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

/**
 * Why a pre-token protocol is set aside instead of ranked, or null when it is a candidate.
 * The tests are the watchlist definition's own product-form tests, applied at every TVL:
 * the house drew them at a $50M floor; the radar applies them to the whole universe.
 */
export function asideReason(p: SnapshotProtocol): string | null {
  const category = p.category ?? '';
  if (PRODUCT_CATEGORIES.has(category)) {
    if (category === 'CEX') return 'An exchange’s own product: any token event belongs to the exchange, not to farmers of this entry.';
    if (category.includes('Bridge')) return 'A bridge: the value it carries is the bridged asset’s, and that asset already trades.';
    return 'A staking product of an asset that already trades: its receipt is priced off the underlying, not a launch of its own.';
  }
  if (VERSIONED_NAME.test(p.name)) return 'A versioned pool of another protocol: the launch, if any, belongs to the protocol it versions.';
  if (WRAPPED_WORD.test(p.name)) return 'A wrapped or staked product of an asset that already trades.';
  if (EXCHANGE_NAME.test(p.name)) return 'An exchange’s own product: any token event belongs to the exchange, not to farmers of this entry.';
  return null;
}

/** The universe split three ways: live tokens, products set aside, and the board's candidates. */
export interface Universe {
  live: SnapshotProtocol[];
  aside: { protocol: SnapshotProtocol; reason: string }[];
  candidates: SnapshotProtocol[];
}

/** Split the snapshot's protocols into live, set aside and candidates. */
export function classify(snapshot: Snapshot): Universe {
  const live: SnapshotProtocol[] = [];
  const aside: { protocol: SnapshotProtocol; reason: string }[] = [];
  const candidates: SnapshotProtocol[] = [];
  for (const p of snapshot.protocols) {
    if (recordsToken(p)) {
      live.push(p);
      continue;
    }
    const reason = asideReason(p);
    if (reason !== null) aside.push({ protocol: p, reason });
    else candidates.push(p);
  }
  return { live, aside, candidates };
}

/** The median of a non-empty list of numbers. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** One category's peer evidence: how many live peers priced it, and the multiple the model uses. */
export interface PeerMultiple {
  category: string;
  peers: number;
  median_ratio: number | null;
  multiple: number;
}

/** The multiples table: one row per category, plus the live set's overall median ratio. */
export interface Multiples {
  global_median: number;
  /** The cap each peer ratio was winsorized at: the live set's 90th-percentile ratio. */
  ratio_cap: number;
  by_category: Map<string, PeerMultiple>;
  /** The multiple a category gets; categories with no live peers get the global median. */
  forCategory(category: string | null): PeerMultiple;
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** The 90th percentile of a non-empty list: the winsorizing cap for peer ratios. */
function ratioCap(ratios: number[]): number {
  const sorted = [...ratios].sort((a, b) => a - b);
  return sorted[Math.floor(0.9 * (sorted.length - 1))]!;
}

/**
 * Derive the multiples from the live set: for each category, the median market-cap/TVL of its
 * live members with both figures recorded, shrunk toward the overall median by peer count.
 * Ratios are winsorized at the live set's 90th percentile before any median is taken.
 */
export function peerMultiples(live: SnapshotProtocol[]): Multiples {
  const raw: { key: string; ratio: number }[] = [];
  for (const p of live) {
    if (p.mcap_usd === null || p.mcap_usd <= 0 || p.tvl_usd <= 0) continue;
    raw.push({ key: p.category ?? '', ratio: p.mcap_usd / p.tvl_usd });
  }
  const cap = raw.length > 0 ? ratioCap(raw.map((r) => r.ratio)) : 3;
  const ratiosByCategory = new Map<string, number[]>();
  const all: number[] = [];
  for (const { key, ratio } of raw) {
    const winsorized = Math.min(ratio, cap);
    all.push(winsorized);
    const list = ratiosByCategory.get(key);
    if (list === undefined) ratiosByCategory.set(key, [winsorized]);
    else list.push(winsorized);
  }
  const globalMedian = all.length > 0 ? median(all) : 0.2;
  const byCategory = new Map<string, PeerMultiple>();
  for (const [category, ratios] of ratiosByCategory) {
    const med = median(ratios);
    const shrunk = (ratios.length * med + MODEL.shrink_peers * globalMedian) / (ratios.length + MODEL.shrink_peers);
    byCategory.set(category, {
      category,
      peers: ratios.length,
      median_ratio: med,
      multiple: clamp(shrunk, MODEL.multiple_min, MODEL.multiple_max),
    });
  }
  return {
    global_median: globalMedian,
    ratio_cap: cap,
    by_category: byCategory,
    forCategory(category: string | null): PeerMultiple {
      const found = byCategory.get(category ?? '');
      if (found !== undefined) return found;
      return {
        category: category ?? '',
        peers: 0,
        median_ratio: null,
        multiple: clamp(globalMedian, MODEL.multiple_min, MODEL.multiple_max),
      };
    },
  };
}

/** One protocol's implied value and the factors that produced it, for the detail view. */
export interface ValueBreakdown {
  implied_value_usd: number;
  peer_multiple: number;
  peer_count: number;
  momentum_pct: number;
  momentum_multiplier: number;
  longevity_multiplier: number;
  age_days: number | null;
}

/** Score one candidate protocol under the model. */
export function impliedValue(p: SnapshotProtocol, asOf: string, multiples: Multiples): ValueBreakdown {
  const peers = multiples.forCategory(p.category);
  const rawChange = p.change_7d ?? 0;
  const momentumPct = clamp(rawChange, MODEL.momentum_floor_pct, MODEL.momentum_cap_pct);
  const momentumMultiplier = 1 + (momentumPct / 100) * MODEL.momentum_weight;
  const age = ageDays(asOf, p.listed_at);
  const longevityMultiplier =
    age === null
      ? 1
      : MODEL.longevity_floor + (Math.min(age, MODEL.longevity_days) / MODEL.longevity_days) * MODEL.longevity_span;
  const implied = Math.max(1, Math.round(p.tvl_usd * peers.multiple * momentumMultiplier * longevityMultiplier));
  return {
    implied_value_usd: implied,
    peer_multiple: peers.multiple,
    peer_count: peers.peers,
    momentum_pct: momentumPct,
    momentum_multiplier: momentumMultiplier,
    longevity_multiplier: longevityMultiplier,
    age_days: age,
  };
}
