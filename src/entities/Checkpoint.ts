import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Mid-level holo-beacon checkpoint. Touching it saves the respawn point
 * for the current level so retries resume here instead of level start.
 */
export class Checkpoint extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  activated = false;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y - 8, TEX.checkpoint, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    this.body.setSize(24, 42);
    this.body.setOffset(4, 6);
    scene.groups.checkpoints.add(this);
  }

  activate(): boolean {
    if (this.activated) return false;
    this.activated = true;
    this.setFrame(1);
    this.scene.tweens.add({
      targets: this,
      scaleY: 1.18,
      duration: 130,
      yoyo: true,
    });
    return true;
  }
}
