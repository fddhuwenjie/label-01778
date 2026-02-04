import { GameScene } from '../scenes/GameScene';
import { GAME_CONFIG } from '../config/gameConfig';

interface WaveConfig {
  zombies: { type: string; count: number; delay: number }[];
  spawnInterval: number;
}

export class WaveManager {
  private scene: GameScene;
  private currentWave: number = 0;
  private isActive: boolean = false;
  private isWaitingForNextWave: boolean = false;
  private waveTimer: Phaser.Time.TimerEvent | null = null;
  private totalZombiesSpawned: number = 0;
  private totalZombiesToSpawn: number = 0;
  private pendingDelays: number = 0;  // 追踪还有多少延迟生成器未触发
  
  // 降低难度的波次配置
  private waves: WaveConfig[] = [
    // 第1波：2个普通僵尸
    {
      zombies: [
        { type: 'normal', count: 2, delay: 0 },
      ],
      spawnInterval: 15000  // 15秒间隔
    },
    // 第2波：3个普通僵尸
    {
      zombies: [
        { type: 'normal', count: 3, delay: 0 },
      ],
      spawnInterval: 14000
    },
    // 第3波：普通+路障
    {
      zombies: [
        { type: 'normal', count: 2, delay: 0 },
        { type: 'conehead', count: 1, delay: 0 },
      ],
      spawnInterval: 14000
    },
    // 第4波
    {
      zombies: [
        { type: 'normal', count: 3, delay: 0 },
        { type: 'conehead', count: 1, delay: 0 },
      ],
      spawnInterval: 12000
    },
    // 第5波：引入铁桶
    {
      zombies: [
        { type: 'normal', count: 3, delay: 0 },
        { type: 'conehead', count: 2, delay: 0 },
        { type: 'buckethead', count: 1, delay: 0 },
      ],
      spawnInterval: 12000
    },
    // 第6波：最终波次
    {
      zombies: [
        { type: 'flag', count: 1, delay: 0 },
        { type: 'normal', count: 3, delay: 0 },
        { type: 'conehead', count: 2, delay: 0 },
        { type: 'buckethead', count: 1, delay: 0 },
      ],
      spawnInterval: 10000
    }
  ];

  constructor(scene: GameScene) {
    this.scene = scene;
  }

  public startWaves(): void {
    this.isActive = true;
    this.isWaitingForNextWave = false;
    this.currentWave = 0;
    this.startNextWave();
  }

  public stop(): void {
    this.isActive = false;
    this.isWaitingForNextWave = false;
    if (this.waveTimer) {
      this.waveTimer.destroy();
      this.waveTimer = null;
    }
  }

  public update(): void {
    if (!this.isActive) return;
    
    // 如果正在等待下一波，不做任何检查
    if (this.isWaitingForNextWave) return;
    
    // 检查当前波次是否完成
    const allZombiesDead = this.scene.zombies.getLength() === 0;
    const allSpawned = this.totalZombiesSpawned >= this.totalZombiesToSpawn;
    const waveComplete = allZombiesDead && allSpawned && this.totalZombiesToSpawn > 0;
    
    if (!waveComplete) return;
    
    // 波次完成，检查是否是最后一波
    const isLastWave = this.currentWave >= this.waves.length;
    
    if (isLastWave) {
      // 游戏胜利！
      this.isActive = false;
      this.scene.time.delayedCall(1000, () => {
        this.scene.gameOver(true);
      });
    } else {
      // 进入下一波
      this.isWaitingForNextWave = true;
      this.scene.time.delayedCall(4000, () => {
        this.isWaitingForNextWave = false;
        if (this.isActive) {
          this.startNextWave();
        }
      });
    }
  }

  private startNextWave(): void {
    if (this.currentWave >= this.waves.length) return;
    
    const wave = this.waves[this.currentWave];
    this.currentWave++;
    
    this.showWaveNotice();
    
    // 计算总数并直接构建生成队列
    this.totalZombiesToSpawn = wave.zombies.reduce((sum, z) => sum + z.count, 0);
    this.totalZombiesSpawned = 0;
    
    // 构建僵尸生成队列 - 直接加入，不使用延迟
    const spawnList: { type: string; row: number }[] = [];
    wave.zombies.forEach(zombieConfig => {
      for (let i = 0; i < zombieConfig.count; i++) {
        const row = Phaser.Math.Between(0, GAME_CONFIG.gridRows - 1);
        spawnList.push({ type: zombieConfig.type, row });
      }
    });
    
    // 打乱顺序，让不同类型僵尸混合出现
    this.shuffleArray(spawnList);
    
    // 按间隔逐个生成
    let spawnIndex = 0;
    this.waveTimer = this.scene.time.addEvent({
      delay: wave.spawnInterval,
      callback: () => {
        if (!this.isActive || spawnIndex >= spawnList.length) {
          if (this.waveTimer) {
            this.waveTimer.destroy();
            this.waveTimer = null;
          }
          return;
        }
        
        const zombieInfo = spawnList[spawnIndex];
        this.scene.spawnZombie(zombieInfo.type, zombieInfo.row);
        this.totalZombiesSpawned++;
        spawnIndex++;
      },
      loop: true
    });
    
    // 立即生成第一个僵尸
    if (spawnList.length > 0) {
      const firstZombie = spawnList[spawnIndex];
      this.scene.spawnZombie(firstZombie.type, firstZombie.row);
      this.totalZombiesSpawned++;
      spawnIndex++;
    }
  }

  private shuffleArray<T>(array: T[]): void {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
  }

  private showWaveNotice(): void {
    const width = this.scene.cameras.main.width;
    const height = this.scene.cameras.main.height;
    
    const isFinalWave = this.currentWave === this.waves.length;
    const waveText = isFinalWave 
      ? '🚨 最终波次！' 
      : `第 ${this.currentWave} / ${this.waves.length} 波`;
    
    const notice = this.scene.add.text(width / 2, height / 2, waveText, {
      fontSize: isFinalWave ? '52px' : '44px',
      fontFamily: 'Arial Black',
      color: isFinalWave ? '#FF4444' : '#FFEB3B',
      stroke: '#000000',
      strokeThickness: 6
    }).setOrigin(0.5).setAlpha(0).setDepth(1000);
    
    this.scene.tweens.add({
      targets: notice,
      alpha: 1,
      duration: 500,
      yoyo: true,
      hold: 2000,
      onComplete: () => notice.destroy()
    });
  }
}
