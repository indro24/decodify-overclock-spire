# Decodify: Decode December Hackathon Edition

**Decodify** is an expanded 2D cyber-platformer built with **Phaser 3**, **TypeScript**, and **Vite** for the **Decode December: Online Preliminary Hackathon**.

Starting from the 2-level starter kit, this submission expands the game into **3 Worlds (8 curated levels including a vertical Wall-Jump spire + an AI/Procedural Bonus Forge)** with double-jump, wall-slide/wall-jump, and air-dash-strike movement, phasing blocks, puzzle switches, security keycard gates, cyber shields, boost rings, mid-level checkpoints, 4 original enemy/hazard types including a multi-phase boss, a zero-asset procedural Web Audio synthesizer, and optional AI features with verified offline fallbacks.

---

## Quick Start

Requires **Node.js 22.12+ LTS** (`node -v` to check).

```bash
npm install
npm run dev
```

On Windows PowerShell, use `npm.cmd install`, `npm.cmd run dev`, and `npm.cmd run check`.

---

## Added Levels & Worlds

| World | Level | Theme | Highlights |
| :--- | :--- | :--- | :--- |
| World 1 · Signal Foothills | `1-1` First Steps | `meadow` | Expanded starter stage with secret upper Data Shard & Checkpoint |
| World 1 · Signal Foothills | `1-2` The Toolkit | `dusk` | Expanded toolkit stage with high spring Data Shard & Checkpoint |
| World 1 · Signal Foothills | `1-3` Cipher Ruins *(New)* | `cave` | Double Jump, Air Dash, Checkpoints, Shield Orb, Boost Ring, Cyber Drones, Alpha Keycard & Gate |
| World 2 · Neon Kernel | `2-1` Relay Skyway *(New)* | `aurora` | Phasing glitch blocks, Boost Ring, Dash Crystal chains, Red Switch + Laser, Cyber Saw, Hoppers |
| World 2 · Neon Kernel | `2-2` Firewall Vault *(New)* | `cyber` | Dual Keycard (`alpha` + `beta`) security vault, laser toggles, Cyber Saw, Shield Orb, secret shard caches |
| World 2 · Neon Kernel | `2-3` Kernel Citadel *(New)* | `cyber` | Approach gauntlet + 3-HP **Kernel Sentinel** Boss arena guarding the exit gate |
| World 3 · Overclock Spire | `3-1` Spire Ascent *(New)* | `aurora` | **Vertical 56×26 tower climb** showcasing Wall-Slide & Wall-Jump shaft, Phasing Blocks, and Boost Ring |
| World 3 · Overclock Spire | `3-2` Core Overdrive *(New)* | `cyber` | **Grand Finale** combining Phase waves, Violet Laser Switch, Cyber Saw, Shield Orb, and Final Sentinel Boss |
| Bonus | `ai-forge` AI Forge *(Runtime)* | `cyber` | Generated on demand from Level Select (`G` or click button) via LLM or deterministic procedural fallback |

---

## Custom Mechanics, Entities & Enemies

- **Upgraded Hero (`src/content/player.ts` — `DecodedHero`)**:
  - **Double Jump & Wall Slide / Wall Jump**: Mid-air jump (`tryAirJump`, Triple Jump in Assist Mode), slow wall-slide with spark particles, and crisp wall-kick jump without consuming double-jump.
  - **Air / Ground Dash & Dash-Strike (`Shift` / `X` / `K`)**: Fast horizontal burst with zero gravity, cyan afterimage trail, and HUD cooldown indicator. Dashing through enemies destroys them (`+50` bonus pts), triggers a crisp **42ms hitstop**, and **refills your air-dash & double-jump mid-air**!
  - **One-Way Drop-Through (`S` / `ArrowDown`)**: Drop cleanly through thin one-way platforms.
  - **Mobility Refill**: Stomping enemies, dash-striking, bouncing on springs, flying through a `BoostRing`, or touching a `DashCrystal` refreshes air jump and dash immediately.
- **Original Entities (`src/entities/` & `src/content/index.ts`)**:
  - `checkpoint`: Holo-beacon that saves mid-level respawn coordinates across retries and commits prior pickups/keycards (preventing death-farming).
  - `block.phase` (`PhaseBlock`): Phasing cyber-blocks with flicker warnings before dematerializing (`src/utils/phaseTiming.ts`).
  - `power.shield` (`ShieldOrb`): Orbiting cyan energy shield barrier that absorbs 1 hazard or enemy hit (`🛡SHIELD` HUD badge).
  - `pad.boost` (`BoostRing`): Directional neon boost ring that propels the player across wide gaps and refills mobility.
  - `hazard.saw` (`CyberSaw`): Spinning patrol sawblade hazard along `(dx, dy)` rails.
  - `shard.data`: High-value Data Shard collectible (`+50` pts).
  - `crystal.dash`: Mid-air emerald crystal that resets Air Dash & Double Jump and respawns after 2.5s.
  - `item.keycard` & `gate.locked`: Channel-paired security keycards (`alpha`, `beta`, `boss`) that unlock matching laser gates.
  - `switch.pad` & `hazard.laser`: Channel-paired floor switches that toggle active laser barriers.
- **Original Enemies & Boss (`src/entities/enemies/`)**:
  - `enemy.drone` (`CyberDrone`): Hovering sine-bobbing aerial patrol drone (`150` pts).
  - `enemy.hopper` (`GlitchHopper`): Telegraphs a crouch before lunging toward the player (`200` pts).
  - `enemy.boss` (`BossCore` — **Kernel Sentinel**): 3-HP boss with phase speed-up, stomp invulnerability window, live HUD boss health bar, and automatic `'boss'` gate unlock upon defeat (`500` pts).

---

## Controls

| Action | Keys |
| :--- | :--- |
| Move | `A` / `D` or `ArrowLeft` / `ArrowRight` |
| Jump / Double Jump / Wall Jump | `Space`, `W`, `Z`, or `ArrowUp` (press into wall + Jump for Wall Jump) |
| Air / Ground Dash-Strike | `Shift`, `X`, or `K` |
| Drop through one-way platforms | `S` or `ArrowDown` |
| Request AI / Fallback Hint | `H` |
| Toggle Audio Mute (SFX + BGM) | `M` |
| Pause / Resume | `Esc` or `P` (`A` in Pause toggles Assist Triple Jump; `Q` quits to select) |
| Restart current level | `R` (press `R` twice on Title to erase saved progress) |
| Live Physics Tuning Panel | `~` (backtick) |
| **Judge Shortcut (Unlock All Levels)** | **`U`** on Level Select |
| **AI Forge (Generate Bonus Stage)** | **`G`** on Level Select |

---

## Visuals, Audio & Asset Credits

- **100% Original Procedural Assets**: All sprites, tiles, backgrounds, boss frames, and UI icons are generated at runtime via HTML5 Canvas in `src/core/textures.ts` and `src/core/background.ts` (including a translucent `DECODIFY` stage watermark and 5 themes: `meadow`, `dusk`, `cave`, `aurora`, `cyber`). No third-party sprite packs or external media downloads are used.
- **100% Offline Procedural Web Audio (`src/systems/SoundManager.ts`)**: Retro chiptune-style synth SFX for jumps, double-jumps, dashes, coins, data shards, checkpoints, keycards, gates, switches, escalating combo stomps, boss hits, level completion, plus a subtle ambient cyber-synth background loop (`M` mutes both).
- **Visual Polish & Juice (`src/scenes/GameScene.ts`, `src/scenes/HudScene.ts`)**: Floating score & combo popups (`+10`, `+50 SHARD`, `2× +300`), escalating mid-air stomp/dash-strike combo multiplier (`COMBO` HUD badge), smooth camera look-ahead, theme-tinted ambient floating particles, stage intro banner, running dust & hero squash-and-stretch, hitstop freeze-frames, HUD stat pop animations, and damage/shield vignette flashes.
- **Rank Medals (`S / A / B`) & Assist Mode (`PauseScene`)**: Stage clears award `S` / `A` / `B` medals based on speed and deaths, tracked on Level Select alongside campaign clear count (`Cleared X/6`). Pause menu includes a controls cheat-sheet and an accessibility **Assist Mode (Triple Jump)** toggle (`A`).
- **Open-Source Stack**: Built on [Forkship Decodify Starter](https://github.com/Forkship/Decodify_Starter) with **Phaser 3**, **TypeScript**, **Vite**, and **Vitest**.

---

## AI Features & Offline Fallback Behavior (`+15% Bonus Track`)

All AI features use `src/ai/client.ts` (`ask`, `askJson`, `askLines` over `/llm/v1` or `VITE_AI_BASE_URL`) and **never block gameplay or require an internet connection/API key**:

1. **Dynamic NPC Dialogue (`fetchDynamicNpcLines`)**: On level load, NPCs asynchronously request 3 stage-aware lines reflecting the current level, theme, coins, and deaths (cached per stage/death bucket), applying them via `Npc.setLines()`. **Offline fallback**: Hand-authored dialogue in each level JSON remains active.
2. **Adaptive Tactical Hints (`fetchAdaptiveHint`, `H` key or auto after 2 deaths)**: Requests a concise tip tailored to the stage's entities, death count, elapsed time, and **last death cause** (`spikes`, `laser`, `fall`, `enemy`), with caching to avoid spamming the gateway. **Offline fallback**: Serves cause-aware & curated per-stage tactical hints immediately.
3. **AI Level Forge (`generateBonusLevel`, `G` on Level Select)**: Prompts the LLM for a valid `LevelDef` JSON (validated with `validateLevel()`), or falls back to a lightweight AI Stage Brief compiled deterministically. **Offline fallback**: `buildProceduralFallbackLevel()` deterministically builds a validated, completable bonus stage (`Forge Matrix (Offline)`) verified across 100 seeds in unit tests.

No API keys are hardcoded in `src/` and `.env.local` is never committed.

---

## Verification

Run the full pre-submission gate:

```bash
npm run check
```

This verifies `Decodify` naming preservation, scans `src/` for hardcoded secrets, validates all 8 level JSON files (`npm run validate`), runs strict TypeScript typechecking (`npm run typecheck`), runs all **7 Vitest unit test suites (33 tests)** covering level validation, world/gate/laser integrity, phasing block timing, checkpoint anti-farming, save persistence, and AI offline fallbacks (`npm run test`), and builds the production bundle (`npm run build`).
