import Phaser from 'phaser';
import { GameScene } from '../scenes/GameScene';

export class Sun extends Phaser.GameObjects.Image {
  public scene: GameScene;
  private targetY: number = 0;
  private isFalling: boolean;
  private lifetime: number = 10000;
  private spawnTime: number;
  private isCollected: boolean = false;
  private hasLanded: boolean = false;
  private floatTimer: number = 0;
  private originalY: number = 0;

  constructor(scene: GameScene, x: number, y: number, isFalling: boolean = true) {
    super(scene, x, y, 'sun');
    
    this.scene = scene;
    this.isFalling = isFalling;
    this.spawnTime = scene.time.now;
    
    scene.add.existing(this);
    
    // 固定大小，不做缩放动画
    this.setScale(1);
    this.setOrigin(0.5, 0.5);
    
    this.setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => this.collect());
  }

  public setTargetY(y: number): void {
    this.targetY = y;
    this.originalY = y;
  }

  update(time: number, delta: number): void {
    if (!this.active || this.isCollected) return;
    
    // 下落
    if (this.isFalling && !this.hasLanded) {
      if (this.y < this.targetY) {
        this.y += 1.5;
      } else {
        this.hasLanded = true;
        this.originalY = this.y;
      }
    }
    
    // 落地后轻微上下浮动（不改变scale）
    if (this.hasLanded || !this.isFalling) {
      this.floatTimer += delta * 0.003;
      this.y = this.originalY + Math.sin(this.floatTimer) * 3;
    }
    
    // 超时闪烁
    const elapsed = time - this.spawnTime;
    if (elapsed > this.lifetime - 2000) {
      this.setAlpha(0.4 + Math.sin(elapsed * 0.01) * 0.6);
    }
    
    // 超时消失
    if (elapsed > this.lifetime) {
      this.destroy();
    }
  }

  private collect(): void {
    if (this.isCollected) return;
    this.isCollected = true;
    this.disableInteractive();
    
    // 简单的收集动画
    this.scene.tweens.add({
      targets: this,
      x: 50,
      y: 45,
      alpha: 0.5,
      duration: 300,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.scene.updateSunCount(25);
        this.destroy();
      }
    });
  }
}
