import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface BoostRingOptions {
  vx?: number;
  vy?: number;
}

/**
 * Directional Cyber Boost Ring. Launching through it propels the hero
 * along (vx, vy) and refills air-dash and double-jump.
 */
export class BoostRing extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly vx: number;
  readonly vy: number;
  private nextTriggerAt = 0;

  constructor(scene: GameScene, x: number, y: number, options: BoostRingOptions = {}) {
    super(scene, x, y, TEX.boostRing);
    this.vx = options.vx ?? 420;
    this.vy = options.vy ?? -560;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    this.body.setSize(28, 28);
    this.body.setOffset(4, 4);
    this.setAngle((Math.atan2(this.vy, this.vx) * 180) / Math.PI + 45);
    scene.groups.boosts.add(this);

    scene.tweens.add({
      targets: this,
      scale: 1.12,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  trigger(time: number): boolean {
    if (time < this.nextTriggerAt) return false;
    this.nextTriggerAt = time + 450;
    this.scene.tweens.add({
      targets: this,
      scale: 1.45,
      duration: 120,
      yoyo: true,
    });
    return true;
  }
}
