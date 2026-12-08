import { ask, askJson, askLines } from '@/ai/client';
import { bus } from '@/core/EventBus';
import { validateLevel } from '@/utils/validateLevel';
import type { DeathCause } from '@/systems/GameState';
import type { LevelDef, ThemeName } from '@/types';

const FALLBACK_HINTS: Record<string, string> = {
  '1-1': 'Hint: Hold Jump for taller arcs, and land on Walkers from above to stomp them.',
  '1-2': 'Hint: Ride the moving platform across the wide gap after bouncing off the spring.',
  '1-3': 'Hint: Double-jump + Shift/X Dash reaches the upper spring path for the Alpha Keycard.',
  '2-1': 'Hint: Surf phasing blue blocks or touch green Dash Crystals; hit the red switch up top.',
  '2-2': 'Hint: Flip switches to cut lasers; grab Alpha then Beta keycards to unlock the vault.',
  '2-3': 'Hint: Stomp or Dash-Strike the Kernel Sentinel 3 times to unlock the exit!',
  '3-1': 'Hint: Press into walls and hit Jump to Wall-Jump up the spire shaft to the summit!',
  '3-2': 'Hint: Cut the violet laser, grab the Shield orb, and defeat the Overdrive Sentinel!',
};

const CAUSE_HINTS: Partial<Record<DeathCause, string>> = {
  spikes: 'Tip: Double-jump or Shift/X Dash early to clear spike beds cleanly.',
  laser: 'Tip: Look for a matching red/blue/amber floor switch to shut down that laser.',
  fall: 'Tip: Time your Double Jump + Shift/X Air Dash, and watch phasing block flickers.',
  enemy: 'Tip: Stomp from above or Dash (Shift/X) straight through enemies for a Dash Strike!',
};

const hintCache = new Map<string, string>();
const npcCache = new Map<string, string[]>();

export function clearAiCaches(): void {
  hintCache.clear();
  npcCache.clear();
}

/**
 * Ask the LLM to rewrite an NPC's lines for the current level and run context.
 * Results are cached per stage/death bucket; returns null cleanly when offline.
 */
export async function fetchDynamicNpcLines(
  npcName: string,
  level: LevelDef,
  stats: { deaths: number; coins: number },
): Promise<string[] | null> {
  const bucket = Math.min(3, stats.deaths);
  const cacheKey = `${level.id}:${npcName}:${bucket}`;
  const cached = npcCache.get(cacheKey);
  if (cached) {
    bus.emit('ai:status', { status: 'live', detail: 'AI NPC online' });
    return cached;
  }

  bus.emit('ai:status', { status: 'thinking', detail: `${npcName} syncing…` });

  const prompt = [
    `You are ${npcName}, an ally in the 2D cyber-platformer "Decodify".`,
    `Current stage: "${level.name}" (${level.id}, theme: ${level.theme ?? 'meadow'}).`,
    `Player stats so far: ${stats.deaths} deaths, ${stats.coins} coins.`,
    'Write 3 short, punchy dialogue lines (max 11 words each) fitting the stage.',
    'No quotes, no numbering, one line per row.',
  ].join('\n');

  const lines = await askLines(prompt, { temperature: 0.75 });
  if (lines && lines.length > 0) {
    const clean = lines.slice(0, 3).map((l) => l.slice(0, 90));
    npcCache.set(cacheKey, clean);
    bus.emit('ai:status', { status: 'live', detail: 'AI NPC online' });
    return clean;
  }

  bus.emit('ai:status', { status: 'fallback', detail: 'Offline fallback' });
  return null;
}

/**
 * Fetch a concise adaptive hint for the active level using death count, last
 * death cause, and elapsed time. Cached per (level, deathBucket, cause).
 */
export async function fetchAdaptiveHint(
  level: LevelDef,
  deaths: number,
  lastCause: DeathCause = 'unknown',
  elapsedSec = 0,
): Promise<{ text: string; source: 'ai' | 'fallback' }> {
  const cacheKey = `${level.id}:${Math.min(4, deaths)}:${lastCause}`;
  const cached = hintCache.get(cacheKey);
  if (cached) {
    bus.emit('ai:status', { status: 'live', detail: 'AI Hint cached' });
    return { text: cached, source: 'ai' };
  }

  bus.emit('ai:status', { status: 'thinking', detail: 'Analyzing stage…' });

  const entityTypes = [...new Set((level.objects ?? []).map((o) => o.type))].join(', ');
  const prompt = [
    `You are a concise tactical coach for the 2D platformer "Decodify".`,
    `Stage: "${level.name}" (${level.id}, theme: ${level.theme ?? 'meadow'}).`,
    `Mechanics present: ${entityTypes || 'coins, platforms'}.`,
    `Player deaths on this stage: ${deaths}, elapsed: ${elapsedSec}s, last death cause: ${lastCause}.`,
    `Controls: A/D move, Space/W jump + double-jump, Shift/X dash-attack through enemies, S drop through one-way.`,
    `Give ONE helpful tip in max 18 words.`,
  ].join('\n');

  const reply = await ask(prompt, { temperature: 0.5 });
  if (reply) {
    const formatted = `AI Tip: ${reply.replace(/\s+/g, ' ').trim().slice(0, 110)}`;
    hintCache.set(cacheKey, formatted);
    bus.emit('ai:status', { status: 'live', detail: 'AI Hint ready' });
    return { text: formatted, source: 'ai' };
  }

  bus.emit('ai:status', { status: 'fallback', detail: 'Offline fallback' });
  const causeTip = lastCause !== 'unknown' ? CAUSE_HINTS[lastCause] : undefined;
  const fallback =
    (deaths > 0 && causeTip) ||
    FALLBACK_HINTS[level.id] ||
    level.hint ||
    'Hint: Combine double-jump and Shift/X Dash to cross wide gaps and defeat enemies.';
  return { text: fallback, source: 'fallback' };
}

interface AiStageBrief {
  name: string;
  tagline: string;
  theme: ThemeName;
  includeHoppers: boolean;
  includePhaseBlocks: boolean;
}

const VALID_THEMES = new Set<ThemeName>(['meadow', 'cave', 'dusk', 'aurora', 'cyber']);

function isAiStageBrief(value: unknown): value is AiStageBrief {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.name === 'string' &&
    v.name.trim().length > 0 &&
    typeof v.tagline === 'string' &&
    typeof v.theme === 'string' &&
    VALID_THEMES.has(v.theme as ThemeName) &&
    typeof v.includeHoppers === 'boolean' &&
    typeof v.includePhaseBlocks === 'boolean'
  );
}

const LEVEL_FORGE_SYSTEM = `You design levels for the 2D platformer Decodify. Return ONE JSON object only.
Schema:
{
  "id": "ai-forge",
  "world": 2,
  "name": string,
  "theme": "meadow" | "cave" | "dusk" | "aurora" | "cyber",
  "playerStart": { "x": 2, "y": 11 },
  "legend": { "#": "solid", "=": "oneway", "^": "spike", "S": "spring" },
  "map": string[],
  "objects": [
    { "type": "coin" | "shard.data" | "crystal.dash" | "enemy.walker" | "enemy.drone" | "checkpoint" | "goal", "x": number, "y": number }
  ],
  "hint": string
}
Rules:
- "map" must have exactly 14 rows, each row exactly 44 characters long.
- Bottom two rows (index 12 and 13) should be mostly '#' solid floor with 1-2 small gaps (2-3 tiles wide).
- '.' is empty. Every other character must exist in "legend".
- "playerStart" must be on an empty '.' tile above floor (e.g. x:2, y:11).
- Include exactly ONE "goal" object at x:40, y:11 standing on solid floor at row 12.
- Include 5-8 "coin", 2 "shard.data", 1 "crystal.dash", and 2-3 enemies.
- No markdown, no commentary.`;

/**
 * Generate a playable bonus stage via AI:
 *  1. Attempts a full schema-validated `LevelDef` JSON from the LLM.
 *  2. If full JSON fails, asks the LLM for a lightweight `AiStageBrief` and
 *     compiles it into a guaranteed-valid seeded stage.
 *  3. If offline or unreachable, builds a deterministic procedural fallback stage.
 */
export async function generateBonusLevel(
  theme: ThemeName = 'cyber',
  seed = Date.now(),
): Promise<{ level: LevelDef; source: 'ai' | 'offline-procedural' }> {
  bus.emit('ai:status', { status: 'thinking', detail: 'Forging stage…' });

  const isValid = (value: unknown): value is LevelDef => {
    return validateLevel(value, 'ai-forge').errors.length === 0;
  };

  const prompt = `Create an exciting "${theme}" Decodify bonus stage (44x14 tiles) using springs, one-way ledges, coins, data shards, a dash crystal, and enemies. Seed: ${seed % 10000}.`;

  const generated = await askJson<LevelDef>(prompt, isValid, {
    system: LEVEL_FORGE_SYSTEM,
    temperature: 0.7,
  });

  if (generated) {
    const normalized: LevelDef = { ...generated, id: 'ai-forge', world: 2 };
    if (validateLevel(normalized, 'ai-forge').errors.length === 0) {
      bus.emit('ai:status', { status: 'live', detail: 'AI Forge online' });
      return { level: normalized, source: 'ai' };
    }
  }

  const brief = await askJson<AiStageBrief>(
    `Return JSON { "name": string, "tagline": string, "theme": "cyber"|"aurora"|"cave"|"dusk", "includeHoppers": boolean, "includePhaseBlocks": boolean } for a Decodify bonus stage.`,
    isAiStageBrief,
    { temperature: 0.8 },
  );

  if (brief) {
    const compiled = buildProceduralFallbackLevel(brief.theme, seed, brief);
    bus.emit('ai:status', { status: 'live', detail: 'AI Brief compiled' });
    return { level: compiled, source: 'ai' };
  }

  bus.emit('ai:status', { status: 'fallback', detail: 'Procedural fallback' });
  return { level: buildProceduralFallbackLevel(theme, seed), source: 'offline-procedural' };
}

/**
 * Deterministic procedural level builder used for offline fallback or
 * compiling an AI design brief. Guaranteed to pass `validateLevel()` with 0 errors.
 */
export function buildProceduralFallbackLevel(
  theme: ThemeName = 'cyber',
  seed = 1,
  brief?: Partial<AiStageBrief>,
): LevelDef {
  const width = 48;
  const height = 15;
  const grid: string[][] = Array.from({ length: height }, () => Array(width).fill('.'));

  const s = Math.abs(Math.floor(seed)) || 1;
  const gapA = 14 + (s % 3);
  const gapB = 30 + ((s >> 2) % 3);
  for (let x = 0; x < width; x++) {
    const inGap = (x >= gapA && x < gapA + 3) || (x >= gapB && x < gapB + 3);
    if (!inGap) {
      grid[13][x] = '#';
      grid[14][x] = '#';
    }
  }

  for (let x = 9; x <= 13; x++) grid[10][x] = '=';
  for (let x = 21; x <= 26; x++) grid[9][x] = '=';
  for (let x = 35; x <= 39; x++) grid[10][x] = '=';

  grid[12][8] = 'S';
  grid[12][23] = '^';
  grid[12][24] = '^';
  grid[12][34] = 'S';

  const usePhase = brief?.includePhaseBlocks ?? (s % 2 === 0);
  const useHopper = brief?.includeHoppers ?? (s % 3 !== 0);

  const objects: NonNullable<LevelDef['objects']> = [
    {
      type: 'npc.keeper',
      x: 4,
      y: 12,
      name: 'ForgeBot',
      lines: [
        brief?.tagline ?? 'Procedural fallback stage online!',
        'Dash through enemies (Shift/X) for a mid-air refill!',
        'Press H anytime for context-aware hints.',
      ],
    },
    { type: 'coin', x: 10, y: 9 },
    { type: 'coin', x: 11, y: 9 },
    { type: 'coin', x: 12, y: 9 },
    { type: 'crystal.dash', x: gapA + 1, y: 10 },
    { type: 'shard.data', x: 23, y: 8 },
    { type: useHopper ? 'enemy.hopper' : 'enemy.walker', x: 19, y: 12 },
    { type: 'checkpoint', x: 28, y: 12 },
    { type: 'crystal.dash', x: gapB + 1, y: 10 },
    { type: 'enemy.drone', x: 37, y: 7, dx: 4, dy: 0, speed: 90 },
    { type: 'shard.data', x: 37, y: 9 },
    { type: 'coin', x: 42, y: 12 },
    { type: 'goal', x: 45, y: 12 },
  ];

  if (usePhase) {
    objects.push(
      { type: 'block.phase', x: gapB, y: 12, periodMs: 2600, onMs: 1650, offsetMs: 0 },
      { type: 'block.phase', x: gapB + 2, y: 12, periodMs: 2600, onMs: 1650, offsetMs: 450 },
    );
  }

  return {
    id: 'ai-forge',
    world: 2,
    name: brief?.name ?? 'Forge Matrix (Offline)',
    theme,
    playerStart: { x: 2, y: 11 },
    legend: {
      '#': 'solid',
      '=': 'oneway',
      '^': 'spike',
      S: 'spring',
    },
    map: grid.map((row) => row.join('')),
    objects,
    hint: brief?.tagline ?? 'Procedural bonus stage! Press H anytime for an adaptive hint.',
  };
}
