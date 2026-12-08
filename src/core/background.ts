import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { Theme } from '@/types';

export interface BackdropWatermark {
  title: string;
  subtitle?: string;
}

/**
 * Cheap parallax backdrop: three layers of shapes at different scroll factors,
 * plus an optional large translucent sky watermark for each stage.
 */
export function createBackground(
  scene: Phaser.Scene,
  theme: Theme,
  widthPx: number,
  watermark?: BackdropWatermark,
): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  if (theme.stars) {
    const stars = scene.add
      .graphics()
      .setScrollFactor(0.05)
      .setDepth(DEPTH.background + 1);
    let s = 17;
    for (let i = 0; i < 60; i++) {
      s = (s * 31 + 11) % 997;
      const sx = (s / 997) * (widthPx * 0.2 + GAME.WIDTH);
      s = (s * 19 + 7) % 541;
      const sy = (s / 541) * (GAME.HEIGHT * 0.65);
      stars.fillStyle(0xffffff, 0.25 + (i % 4) * 0.15);
      stars.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.5, i % 3 === 0 ? 2 : 1.5);
    }
  }

  if (theme.grid) {
    const grid = scene.add
      .graphics()
      .setScrollFactor(0.15)
      .setDepth(DEPTH.background + 2);
    grid.lineStyle(1, theme.accent, 0.12);
    const totalW = widthPx * 0.2 + GAME.WIDTH;
    for (let x = 0; x < totalW; x += 64) {
      grid.lineBetween(x, 0, x, GAME.HEIGHT);
    }
    for (let y = 0; y < GAME.HEIGHT; y += 64) {
      grid.lineBetween(0, y, totalW, y);
    }
  }

  // Sun / moon, pinned to the camera.
  const sun = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 1);
  sun.fillStyle(theme.accent, 0.16);
  sun.fillCircle(GAME.WIDTH - 150, 110, 82);
  sun.fillStyle(0xffffff, 0.24);
  sun.fillCircle(GAME.WIDTH - 150, 110, 50);

  if (watermark) {
    const isLightSky = theme.sky === 0x7dc4e8;
    const titleAlpha = isLightSky ? 0.22 : 0.13;
    const subAlpha = isLightSky ? 0.34 : 0.24;
    const ink = isLightSky ? '#0f172a' : '#e2f1ff';

    scene.add
      .text(GAME.WIDTH / 2, 160, watermark.title.toUpperCase(), {
        fontFamily: GAME.FONT,
        fontSize: '74px',
        fontStyle: 'bold',
        color: ink,
        align: 'center',
        letterSpacing: 6,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hills - 1)
      .setAlpha(titleAlpha);

    if (watermark.subtitle) {
      scene.add
        .text(GAME.WIDTH / 2, 212, watermark.subtitle, {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: ink,
          align: 'center',
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(DEPTH.hills - 1)
        .setAlpha(subAlpha);
    }
  }

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, GAME.HEIGHT - 6, 340, 220);
  }

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 18, 420, 210);
  }

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, 0.75);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }
}
