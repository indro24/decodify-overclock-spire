import { bus } from '@/core/EventBus';

export type DeathCause = 'spikes' | 'laser' | 'fall' | 'enemy' | 'unknown';

/**
 * Run state that must survive a scene restart: lives, coins, score, checkpoints.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  /** High-value data shards collected in the current run. */
  shards = 0;
  currentLevelId = '';
  /** Deaths during the current level attempt (used for adaptive AI hints). */
  levelDeaths = 0;
  /** Cause of the most recent death on this level. */
  lastDeathCause: DeathCause = 'unknown';
  /** Elapsed time on the current level in milliseconds. */
  levelElapsedMs = 0;
  /** Mid-level checkpoint world coordinates (cleared when changing levels). */
  checkpoint: { x: number; y: number } | null = null;
  /** Collected security keycard channels in the current level. */
  keycards = new Set<string>();
  /** Accessibility Assist Mode: grants an extra mid-air jump (Triple Jump). */
  assistMode = false;

  toggleAssist(): boolean {
    this.assistMode = !this.assistMode;
    return this.assistMode;
  }
  /** Keycards already committed at a checkpoint so respawns never softlock. */
  private committedKeycards = new Set<string>();
  /** Pickups committed at a checkpoint (prevent death-farming). */
  private committedPickups = new Set<string>();
  /** Pickups collected since the last checkpoint (respawn on death). */
  private pendingPickups = new Set<string>();
  private committedCoins = 0;
  private committedScore = 0;
  private committedShards = 0;
  private committedLevelCoins = 0;

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.shards = 0;
    this.checkpoint = null;
    this.levelDeaths = 0;
    this.lastDeathCause = 'unknown';
    this.committedKeycards.clear();
    this.committedPickups.clear();
    this.pendingPickups.clear();
    this.committedCoins = 0;
    this.committedScore = 0;
    this.committedShards = 0;
    this.committedLevelCoins = 0;
    this.startLevel(levelId, true);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string, forceReset = false): void {
    const switching = forceReset || this.currentLevelId !== levelId;
    this.currentLevelId = levelId;
    this.pendingPickups.clear();

    if (switching) {
      this.levelCoins = 0;
      this.checkpoint = null;
      this.levelDeaths = 0;
      this.lastDeathCause = 'unknown';
      this.levelElapsedMs = 0;
      this.keycards.clear();
      this.committedKeycards.clear();
      this.committedPickups.clear();
      this.committedCoins = this.coins;
      this.committedScore = this.score;
      this.committedShards = this.shards;
      this.committedLevelCoins = 0;
    } else {
      this.keycards = new Set(this.committedKeycards);
      this.coins = this.committedCoins;
      this.score = this.committedScore;
      this.shards = this.committedShards;
      this.levelCoins = this.committedLevelCoins;
      bus.emit('coins:changed', { coins: this.coins });
      bus.emit('score:changed', { score: this.score });
    }

    bus.emit('keycard:changed', { keys: [...this.keycards] });
  }

  setCheckpoint(x: number, y: number): boolean {
    if (this.checkpoint && Math.hypot(this.checkpoint.x - x, this.checkpoint.y - y) < 16) {
      return false;
    }
    this.checkpoint = { x, y };
    for (const id of this.pendingPickups) this.committedPickups.add(id);
    this.pendingPickups.clear();
    for (const key of this.keycards) this.committedKeycards.add(key);
    this.committedCoins = this.coins;
    this.committedScore = this.score;
    this.committedShards = this.shards;
    this.committedLevelCoins = this.levelCoins;
    bus.emit('checkpoint:saved', { x, y });
    return true;
  }

  markPickupCollected(pickupId: string): void {
    if (pickupId) this.pendingPickups.add(pickupId);
  }

  isPickupCollected(pickupId: string): boolean {
    return Boolean(pickupId) && (this.committedPickups.has(pickupId) || this.pendingPickups.has(pickupId));
  }

  collectKeycard(channel: string, pickupId?: string): void {
    this.keycards.add(channel);
    if (pickupId) this.pendingPickups.add(pickupId);
    bus.emit('keycard:changed', { keys: [...this.keycards] });
  }

  hasKeycard(channel: string): boolean {
    return this.keycards.has(channel);
  }

  addCoin(points = 10): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(points);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addShard(points = 50): void {
    this.shards += 1;
    this.addScore(points);
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(cause: DeathCause = 'unknown'): boolean {
    this.lives = Math.max(0, this.lives - 1);
    this.levelDeaths += 1;
    this.lastDeathCause = cause;
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.shards = 0;
    this.levelCoins = 0;
    this.levelDeaths = 0;
    this.lastDeathCause = 'unknown';
    this.levelElapsedMs = 0;
    this.checkpoint = null;
    this.keycards.clear();
    this.committedKeycards.clear();
    this.committedPickups.clear();
    this.pendingPickups.clear();
    this.committedCoins = 0;
    this.committedScore = 0;
    this.committedShards = 0;
    this.committedLevelCoins = 0;
    this.currentLevelId = '';
  }
}

export const gameState = new GameState();
