import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Cyber-arachnid enemy that telegraphs a crouch before lunging toward the player.
 */
export class GlitchHopper extends Enemy {
  private cooldownMs = 600;
  private dir = -1;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.hopper, 0);
    this.body.setSize(22, 20);
    this.body.setOffset(5, 10);
    this.points = 200;
    this.speed = 135;
    scene.groups.enemies.add(this);
  }

  protected tick(_time: number, delta: number): void {
    const scene = this.scene as GameScene;
    const onGround = this.body.blocked.down;

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    if (onGround) {
      this.setVelocityX(this.body.velocity.x * 0.8);
      this.cooldownMs -= delta;

      // Telegraph crouch right before leaping
      this.setFrame(this.cooldownMs < 260 ? 1 : 0);

      if (this.cooldownMs <= 0) {
        if (scene.player && Math.abs(scene.player.x - this.x) < 340) {
          this.dir = scene.player.x >= this.x ? 1 : -1;
        }
        this.setVelocity(this.dir * this.speed, -440);
        this.setFlipX(this.dir > 0);
        this.setFrame(0);
        this.cooldownMs = 1100;
      }
    } else {
      this.setFrame(0);
      this.setVelocityX(this.dir * this.speed);
    }
  }
}
