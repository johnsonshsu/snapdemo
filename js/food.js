// 食物與道具的生成、權重、生命週期
import {
  GRID_COLS,
  GRID_ROWS,
  POWERUP_TYPES,
  POWERUP_SPAWN_CHANCE,
  POWERUP_BLINK_BEFORE_MS,
} from './config.js';

// 道具出現權重：數值越大越常出現
const POWERUP_WEIGHTS = [
  { type: 'SPEED_UP', weight: 3 },
  { type: 'SLOW_DOWN', weight: 2 },
  { type: 'GHOST', weight: 2 },
  { type: 'GOLDEN', weight: 1 },
];

function pickWeightedPowerupType() {
  const total = POWERUP_WEIGHTS.reduce((sum, w) => sum + w.weight, 0);
  let roll = Math.random() * total;
  for (const entry of POWERUP_WEIGHTS) {
    if (roll < entry.weight) return entry.type;
    roll -= entry.weight;
  }
  return POWERUP_WEIGHTS[0].type;
}

export class FoodManager {
  constructor() {
    this.food = null;
    this.powerup = null;
  }

  /**
   * 從「可用空格集合」中隨機取一格；occupied 為 Set<"x,y">，
   * 需包含蛇身、障礙物與所有現存的食物／道具位置
   */
  getFreeCell(occupied) {
    const free = [];
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        const key = `${x},${y}`;
        if (!occupied.has(key)) free.push({ x, y });
      }
    }
    if (free.length === 0) return null;
    return free[Math.floor(Math.random() * free.length)];
  }

  reset(occupied) {
    this.powerup = null;
    this.spawnFood(occupied);
  }

  spawnFood(occupied) {
    const cell = this.getFreeCell(occupied);
    this.food = cell ? { x: cell.x, y: cell.y } : null;
    return this.food;
  }

  /**
   * 依機率嘗試生成道具；場上同時最多存在一個道具
   */
  trySpawnPowerup(occupied, now) {
    if (this.powerup) return null;
    if (Math.random() > POWERUP_SPAWN_CHANCE) return null;

    const cell = this.getFreeCell(occupied);
    if (!cell) return null;

    const typeKey = pickWeightedPowerupType();
    const def = POWERUP_TYPES[typeKey];
    this.powerup = {
      type: typeKey,
      x: cell.x,
      y: cell.y,
      spawnedAt: now,
      lifetimeMs: def.lifetimeMs,
    };
    return this.powerup;
  }

  /**
   * 檢查場上道具是否因存在時間到期而消失
   */
  update(now) {
    if (this.powerup && now - this.powerup.spawnedAt >= this.powerup.lifetimeMs) {
      this.powerup = null;
      return true;
    }
    return false;
  }

  isPowerupBlinking(now) {
    if (!this.powerup) return false;
    const remaining = this.powerup.lifetimeMs - (now - this.powerup.spawnedAt);
    return remaining <= POWERUP_BLINK_BEFORE_MS;
  }

  removePowerup() {
    this.powerup = null;
  }
}
