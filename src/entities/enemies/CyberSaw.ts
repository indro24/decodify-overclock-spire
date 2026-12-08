import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface SawOptions {
  dx?: number;
  dy?: number;
  speed?: number;
}

/**
 * Spinning neon sawblade hazard patrolling along (dx, dy). Cannot be stomped.
 */
export class CyberSaw extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  private startX: number;
  private startY: number;
  private endX: number;
  private endY: number;
  private forward = true;
  private speed: number;

  constructor(scene: GameScene, x: number, y: number, options: SawOptions = {}) {
    super(scene, x, y, TEX.saw);
    this.startX = x;
    this.startY = y;
    this.endX = x + (options.dx ?? 4) * GAME.TILE_SIZE;
    this.endY = y + (options.dy ?? 0) * GAME.TILE_SIZE;
    this.speed = options.speed ?? 110;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.hazards);
    scene.groups.saws.add(this);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(22, 22);
    this.body.setOffset(5, 5);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    this.angle = (this.angle + delta * 0.48) % 360;

    const targetX = this.forward ? this.endX : this.startX;
    const targetY = this.forward ? this.endY : this.startY;
    const vx = targetX - this.x;
    const vy = targetY - this.y;
    const dist = Math.hypot(vx, vy);

    if (dist < 4) {
      this.forward = !this.forward;
      this.body.setVelocity(0, 0);
      return;
    }

    this.body.setVelocity((vx / dist) * this.speed, (vy / dist) * this.speed);
    void time;
  }
}
