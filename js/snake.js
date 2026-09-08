// 蛇的資料結構與移動／成長／自撞判定
import { GRID_COLS, GRID_ROWS, INITIAL_SNAKE_LENGTH } from './config.js';

export const DIRECTIONS = {
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
};

export function isOpposite(a, b) {
  return DIRECTIONS[a].x === -DIRECTIONS[b].x && DIRECTIONS[a].y === -DIRECTIONS[b].y;
}

// 蛇初始重生位置，需與 levels.js 的 SAFE_ZONE 保持一致
const START_X = 5;
const START_Y = 12;
const START_DIRECTION = 'RIGHT';

export class Snake {
  constructor() {
    this.reset();
  }

  reset() {
    this.direction = START_DIRECTION;
    this.body = [];
    for (let i = 0; i < INITIAL_SNAKE_LENGTH; i++) {
      this.body.push({ x: START_X - i, y: START_Y });
    }
  }

  get head() {
    return this.body[0];
  }

  /**
   * 嘗試轉向；非法（180° 迴頭）則忽略，回傳是否轉向成功
   */
  setDirection(dir) {
    if (!DIRECTIONS[dir]) return false;
    if (isOpposite(dir, this.direction)) return false;
    this.direction = dir;
    return true;
  }

  /**
   * 依目前方向計算「下一步」頭部座標，不改變任何狀態。
   * ghostMode 為 true 時，超出邊界會從對側穿出。
   */
  peekNextHead(ghostMode = false) {
    const vec = DIRECTIONS[this.direction];
    let nx = this.head.x + vec.x;
    let ny = this.head.y + vec.y;
    if (ghostMode) {
      nx = (nx + GRID_COLS) % GRID_COLS;
      ny = (ny + GRID_ROWS) % GRID_ROWS;
    }
    return { x: nx, y: ny };
  }

  isOutOfBounds(pos) {
    return pos.x < 0 || pos.x >= GRID_COLS || pos.y < 0 || pos.y >= GRID_ROWS;
  }

  /**
   * 判斷候選頭部座標是否會撞到自己身體。
   * 若這一步不成長，尾端那一節會同時讓出，故移動到目前尾端位置不算自撞。
   */
  willSelfCollide(pos, grow) {
    const end = grow ? this.body.length : this.body.length - 1;
    for (let i = 0; i < end; i++) {
      if (this.body[i].x === pos.x && this.body[i].y === pos.y) return true;
    }
    return false;
  }

  /**
   * 實際套用移動：頭部推入新座標；grow 為 false 時彈出尾端（長度不變）
   */
  move(pos, grow) {
    this.body.unshift(pos);
    if (!grow) this.body.pop();
  }

  occupiesSet() {
    const set = new Set();
    for (const seg of this.body) set.add(`${seg.x},${seg.y}`);
    return set;
  }

  get length() {
    return this.body.length;
  }
}
