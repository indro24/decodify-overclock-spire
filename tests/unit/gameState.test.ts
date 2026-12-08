import { beforeEach, describe, expect, it } from 'vitest';
import { gameState } from '@/systems/GameState';
import { computeRank } from '@/systems/SaveManager';

describe('GameState progression, checkpoints, anti-farming, and keycards', () => {
  beforeEach(() => {
    gameState.reset();
  });

  it('tracks checkpoints within the same level and prevents coin farming across respawns', () => {
    gameState.startRun('1-3');
    gameState.markPickupCollected('coin@8,14');
    gameState.collectKeycard('alpha', 'item.keycard@50,5');
    expect(gameState.setCheckpoint(400, 300)).toBe(true);
    expect(gameState.setCheckpoint(402, 302)).toBe(false);

    // Pickup collected AFTER checkpoint should reset on death, while BEFORE stays collected
    gameState.markPickupCollected('coin@48,14');
    expect(gameState.isPickupCollected('coin@8,14')).toBe(true);
    expect(gameState.isPickupCollected('coin@48,14')).toBe(true);

    expect(gameState.loseLife('spikes')).toBe(true);
    expect(gameState.lastDeathCause).toBe('spikes');
    gameState.startLevel('1-3');

    expect(gameState.checkpoint).toEqual({ x: 400, y: 300 });
    expect(gameState.levelDeaths).toBe(1);
    expect(gameState.isPickupCollected('coin@8,14')).toBe(true);
    expect(gameState.isPickupCollected('coin@48,14')).toBe(false);
    expect(gameState.hasKeycard('alpha')).toBe(true);

    // Switching to another level clears checkpoint, pickups, keycards, and death counter
    gameState.startLevel('2-1');
    expect(gameState.checkpoint).toBeNull();
    expect(gameState.levelDeaths).toBe(0);
    expect(gameState.hasKeycard('alpha')).toBe(false);
    expect(gameState.isPickupCollected('coin@8,14')).toBe(false);
  });

  it('tracks data shards, assist mode, and rank calculation', () => {
    gameState.startRun('2-2');
    gameState.addShard(50);
    expect(gameState.shards).toBe(1);
    expect(gameState.score).toBe(50);

    expect(gameState.assistMode).toBe(false);
    expect(gameState.toggleAssist()).toBe(true);
    expect(gameState.assistMode).toBe(true);

    expect(computeRank(0, 45_000)).toBe('S');
    expect(computeRank(1, 90_000)).toBe('A');
    expect(computeRank(2, 160_000)).toBe('B');
  });
});
