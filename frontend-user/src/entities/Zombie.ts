import Phaser from 'phaser';
import { ZOMBIE_CONFIG, GAME_CONFIG } from '../config/gameConfig';
import { GameScene } from '../scenes/GameScene';
import { Plant } from './Plant';

export class Zombie extends Phaser.GameObjects.Image {
  public scene: GameScene;
  public zombieType: string;
  public row: number;
  public health: number;
  public maxHealth: number;
  public speed: number;
  public damage: number;
  
  private config: typeof ZOMBIE_CONFIG[string];
  private isEating: boolean = false;
  private targetPlant: Plant | null = null;
  private eatTimer: Phaser.Time.TimerEvent | null = null;
  private slowMultiplier: number = 1;
  private slowTimer: Phaser.Time.TimerEvent | null = null;
  private healthBar: Phaser.GameObjects.Graphics;
  private isEnraged: boolean = false;
  private animTimer: number = 0;
  private baseY: number;

  constructor(scene: GameScene, x: number, y: number, zombieType: string, row: number) {
    super(scene, x, y, `zombie_${zombieType}`);
    
    this.scene = scene;
    this.zombieType = zombieType;
    this.row = row;
    this.config = ZOMBIE_CONFIG[zombieType];
    this.health = this.config.health;
    this.maxHealth = this.config.health;
    this.speed = this.config.speed;
    this.damage = this.config.damage;
    this.baseY = y;
    
    scene.add.existing(this);
    
    // 固定大小
    this.setScale(1);
    this.setOrigin(0.5, 0.5);
    
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(40, 60);
    body.setOffset(12, 10);
    
    this.healthBar = scene.add.graphics();
  }

  private updateHealthBar(): void {
    if (!this.healthBar || !this.active) return;
    
    this.healthBar.clear();
    
    if (this.health >= this.maxHealth) return;
    
    const width = 50;
    const height = 5;
    const x = this.x - width / 2;
    const y = this.y - 48;
    
    this.healthBar.fillStyle(0x000000, 0.5);
    this.healthBar.fillRect(x, y, width, height);
    
    const healthPercent = this.health / this.maxHealth;
    const color = healthPercent > 0.5 ? 0xFF5252 : healthPercent > 0.25 ? 0xFF9800 : 0x8B0000;
    this.healthBar.fillStyle(color, 1);
    this.healthBar.fillRect(x + 1, y + 1, (width - 2) * healthPercent, height - 2);
  }

  update(_time: number, delta: number): void {
    if (!this.active) return;
    
    this.updateHealthBar();
    this.animTimer += delta;
    
    // 简单的上下摇动动画（不改变scale）
    const walkBob = Math.sin(this.animTimer * 0.008) * 2;
    this.y = this.baseY + walkBob;
    
    if (this.isEating) {
      return;
    }
    
    // 移动
    const actualSpeed = this.speed * this.slowMultiplier * (delta / 1000);
    this.x -= actualSpeed;
    
    this.checkPlantCollision();
  }

  private checkPlantCollision(): void {
    const col = Math.floor((this.x - GAME_CONFIG.gridOffsetX) / GAME_CONFIG.cellWidth);
    
    if (col >= 0 && col < GAME_CONFIG.gridCols) {
      const plant = this.scene.getPlantAt(this.row, col);
      
      if (plant && Math.abs(this.x - plant.x) < 30) {
        this.startEating(plant);
      }
    }
  }

  private startEating(plant: Plant): void {
    // 防止重复调用
    if (this.isEating) return;
    
    this.isEating = true;
    this.targetPlant = plant;
    
    // 清理可能存在的旧定时器
    if (this.eatTimer) {
      this.eatTimer.destroy();
      this.eatTimer = null;
    }
    
    this.eatTimer = this.scene.time.addEvent({
      delay: 1000,
      callback: () => {
        if (!this.active) {
          this.stopEating();
          return;
        }
        if (this.targetPlant && this.targetPlant.active) {
          this.targetPlant.takeDamage(this.damage);
        } else {
          this.stopEating();
        }
      },
      loop: true
    });
  }

  private stopEating(): void {
    this.isEating = false;
    this.targetPlant = null;
    
    if (this.eatTimer) {
      this.eatTimer.destroy();
      this.eatTimer = null;
    }
  }

  public takeDamage(damage: number): void {
    this.health -= damage;
    
    // 简单的受伤闪烁
    this.setTint(0xFF6666);
    this.scene.time.delayedCall(100, () => {
      if (this.active) {
        this.clearTint();
        if (this.slowMultiplier < 1) {
          this.setTint(0x88CCFF);
        }
      }
    });
    
    // 报纸僵尸愤怒
    if (this.zombieType === 'newspaper' && !this.isEnraged) {
      if (this.health <= (this.config.enrageHealth || 100)) {
        this.enrage();
      }
    }
    
    if (this.health <= 0) {
      this.die();
    }
  }

  private enrage(): void {
    this.isEnraged = true;
    this.speed = this.config.enrageSpeed || this.speed * 2;
    this.setTint(0xFFAAAA);
  }

  public applySlow(slowPercent: number): void {
    this.slowMultiplier = slowPercent;
    this.setTint(0x88CCFF);
    
    if (this.slowTimer) {
      this.slowTimer.destroy();
    }
    
    this.slowTimer = this.scene.time.delayedCall(3000, () => {
      this.slowMultiplier = 1;
      if (this.active && !this.isEnraged) {
        this.clearTint();
      }
    });
  }

  private die(): void {
    if (this.eatTimer) {
      this.eatTimer.destroy();
      this.eatTimer = null;
    }
    if (this.slowTimer) {
      this.slowTimer.destroy();
      this.slowTimer = null;
    }
    if (this.healthBar) {
      this.healthBar.destroy();
      this.healthBar = null!;
    }
    this.destroy();
  }

  destroy(fromScene?: boolean): void {
    if (this.healthBar) {
      this.healthBar.destroy();
      this.healthBar = null!;
    }
    if (this.eatTimer) {
      this.eatTimer.destroy();
      this.eatTimer = null;
    }
    if (this.slowTimer) {
      this.slowTimer.destroy();
      this.slowTimer = null;
    }
    super.destroy(fromScene);
  }
}
