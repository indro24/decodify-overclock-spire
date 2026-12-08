import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { sfx } from '@/systems/SoundManager';
import { Button } from '@/ui/Button';

/** Pause overlay. Runs above the frozen game scene. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';
  private assistBtn!: Button;

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? '1-1';
    input.clearTransient();
    sfx.stopBgm();

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05080d, 0.78)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(GAME.WIDTH / 2, 92, 'PAUSED', {
        fontFamily: GAME.FONT,
        fontSize: '50px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    new Button(this, GAME.WIDTH / 2, 184, 'Resume', {
      primary: true,
      onClick: () => this.resume(),
    });
    new Button(this, GAME.WIDTH / 2, 240, 'Restart level', { onClick: () => this.restart() });
    this.assistBtn = new Button(
      this,
      GAME.WIDTH / 2,
      296,
      this.assistLabel(),
      { width: 280, onClick: () => this.toggleAssist() },
    );
    new Button(this, GAME.WIDTH / 2, 352, 'Quit to level select', { onClick: () => this.quit() });

    this.add
      .text(
        GAME.WIDTH / 2,
        420,
        'ESC / P  resume   ·   R  restart   ·   A  assist mode   ·   Q  quit',
        {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: '#c9d6e8',
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(
        GAME.WIDTH / 2,
        452,
        'Controls: A/D move · SPACE×2 air-jump · SHIFT/X dash-strike · S drop · H AI hint · M mute',
        {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          color: '#9fb4cc',
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ESC', () => this.resume());
    this.input.keyboard?.on('keydown-P', () => this.resume());
    this.input.keyboard?.on('keydown-R', () => this.restart());
    this.input.keyboard?.on('keydown-A', () => this.toggleAssist());
    this.input.keyboard?.on('keydown-Q', () => this.quit());
  }

  private assistLabel(): string {
    return `Assist (Triple Jump): ${gameState.assistMode ? 'ON' : 'OFF'}`;
  }

  private toggleAssist(): void {
    sfx.uiClick();
    gameState.toggleAssist();
    this.assistBtn.setLabel(this.assistLabel());
  }

  private resume(): void {
    sfx.startBgm();
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId });
  }

  private quit(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}
