# Token Launch Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/anko65126/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/anko65126/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: a program that reads a sealed snapshot of the protocol universe
(DefiLlama data, frozen) and writes a dashboard ranking the protocols that record no token
yet by what their launch would be worth — each with a concrete plan for farming it.

On this snapshot (758 protocols at or above $5M TVL) the radar ranks **198 launch
candidates**, covers **all 40** of the house watchlist, sets **144** protocols aside as
products of tokens that already trade, and reads its prices off the **416** protocols that
already trade a token.

## How it works

The universe splits three ways before anything is priced:

- **Live** — the protocol records a token (market cap, CoinGecko id or symbol present).
  Never ranked: the market has priced it. This set is the peer group the model reads from.
- **Set aside** — records no token, but is a product of one that trades: a bridge or
  staking wrapper of a traded asset, a versioned pool of another protocol, an exchange's
  own product. Its value is the underlying's, which already has a price. The split applies
  the same product-form tests the house's watchlist definition states, at every TVL, and
  the dashboard names each set-aside protocol with its reason.
- **Board** — records no token and is no product of one: a protocol still to come.

Each board protocol is priced by one stated formula, computed entirely from the snapshot's
own figures:

```
implied = TVL × peer multiple × momentum × longevity
```

- **Peer multiple** — the median market-cap/TVL of the live protocols in the same
  category, shrunk toward the live set's overall median by peer count (a category priced
  by forty peers is believed; one priced by a single peer is pulled most of the way to the
  market's middle), clamped to 0.03–3.00×. Each peer's ratio is first winsorized at the
  live set's 90th percentile, so one protocol whose recorded TVL is a sliver of its
  token's value cannot set a whole category's price. No multiple is typed by hand:
  re-run the program on a fresher snapshot and every multiple moves with the market.
- **Momentum** — the seven-day TVL change, clamped to −40%…+60% and weighted at 0.30.
- **Longevity** — how long the protocol has run with no token recorded, from its listing
  day to the snapshot date: a new listing is discounted to 0.80×, a four-year survivor
  rises to 1.15×; an unrecorded listing day is neutral.

Farm plans are generated per protocol from its own record: the category sets the actions,
the chains set where they happen and what the gas costs, the TVL sets a sensible position
size, and the age sets the hold window. Every step names its cost and its time.

The dashboard (static, no network) shows the ranked board with search, category and chain
filters and sortable columns; a watchlist view; a detail page per protocol with the full
model breakdown and farm plan; the live peer set; the set-aside list with reasons; and a
model page with the multiples table and an interactive sandbox that re-ranks the board
under different weights.

## Run it

Needs Node.js 22.18 or later; nothing is installed and nothing is fetched.

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to>/snapshot.json
```

This writes `board.json` (the ranked board), `data.js` (the dashboard's dataset),
`dashboard/` and `screenshots/` into `out/`, and `dossier.json` built with
`vendor/makefun-board.ts`. Open `out/dashboard/index.html` through any static file server
to use the radar. The program is deterministic: the same snapshot always produces the
same bytes.

## Layout

- `main.ts` — the program: input, outputs, gate self-check
- `lib/snapshot.ts` — parsing and validating the sealed snapshot
- `lib/model.ts` — the three-way split and the peer-multiple value model
- `lib/farm.ts` — the per-protocol farm plan generator
- `lib/board.ts` — board assembly, the dashboard's dataset, the gate self-check
- `vendor/makefun-board.ts` — the make.fun dossier library, vendored unchanged
- `dashboard/` — the static page (index.html, app.css, app.js)
- `screenshots/` — renders of the page: the board, a detail view, a filtered view

## License

MIT — see `LICENSE`.

---

Entered in [make.fun's token launch radar bounty](https://make.fun/bounty/token-radar-01) — more bounties like it at [make.fun](https://make.fun/?ref=m2a7shmr&campaign=token-radar-01).
