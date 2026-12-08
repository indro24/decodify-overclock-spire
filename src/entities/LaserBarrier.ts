import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Toggleable laser beam hazard. Paired with `SwitchPad` by `channel`.
 */
export class LaserBarrier extends Phaser.GameObjects.TileSprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly channel: string;
  laserActive: boolean;

  constructor(scene: GameScene, x: number, y: number, channel = 'red', heightTiles = 2, active = true) {
    const heightPx = Math.max(1, heightTiles) * GAME.TILE_SIZE;
    super(scene, x, y + (heightPx - GAME.TILE_SIZE) / 2, 16, heightPx, TEX.laser);
    this.channel = channel;
    this.laserActive = active;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.hazards);
    this.body.setSize(10, heightPx);
    this.body.setOffset(3, 0);
    scene.groups.lasers.add(this);

    this.applyState();

    scene.tweens.add({
      targets: this,
      scaleX: 1.25,
      duration: 280,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  toggle(): void {
    this.laserActive = !this.laserActive;
    this.applyState();
  }

  private applyState(): void {
    this.body.enable = this.laserActive;
    this.setAlpha(this.laserActive ? 0.95 : 0.14);
  }
}
