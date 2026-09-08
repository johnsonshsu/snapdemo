// 全域常數：格數、速度表、分數、道具參數、色票 key 等
export const GRID_COLS = 24;
export const GRID_ROWS = 24;

export const DIFFICULTIES = {
  EASY: { label: '簡單', tickInterval: 180, accelPerGrowth: 5, minInterval: 100, scoreMultiplier: 1.0 },
  NORMAL: { label: '普通', tickInterval: 140, accelPerGrowth: 8, minInterval: 80, scoreMultiplier: 1.5 },
  HARD: { label: '困難', tickInterval: 100, accelPerGrowth: 10, minInterval: 60, scoreMultiplier: 2.0 },
};

export const GROWTH_STEP = 5; // 每成長幾格觸發一次加速

export const SCORE = {
  FOOD: 10,
  GOLDEN: 50,
  LEVEL_CLEAR: 100,
  COMBO_WINDOW_MS: 3000,
  COMBO_MAX: 5,
  COMBO_STEP: 0.1,
};

export const INITIAL_SNAKE_LENGTH = 3;

export const POWERUP_SPAWN_CHANCE = 0.25; // 每次進食後生成道具的機率
export const POWERUP_MAX_ACTIVE = 1;

export const POWERUP_TYPES = {
  SPEED_UP: {
    key: 'SPEED_UP',
    label: '加速',
    color: 'var(--powerup-speed)',
    lifetimeMs: 8000,
    effectMs: 5000,
    tickMultiplier: 0.6,
    scoreMultiplier: 1.5,
  },
  SLOW_DOWN: {
    key: 'SLOW_DOWN',
    label: '減速',
    color: 'var(--powerup-slow)',
    lifetimeMs: 8000,
    effectMs: 5000,
    tickMultiplier: 1.5,
    scoreMultiplier: 1,
  },
  GHOST: {
    key: 'GHOST',
    label: '穿牆',
    color: 'var(--powerup-ghost)',
    lifetimeMs: 8000,
    effectMs: 8000,
  },
  GOLDEN: {
    key: 'GOLDEN',
    label: '金蘋果',
    color: 'var(--powerup-golden)',
    lifetimeMs: 6000,
    effectMs: 0, // 立即生效，不需持續
  },
};

export const POWERUP_BLINK_BEFORE_MS = 2000; // 消失前幾毫秒開始閃爍

export const MAX_FRAME_DELTA_MS = 250; // 單幀 delta 上限，避免分頁切回時補算過多 tick

export const LEADERBOARD_SIZE = 5;

export const STORAGE_KEYS = {
  HIGH_SCORE: 'snake.highScore',
  LEADERBOARD: 'snake.leaderboard',
  SETTINGS: 'snake.settings',
};

export const DEFAULT_SETTINGS = {
  difficulty: 'NORMAL',
  soundEnabled: true,
  theme: 'dark',
};

export const SWIPE_MIN_DISTANCE = 30; // px
export const DIRECTION_QUEUE_MAX = 2;
