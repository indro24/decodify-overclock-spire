import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { sfx } from '@/systems/SoundManager';
import { TouchControls } from '@/ui/TouchControls';
import type { GameScene } from '@/scenes/GameScene';

function formatTimer(ms: number): string {
  const sec = Math.floor(ms / 1000);
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  return `${String(mins).padStart(2, '0')}:${String(remSec).padStart(2, '0')}.${tenths}`;
}

/**
 * Heads-up display, running as a parallel scene above the game.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private dashText!: Phaser.GameObjects.Text;
  private shieldText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private keycardText!: Phaser.GameObjects.Text;
  private aiBadge!: Phaser.GameObjects.Text;
  private muteBtn!: Phaser.GameObjects.Text;
  private bossBarBg?: Phaser.GameObjects.Rectangle;
  private bossBarFill?: Phaser.GameObjects.Rectangle;
  private bossLabel?: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private toastTimer?: Phaser.Time.TimerEvent;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, 54, 0x0b1220, 0.58)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(26, 27, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(44, 27, '', { fontFamily: GAME.FONT, fontSize: '18px', color: '#ffe9a8' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(98, 27, '', { fontFamily: GAME.MONO, fontSize: '13px', color: '#dbe7ff' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.dashText = this.add
      .text(216, 27, 'DASH READY  ·  AIR×1', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#7ef2d0',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.shieldText = this.add
      .text(372, 27, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#38bdf8',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.comboText = this.add
      .text(GAME.WIDTH - 24, 62, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(1, 0)
      .setDepth(DEPTH.hud);

    this.keycardText = this.add
      .text(24, 62, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#fbbf24',
      })
      .setOrigin(0, 0)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH / 2 + 40, 12, level?.name ?? '', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    this.timerText = this.add
      .text(GAME.WIDTH / 2 + 40, 32, '00:00.0', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud);

    this.aiBadge = this.add
      .text(GAME.WIDTH - 165, 27, 'AI: READY [H]', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#a5f3fc',
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.livesText = this.add
      .text(GAME.WIDTH - 86, 27, '', { fontFamily: GAME.FONT, fontSize: '19px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.muteBtn = this.add
      .text(GAME.WIDTH - 56, 27, sfx.muted ? '🔇' : '🔊', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        const muted = sfx.toggleMute();
        if (!muted) sfx.startBgm();
        this.muteBtn.setText(muted ? '🔇' : '🔊');
      });

    this.add
      .text(GAME.WIDTH - 24, 27, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    this.toast = this.add
      .text(GAME.WIDTH / 2, 82, '', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        color: '#ffffff',
        backgroundColor: '#0b1220dd',
        padding: { x: 14, y: 8 },
        align: 'center',
        wordWrap: { width: 640 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();

    this.unsubscribers.push(
      bus.on('coins:changed', () => {
        this.refreshStats();
        this.pulseText(this.coinsText);
      }),
      bus.on('score:changed', () => {
        this.refreshStats();
        this.pulseText(this.scoreText);
      }),
      bus.on('lives:changed', () => {
        this.refreshStats();
        this.pulseText(this.livesText);
      }),
      bus.on('timer:changed', ({ elapsedMs }) => this.timerText.setText(formatTimer(elapsedMs))),
      bus.on('dash:changed', ({ ready, airJumps }) => {
        this.dashText
          .setText(`${ready ? 'DASH READY' : 'DASH ····'}  ·  AIR×${airJumps}`)
          .setColor(ready ? '#7ef2d0' : '#94a3b8');
      }),
      bus.on('shield:changed', ({ active }) => {
        this.shieldText.setText(active ? '🛡SHIELD' : '');
      }),
      bus.on('combo:changed', ({ count }) => {
        if (count >= 2) {
          this.comboText.setText(`${count}× AIR COMBO!`);
          this.pulseText(this.comboText);
        } else {
          this.comboText.setText('');
        }
      }),
      bus.on('keycard:changed', ({ keys }) => {
        this.keycardText.setText(keys.length > 0 ? `KEY: ${keys.map((k) => k.toUpperCase()).join(',')}` : '');
      }),
      bus.on('boss:changed', (payload) => this.updateBossBar(payload)),
      bus.on('ai:status', ({ status, detail }) => {
        const color =
          status === 'live'
            ? '#7ef2d0'
            : status === 'thinking'
              ? '#ffd166'
              : status === 'fallback'
                ? '#9fb4cc'
                : '#a5f3fc';
        this.aiBadge.setText(detail ? `AI: ${detail}` : `AI: ${status.toUpperCase()}`).setColor(color);
      }),
      bus.on('toast', ({ text }) => {
        if (text) this.showToast(text);
      }),
    );

    if (level?.hint) {
      this.time.delayedCall(400, () => this.showToast(level.hint ?? ''));
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private updateBossBar(payload: { name: string; hp: number; maxHp: number } | null): void {
    if (!payload) {
      this.bossBarBg?.destroy();
      this.bossBarFill?.destroy();
      this.bossLabel?.destroy();
      this.bossBarBg = undefined;
      this.bossBarFill = undefined;
      this.bossLabel = undefined;
      return;
    }

    if (!this.bossBarBg) {
      this.bossLabel = this.add
        .text(GAME.WIDTH / 2, 66, payload.name, {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#fda4af',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.hud);

      this.bossBarBg = this.add
        .rectangle(GAME.WIDTH / 2, 84, 280, 10, 0x1e293b, 0.9)
        .setStrokeStyle(1, 0xf43f5e, 0.8)
        .setDepth(DEPTH.hud);

      this.bossBarFill = this.add
        .rectangle(GAME.WIDTH / 2 - 138, 84, 276, 6, 0xf43f5e, 1)
        .setOrigin(0, 0.5)
        .setDepth(DEPTH.hud + 1);
    }

    const ratio = Math.max(0, Math.min(1, payload.hp / Math.max(1, payload.maxHp)));
    this.bossBarFill?.setDisplaySize(276 * ratio, 6);
  }

  private pulseText(target: Phaser.GameObjects.Text): void {
    if (!target.active) return;
    this.tweens.killTweensOf(target);
    target.setScale(1.18);
    this.tweens.add({
      targets: target,
      scale: 1,
      duration: 140,
      ease: 'Quad.easeOut',
    });
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
    this.livesText.setText(filled + empty);
    const keys = [...gameState.keycards];
    this.keycardText.setText(keys.length > 0 ? `KEY: ${keys.map((k) => k.toUpperCase()).join(',')}` : '');
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    this.toastTimer?.remove(false);
    this.toast.setY(this.bossBarBg ? 116 : 82);
    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.toastTimer = this.time.delayedCall(4200, () => {
          if (this.toast.active) {
            this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
          }
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    const gameScene = this.scene.get(SCENES.GAME) as GameScene | undefined;
    if (gameScene && !gameScene.canPause()) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
