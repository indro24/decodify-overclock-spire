import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { phaseStateAt, type PhaseTimingConfig } from '@/utils/phaseTiming';
import type { GameScene } from '@/scenes/GameScene';

export interface PhaseBlockOptions {
  periodMs?: number;
  onMs?: number;
  offsetMs?: number;
}

/**
 * Phasing cyber-tile that cycles between solid and ghosted states.
 * Flickers with a warning tint right before dematerializing.
 */
export class PhaseBlock extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private readonly timing: PhaseTimingConfig;
  private readonly baseX: number;

  constructor(scene: GameScene, x: number, y: number, options: PhaseBlockOptions = {}) {
    super(scene, x, y, TEX.phaseBlock);
    this.baseX = x;
    this.timing = {
      periodMs: options.periodMs ?? 2800,
      onMs: options.onMs ?? 1700,
      offsetMs: options.offsetMs ?? 0,
    };

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.platforms);
    this.body.setSize(30, 30);
    this.body.setOffset(1, 1);
    scene.groups.phaseBlocks.add(this);
  }

  override preUpdate(time: number, _delta: number): void {
    const state = phaseStateAt(time, this.timing);

    if (!state.solid) {
      this.body.enable = false;
      this.setAlpha(0.16);
      this.setTint(0x64748b);
      this.x = this.baseX;
      return;
    }

    const scene = this.scene as GameScene;
    const player = scene.player;
    const playerInside =
      player?.body &&
      !this.body.enable &&
      Phaser.Geom.Intersects.RectangleToRectangle(
        new Phaser.Geom.Rectangle(
          player.body.x,
          player.body.y,
          player.body.width,
          player.body.height,
        ),
        new Phaser.Geom.Rectangle(
          this.x - 15,
          this.y - 15,
          30,
          30,
        ),
      );

    if (!playerInside) {
      this.body.enable = true;
    }

    if (state.warning) {
      this.setAlpha(Math.floor(time / 65) % 2 === 0 ? 0.95 : 0.45);
      this.setTint(0xfbbf24);
      this.x = this.baseX + (Math.floor(time / 45) % 2 === 0 ? 1 : -1);
    } else {
      this.setAlpha(0.96);
      this.clearTint();
      this.x = this.baseX;
    }
  }
}
