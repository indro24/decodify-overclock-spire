import { describe, expect, it } from 'vitest';
import { buildProceduralFallbackLevel } from '@/ai/features';
import { nextLevel, registerLevel, WORLDS } from '@/levels/worlds';
import { phaseStateAt } from '@/utils/phaseTiming';
import { validateLevel } from '@/utils/validateLevel';

describe('World integrity & phase block timing', () => {
  it('all registered worlds and levels validate cleanly with paired gates and lasers', () => {
    expect(WORLDS.length).toBeGreaterThanOrEqual(3);
    const levels = WORLDS.flatMap((w) => w.levels);
    expect(levels.length).toBeGreaterThanOrEqual(8);

    const verticalSpire = levels.find((l) => l.id === '3-1');
    expect(verticalSpire?.map.length ?? 0).toBeGreaterThanOrEqual(24);

    for (const level of levels) {
      const { errors } = validateLevel(level, level.id);
      expect(errors).toEqual([]);

      const objects = level.objects ?? [];
      const keyChannels = new Set(
        objects.filter((o) => o.type === 'item.keycard').map((o) => String(o.channel ?? 'alpha')),
      );
      const bossChannels = new Set(
        objects.filter((o) => o.type === 'enemy.boss').map((o) => String(o.channel ?? 'boss')),
      );
      const switchChannels = new Set(
        objects.filter((o) => o.type === 'switch.pad').map((o) => String(o.channel ?? 'red')),
      );

      for (const gate of objects.filter((o) => o.type === 'gate.locked')) {
        const channel = String(gate.channel ?? 'alpha');
        expect(
          keyChannels.has(channel) || bossChannels.has(channel),
          `Level ${level.id} gate "${channel}" has no matching keycard or boss`,
        ).toBe(true);
      }

      for (const laser of objects.filter((o) => o.type === 'hazard.laser')) {
        const channel = String(laser.channel ?? 'red');
        expect(
          switchChannels.has(channel),
          `Level ${level.id} laser "${channel}" has no matching switch.pad`,
        ).toBe(true);
      }
    }

    const usedTypes = new Set(levels.flatMap((l) => (l.objects ?? []).map((o) => o.type)));
    for (const required of [
      'checkpoint',
      'shard.data',
      'crystal.dash',
      'block.phase',
      'power.shield',
      'pad.boost',
      'hazard.saw',
      'enemy.drone',
      'enemy.hopper',
      'enemy.boss',
    ]) {
      expect(usedTypes.has(required), `Expected custom R4 type "${required}" in worlds`).toBe(true);
    }
  });

  it('phaseStateAt cycles solid -> warning -> ghosted deterministically', () => {
    const cfg = { periodMs: 2800, onMs: 1700, offsetMs: 0 };

    expect(phaseStateAt(100, cfg)).toEqual({ solid: true, warning: false });
    expect(phaseStateAt(1500, cfg)).toEqual({ solid: true, warning: true });
    expect(phaseStateAt(2000, cfg)).toEqual({ solid: false, warning: false });
    expect(phaseStateAt(2900, cfg)).toEqual({ solid: true, warning: false });

    // Staggered offset puts block B solid while block A is ghosted
    const staggered = { periodMs: 2800, onMs: 1700, offsetMs: 1400 };
    expect(phaseStateAt(2000, staggered).solid).toBe(true);
  });

  it('nextLevel ends at final campaign level even when ai-forge is registered', () => {
    registerLevel(buildProceduralFallbackLevel('cyber', 1));
    expect(nextLevel('1-1')?.id).toBe('1-2');
    expect(nextLevel('2-3')?.id).toBe('3-1');
    expect(nextLevel('3-2')).toBeUndefined();
  });
});
