import { GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

export interface DroneOptions {
  dx?: number;
  dy?: number;
  speed?: number;
}

/**
 * Hovering cyber-drone enemy. Patrols along dx/dy without gravity and bobs
 * subtly so aerial paths feel alive.
 */
export class CyberDrone extends Enemy {
  private startX: number;
  private startY: number;
  private endX: number;
  private endY: number;
  private forward = true;
  private elapsed = 0;

  constructor(scene: GameScene, x: number, y: number, options: DroneOptions = {}) {
    super(scene, x, y, TEX.drone, 0);
    this.startX = x;
    this.startY = y;
    const dxPx = (options.dx ?? 4) * GAME.TILE_SIZE;
    const dyPx = (options.dy ?? 0) * GAME.TILE_SIZE;
    this.endX = x + dxPx;
    this.endY = y + dyPx;
    this.speed = options.speed ?? 85;
    this.points = 150;

    scene.groups.enemies.add(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(22, 18);
    this.body.setOffset(5, 8);
    this.play('drone-hover');
  }

  protected tick(_time: number, delta: number): void {
    this.elapsed += delta;
    const targetX = this.forward ? this.endX : this.startX;
    const targetY = this.forward ? this.endY : this.startY;

    const vx = targetX - this.x;
    const vy = targetY - this.y;
    const dist = Math.hypot(vx, vy);

    if (dist < 4) {
      this.forward = !this.forward;
      this.setVelocity(0, 0);
      return;
    }

    const stepX = (vx / dist) * this.speed;
    const stepY = (vy / dist) * this.speed + Math.sin(this.elapsed / 180) * 14;
    this.setVelocity(stepX, stepY);
    if (Math.abs(stepX) > 2) this.setFlipX(stepX > 0);
  }
}
