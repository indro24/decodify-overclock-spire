import Phaser from 'phaser';
import { generateBonusLevel } from '@/ai/features';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { registerLevel, WORLDS, type World } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { sfx } from '@/systems/SoundManager';
import type { LevelDef } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
}

function formatMs(ms?: number): string {
  if (ms === undefined) return '';
  const totalSec = ms / 1000;
  return ` · ${totalSec.toFixed(1)}s`;
}

/**
 * Level select. Displays all 3 worlds cleanly, greys out locked stages,
 * preserves the `U` judge unlock-all shortcut, and includes the AI Forge.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private forging = false;
  private forgeToken = 0;
  private forgeLabel!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    this.cards = [];
    this.forging = false;
    this.forgeToken += 1;

    this.events.once('shutdown', () => {
      this.forgeToken += 1;
    });

    const theme = resolveTheme('cyber');
    createBackground(this, theme, GAME.WIDTH);

    this.add
      .text(GAME.WIDTH / 2, 26, 'Choose a Level', {
        fontFamily: GAME.FONT,
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b2430',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    const allWorldLevels = WORLDS.flatMap((w) => w.levels);
    const clearedCount = allWorldLevels.filter((l) => Boolean(save.bestFor(l.id))).length;

    this.add
      .text(
        GAME.WIDTH / 2,
        54,
        `Cleared ${clearedCount}/${allWorldLevels.length} stages  ·  Press U to unlock all for judging`,
        {
          fontFamily: GAME.FONT,
          fontSize: '13px',
          color: '#b9d6ff',
        },
      )
      .setOrigin(0.5);

    let worldIndex = 0;
    for (const world of WORLDS) {
      const headerY = 82 + worldIndex * 126;
      this.add
        .text(GAME.WIDTH / 2, headerY, world.name, {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#ffe9a8',
        })
        .setOrigin(0.5);

      world.levels.forEach((level, localIndex) => {
        this.createCard(world, level, localIndex, headerY + 60);
      });
      worldIndex += 1;
    }

    this.createForgeButton(GAME.HEIGHT - 62);

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 20,
        '← → ↑ ↓  select     ENTER  play     1-8  quick play     G  AI Forge     U  unlock all     ESC  back',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#dbe7ff' },
      )
      .setOrigin(0.5);

    this.select(0);

    this.input.keyboard?.on('keydown-LEFT', () => this.move(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.move(1));
    this.input.keyboard?.on('keydown-UP', () => this.move(-3));
    this.input.keyboard?.on('keydown-DOWN', () => this.move(3));
    this.input.keyboard?.on('keydown-ENTER', () => this.startSelected());
    this.input.keyboard?.on('keydown-SPACE', () => this.startSelected());
    this.input.keyboard?.on('keydown-G', () => void this.launchForge());
    this.input.keyboard?.on('keydown-U', () => {
      sfx.uiClick();
      save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
      this.scene.restart();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start(SCENES.TITLE));
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
    });
  }

  private createCard(world: World, level: LevelDef, localIndex: number, y: number): void {
    const unlocked = save.isUnlocked(level.id);
    const width = 236;
    const height = 94;
    const gap = 24;
    const total = world.levels.length * width + (world.levels.length - 1) * gap;
    const x = GAME.WIDTH / 2 - total / 2 + width / 2 + localIndex * (width + gap);

    const frame = this.add.rectangle(0, 0, width, height, 0x16202e, 0.92).setOrigin(0.5);
    frame.setStrokeStyle(2, 0xffffff, 0.2);

    const number = this.add
      .text(0, -height / 2 + 6, `${level.id}  ·  ${(level.theme ?? 'meadow').toUpperCase()}`, {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5, 0);

    const name = this.add
      .text(0, -10, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        color: unlocked ? '#ffffff' : '#7d8ea6',
        align: 'center',
        wordWrap: { width: width - 20 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const rankTag = best?.rank ? ` [${best.rank}]` : '';
    const stats = this.add
      .text(
        0,
        14,
        best
          ? `best ${best.coins}c · ${best.score}pts${formatMs(best.timeMs)}${rankTag}`
          : 'not played yet',
        {
          fontFamily: GAME.MONO,
          fontSize: '10px',
          color: best?.rank === 'S' ? '#ffd166' : '#b9c9dd',
          align: 'center',
        },
      )
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 14, unlocked ? 'PLAY' : 'LOCKED', {
        fontFamily: GAME.FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: unlocked ? '#7ef2d0' : '#c98a8a',
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [frame, number, name, stats, badge]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, locked: !unlocked });
  }

  private createForgeButton(y: number): void {
    const bg = this.add.rectangle(0, 0, 390, 34, 0x163854, 0.95).setOrigin(0.5);
    bg.setStrokeStyle(2, 0x00e5ff, 0.75);

    this.forgeLabel = this.add
      .text(0, 0, '⚡ AI Forge: Generate Bonus Stage [G]', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#a5f3fc',
      })
      .setOrigin(0.5);

    const btn = this.add.container(GAME.WIDTH / 2, y, [bg, this.forgeLabel]);
    btn.setSize(390, 34);
    btn.setInteractive({ useHandCursor: true });
    btn.on('pointerover', () => bg.setFillStyle(0x1f526e, 1));
    btn.on('pointerout', () => bg.setFillStyle(0x163854, 0.95));
    btn.on('pointerdown', () => void this.launchForge());
  }

  private async launchForge(): Promise<void> {
    if (this.forging) return;
    this.forging = true;
    const token = this.forgeToken;
    sfx.uiClick();
    this.forgeLabel.setText('Forging stage (AI + offline fallback)…').setColor('#ffd166');

    const { level, source } = await generateBonusLevel('cyber');
    if (token !== this.forgeToken || !this.scene.isActive()) return;

    const taggedLevel: LevelDef = {
      ...level,
      hint:
        source === 'ai'
          ? `AI-Generated Stage! ${level.hint ?? ''}`
          : `Offline Procedural Fallback Stage! ${level.hint ?? ''}`,
    };
    registerLevel(taggedLevel);
    gameState.startRun(taggedLevel.id);
    this.scene.start(SCENES.GAME, { levelId: taggedLevel.id });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      card.frame.setStrokeStyle(active ? 3 : 2, active ? 0xffd166 : 0xffffff, active ? 0.95 : 0.2);
      card.frame.setFillStyle(active ? 0x1f2d40 : 0x16202e, 0.94);
    });
  }

  private move(delta: number): void {
    sfx.uiClick();
    this.select(this.selected + delta);
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card) return;

    if (card.locked) {
      this.cameras.main.shake(120, 0.004);
      return;
    }

    sfx.uiClick();
    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}
