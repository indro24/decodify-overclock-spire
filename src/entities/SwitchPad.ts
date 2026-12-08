import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/** Floor switch that toggles all `LaserBarrier` entities on the same channel. */
export class SwitchPad extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly channel: string;
  private toggled = false;
  private nextTriggerAt = 0;

  constructor(scene: GameScene, x: number, y: number, channel = 'red') {
    super(scene, x, y + 8, TEX.switchPad, 0);
    this.channel = channel;
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    this.body.setSize(26, 12);
    this.body.setOffset(3, 4);
    scene.groups.switches.add(this);
  }

  trigger(time: number): boolean {
    if (time < this.nextTriggerAt) return false;
    this.nextTriggerAt = time + 900;
    this.toggled = !this.toggled;
    this.setFrame(this.toggled ? 1 : 0);
    return true;
  }
}
