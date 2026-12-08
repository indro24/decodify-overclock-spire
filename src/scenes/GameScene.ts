import Phaser from 'phaser';
import { fetchAdaptiveHint, fetchDynamicNpcLines } from '@/ai/features';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { createPlayer, DecodedHero } from '@/content/player';
import type { BoostRing } from '@/entities/BoostRing';
import type { Checkpoint } from '@/entities/Checkpoint';
import type { Coin } from '@/entities/Coin';
import type { DashCrystal } from '@/entities/DashCrystal';
import type { Enemy } from '@/entities/Enemy';
import type { KeyCard } from '@/entities/KeyCard';
import type { LaserBarrier } from '@/entities/LaserBarrier';
import type { LockedGate } from '@/entities/LockedGate';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { ShieldOrb } from '@/entities/ShieldOrb';
import type { Spring } from '@/entities/Spring';
import type { SwitchPad } from '@/entities/SwitchPad';
import { BossCore } from '@/entities/enemies/BossCore';
import type { CyberSaw } from '@/entities/enemies/CyberSaw';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState, type DeathCause } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { computeRank, save } from '@/systems/SaveManager';
import { sfx } from '@/systems/SoundManager';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
  crystals: Phaser.Physics.Arcade.StaticGroup;
  keycards: Phaser.Physics.Arcade.StaticGroup;
  gates: Phaser.Physics.Arcade.StaticGroup;
  switches: Phaser.Physics.Arcade.StaticGroup;
  lasers: Phaser.Physics.Arcade.StaticGroup;
  phaseBlocks: Phaser.Physics.Arcade.StaticGroup;
  shields: Phaser.Physics.Arcade.StaticGroup;
  boosts: Phaser.Physics.Arcade.StaticGroup;
  saws: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  private airCombo = 0;
  private runToken = 0;
  private tuning?: TuningPanel;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.airCombo = 0;
    this.runToken += 1;
    this.platformPrev.clear();
    gameState.startLevel(def.id);
    input.clearTransient();

    this.physics.world.resume();
    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE, {
      title: 'DECODIFY',
      subtitle: `${def.id} · ${def.name.toUpperCase()}  ·  SHIFT/X DASH  ·  H AI HINT  ·  M MUTE`,
    });

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      checkpoints: this.physics.add.staticGroup(),
      crystals: this.physics.add.staticGroup(),
      keycards: this.physics.add.staticGroup(),
      gates: this.physics.add.staticGroup(),
      switches: this.physics.add.staticGroup(),
      lasers: this.physics.add.staticGroup(),
      phaseBlocks: this.physics.add.staticGroup(),
      shields: this.physics.add.staticGroup(),
      boosts: this.physics.add.staticGroup(),
      saws: this.physics.add.group({ allowGravity: false }),
    };

    bus.emit('boss:changed', null);
    bus.emit('shield:changed', { active: false });
    bus.emit('combo:changed', { count: 0 });

    this.level = new LevelManager(this, def);
    this.level.build();

    // Auto-open any gate whose keycard was committed at a checkpoint.
    for (const key of gameState.keycards) {
      this.unlockGates(key);
    }

    const defaultSpawn = this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    const spawn = gameState.checkpoint ?? defaultSpawn;
    this.player = createPlayer(this, spawn.x, spawn.y);

    this.setupCamera();
    this.setupCollisions();
    this.createAmbientMotes(theme.accent);
    this.showStageBanner(def);

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    const boss = this.groups.enemies
      .getChildren()
      .find((e): e is BossCore => e instanceof BossCore);
    const hudScene = this.scene.get(SCENES.HUD);
    hudScene.events.once('create', () => {
      if (boss?.active) {
        bus.emit('boss:changed', { name: boss.bossName, hp: boss.hp, maxHp: boss.maxHp });
      }
      bus.emit('keycard:changed', { keys: [...gameState.keycards] });
    });

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.bindKeys();
    sfx.startBgm();
    this.time.delayedCall(150, () => {
      if (this.scene.isActive()) this.wireAiFeatures();
    });

    this.events.once('shutdown', () => {
      this.runToken += 1;
      sfx.stopBgm();
      if (this.physics?.world?.isPaused) this.physics.world.resume();
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
      bus.emit('boss:changed', null);
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    gameState.levelElapsedMs += delta;
    bus.emit('timer:changed', { elapsedMs: gameState.levelElapsedMs });

    this.player.update(time, delta);
    this.carryRiders();

    if (this.player.body.blocked.down && this.airCombo > 0) {
      this.airCombo = 0;
      bus.emit('combo:changed', { count: 0 });
    }

    const cam = this.cameras.main;
    const targetOffsetX = -this.player.direction * 38;
    cam.followOffset.x += (targetOffsetX - cam.followOffset.x) * Math.min(1, delta / 220);

    if (this.player.y > this.level.heightPx + 120) this.killPlayer('fall');
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(
      this.player,
      this.level.oneways,
      undefined,
      () => !input.down,
    );
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.groups.gates);
    this.physics.add.collider(this.player, this.groups.phaseBlocks);

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.gates);
    this.physics.add.collider(this.groups.enemies, this.groups.phaseBlocks);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, (_p, object) => {
      const spike = object as Phaser.Physics.Arcade.Image;
      this.handleHazardContact(spike.x, 'spikes');
    });

    this.physics.add.overlap(this.player, this.groups.lasers, (_p, object) => {
      const laser = object as LaserBarrier;
      if (laser.laserActive) this.handleHazardContact(laser.x, 'laser');
    });

    this.physics.add.overlap(this.player, this.groups.saws, (_p, object) => {
      const saw = object as CyberSaw;
      this.handleHazardContact(saw.x, 'enemy');
    });

    this.physics.add.overlap(this.player, this.groups.shields, (_p, object) => {
      this.handleShieldOrb(object as ShieldOrb);
    });

    this.physics.add.overlap(this.player, this.groups.boosts, (_p, object) => {
      this.handleBoostRing(object as BoostRing);
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      this.handleCheckpoint(object as Checkpoint);
    });

    this.physics.add.overlap(this.player, this.groups.crystals, (_p, object) => {
      this.handleCrystal(object as DashCrystal);
    });

    this.physics.add.overlap(this.player, this.groups.keycards, (_p, object) => {
      this.handleKeycard(object as KeyCard);
    });

    this.physics.add.overlap(this.player, this.groups.switches, (_p, object) => {
      this.handleSwitch(object as SwitchPad);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished && !this.dying && gameState.lives > 0) {
        this.scene.restart({ levelId: this.levelDef.id });
      }
    });
    this.input.keyboard?.on('keydown-M', () => {
      const muted = sfx.toggleMute();
      if (!muted) sfx.startBgm();
      bus.emit('toast', { text: muted ? 'Audio muted (M to unmute)' : 'Audio unmuted' });
    });
    this.input.keyboard?.on('keydown-H', () => {
      void this.triggerAdaptiveHint();
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      const open = this.tuning.toggle();
      if (open) this.scene.bringToTop(SCENES.GAME);
      else this.scene.bringToTop(SCENES.HUD);
    });
  }

  private wireAiFeatures(): void {
    const token = this.runToken;
    const npc = this.groups.npcs.getChildren()[0] as Npc | undefined;
    if (npc) {
      void fetchDynamicNpcLines(npc.npcName, this.levelDef, {
        deaths: gameState.levelDeaths,
        coins: gameState.coins,
      }).then((lines) => {
        if (token !== this.runToken || !npc.active || !this.scene.isActive()) return;
        if (lines) npc.setLines(lines);
      });
    } else {
      bus.emit('ai:status', { status: 'ready', detail: 'AI Hint [H]' });
    }

    if (gameState.levelDeaths >= 2) {
      this.time.delayedCall(900, () => {
        if (token === this.runToken && this.scene.isActive() && !this.finished && !this.dying) {
          void this.triggerAdaptiveHint();
        }
      });
    }
  }

  private async triggerAdaptiveHint(): Promise<void> {
    const token = this.runToken;
    const result = await fetchAdaptiveHint(
      this.levelDef,
      gameState.levelDeaths,
      gameState.lastDeathCause,
      Math.round(gameState.levelElapsedMs / 1000),
    );
    if (token === this.runToken && this.scene.isActive() && !this.finished) {
      bus.emit('toast', { text: result.text });
    }
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    const pickupId = coin.getData('pickupId') as string | undefined;
    if (pickupId) gameState.markPickupCollected(pickupId);

    if (coin.isShard) {
      gameState.addShard(coin.points);
      sfx.shard();
      this.burst(coin.x, coin.y, 0x00e5ff, 10);
      this.popText(coin.x, coin.y - 10, `+${coin.points} SHARD`, '#67e8f9');
      bus.emit('toast', { text: `Data Shard decoded! +${coin.points} pts` });
    } else {
      gameState.addCoin(coin.points);
      sfx.coin();
      this.burst(coin.x, coin.y, 0xffd166, 6);
      this.popText(coin.x, coin.y - 8, `+${coin.points}`, '#ffe9a8');
    }
  }

  private handleCheckpoint(cp: Checkpoint): void {
    if (!cp.activate()) return;
    if (gameState.setCheckpoint(cp.x, cp.y)) {
      sfx.checkpoint();
      this.burst(cp.x, cp.y - 12, 0x00e5ff, 12);
      this.popText(cp.x, cp.y - 28, 'CHECKPOINT!', '#7ef2d0');
      bus.emit('toast', { text: 'Checkpoint saved!' });
    }
  }

  private handleCrystal(crystal: DashCrystal): void {
    if (!crystal.consume()) return;
    if (this.player instanceof DecodedHero) {
      this.player.refillMobility();
    }
    sfx.crystal();
    this.burst(crystal.x, crystal.y, 0x22c55e, 10);
    this.popText(crystal.x, crystal.y - 10, 'REFILL!', '#86efac');
  }

  private handleShieldOrb(orb: ShieldOrb): void {
    if (!orb.collect()) return;
    const pickupId = orb.getData('pickupId') as string | undefined;
    if (pickupId) gameState.markPickupCollected(pickupId);
    if (this.player instanceof DecodedHero) {
      this.player.grantShield();
    }
    sfx.checkpoint();
    this.burst(orb.x, orb.y, 0x38bdf8, 12);
    this.popText(orb.x, orb.y - 12, 'SHIELD ON!', '#7dd3fc');
    bus.emit('toast', { text: 'Cyber Shield active! Absorbs 1 hit.' });
  }

  private handleBoostRing(ring: BoostRing): void {
    if (!ring.trigger(this.time.now)) return;
    if (this.player instanceof DecodedHero) {
      this.player.applyBoost(ring.vx, ring.vy);
    }
    this.burst(ring.x, ring.y, 0xa855f7, 12);
    this.popText(ring.x, ring.y - 12, 'BOOST!', '#e879f9');
  }

  private handleHazardContact(fromX: number, cause: DeathCause): void {
    if (this.dying || this.finished) return;
    if (this.player.isInvulnerable(this.time.now)) return;
    if (this.player instanceof DecodedHero && this.player.tryAbsorbWithShield(fromX, this.time.now)) {
      this.cameras.main.shake(90, 0.005);
      this.cameras.main.flash(110, 56, 189, 248);
      this.popText(this.player.x, this.player.y - 18, 'SHIELD SAVED!', '#7dd3fc');
      bus.emit('toast', { text: 'Shield absorbed the hit!' });
      return;
    }
    this.killPlayer(cause);
  }

  private handleKeycard(card: KeyCard): void {
    if (!card.collect()) return;
    const pickupId = card.getData('pickupId') as string | undefined;
    gameState.collectKeycard(card.channel, pickupId);
    sfx.keycard();
    this.burst(card.x, card.y, 0xf59e0b, 12);
    const unlockedCount = this.unlockGates(card.channel);
    bus.emit('toast', {
      text:
        unlockedCount > 0
          ? `Keycard [${card.channel.toUpperCase()}] collected — gate unlocked!`
          : `Keycard [${card.channel.toUpperCase()}] collected!`,
    });
  }

  private handleSwitch(pad: SwitchPad): void {
    if (!pad.trigger(this.time.now)) return;
    sfx.switchToggle();
    this.burst(pad.x, pad.y - 6, 0x22c55e, 8);
    let toggled = 0;
    for (const child of this.groups.lasers.getChildren()) {
      const laser = child as LaserBarrier;
      if (laser.channel === pad.channel) {
        laser.toggle();
        toggled += 1;
      }
    }
    if (toggled > 0) {
      bus.emit('toast', { text: `Firewall switch [${pad.channel.toUpperCase()}] toggled` });
    }
  }

  unlockGates(channel: string): number {
    let count = 0;
    for (const child of [...this.groups.gates.getChildren()]) {
      const gate = child as LockedGate;
      if (gate.channel === channel && gate.unlock()) {
        this.burst(gate.x, gate.y, 0xf59e0b, 14);
        count += 1;
      }
    }
    if (count > 0) sfx.unlockGate();
    return count;
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;
    const hero = player instanceof DecodedHero ? player : null;
    const dashingStrike = Boolean(hero?.isDashing);
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 20;

    if (dashingStrike || stomping) {
      const outcome = enemy.takeStomp();
      if (outcome === 'ignored') {
        if (dashingStrike && hero) hero.dashBounce(enemy.x, this.time.now);
        else {
          player.bounce();
          player.grantBriefInvuln(this.time.now, 250);
        }
        return;
      }

      if (dashingStrike && hero) {
        if (outcome === 'killed') hero.refillMobility();
        else hero.dashBounce(enemy.x, this.time.now);
      } else {
        player.bounce();
        if (outcome === 'damaged') player.grantBriefInvuln(this.time.now, 350);
      }

      this.airCombo += 1;
      bus.emit('combo:changed', { count: this.airCombo });
      const comboMult = Math.min(4, this.airCombo);

      if (outcome === 'killed') {
        sfx.stomp(this.airCombo);
        const dashBonus = dashingStrike ? 50 : 0;
        const total = (enemy.points + dashBonus) * comboMult;
        gameState.addScore(total);
        this.burst(enemy.x, enemy.y, dashingStrike ? 0x00e5ff : 0x9a6cff, 12);
        const tag =
          this.airCombo >= 2
            ? `${this.airCombo}× +${total}`
            : dashingStrike
              ? `DASH +${total}`
              : `+${total}`;
        this.popText(enemy.x, enemy.y - 14, tag, dashingStrike ? '#7ef2d0' : '#ffd166');
      } else {
        gameState.addScore(100);
        this.burst(enemy.x, enemy.y, 0xff4d6d, 12);
        this.popText(enemy.x, enemy.y - 24, 'CORE HIT +100', '#fda4af');
      }
      this.hitstop(42);
      this.cameras.main.shake(75, 0.004);
      return;
    }

    if (hero?.tryAbsorbWithShield(enemy.x, this.time.now)) {
      this.cameras.main.shake(90, 0.005);
      this.cameras.main.flash(110, 56, 189, 248);
      this.popText(this.player.x, this.player.y - 18, 'SHIELD SAVED!', '#7dd3fc');
      bus.emit('toast', { text: 'Shield absorbed the hit!' });
      return;
    }

    if (!player.hurt(enemy.x, this.time.now)) return;
    this.cameras.main.flash(110, 255, 70, 90);
    this.burst(player.x, player.y, 0xff6b6b, 5);
    if (!gameState.loseLife('enemy')) this.gameOver();
  }

  private hitstop(ms: number): void {
    if (this.physics.world.isPaused) return;
    this.physics.world.pause();
    this.time.delayedCall(ms, () => {
      if (this.scene.isActive() && !this.finished) {
        this.physics.world.resume();
      }
    });
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(cause: DeathCause = 'unknown'): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.player.kill();
    sfx.die();
    const alive = gameState.loseLife(cause);
    this.cameras.main.shake(140, 0.009);

    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    this.dying = true;
    this.player.kill();
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;
    sfx.win();

    const rank = computeRank(gameState.levelDeaths, gameState.levelElapsedMs);

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
      timeMs: Math.round(gameState.levelElapsedMs),
      rank,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => this.finishRun('complete', rank));
  }

  private finishRun(outcome: RunResult['outcome'], rank?: 'S' | 'A' | 'B'): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      elapsedMs: Math.round(gameState.levelElapsedMs),
      shards: gameState.shards,
      ...(rank ? { rank } : {}),
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  canPause(): boolean {
    return !this.finished && !this.dying && gameState.lives > 0;
  }

  private pauseGame(): void {
    if (!this.canPause()) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }

  private popText(x: number, y: number, label: string, color: string): void {
    const txt = this.add
      .text(x, y, label, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color,
        stroke: '#090d16',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects + 2);

    this.tweens.add({
      targets: txt,
      y: y - 28,
      alpha: 0,
      duration: 650,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private createAmbientMotes(tint: number): void {
    const emitter = this.add.particles(0, 0, TEX.particle, {
      x: { min: 0, max: GAME.WIDTH },
      y: { min: 60, max: GAME.HEIGHT },
      speedX: { min: -14, max: 14 },
      speedY: { min: -18, max: -4 },
      lifespan: 5200,
      frequency: 260,
      scale: { start: 0.45, end: 0 },
      alpha: { start: 0.35, end: 0 },
      tint,
    });
    emitter.setScrollFactor(0);
    emitter.setDepth(DEPTH.clouds + 1);
  }

  private showStageBanner(def: LevelDef): void {
    const banner = this.add
      .text(GAME.WIDTH / 2, 138, `STAGE ${def.id}  ·  ${def.name.toUpperCase()}`, {
        fontFamily: GAME.FONT,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0b1220',
        strokeThickness: 6,
        backgroundColor: '#0b1220aa',
        padding: { x: 18, y: 8 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay)
      .setAlpha(0);

    this.tweens.add({
      targets: banner,
      alpha: 1,
      y: 126,
      duration: 240,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.time.delayedCall(1250, () => {
          if (!banner.active) return;
          this.tweens.add({
            targets: banner,
            alpha: 0,
            y: 112,
            duration: 340,
            onComplete: () => banner.destroy(),
          });
        });
      },
    });
  }
}
