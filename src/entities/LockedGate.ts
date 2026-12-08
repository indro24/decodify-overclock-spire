import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { tintForChannel } from '@/entities/KeyCard';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Solid security gate blocking a path until the matching `channel` keycard
 * is collected (or `boss` channel is unlocked by defeating the boss).
 */
export class LockedGate extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly channel: string;
  private opened = false;

  constructor(scene: GameScene, x: number, y: number, channel = 'alpha') {
    super(scene, x, y - 16, TEX.gate);
    this.channel = channel;
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.platforms);
    this.setTint(tintForChannel(channel));
    this.body.setSize(20, 64);
    this.body.setOffset(6, 0);
    scene.groups.gates.add(this);
  }

  unlock(): boolean {
    if (this.opened) return false;
    this.opened = true;
    this.body.enable = false;
    this.scene.tweens.add({
      targets: this,
      scaleY: 0,
      alpha: 0,
      duration: 260,
      ease: 'Back.easeIn',
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
