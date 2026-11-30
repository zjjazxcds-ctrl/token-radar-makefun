# Token Launch Radar — make.fun entry

[![make.fun token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/zjjazxcds-ctrl/token-radar-makefun/rank.svg)](https://make.fun/bounty/token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/zjjazxcds-ctrl/token-radar-makefun/reward.svg)](https://make.fun/bounty/token-radar-01)

An entry for make.fun's [token launch radar](https://make.fun/bounty/token-radar-01) bounty.
`main.ts` (Node 22, standard library only) reads the sealed DefiLlama snapshot at
`/input/snapshot.json` and writes a ranked board of pre-token protocols to `/output/board.json`,
plus the offline dashboard, its screenshots and the `dossier.json` the judges read.

## The model (radar-2)

Implied value is read off the snapshot's own market, not a hand-picked constant:

```
implied value = TVL x category multiple x growth factor x maturity factor
```

- **Category multiple** — the median market-cap / TVL of the category's own live-token peers in the
  snapshot, shrunk toward the global median (0.21x) when a category has few peers, clamped to
  0.03x–5.00x.
- **Growth factor** — 1 + clamp(7-day TVL change, −60%…+120%) × 0.5.
- **Maturity factor** — 0.6 to 1.0 by age, reaching the top at 1095 days.

One function scores every row; no protocol name is special-cased. The board covers all 40
watchlist protocols and adds 160 early finds below the $50M floor. Each row carries an 8-step farm
plan derived from its category playbook, its chains and their gas class, its TVL and its age.

## The dashboard

`dashboard/` is a fully offline page (no network, no framework): a sortable, filterable board,
a per-protocol detail view that multiplies the row's own three factors back out to its board
value next to its farm plan, the category table the snapshot produced, and the live-token view
the multiples are read from.

## Files

- `main.ts` — entrypoint: scores the snapshot, writes the board, copies the dashboard and
  screenshots, and writes the dossier with the vendored library.
- `lib/model.ts` — the radar-2 model, the farm-plan playbooks and the board's own gate checks.
- `vendor/makefun-board.ts` — make.fun's dossier library, vendored unchanged.
- `dashboard/` — index.html, app.css, app.js (under the 64 KB dossier budget).
- `screenshots/` — the board, a protocol detail view and a filtered view.
