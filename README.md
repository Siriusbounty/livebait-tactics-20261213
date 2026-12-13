# livebait-tactics-20261213

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Siriusbounty/livebait-tactics-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Siriusbounty/livebait-tactics-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**LIVE BAIT — Courier Tactics.** A turn-based tactics game where your most
important unit cannot fight at all. Pip the courier is unarmed and carries
the parcel every enemy wants: baited foes publicly declare their intent with
thick red arrows converging on Pip, dotted paths show exactly where they
will chase, and magenta TRAP zones plus indiscriminate brute slams turn
their own pursuit into friendly fire. Orange-eyed HUNTERS ignore the bait
and hunt your heroes instead. Move Pip to aim the arrows, bait the pack
across spikes, shove survivors onto traps with Warden Branka, punish the
chase with Archer Sef, plant fresh spikes with Sapper Juno — then walk the
parcel out through the green EXIT gate, or clear the yard. Three maps,
twelve rounds each, keyboard and mouse, synthesized sound, no network.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# then serve game/ with any static server and open it in a desktop browser
python3 -m http.server -d game 8080
```

Controls: click a hero, click a glowing tile to move, click a ringed foe to
strike; Sapper Juno plants spikes on an empty tile in range 2. Keys 1–4
select, WASD/arrows move the cursor, Enter confirms, Tab cycles, Space or E
ends the turn, R restarts, M mutes, ? shows help.

---

<sub>Entered on [make.fun](https://make.fun/?ref=dn3tcxxh&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
