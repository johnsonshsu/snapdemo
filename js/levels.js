// 關卡（障礙物佈局）定義與載入
// 地圖以字元陣列表示：'#' = 障礙物、'.' = 空格
// 為避免障礙物生成於蛇的初始位置，所有版面產生時會避開「重生安全區」
import { GRID_COLS, GRID_ROWS } from './config.js';

// 蛇初始重生安全區（見 snake.js 的初始位置設定），產生地圖時一律避開此區塊
const SAFE_ZONE = { minX: 0, maxX: 9, minY: 9, maxY: 15 };

function inSafeZone(x, y) {
  return x >= SAFE_ZONE.minX && x <= SAFE_ZONE.maxX && y >= SAFE_ZONE.minY && y <= SAFE_ZONE.maxY;
}

function emptyGrid() {
  return Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill('.'));
}

function wall(grid, x, y) {
  if (x < 0 || x >= GRID_COLS || y < 0 || y >= GRID_ROWS) return;
  if (inSafeZone(x, y)) return;
  grid[y][x] = '#';
}

function hLine(grid, y, x1, x2, gaps = []) {
  for (let x = x1; x <= x2; x++) {
    if (gaps.includes(x)) continue;
    wall(grid, x, y);
  }
}

function vLine(grid, x, y1, y2, gaps = []) {
  for (let y = y1; y <= y2; y++) {
    if (gaps.includes(y)) continue;
    wall(grid, x, y);
  }
}

function block(grid, x1, y1, x2, y2) {
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      wall(grid, x, y);
    }
  }
}

function toRows(grid) {
  return grid.map((row) => row.join(''));
}

function buildLevel1() {
  // 十字路口：兩條水平橫桿 + 一條垂直縱桿，皆留有缺口供通行
  const grid = emptyGrid();
  hLine(grid, 6, 4, 19, [11, 12]);
  hLine(grid, 18, 4, 19, [11, 12]);
  vLine(grid, 17, 3, 20, [11, 12]);
  return toRows(grid);
}

function buildLevel2() {
  // 四角碉堡：四個角落各一個 3x3 方塊
  const grid = emptyGrid();
  block(grid, 3, 3, 5, 5);
  block(grid, 18, 3, 20, 5);
  block(grid, 3, 18, 5, 20);
  block(grid, 18, 18, 20, 20);
  return toRows(grid);
}

function buildLevel3() {
  // 迷宮迴廊：內外兩圈框型走廊，皆留有缺口
  const grid = emptyGrid();
  // 外圈
  hLine(grid, 2, 2, 21, [11, 12]);
  hLine(grid, 21, 2, 21, [11, 12]);
  vLine(grid, 2, 2, 21, [9, 10, 11, 12, 13, 14, 15]);
  vLine(grid, 21, 2, 21, [11, 12]);
  // 內圈
  hLine(grid, 9, 8, 15, [11, 12]);
  hLine(grid, 14, 8, 15, [11, 12]);
  vLine(grid, 8, 9, 14, []);
  vLine(grid, 15, 9, 14, []);
  return toRows(grid);
}

export const LEVELS = [
  { name: '空曠平原', targetLength: 10, map: null },
  { name: '十字路口', targetLength: 15, map: buildLevel1() },
  { name: '四角碉堡', targetLength: 20, map: buildLevel2() },
  { name: '迷宮迴廊', targetLength: 25, map: buildLevel3() },
];

/**
 * 將關卡的字串地圖解析為障礙物座標集合（"x,y" 字串），供 O(1) 碰撞查詢
 */
export function parseObstacles(level) {
  const set = new Set();
  if (!level.map) return set;
  if (level.map.length !== GRID_ROWS) {
    throw new Error(`關卡「${level.name}」地圖列數 ${level.map.length} 與 GRID_ROWS ${GRID_ROWS} 不符`);
  }
  level.map.forEach((row, y) => {
    if (row.length !== GRID_COLS) {
      throw new Error(`關卡「${level.name}」第 ${y} 列長度 ${row.length} 與 GRID_COLS ${GRID_COLS} 不符`);
    }
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '#') set.add(`${x},${y}`);
    }
  });
  return set;
}

export function getLevel(index) {
  return LEVELS[index % LEVELS.length];
}
