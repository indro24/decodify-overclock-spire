import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Cyber Shield power-up. Grants a glowing barrier that absorbs 1 hazard/enemy hit.
 */
export class ShieldOrb extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private collected = false;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.shieldOrb);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    this.body.setSize(22, 22);
    this.body.setOffset(3, 3);
    scene.groups.shields.add(this);

    scene.tweens.add({
      targets: this,
      y: y - 5,
      duration: 850,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.body.enable = false;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      scale: 1.6,
      alpha: 0,
      duration: 220,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
