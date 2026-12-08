export interface PhaseTimingConfig {
  periodMs: number;
  onMs: number;
  offsetMs: number;
}

export interface PhaseTimingState {
  solid: boolean;
  warning: boolean;
}

const WARNING_WINDOW_MS = 380;

/**
 * Pure timing calculation for phasing glitch blocks (`block.phase`).
 * Kept Phaser-free so unit tests can verify wave staggering and warning windows.
 */
export function phaseStateAt(timeMs: number, config: PhaseTimingConfig): PhaseTimingState {
  const period = Math.max(400, config.periodMs);
  const onDuration = Math.max(200, Math.min(period - 150, config.onMs));
  const raw = (timeMs + config.offsetMs) % period;
  const cyclePos = raw < 0 ? raw + period : raw;

  const solid = cyclePos < onDuration;
  const warning = solid && cyclePos >= Math.max(0, onDuration - WARNING_WINDOW_MS);

  return { solid, warning };
}
