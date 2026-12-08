import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { Player } from '@/entities/Player';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { sfx } from '@/systems/SoundManager';
import type { GameScene } from '@/scenes/GameScene';

export interface PlayerSpec {
  texture: string;
  body: { width: number; height: number; offsetX: number; offsetY: number };
  anims: {
    idle: number[];
    run: number[];
    jump: number[];
    fall: number[];
    hurt: number[];
  };
  runFrameRate: number;
}

export const PLAYER_SPEC: PlayerSpec = {
  texture: 'hero',
  body: { width: 16, height: 24, offsetX: 8, offsetY: 5 },
  anims: {
    idle: [0],
    run: [1, 2, 3, 4],
    jump: [5],
    fall: [6],
    hurt: [7],
  },
  runFrameRate: 12,
};

const DASH_SPEED = 560;
const DASH_DURATION_MS = 145;
const DASH_COOLDOWN_MS = 650;
const WALL_SLIDE_MAX_Y = 140;

/**
 * Upgraded Decodify hero:
 *  - Double Jump (Triple Jump in Assist Mode) + Squash & Stretch
 *  - Wall Slide & Wall Jump
 *  - Directional Air/Ground Dash-Strike (Shift / X / K) with afterimage trail
 *  - One-way platform drop-through (S / ArrowDown)
 *  - Cyber Shield barrier (absorbs 1 hit)
 */
export class DecodedHero extends Player {
  private airJumpsLeft = 1;
  private dashTimeLeft = 0;
  private dashCooldownLeft = 0;
  private dashDir = 1;
  private ghostAccum = 0;
  private wallSparkAccum = 0;
  private sprintDustAccum = 0;
  private wasOnGround = false;
  private lastHudReady = true;
  private lastHudAir = 1;
  private shieldActive = false;
  private shieldRing?: Phaser.GameObjects.Arc;

  constructor(scene: GameScene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec);
    this.once('destroy', () => {
      this.shieldRing?.destroy();
      this.shieldRing = undefined;
    });
  }

  get isDashing(): boolean {
    return this.dashTimeLeft > 0;
  }

  get hasShield(): boolean {
    return this.shieldActive;
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const onGround = this.body.blocked.down;

    if (onGround) {
      if (!this.wasOnGround && this.body.velocity.y >= 0) {
        this.emitDust(0xdbe7ff, 4);
        this.squash(1.2, 0.82);
      }
      this.airJumpsLeft = gameState.assistMode ? 2 : 1;
    } else if (this.wasOnGround && this.body.velocity.y < 0) {
      this.squash(0.84, 1.18);
    }
    this.wasOnGround = onGround;

    if (this.dashCooldownLeft > 0) {
      this.dashCooldownLeft = Math.max(0, this.dashCooldownLeft - delta);
    }

    if (input.consumeDash() && this.dashTimeLeft <= 0 && this.dashCooldownLeft <= 0) {
      this.startDash();
    }

    if (this.dashTimeLeft > 0) {
      this.dashTimeLeft = Math.max(0, this.dashTimeLeft - delta);
      this.body.setAllowGravity(false);
      this.body.setMaxVelocity(DASH_SPEED, TUNING.maxFall);
      this.body.setVelocity(this.dashDir * DASH_SPEED, 0);
      this.setTint(0x7ef2d0);

      this.ghostAccum += delta;
      if (this.ghostAccum >= 32) {
        this.ghostAccum = 0;
        this.spawnAfterimage();
      }

      if (this.dashTimeLeft === 0) {
        this.body.setAllowGravity(true);
        this.clearTint();
        this.body.setVelocityX(this.dashDir * TUNING.maxRun);
      }
      this.updateShieldRing(time);
      this.emitDashState();
      return;
    }

    super.update(time, delta);

    // Wall Slide: pressing into a wall while falling slows descent and sparks.
    const pushingLeft = this.body.blocked.left && input.left;
    const pushingRight = this.body.blocked.right && input.right;
    if (!onGround && this.body.velocity.y > WALL_SLIDE_MAX_Y && (pushingLeft || pushingRight)) {
      this.body.setVelocityY(WALL_SLIDE_MAX_Y);
      this.wallSparkAccum += delta;
      if (this.wallSparkAccum >= 95) {
        this.wallSparkAccum = 0;
        this.emitDust(0x38bdf8, 2);
      }
    } else if (onGround && Math.abs(this.body.velocity.x) > 195) {
      this.sprintDustAccum += delta;
      if (this.sprintDustAccum >= 170) {
        this.sprintDustAccum = 0;
        this.emitDust(0xcbd5e1, 1);
      }
    }

    this.updateShieldRing(time);
    this.emitDashState();
  }

  protected override tryAirJump(): boolean {
    const onWall = !this.body.blocked.down && (this.body.blocked.left || this.body.blocked.right);
    if (onWall) {
      const kickDir = this.body.blocked.left ? 1 : -1;
      this.body.setVelocity(kickDir * 290, -TUNING.jumpVelocity * 0.94);
      this.setFlipX(kickDir < 0);
      sfx.jump();
      this.squash(0.84, 1.18);
      this.emitDust(0x38bdf8, 6);
      return true;
    }

    if (this.airJumpsLeft <= 0) return false;
    this.airJumpsLeft -= 1;
    this.body.setVelocityY(-TUNING.jumpVelocity * 0.92);
    sfx.doubleJump();
    this.squash(0.86, 1.16);
    this.emitDust(0x00e5ff, 7);
    this.emitDashState();
    return true;
  }

  override bounce(strength = TUNING.stompBounce): void {
    super.bounce(strength);
    this.squash(0.84, 1.18);
    this.refillMobility();
  }

  override springBounce(): void {
    super.springBounce();
    this.airJumpsLeft = gameState.assistMode ? 2 : 1;
    this.squash(0.78, 1.24);
    this.emitDashState();
  }

  refillMobility(): void {
    this.airJumpsLeft = gameState.assistMode ? 2 : 1;
    this.dashCooldownLeft = 0;
    this.emitDashState();
  }

  applyBoost(vx: number, vy: number): void {
    this.dashTimeLeft = 0;
    this.body.setAllowGravity(true);
    this.clearTint();
    this.body.setMaxVelocity(Math.max(Math.abs(vx), TUNING.maxRun * 2.2), TUNING.maxFall);
    this.body.setVelocity(vx, vy);
    if (Math.abs(vx) > 20) this.setFlipX(vx < 0);
    sfx.dash();
    this.squash(0.8, 1.22);
    this.emitDust(0xa855f7, 10);
    this.refillMobility();
  }

  grantShield(): void {
    this.shieldActive = true;
    if (!this.shieldRing) {
      this.shieldRing = this.scene.add
        .circle(this.x, this.y, 20, 0x38bdf8, 0.14)
        .setStrokeStyle(2, 0x7dd3fc, 0.9)
        .setDepth(DEPTH.player + 1);
    }
    bus.emit('shield:changed', { active: true });
  }

  tryAbsorbWithShield(fromX: number, time: number): boolean {
    if (!this.shieldActive) return false;
    this.shieldActive = false;
    this.shieldRing?.destroy();
    this.shieldRing = undefined;
    bus.emit('shield:changed', { active: false });
    sfx.unlockGate();
    this.emitDust(0x38bdf8, 14);
    super.hurt(fromX, time);
    return true;
  }

  dashBounce(awayFromX: number, time?: number): void {
    this.dashTimeLeft = 0;
    this.body.setAllowGravity(true);
    this.clearTint();
    const away = this.x < awayFromX ? -1 : 1;
    this.body.setVelocity(away * 260, -360);
    if (time !== undefined) this.grantBriefInvuln(time, 350);
    this.refillMobility();
  }

  override hurt(fromX: number, time: number): boolean {
    if (this.dashTimeLeft > 0) {
      this.dashTimeLeft = 0;
      this.body.setAllowGravity(true);
      this.clearTint();
    }
    return super.hurt(fromX, time);
  }

  private updateShieldRing(time: number): void {
    if (!this.shieldRing) return;
    this.shieldRing.setPosition(this.x, this.y);
    const pulse = 1 + Math.sin(time / 140) * 0.08;
    this.shieldRing.setScale(pulse);
  }

  private squash(scaleX: number, scaleY: number): void {
    this.scene.tweens.killTweensOf(this);
    this.setScale(scaleX, scaleY);
    this.scene.tweens.add({
      targets: this,
      scaleX: 1,
      scaleY: 1,
      duration: 130,
      ease: 'Quad.easeOut',
    });
  }

  private startDash(): void {
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    this.dashDir = moveDir !== 0 ? moveDir : this.direction;
    this.setFlipX(this.dashDir < 0);
    this.dashTimeLeft = DASH_DURATION_MS;
    this.dashCooldownLeft = DASH_COOLDOWN_MS;
    this.ghostAccum = 32;
    sfx.dash();
    this.emitDust(0x7ef2d0, 8);
  }

  private spawnAfterimage(): void {
    const ghost = this.scene.add
      .image(this.x, this.y, this.texture.key, this.frame.name)
      .setFlipX(this.flipX)
      .setTint(0x00e5ff)
      .setAlpha(0.5)
      .setDepth(DEPTH.player - 1);

    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      scale: 0.9,
      duration: 180,
      onComplete: () => ghost.destroy(),
    });
  }

  private emitDust(tint: number, count: number): void {
    const emitter = this.scene.add.particles(this.x, this.body.bottom - 2, TEX.particle, {
      speed: { min: 30, max: 110 },
      angle: { min: 195, max: 345 },
      lifespan: 260,
      scale: { start: 0.75, end: 0 },
      alpha: { start: 0.85, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(count);
    this.scene.time.delayedCall(350, () => emitter.destroy());
  }

  private emitDashState(): void {
    const ready = this.dashCooldownLeft <= 0;
    const cooldownPct = ready ? 1 : 1 - this.dashCooldownLeft / DASH_COOLDOWN_MS;
    if (ready !== this.lastHudReady || this.airJumpsLeft !== this.lastHudAir || !ready) {
      this.lastHudReady = ready;
      this.lastHudAir = this.airJumpsLeft;
      bus.emit('dash:changed', { ready, cooldownPct, airJumps: this.airJumpsLeft });
    }
  }
}

export function createPlayer(scene: GameScene, x: number, y: number): Player {
  return new DecodedHero(scene, x, y, PLAYER_SPEC);
}
