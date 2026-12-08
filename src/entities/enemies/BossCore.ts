import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { Enemy, type StompOutcome } from '@/entities/Enemy';
import { sfx } from '@/systems/SoundManager';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Kernel Sentinel Boss (3 HP). Patrols its arena, speeds up and leaps at lower
 * HP, and unlocks the `'boss'` gate when defeated.
 */
export class BossCore extends Enemy {
  readonly bossName = 'KERNEL SENTINEL';
  readonly maxHp = 3;
  hp = 3;

  private dir = -1;
  private invulnUntil = 0;
  private jumpTimer = 1600;
  private gateChannel: string;

  constructor(scene: GameScene, x: number, y: number, gateChannel = 'boss') {
    super(scene, x, y - 12, TEX.boss, 0);
    this.gateChannel = gateChannel;
    this.points = 500;
    this.speed = 110;

    this.body.setSize(44, 44);
    this.body.setOffset(6, 8);
    this.play('boss-pulse');
    scene.groups.enemies.add(this);

    bus.emit('boss:changed', { name: this.bossName, hp: this.hp, maxHp: this.maxHp });
  }

  protected tick(time: number, delta: number): void {
    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    const scene = this.scene as GameScene;
    if (this.body.blocked.down && scene.level) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 8);
      const footY = this.body.bottom + 6;
      if (!scene.level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    const phaseMult = 1 + (this.maxHp - this.hp) * 0.45;
    this.setVelocityX(this.dir * this.speed * phaseMult);
    this.setFlipX(this.dir > 0);

    this.jumpTimer -= delta * phaseMult;
    if (this.body.blocked.down && this.jumpTimer <= 0) {
      this.setVelocityY(-460);
      this.jumpTimer = 1500;
    }

    if (time < this.invulnUntil) {
      this.setAlpha(0.55 + 0.35 * Math.sin(time / 40));
    } else {
      this.setAlpha(1);
    }
  }

  override takeStomp(): StompOutcome {
    const now = this.scene.time.now;
    if (!this.alive || now < this.invulnUntil) return 'ignored';

    this.hp = Math.max(0, this.hp - 1);
    this.invulnUntil = now + 550;
    sfx.bossHit();
    this.scene.cameras.main.shake(140, 0.007);
    this.setTint(0xff4d6d);
    this.scene.time.delayedCall(180, () => {
      if (this.active) this.clearTint();
    });

    if (this.hp <= 0) {
      bus.emit('boss:changed', null);
      const scene = this.scene as GameScene;
      scene.unlockGates(this.gateChannel);
      bus.emit('toast', { text: `${this.bossName} DECODED! Exit unlocked!` });
      this.kill();
      return 'killed';
    }

    bus.emit('boss:changed', { name: this.bossName, hp: this.hp, maxHp: this.maxHp });
    bus.emit('toast', { text: `${this.bossName} integrity: ${this.hp}/${this.maxHp}` });
    return 'damaged';
  }
}
