// Farm plans: seven concrete steps per protocol, generated from its own record — its category
// decides the actions, its chains decide where they happen and what the gas costs, its TVL
// decides how much capital a sensible position needs, and its age decides how long the
// position should be held to count. Every step names its cost and its time, because a plan
// without either is a slogan. No step is written by hand for a named protocol: the same
// generator writes every plan, choosing among phrasings by a hash of the slug so two plans
// for similar protocols do not read as one photocopied page.

import type { SnapshotProtocol } from './snapshot.ts';

/** A small deterministic hash of a slug, for choosing phrasings without any randomness. */
function slugHash(slug: string): number {
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  return h;
}

/** Pick one phrasing deterministically: the same slug always reads the same plan. */
function pick<T>(variants: readonly T[], hash: number, step: number): T {
  return variants[(hash + step) % variants.length]!;
}

/** The chain a position starts on, and the next one where the protocol also records TVL. */
function chainsOf(p: SnapshotProtocol): { first: string; second: string | null } {
  return { first: p.chains[0] ?? 'its main chain', second: p.chains.length > 1 ? p.chains[1]! : null };
}

/** Rough gas for a handful of transactions on a chain, in dollars, as the steps quote it. */
function gasFor(chain: string): string {
  switch (chain) {
    case 'Ethereum':
      return '$10–15';
    case 'Bitcoin':
      return '$5–8';
    case 'Solana':
      return 'under $1';
    case 'Tron':
      return '$1–2';
    default:
      return '$1–3';
  }
}

/** How much capital one farm position needs, scaled to the protocol's own size. */
function capitalFor(tvl: number): number {
  if (tvl >= 1_000_000_000) return 500;
  if (tvl >= 250_000_000) return 250;
  if (tvl >= 50_000_000) return 150;
  if (tvl >= 10_000_000) return 75;
  return 40;
}

/** How long to hold: younger protocols get the longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 45;
  if (age < 120) return 90;
  if (age < 365) return 60;
  if (age < 730) return 45;
  return 30;
}

/** The category families the generator writes distinct actions for. */
type Family =
  | 'lending'
  | 'dex'
  | 'derivatives'
  | 'vault'
  | 'staking'
  | 'chain'
  | 'stablecoin'
  | 'prediction'
  | 'payments'
  | 'insurance'
  | 'indexes'
  | 'governance'
  | 'bridge'
  | 'generic';

function familyOf(category: string | null): Family {
  const c = (category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'lending';
  if (c.includes('dex') || c.includes('liquidity')) return 'dex';
  if (c.includes('derivative') || c.includes('option')) return 'derivatives';
  if (c.includes('curator') || c.includes('allocator') || c.includes('yield') || c.includes('basis') || c.includes('farm')) return 'vault';
  if (c.includes('staking') || c.includes('restak') || c.includes('anchor') || c.includes('btc')) return 'staking';
  if (c === 'chain') return 'chain';
  if (c.includes('stablecoin')) return 'stablecoin';
  if (c.includes('prediction')) return 'prediction';
  if (c.includes('payment') || c.includes('card')) return 'payments';
  if (c.includes('insurance')) return 'insurance';
  if (c.includes('index')) return 'indexes';
  if (c.includes('governance')) return 'governance';
  if (c.includes('bridge')) return 'bridge';
  return 'generic';
}

/** The family's core position: the one action that makes a wallet a user of the protocol. */
function coreAction(family: Family, p: SnapshotProtocol, capital: number, chain: string): string {
  const n = p.name;
  switch (family) {
    case 'lending':
      return `Supply $${capital} of USDC or the chain's main stablecoin as collateral in ${n}'s main market on ${chain}, and leave it supplied rather than parking it for a day.`;
    case 'dex':
      return `Provide $${capital} of liquidity to ${n}'s busiest stablecoin or blue-chip pool on ${chain}, in a range wide enough to leave alone for a month.`;
    case 'derivatives':
      return `Deposit $${capital} of margin on ${n} on ${chain} and open one small position hedged against a spot holding, so the account builds volume without directional risk.`;
    case 'vault':
      return `Deposit $${capital} into a ${n} vault on ${chain}: choose the vault whose assets and curator you understand, not the highest yield on the page.`;
    case 'staking':
      return `Stake $${capital} of the underlying asset through ${n} on ${chain} and keep the receipt position in the same wallet; do not sell or move the receipt.`;
    case 'chain':
      return `Bridge $${capital} onto ${n} itself and put it to work there: pay gas, make swaps on its main exchange and hold a small working balance.`;
    case 'stablecoin':
      return `Mint $${capital} of the stable asset through ${n} on ${chain} and hold half of it; holding the asset is the position its issuer counts.`;
    case 'prediction':
      return `Fund the account with $${capital} and take a first small position in one of ${n}'s most liquid markets, on whichever side you actually believe.`;
    case 'payments':
      return `Activate the ${n} account, load $${capital} and route a month of ordinary spending or transfers through it instead of a one-off deposit.`;
    case 'insurance':
      return `Buy about $${capital} of cover from ${n} against a position you genuinely hold on ${chain}, and keep the policy in the wallet that holds the position.`;
    case 'indexes':
      return `Mint $${capital} of a ${n} index product on ${chain} and hold it; an index position is meant to sit, not to churn.`;
    case 'governance':
      return `Take a $${capital} position in the asset ${n} counts for governance weight on ${chain}, and hold it through the next two votes.`;
    case 'bridge':
      return `Bridge $${capital} of USDC through ${n} to ${chain} and use the arrived funds in an app there instead of bridging straight back.`;
    default:
      return `Deposit $${capital} of USDC into ${n} on ${chain} through its main app and keep the position open past the first week.`;
  }
}

/** The family's second move: what deepens the position beyond a single deposit. */
function secondAction(family: Family, p: SnapshotProtocol, capital: number, chain: string): string {
  const n = p.name;
  const half = Math.max(25, Math.round(capital / 2));
  switch (family) {
    case 'lending':
      return `Borrow against the position once — no more than 40% of its value — and re-supply the borrowed asset, then stop: one loop shows real use, five loops is leverage, not farming.`;
    case 'dex':
      return `Route a few swaps a week through ${n} from the same wallet, sized $50–$200 each, so the wallet shows trader activity beside its liquidity.`;
    case 'derivatives':
      return `Work the funding rate: hold the side of ${n}'s largest market that pays funding, in small size, and roll it weekly rather than chasing a direction.`;
    case 'vault':
      return `Split a second $${half} into a different ${n} vault or strategy on ${chain}, and note each vault's curator, assets and fee before you deposit.`;
    case 'staking':
      return `Put the receipt to light work if ${n} supports it — a money-market deposit or a liquidity pool — but keep the staked principal intact underneath.`;
    case 'chain':
      return `Use two native apps on ${n} — its main exchange and one lending or vault app — so the wallet's activity is a resident's, not a passer-by's.`;
    case 'stablecoin':
      return `Provide the other half of the minted asset to its main liquidity pool on ${chain}, paired with the chain's reference stablecoin.`;
    case 'prediction':
      return `Trade both sides over the month: a second position in a different ${n} market category, so the account reads as a trader, not a single bet.`;
    case 'payments':
      return `Make ${n} the wallet you pay one recurring bill or subscription from, so the activity repeats without you remembering it.`;
    case 'insurance':
      return `Price a second cover line on ${n} for a different position, even a small one, so the account shows underwriting use beyond a single policy.`;
    case 'indexes':
      return `Add a second, smaller ${n} product if one tracks a different basket, and record what each basket holds before you buy.`;
    case 'governance':
      return `Vote on the next two ${n} proposals and, if it allows it, delegate rather than leaving the weight idle between votes.`;
    case 'bridge':
      return `Make a second crossing through ${n} on a different route it serves, sized about $${half}, a few weeks after the first.`;
    default:
      return `Use a second feature of ${n} on ${chain} — a different market, vault or product line — with about $${half}, so the wallet is not riding on one pool.`;
  }
}

/** The family's standing risk: the one way this kind of farm goes wrong, and the guard for it. */
function riskNote(family: Family, p: SnapshotProtocol): string {
  const n = p.name;
  switch (family) {
    case 'lending':
      return `Watch the health factor weekly: keep the borrow under half the liquidation line, because a farmed position that gets liquidated earns nothing and loses principal.`;
    case 'dex':
      return `Check the pool's range and the pair's drift weekly: an out-of-range or one-sided position quietly stops earning and can strand the farm.`;
    case 'derivatives':
      return `Size every position so a 20% move against it costs under a tenth of the margin; liquidation, not the market, is what ends a perps farm.`;
    case 'vault':
      return `Read the vault's asset list before yield: a curator vault is only as safe as its worst allocation, so avoid vaults holding assets you cannot name.`;
    case 'staking':
      return `Note the unbonding period before you stake: capital locked for weeks cannot leave if the protocol's record changes, so stake in two tranches.`;
    case 'chain':
      return `Keep only working capital on ${n} at first: a young chain's bridges and apps are the risk, not its gas token's price.`;
    case 'stablecoin':
      return `Check the stable asset's backing and its peg weekly: a depeg costs more than a season of farming earns, so set a price alert and an exit rule.`;
    case 'prediction':
      return `Treat every position as money spent: prediction markets settle to zero on the losing side, so keep sizes small and log each market's resolution date.`;
    case 'payments':
      return `Keep the loaded balance to a month of spending: a payments account is a hot wallet, and its balance is not a savings account.`;
    case 'insurance':
      return `Read what the cover excludes before relying on it: most policies pay on a contract exploit, not on a market fall, and the difference matters.`;
    case 'indexes':
      return `Check the basket's constituents monthly: an index quietly rebalances, and the position you hold may stop being the one you researched.`;
    case 'governance':
      return `Do not buy governance weight at any price: if the asset runs up on rumours, the farm's cost is the premium, so stage the entry.`;
    case 'bridge':
      return `Cross with a small test amount first and confirm it arrives: a bridge farm's real cost is one stuck transfer, not the fee.`;
    default:
      return `Keep the position sized so a total loss of it is an inconvenience, not an event: pre-token farming is paid in maybe, and the maybe is the risk.`;
  }
}

/**
 * One protocol's farm plan: seven steps, each an action with its cost and its time, derived
 * from the protocol's category, chains, TVL and age. Deterministic: the same record always
 * produces the same plan, byte for byte.
 */
export function farmPlan(p: SnapshotProtocol, age: number | null): string[] {
  const hash = slugHash(p.slug);
  const { first, second } = chainsOf(p);
  const gas = gasFor(first);
  const capital = capitalFor(p.tvl_usd);
  const hold = holdDaysFor(age);
  const family = familyOf(p.category);
  const n = p.name;

  const setup = pick(
    [
      `Open ${n}'s app from its official site, connect a fresh wallet funded on ${first} and keep that wallet dedicated to this farm. Cost: about ${gas} of gas to fund and approve. Time: 10 minutes.`,
      `Start with a clean wallet funded on ${first}; a dedicated wallet makes the farm's activity legible and its history easy to evidence. Cost: about ${gas} of gas to fund and approve. Time: 10 minutes.`,
    ],
    hash,
    0,
  );
  const core = `${coreAction(family, p, capital, first)} Cost: $${capital} of capital plus about ${gas} of gas. Time: 15 minutes to set up.`;
  const secondStep = `${secondAction(family, p, capital, first)} Cost: about ${gas} of gas. Time: 10 minutes.`;
  const breadth =
    second !== null
      ? `Repeat the core position on ${second}, where ${n} also records TVL, with about $${Math.max(25, Math.round(capital / 2))}: two networks of activity age better than one deep position. Cost: about ${gasFor(second)} of gas on ${second}. Time: 15 minutes.`
      : `Vary the routine on ${first}: alternate the weekly action between the core position and ${n}'s second product or market, so the wallet's history is not one repeated transaction. Cost: about ${gas} of gas a week. Time: 10 minutes a week.`;
  const rhythm = pick(
    [
      `Make one qualifying action every week — a deposit, a swap, a vote or a claim, whichever ${n} counts — and never let a month pass with no activity. Cost: about ${gas} of gas a week. Time: 10 minutes a week.`,
      `Keep a weekly rhythm: one real action in ${n} every week, small and genuine, rather than a burst of activity in the first days. Cost: about ${gas} of gas a week. Time: 10 minutes a week.`,
    ],
    hash,
    4,
  );
  const holdStep = `Hold the position for at least ${hold} days so it appears in more than one weekly snapshot, and check ${n}'s points or rewards page weekly, screenshotting the balance as evidence. Cost: the capital stays in the position. Time: ${hold} days, 5 minutes a week.`;
  const risk = `${riskNote(family, p)} Cost: nothing to check. Time: 5 minutes a week.`;
  const exit = `Keep a farm log — wallet, dates, amounts, transaction hashes — and when you unwind, reverse the steps in order and claim only from the link ${n} itself publishes, never from a message or a search ad. Cost: nothing but the log. Time: 5 minutes to keep, 20 minutes to unwind.`;

  return [setup, core, secondStep, breadth, rhythm, holdStep, risk, exit].slice(0, 8);
}
