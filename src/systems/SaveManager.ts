import { SAVE_KEY } from '@/config/game';

/** Minimal storage interface so the save system is testable in Node. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type LevelRank = 'S' | 'A' | 'B';

export interface BestEntry {
  coins: number;
  score: number;
  timeMs?: number;
  rank?: LevelRank;
}

const RANK_SCORE: Record<LevelRank, number> = { S: 3, A: 2, B: 1 };

export function computeRank(deaths: number, elapsedMs: number): LevelRank {
  if (deaths === 0 && elapsedMs <= 75_000) return 'S';
  if (deaths <= 1 && elapsedMs <= 140_000) return 'A';
  return 'B';
}

export interface SaveData {
  version: 1;
  /** Level ids the player may enter. */
  unlocked: string[];
  /** Personal bests per level id. */
  best: Record<string, BestEntry>;
}

const DEFAULT_UNLOCKED = ['1-1'];

function defaultSave(): SaveData {
  return { version: 1, unlocked: [...DEFAULT_UNLOCKED], best: {} };
}

function detectStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Progress persistence. Deliberately boring: one JSON blob, one version field.
 *
 * If you add fields later, bump `version` and extend `migrate()` so old saves
 * keep working instead of silently resetting a participant's progress.
 */
export class SaveManager {
  private data: SaveData;

  constructor(private storage: StorageLike | null = detectStorage()) {
    this.data = this.load();
  }

  private load(): SaveData {
    if (!this.storage) return defaultSave();
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      return this.migrate(JSON.parse(raw) as Partial<SaveData>);
    } catch {
      return defaultSave();
    }
  }

  private migrate(raw: Partial<SaveData>): SaveData {
    if (raw.version !== 1) return defaultSave();
    return {
      version: 1,
      unlocked:
        Array.isArray(raw.unlocked) && raw.unlocked.length > 0
          ? [...new Set([...DEFAULT_UNLOCKED, ...raw.unlocked])]
          : [...DEFAULT_UNLOCKED],
      best: raw.best && typeof raw.best === 'object' ? raw.best : {},
    };
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Private mode / quota — progress simply will not persist.
    }
  }

  get snapshot(): SaveData {
    return {
      version: this.data.version,
      unlocked: [...this.data.unlocked],
      best: { ...this.data.best },
    };
  }

  isUnlocked(levelId: string): boolean {
    return this.data.unlocked.includes(levelId);
  }

  unlock(levelId: string): void {
    if (this.isUnlocked(levelId)) return;
    this.data.unlocked.push(levelId);
    this.persist();
  }

  /** Unlock every provided level id (used by the Level Select judge shortcut). */
  unlockAll(levelIds: string[]): void {
    let changed = false;
    for (const id of levelIds) {
      if (!this.isUnlocked(id)) {
        this.data.unlocked.push(id);
        changed = true;
      }
    }
    if (changed) this.persist();
  }

  bestFor(levelId: string): BestEntry | undefined {
    return this.data.best[levelId];
  }

  recordBest(levelId: string, entry: BestEntry): void {
    const previous = this.data.best[levelId];
    const bestTime =
      entry.timeMs !== undefined
        ? previous?.timeMs !== undefined
          ? Math.min(previous.timeMs, entry.timeMs)
          : entry.timeMs
        : previous?.timeMs;
    const bestRank =
      entry.rank && previous?.rank
        ? RANK_SCORE[entry.rank] >= RANK_SCORE[previous.rank]
          ? entry.rank
          : previous.rank
        : entry.rank ?? previous?.rank;
    this.data.best[levelId] = {
      coins: Math.max(previous?.coins ?? 0, entry.coins),
      score: Math.max(previous?.score ?? 0, entry.score),
      ...(bestTime !== undefined ? { timeMs: bestTime } : {}),
      ...(bestRank !== undefined ? { rank: bestRank } : {}),
    };
    this.persist();
  }

  reset(): void {
    this.data = defaultSave();
    this.persist();
  }
}

export const save = new SaveManager();
