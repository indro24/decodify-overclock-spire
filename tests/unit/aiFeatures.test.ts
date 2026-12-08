import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildProceduralFallbackLevel,
  clearAiCaches,
  fetchAdaptiveHint,
  fetchDynamicNpcLines,
  generateBonusLevel,
} from '@/ai/features';
import { validateLevel } from '@/utils/validateLevel';
import type { LevelDef, ThemeName } from '@/types';

describe('AI features & offline fallbacks', () => {
  beforeEach(() => {
    clearAiCaches();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('buildProceduralFallbackLevel produces valid levels across 100 seeds and all themes', () => {
    const themes: ThemeName[] = ['meadow', 'cave', 'dusk', 'aurora', 'cyber'];
    for (let seed = 1; seed <= 100; seed++) {
      const theme = themes[seed % themes.length];
      const level = buildProceduralFallbackLevel(theme, seed);
      const result = validateLevel(level, `fallback-${seed}`);
      expect(result.errors).toEqual([]);
      expect(level.theme).toBe(theme);
    }
  });

  it('generateBonusLevel uses AI brief when full map fails and falls back when offline', async () => {
    // 1. Offline -> deterministic fallback
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')));
    const offline = await generateBonusLevel('cyber', 42);
    expect(offline.source).toBe('offline-procedural');
    expect(validateLevel(offline.level, 'ai-forge').errors).toEqual([]);

    // 2. Full map fails, lightweight brief succeeds -> compiled AI brief
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'not valid json map' } }] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  name: 'AI Pulse Grid',
                  tagline: 'Stay sharp!',
                  theme: 'aurora',
                  includeHoppers: true,
                  includePhaseBlocks: true,
                }),
              },
            },
          ],
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const briefed = await generateBonusLevel('cyber', 77);
    expect(briefed.source).toBe('ai');
    expect(briefed.level.name).toBe('AI Pulse Grid');
    expect(validateLevel(briefed.level, 'ai-forge-brief').errors).toEqual([]);
  });

  it('fetchAdaptiveHint returns cause-aware fallback when offline and caches live replies', async () => {
    const dummyLevel: LevelDef = {
      id: '1-3',
      world: 1,
      name: 'Cipher Ruins',
      playerStart: { x: 1, y: 1 },
      legend: { '#': 'solid' },
      map: ['.....', '#####'],
      objects: [{ type: 'goal', x: 3, y: 0 }],
    };

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Connection refused')));
    const spikeHint = await fetchAdaptiveHint(dummyLevel, 2, 'spikes', 14);
    expect(spikeHint.source).toBe('fallback');
    expect(spikeHint.text.toLowerCase()).toContain('spike');

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'Dash through the drone!' } }] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const live1 = await fetchAdaptiveHint(dummyLevel, 1, 'enemy', 10);
    const live2 = await fetchAdaptiveHint(dummyLevel, 1, 'enemy', 20);
    expect(live1.source).toBe('ai');
    expect(live2.text).toBe(live1.text);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fetchDynamicNpcLines returns null safely when offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline')));

    const dummyLevel: LevelDef = {
      id: '2-1',
      world: 2,
      name: 'Relay Skyway',
      playerStart: { x: 1, y: 1 },
      legend: { '#': 'solid' },
      map: ['.....', '#####'],
      objects: [{ type: 'goal', x: 3, y: 0 }],
    };

    const lines = await fetchDynamicNpcLines('Relay', dummyLevel, { deaths: 1, coins: 4 });
    expect(lines).toBeNull();
  });
});
