import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

const CHANNEL_TINT: Record<string, number> = {
  alpha: 0xf59e0b,
  beta: 0x00e5ff,
  gamma: 0xec4899,
  boss: 0xa855f7,
};

export function tintForChannel(channel: string): number {
  return CHANNEL_TINT[channel] ?? 0xf59e0b;
}

/** Security keycard paired with a `LockedGate` via `channel`. */
export class KeyCard extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly channel: string;
  private collected = false;

  constructor(scene: GameScene, x: number, y: number, channel = 'alpha') {
    super(scene, x, y, TEX.keycard);
    this.channel = channel;
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    this.setTint(tintForChannel(channel));
    this.body.setSize(20, 16);
    this.body.setOffset(2, 4);
    scene.groups.keycards.add(this);

    scene.tweens.add({
      targets: this,
      y: y - 5,
      duration: 750,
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
      y: this.y - 20,
      alpha: 0,
      scale: 1.5,
      duration: 220,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
