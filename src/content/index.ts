import { registerEntity } from '@/core/Registry';
import { BoostRing } from '@/entities/BoostRing';
import { Checkpoint } from '@/entities/Checkpoint';
import { Coin } from '@/entities/Coin';
import { DashCrystal } from '@/entities/DashCrystal';
import { DataShard } from '@/entities/DataShard';
import { Goal } from '@/entities/Goal';
import { KeyCard } from '@/entities/KeyCard';
import { LaserBarrier } from '@/entities/LaserBarrier';
import { LockedGate } from '@/entities/LockedGate';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { PhaseBlock } from '@/entities/PhaseBlock';
import { ShieldOrb } from '@/entities/ShieldOrb';
import { SwitchPad } from '@/entities/SwitchPad';
import { BossCore } from '@/entities/enemies/BossCore';
import { CyberDrone } from '@/entities/enemies/CyberDrone';
import { CyberSaw } from '@/entities/enemies/CyberSaw';
import { GlitchHopper } from '@/entities/enemies/GlitchHopper';
import { Walker } from '@/entities/enemies/Walker';

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ----------------------------------------------------- DECODIFY ENTITIES */

registerEntity('checkpoint', (scene, spec) => new Checkpoint(scene, spec.x, spec.y));

registerEntity('shard.data', (scene, spec) => new DataShard(scene, spec.x, spec.y));

registerEntity('crystal.dash', (scene, spec) => new DashCrystal(scene, spec.x, spec.y));

registerEntity('item.keycard', (scene, spec) => {
  return new KeyCard(scene, spec.x, spec.y, String(spec.channel ?? 'alpha'));
});

registerEntity('gate.locked', (scene, spec) => {
  return new LockedGate(scene, spec.x, spec.y, String(spec.channel ?? 'alpha'));
});

registerEntity('switch.pad', (scene, spec) => {
  return new SwitchPad(scene, spec.x, spec.y, String(spec.channel ?? 'red'));
});

registerEntity('hazard.laser', (scene, spec) => {
  return new LaserBarrier(
    scene,
    spec.x,
    spec.y,
    String(spec.channel ?? 'red'),
    Number(spec.height ?? 2),
    spec.active !== false,
  );
});

registerEntity('enemy.drone', (scene, spec) => {
  return new CyberDrone(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 4),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 85),
  });
});

registerEntity('enemy.hopper', (scene, spec) => new GlitchHopper(scene, spec.x, spec.y));

registerEntity('enemy.boss', (scene, spec) => {
  return new BossCore(scene, spec.x, spec.y, String(spec.channel ?? 'boss'));
});

registerEntity('block.phase', (scene, spec) => {
  return new PhaseBlock(scene, spec.x, spec.y, {
    periodMs: spec.periodMs !== undefined ? Number(spec.periodMs) : undefined,
    onMs: spec.onMs !== undefined ? Number(spec.onMs) : undefined,
    offsetMs: spec.offsetMs !== undefined ? Number(spec.offsetMs) : undefined,
  });
});

registerEntity('power.shield', (scene, spec) => new ShieldOrb(scene, spec.x, spec.y));

registerEntity('pad.boost', (scene, spec) => {
  return new BoostRing(scene, spec.x, spec.y, {
    vx: spec.vx !== undefined ? Number(spec.vx) : undefined,
    vy: spec.vy !== undefined ? Number(spec.vy) : undefined,
  });
});

registerEntity('hazard.saw', (scene, spec) => {
  return new CyberSaw(scene, spec.x, spec.y, {
    dx: spec.dx !== undefined ? Number(spec.dx) : undefined,
    dy: spec.dy !== undefined ? Number(spec.dy) : undefined,
    speed: spec.speed !== undefined ? Number(spec.speed) : undefined,
  });
});
