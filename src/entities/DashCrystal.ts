import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Mid-air mobility crystal. Refills air jump and dash cooldown on touch,
 * then regenerates after 2.5 seconds.
 */
export class DashCrystal extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private ready = true;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.dashCrystal);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    this.body.setSize(22, 22);
    this.body.setOffset(1, 1);
    scene.groups.crystals.add(this);

    scene.tweens.add({
      targets: this,
      y: y - 4,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  consume(): boolean {
    if (!this.ready) return false;
    this.ready = false;
    this.setAlpha(0.22);
    this.setScale(0.75);

    this.scene.time.delayedCall(2500, () => {
      if (!this.active) return;
      this.ready = true;
      this.setAlpha(1);
      this.setScale(1);
    });
    return true;
  }
}
