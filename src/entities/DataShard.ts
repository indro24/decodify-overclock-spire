import { TEX } from '@/core/textures';
import { Coin } from '@/entities/Coin';
import type { GameScene } from '@/scenes/GameScene';

/**
 * High-value Data Shard (+50 pts). Rewards exploration and aerial routing.
 */
export class DataShard extends Coin {
  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.shard);
    this.points = 50;
    this.isShard = true;
    this.setScale(1.1);
  }
}
