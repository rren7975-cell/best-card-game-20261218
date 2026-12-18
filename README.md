# Triptych — Three Suits Duel

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/rren7975-cell/best-card-game-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/rren7975-cell/best-card-game-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A polished browser card duel in three panels — **Ember**, **Tide**, **Thorn**.
Fell eight keepers in a campaign ladder, draft a card between duels, and beat
the anti-stall Clock.

![Cover](screenshots/01-cover.jpg)

## How to play

Open `game/index.html` in any modern browser (or serve the `game/` folder).
No downloads, no network, no account.

- **Goal:** reduce each keeper to 0 HP. Win all 8 duels to finish the triptych.
- **Energy curve:** 3 energy on round 1, +1 per round, max 8. Draw 2 a turn.
  The second duelist starts with 2 extra cards and 9 shield — seat compensation
  tuned by simulation (see Balance).
- **Pair bonus:** the first time you repeat a suit in a turn — Ember deals
  +3 damage, Tide draws 1, Thorn gains +4 shield. Once per suit per turn.
- **Triptych Pact:** play all three suits in one turn for +2 energy and draw 1.
  The tracker above your hand shows pair/Pact progress live.
- **Last Light:** once per duel, surviving a hit at 10 HP or less flares you
  back: +8 HP, +6 shield, draw 2. Bait it or burst through it.
- **The Clock:** from round 7, whoever starts a turn takes growing
  unblockable damage (2, 4, 6, …). Stall decks beware.
- **Telegraphed intent:** a chip under your foe reads their hand
  ("Heavy strike — about 24 damage in hand", "Fortifying", "Gathering"…).
- **Draft:** after each win, heal 12 and draft 1 of 3 cards into your deck —
  or rest for +8 more HP instead.
- **Seed & save:** type any seed word on the cover to replay the same ladder;
  your run auto-saves to `localStorage` and can be continued.
- **Keyboard:** `1`–`9` play a card, `E` end turn, `H` help, `M` mute.
- **Sound:** fully synthesized WebAudio SFX (hits, shields, pair chimes, the
  Pact chord, Last Light flare) — zero audio files.

## What's inside

- **36 cards** — 12 per suit, costs 0–5, piercing/shield/heal/draw/energy
  effects, each with flavor text. Ember burns, Tide draws and controls,
  Thorn shields, heals and outlasts.
- **8 named opponents** with distinct decks, personalities and quotes:
  Vessa Flint (Ember burn), Brine Bishop (Tide control), Nettle Voss
  (Thorn attrition), Rook Calder (balanced), Mira Tideborn (Tide tempo),
  Ash Nettle (Thorn traps), Sol Ember (Ember burst) and the final boss
  Coral Wraith (Tide–Thorn control). Later keepers make fewer mistakes and
  field pricier cards.
- **Pure-CSS/SVG art:** three-panel altarpiece backdrop, suit sigils, ornate
  cards with cost gems — no image assets at all.
- **Animations:** card lift-and-fly, damage floaters, panel shake, pair/Pact/
  Last Light banners, floating sigils, rotating portrait rings.
- **Engine/UI split:** `game/src/engine.js` is pure rules + AI (no DOM);
  `game/src/data.js` holds the card pool and ladder; `game/src/app.js` renders;
  `game/src/audio.js` synthesizes sound.

## Balance (measured, not vibes)

`tests/sim.mjs` imports the shipped engine and plays mirrored AI-vs-AI duels
headlessly. Latest run, 2,400 games, starter deck in both seats:

```
seat 0 (first) : 1179 wins (49.1%)
seat 1 (second): 1221 wins (50.9%)
non-terminating: 0
average rounds : 6.89
BALANCE GATE: PASS
```

Gate: each seat 44–56%, average rounds 5–11, zero non-terminating.
The sim also reports campaign difficulty (a balanced AI piloting the raw
starter deck, no drafts — a human with draft picks does considerably better).

Run it yourself: `node tests/sim.mjs`

## Hand-in

`node main.ts` copies `game/` + `screenshots/` to `MAKEFUN_OUTPUT_DIR`
(default `/output`), writes `dossier.json` via the vendored
`vendor/makefun-game.ts` builder, and exits. It never serves or hangs.

## License

MIT — see `LICENSE`.
