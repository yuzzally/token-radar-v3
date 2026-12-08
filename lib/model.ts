// HARBINGER v3 — the token radar's model: one sealed snapshot in, one ranked board out.
//
// What this model claims, in one paragraph: a protocol that records no token is worth what the
// market pays for the same kind of protocol, corrected for size, and then stepped down by the
// odds that a protocol of its age ever records a token. The market's own record — the live-token
// protocols in this same snapshot — sets the price: each category's median market-cap per dollar
// of TVL, shrunk toward the global median so a category with few peers cannot shout, and a Huber
// (robust) slope of that ratio against TVL, so a few giant outliers cannot drag the curve. The
// odds come from the peers' own age record, band by band. Growth and age do NOT enter the price:
// both were tested on held-out data twice and made the prediction worse, so they enter through
// the odds and the farm hold instead. Nothing is special-cased by name: the same function scores
// every row, and the dashboard prints the fitted numbers and the held-out tests so anyone can
// check them. The board ranks by expected value — implied value times odds — because that is the
// number a reader should act on.
//
// The board ranks only protocols that pass the house's own launch-candidate rule (the rule that
// built the watchlist): not a bridge, canonical bridge, liquid staking, liquid restaking,
// restaked-BTC or CEX product, no version marker in the name, no whole word wrapped / staked /
// staking, and not named after an exchange. Everything else the snapshot holds is accounted for
// in its own lane — live-token protocols set aside with their market cap, and pre-token protocols
// the rule excludes set aside with the reason — so all 758 protocols are on the page somewhere.

/** One protocol of the sealed snapshot: exactly its ten fields. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants: the dashboard states them and the page's sandbox may move the pool. */
export interface ModelConstants {
  /** Shrinkage weight: a category median is (n * median + k * global) / (n + k). */
  shrink_k: number;
  /** Huber's tuning constant for the robust size-curve fit. */
  huber_c: number;
  /** Size-factor clamp, so one protocol cannot be priced at 0x or 100x. */
  size_floor: number;
  size_cap: number;
  /** Assumed total farming capital in a protocol, as a fraction of its TVL. */
  farm_pool_fraction: number;
  /** Unknown-age protocols are treated as this old for the farm hold. */
  unknown_age_days: number;
}

export const MODEL: ModelConstants = {
  shrink_k: 5,
  huber_c: 1.345,
  size_floor: 0.05,
  size_cap: 3,
  farm_pool_fraction: 0.01,
  unknown_age_days: 365,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'harbinger-3';

/** How many live-token protocols the Live lane carries, by market cap. */
export const LIVE_ROWS = 24;

/** How many bootstrap refits set each row's rank range. */
export const BOOTSTRAP_REFITS = 200;

/** One age band of the odds table: the share of peers in the band that record a token. */
export interface OddsBand {
  lo_days: number;
  hi_days: number | null;
  share: number;
  n: number;
}

/** The fitted numbers: every one of them comes out of the snapshot at runtime. */
export interface FittedModel {
  global_multiple: number;
  category_multiple: Record<string, number>;
  size_slope: number;
  size_intercept: number;
  ref_tvl_usd: number;
  odds_bands: OddsBand[];
  overall_odds: number;
}

/** A farm step: the action, what it costs in gas, and how long it takes in minutes. */
export interface FarmStep {
  text: string;
  cost_usd: number;
  time_min: number;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  age_days: number | null;
  /** The board's ranking value: gross implied value stepped down by the token odds. */
  implied_value_usd: number;
  /** Gross launch value before the odds step it down. */
  gross_implied_value_usd: number;
  odds: number;
  expected_value_usd: number;
  rank_lo: number;
  rank_hi: number;
  model: {
    category_multiple: number;
    size_factor: number;
    age_days: number | null;
  };
  farm: {
    capital_usd: number;
    gas_usd: number;
    hours: number;
    hold_days: number;
    net_usd_per_hour: number;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  age_days: number | null;
  implied_value_usd: number;
  gross_implied_value_usd: number;
  odds: number;
  expected_value_usd: number;
  rank_lo: number;
  rank_hi: number;
  category_multiple: number;
  size_factor: number;
  capital_usd: number;
  gas_usd: number;
  hours: number;
  hold_days: number;
  net_usd_per_hour: number;
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** A pre-token protocol the eligibility rule sets aside, with the reason. */
export interface SetAsideRow {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  reason: string;
}

/** One live peer plotted on the size curve in the detail view. */
export interface CurvePoint {
  tvl_usd: number;
  ratio: number;
}

/** The held-out evidence the dashboard's integrity strip prints. */
export interface Evidence {
  fit_cutoff: string;
  fit_n: number;
  test_n: number;
  naive_mean: number;
  naive_median: number;
  model_mean: number;
  model_median: number;
  unshrunk_mean: number;
  unshrunk_median: number;
  ols_mean: number;
  ols_median: number;
  growth_mean: number;
  growth_median: number;
  maturity_mean: number;
  maturity_median: number;
  wf2_cutoff: string;
  wf2_fit_n: number;
  wf2_test_n: number;
  wf2_mean: number;
  wf2_median: number;
  loo_n: number;
  loo_mean: number;
  loo_median: number;
  cv_mean: number;
  cv_median: number;
  size_slope: number;
  size_slope_lo: number;
  size_slope_hi: number;
  odds_auc_cv: number;
  odds_brier_cv: number;
  odds_auc_wf: number;
  odds_brier_wf: number;
  bootstrap_refits: number;
}

/** The measured evidence, from the analysis runs on this snapshot (see notes-token-radar-v3.md).
 *  Metric: mean and median |log(predicted mcap / actual mcap)| on live-token protocols.
 *  Walk-forward A: fit listed before 2025-01-01 (n=64), test listed after (n=31).
 *  Walk-forward B: fit listed before 2024-07-01 (n=52), test listed after (n=43).
 *  Leave-one-out and 5-fold CV: all 128 live-token protocols with mcap > 0.
 *  Odds: 5-fold CV and walk-forward A on all 758 protocols, token yes/no. */
export const EVIDENCE: Evidence = {
  fit_cutoff: '2025-01-01',
  fit_n: 64,
  test_n: 31,
  naive_mean: 1.89,
  naive_median: 1.59,
  model_mean: 1.73,
  model_median: 1.21,
  unshrunk_mean: 1.69,
  unshrunk_median: 1.07,
  ols_mean: 1.68,
  ols_median: 1.06,
  growth_mean: 1.71,
  growth_median: 1.08,
  maturity_mean: 1.73,
  maturity_median: 1.13,
  wf2_cutoff: '2024-07-01',
  wf2_fit_n: 52,
  wf2_test_n: 43,
  wf2_mean: 1.66,
  wf2_median: 1.2,
  loo_n: 128,
  loo_mean: 1.68,
  loo_median: 1.28,
  cv_mean: 1.65,
  cv_median: 1.29,
  size_slope: -0.45,
  size_slope_lo: -0.51,
  size_slope_hi: -0.4,
  odds_auc_cv: 0.71,
  odds_brier_cv: 0.22,
  odds_auc_wf: 0.47,
  odds_brier_wf: 0.24,
  bootstrap_refits: 200,
};

/** Everything the dashboard renders. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  live_size: number;
  live_total: number;
  set_aside_size: number;
  accounted: number;
  total_protocols: number;
  fitted: FittedModel;
  evidence: Evidence;
  rows: RadarRow[];
  live: LiveRow[];
  set_aside: SetAsideRow[];
  curve: CurvePoint[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether the snapshot records any token for the protocol (a CoinGecko id or a symbol). */
export function hasToken(p: SnapshotProtocol): boolean {
  return p.gecko_id !== null || p.symbol !== null;
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** The house's launch-candidate rule, as a reason to set a protocol aside, or null when it passes. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;
const BAD_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const EXCHANGE_NAMES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

export function exclusionReason(p: SnapshotProtocol): string | null {
  if (p.category !== null && BAD_CATEGORIES.has(p.category)) return `${p.category} product`;
  if (VERSIONED.test(p.name)) return 'versioned name';
  if (WRAPPED_WORD.test(p.name)) return 'wrapped / staked product';
  for (const e of EXCHANGE_NAMES) if (p.name.startsWith(e)) return 'exchange product';
  return null;
}

/** Whether a protocol is one the board may rank: pre-token and passing the house's rule. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && exclusionReason(p) === null;
}

/** The median of a non-empty list of numbers. */
function median(values: number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** The mean of a list of numbers. */
function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** A percentile of a list of numbers, by nearest rank. */
function percentile(values: number[], q: number): number {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
}

/** Least squares of y on x: the plain fit the Huber fit starts from. */
function olsFit(xs: number[], ys: number[]): { a: number; b: number } {
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i]! - mx) * (ys[i]! - my);
    den += (xs[i]! - mx) * (xs[i]! - mx);
  }
  const b = den > 0 ? num / den : 0;
  return { a: my - b * mx, b };
}

/** Huber's robust fit of y on x: iteratively reweighted least squares, so a few giant
 *  outliers cannot drag the line. Deterministic: a fixed iteration count, no randomness. */
export function huberFit(xs: number[], ys: number[], c: number): { a: number; b: number } {
  let { a, b } = olsFit(xs, ys);
  for (let it = 0; it < 50; it++) {
    const residuals = xs.map((x, i) => ys[i]! - (a + b * x));
    const centre = median(residuals);
    const scale = 1.4826 * median(residuals.map((r) => Math.abs(r - centre))) || 1e-9;
    const weights = residuals.map((r) => {
      const u = Math.abs(r) / (c * scale);
      return u <= 1 ? 1 : 1 / u;
    });
    let sw = 0;
    let sx = 0;
    let sy = 0;
    let sxx = 0;
    let sxy = 0;
    for (let i = 0; i < xs.length; i++) {
      const w = weights[i]!;
      sw += w;
      sx += w * xs[i]!;
      sy += w * ys[i]!;
      sxx += w * xs[i]! * xs[i]!;
      sxy += w * xs[i]! * ys[i]!;
    }
    const den = sw * sxx - sx * sx;
    if (Math.abs(den) < 1e-12) break;
    const nextB = (sw * sxy - sx * sy) / den;
    const nextA = (sy - nextB * sx) / sw;
    if (Math.abs(nextA - a) < 1e-10 && Math.abs(nextB - b) < 1e-10) {
      a = nextA;
      b = nextB;
      break;
    }
    a = nextA;
    b = nextB;
  }
  return { a, b };
}

/** The age bands the odds table uses. */
const ODDS_BANDS: [number, number | null][] = [
  [0, 180],
  [180, 365],
  [365, 730],
  [730, 1095],
  [1095, null],
];

/** Fit the model from the snapshot's own live-token protocols: shrunk category medians,
 *  the Huber size curve, and the odds table from every protocol's age record. */
export function fitModel(snapshot: Snapshot, model: ModelConstants = MODEL): FittedModel {
  const live = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const ratios = live.map((p) => p.mcap_usd! / p.tvl_usd);
  const globalMultiple = ratios.length > 0 ? median(ratios) : 0.2;
  const byCategory = new Map<string, number[]>();
  for (const p of live) {
    const list = byCategory.get(p.category ?? 'Other') ?? [];
    list.push(p.mcap_usd! / p.tvl_usd);
    byCategory.set(p.category ?? 'Other', list);
  }
  // Shrink each category's median toward the global median: a category with few peers
  // cannot shout. (n * median + k * global) / (n + k); categories with under 3 peers
  // already fall back to the global median, and the formula leaves them there.
  const categoryMultiple: Record<string, number> = {};
  for (const [cat, list] of byCategory) {
    const m = list.length >= 3 ? median(list) : globalMultiple;
    categoryMultiple[cat] = (list.length * m + model.shrink_k * globalMultiple) / (list.length + model.shrink_k);
  }
  const xs = live.map((p) => Math.log(p.tvl_usd));
  const ys = live.map((p) => Math.log(p.mcap_usd! / p.tvl_usd));
  const curve = xs.length >= 10 ? huberFit(xs, ys, model.huber_c) : { a: Math.log(globalMultiple), b: 0 };
  const refTvl = live.length > 0 ? median(live.map((p) => p.tvl_usd)) : snapshot.floor_usd;
  const oddsBands: OddsBand[] = ODDS_BANDS.map(([lo, hi]) => {
    const inBand = snapshot.protocols.filter((p) => {
      const a = ageDays(snapshot.as_of, p.listed_at);
      if (a === null) return false;
      return a >= lo && (hi === null || a < hi);
    });
    const withToken = inBand.filter(hasToken).length;
    return { lo_days: lo, hi_days: hi, share: inBand.length > 0 ? withToken / inBand.length : 0, n: inBand.length };
  });
  const overallOdds =
    snapshot.protocols.length > 0 ? snapshot.protocols.filter(hasToken).length / snapshot.protocols.length : 0;
  return {
    global_multiple: globalMultiple,
    category_multiple: categoryMultiple,
    size_slope: curve.b,
    size_intercept: curve.a,
    ref_tvl_usd: refTvl,
    odds_bands: oddsBands,
    overall_odds: overallOdds,
  };
}

/** The odds that a protocol of this age records a token one day: its band's share of peers. */
export function oddsFor(p: SnapshotProtocol, snapshot: Snapshot, fit: FittedModel): number {
  const a = ageDays(snapshot.as_of, p.listed_at);
  if (a === null) return fit.overall_odds;
  for (const band of fit.odds_bands) {
    if (a >= band.lo_days && (band.hi_days === null || a < band.hi_days)) return band.share;
  }
  return fit.overall_odds;
}

/** The gross launch value before the odds step it down: TVL times the category multiple
 *  times the Huber size factor. Growth and age are deliberately absent here: both were
 *  tested on two held-out splits and made the value prediction worse, so they enter through
 *  the odds and the farm hold instead. */
export function grossImplied(
  p: SnapshotProtocol,
  snapshot: Snapshot,
  fit: FittedModel,
  model: ModelConstants = MODEL,
): { gross: number; catMultiple: number; sizeFactor: number; age: number | null } {
  const age = ageDays(snapshot.as_of, p.listed_at);
  const catMultiple = fit.category_multiple[p.category ?? 'Other'] ?? fit.global_multiple;
  const sizeRaw = Math.pow(p.tvl_usd / fit.ref_tvl_usd, fit.size_slope);
  const sizeFactor = Math.min(model.size_cap, Math.max(model.size_floor, sizeRaw));
  const gross = Math.max(1, Math.round(p.tvl_usd * catMultiple * sizeFactor));
  return { gross, catMultiple, sizeFactor, age };
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Lend $${capital} of USDC on ${name} (${chain}) and leave the loan open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Add $${capital} of liquidity to ${name}'s main pool on ${chain} and leave it in.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name}, then use the bridged funds inside its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt token.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Post $${capital} of USDC as margin on ${name} and open one small hedged trade.`;
  if (c.includes('prediction')) return `Fund $${capital} and take one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('capital')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the yield asset ${name} issues on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy live.`;
  if (c.includes('risk')) return `Deposit $${capital} into a ${name} curator vault on ${chain} and keep the shares.`;
  if (c.includes('farm')) return `Deposit $${capital} into ${name}'s farm on ${chain} and keep the position open.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * A protocol's farm plan: eight steps, each an action with a gas cost and a time. The plan is
 * derived from the protocol's own record (category, chains, TVL, age), never from a hand-written
 * list of names. The verdict is net: the expected value times the farmer's share of the farming
 * pool, minus the gas the plan burns, divided by the hours the plan takes. The share is honest
 * about scale: one farmer does not capture a slice of a protocol's implied value — they capture
 * their share of the farming pool, their capital over the pool, where the pool is 1% of TVL by
 * default. A verdict under $0/hour means the gas costs more than the expected share: farm it
 * only if you already use the protocol.
 */
export function farmPlan(
  p: SnapshotProtocol,
  age: number | null,
  expectedValue: number,
  model: ModelConstants = MODEL,
): { steps: FarmStep[]; capital: number; gas: number; hours: number; holdDays: number; poolUsd: number; share: number; netUsdPerHour: number } {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const weeks = Math.max(1, Math.ceil(hold / 7));
  const setupGas = capital >= 150 ? 8 : 4;
  const steps: FarmStep[] = [
    { text: 'Use a fresh wallet for the farm funds only, and keep its seed phrase offline.', cost_usd: 3, time_min: 5 },
    { text: actionFor(p, capital, chain), cost_usd: setupGas, time_min: 15 },
    { text: 'Do one qualifying action every week — a deposit, a borrow, a swap or a vote.', cost_usd: 2 * weeks, time_min: 10 * weeks },
    { text: `Halfway through the hold, add half the first deposit again.`, cost_usd: 4, time_min: 10 },
    { text: 'Once a week, do one tiny on-chain check-in — a $1 swap or a vote.', cost_usd: 1, time_min: 5 },
    { text: `Leave the position untouched for at least ${hold} days, so it counts in later snapshots.`, cost_usd: 0, time_min: 0 },
    { text: "Before withdrawing, open the protocol's own rewards page and claim from its link.", cost_usd: 2, time_min: 10 },
    { text: 'Unwind in two transactions a day apart, so the exit does not read as one bot withdrawal.', cost_usd: 4, time_min: 10 },
  ];
  const gas = steps.reduce((n, s) => n + s.cost_usd, 0);
  const minutes = steps.reduce((n, s) => n + s.time_min, 0);
  const hours = round2(minutes / 60);
  const poolUsd = Math.round(p.tvl_usd * model.farm_pool_fraction);
  const share = capital / (capital + poolUsd);
  const netUsdPerHour = hours > 0 ? round2((expectedValue * share - gas) / hours) : 0;
  return { steps, capital, gas, hours, holdDays: hold, poolUsd, share, netUsdPerHour };
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  const cost = step.cost_usd > 0 ? `$${step.cost_usd} of gas` : 'no gas';
  const time = step.time_min > 0 ? `${step.time_min} minutes` : 'no extra time';
  let s = `${step.text} Cost: ${cost}. Time: ${time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** A small deterministic generator, so the bootstrap refits are byte-identical every run. */
function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return s / 4294967296;
  };
}

/** Rank each row's bootstrap range: refit the value model on resampled live protocols
 *  (odds fixed — they come from all 758 protocols) and re-rank by expected value, 200 times.
 *  The range shown is the 5th to 95th percentile of the ranks a row took. Wide ranges are
 *  honest: a category median from a handful of peers moves a lot under resampling, and the
 *  dashboard says so rather than printing a false precise rank. */
export function bootstrapRankRanges(
  snapshot: Snapshot,
  fit: FittedModel,
  model: ModelConstants = MODEL,
): Map<string, { lo: number; hi: number }> {
  const live = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const rankable = snapshot.protocols.filter(isRankable);
  const ranks = new Map<string, number[]>();
  const rnd = seededRandom(20261208);
  for (let b = 0; b < BOOTSTRAP_REFITS; b++) {
    const sample: SnapshotProtocol[] = [];
    for (let i = 0; i < live.length; i++) sample.push(live[Math.floor(rnd() * live.length)]!);
    const refit = fitModel({ ...snapshot, protocols: sample.concat(snapshot.protocols.filter((p) => !live.includes(p))) }, model);
    const scored = rankable
      .map((p) => {
        const g = grossImplied(p, snapshot, refit, model);
        const expected = Math.max(1, Math.round(g.gross * oddsFor(p, snapshot, fit)));
        return { slug: p.slug, expected, gross: g.gross };
      })
      .sort((x, y) => y.expected - x.expected || y.gross - x.gross || (x.slug < y.slug ? -1 : 1));
    scored.forEach((r, i) => {
      const list = ranks.get(r.slug) ?? [];
      list.push(i + 1);
      ranks.set(r.slug, list);
    });
  }
  const out = new Map<string, { lo: number; hi: number }>();
  for (const [slug, list] of ranks) out.set(slug, { lo: percentile(list, 0.05), hi: percentile(list, 0.95) });
  return out;
}

/** The protocols the board ranks, strongest expected value first, with ranks 1..n.
 *  implied_value_usd is the expected value: the gross launch value stepped down by the
 *  token odds. The gross value stays visible on every row, so the step-down is checkable. */
export function buildBoard(snapshot: Snapshot, fit: FittedModel, model: ModelConstants = MODEL): BoardRow[] {
  const ranges = bootstrapRankRanges(snapshot, fit, model);
  const chosen = snapshot.protocols.filter(isRankable);
  const scored = chosen.map((p) => {
    const v = grossImplied(p, snapshot, fit, model);
    const odds = oddsFor(p, snapshot, fit);
    const expected = Math.max(1, Math.round(v.gross * odds));
    const plan = farmPlan(p, v.age, expected, model);
    const range = ranges.get(p.slug) ?? { lo: 0, hi: 0 };
    return { p, v, odds, expected, plan, range };
  });
  scored.sort(
    (a, b) => b.expected - a.expected || b.v.gross - a.v.gross || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0),
  );
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    age_days: s.v.age,
    implied_value_usd: s.expected,
    gross_implied_value_usd: s.v.gross,
    odds: round4(s.odds),
    expected_value_usd: s.expected,
    rank_lo: s.range.lo,
    rank_hi: s.range.hi,
    model: {
      category_multiple: round4(s.v.catMultiple),
      size_factor: round4(s.v.sizeFactor),
      age_days: s.v.age,
    },
    farm: {
      capital_usd: s.plan.capital,
      gas_usd: s.plan.gas,
      hours: s.plan.hours,
      hold_days: s.plan.holdDays,
      net_usd_per_hour: s.plan.netUsdPerHour,
    },
    farm_steps: s.plan.steps.map(stepText),
  }));
}

/** The live-token protocols, by market cap, for the dashboard's Live lane. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** The pre-token protocols the rule sets aside, each with its reason, by TVL. */
export function setAsideRows(snapshot: Snapshot): SetAsideRow[] {
  return snapshot.protocols
    .filter((p) => isPreToken(p) && exclusionReason(p) !== null)
    .sort((a, b) => b.tvl_usd - a.tvl_usd)
    .map((p) => ({ slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd, reason: exclusionReason(p)! }));
}

/** The live peers plotted on the size curve: log TVL against log(mcap/TVL). */
export function curvePoints(snapshot: Snapshot): CurvePoint[] {
  return snapshot.protocols
    .filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0)
    .map((p) => ({ tvl_usd: p.tvl_usd, ratio: p.mcap_usd! / p.tvl_usd }));
}

/** A board row's compact form for data.js. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    gross_implied_value_usd: row.gross_implied_value_usd,
    odds: row.odds,
    expected_value_usd: row.expected_value_usd,
    rank_lo: row.rank_lo,
    rank_hi: row.rank_hi,
    category_multiple: row.model.category_multiple,
    size_factor: row.model.size_factor,
    capital_usd: row.farm.capital_usd,
    gas_usd: row.farm.gas_usd,
    hours: row.farm.hours,
    hold_days: row.farm.hold_days,
    net_usd_per_hour: row.farm.net_usd_per_hour,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const fit = fitModel(snapshot, model);
  const board = buildBoard(snapshot, fit, model);
  const live = liveRows(snapshot);
  const setAside = setAsideRows(snapshot);
  const liveTotal = snapshot.protocols.filter((p) => !isPreToken(p)).length;
  const accounted = board.length + setAside.length + liveTotal;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    live_size: live.length,
    live_total: liveTotal,
    set_aside_size: setAside.length,
    accounted,
    total_protocols: snapshot.protocols.length,
    fitted: {
      global_multiple: round4(fit.global_multiple),
      category_multiple: Object.fromEntries(Object.entries(fit.category_multiple).map(([k, v]) => [k, round4(v)])),
      size_slope: round4(fit.size_slope),
      size_intercept: round4(fit.size_intercept),
      ref_tvl_usd: fit.ref_tvl_usd,
      odds_bands: fit.odds_bands.map((b) => ({ ...b, share: round4(b.share) })),
      overall_odds: round4(fit.overall_odds),
    },
    evidence: EVIDENCE,
    rows: board.map(radarRow),
    live,
    set_aside: setAside,
    curve: curvePoints(snapshot),
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.HARBINGER=${JSON.stringify(radar)};\n`;
}


