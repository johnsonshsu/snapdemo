// 所有 Canvas 繪圖：背景、障礙物、食物／道具、蛇身、特效、DPI 處理
import { GRID_COLS, GRID_ROWS } from './config.js';

const COLOR_VARS = [
  'grid-a', 'grid-b', 'snake-head', 'snake-body', 'food',
  'powerup-speed', 'powerup-slow', 'powerup-ghost', 'powerup-golden',
  'obstacle', 'accent',
];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.colors = {};
    this.cssWidth = 0;
    this.cssHeight = 0;
    this.cellSize = 0;
    this.refreshColors();
    this.resize();
    if (this.cssWidth === 0 || !this.colors['grid-a']) {
      // 建構當下版面或樣式表可能尚未套用完成，下一影格重新量測／讀色一次
      requestAnimationFrame(() => {
        this.refreshColors();
        this.resize();
        if (this._lastState) this.render(this._lastState);
      });
    }
  }

  refreshColors() {
    const style = getComputedStyle(document.documentElement);
    COLOR_VARS.forEach((name) => {
      this.colors[name] = style.getPropertyValue(`--${name}`).trim();
    });
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const newWidth = Math.round(rect.width * dpr);
    const newHeight = Math.round(rect.height * dpr);

    // 設定 canvas.width／height 屬性一律會清空既有畫面內容，
    // 即使數值未變也一樣；若尺寸沒變就不重設，避免無謂清空畫布
    const sizeChanged = newWidth !== this.canvas.width || newHeight !== this.canvas.height;

    this.cssWidth = rect.width;
    this.cssHeight = rect.height;
    this.cellSize = rect.width / GRID_COLS;

    if (!sizeChanged) return;

    this.canvas.width = newWidth;
    this.canvas.height = newHeight;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 尺寸確實變動，畫布已被清空，若有上一次的畫面狀態就立即重繪，避免留白
    if (this._lastState) this.render(this._lastState);
  }

  _cellRect(x, y) {
    return {
      px: x * this.cellSize,
      py: y * this.cellSize,
      size: this.cellSize,
    };
  }

  _drawBackground() {
    const { ctx, colors, cellSize } = this;
    for (let y = 0; y < GRID_ROWS; y++) {
      for (let x = 0; x < GRID_COLS; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? colors['grid-a'] : colors['grid-b'];
        ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
      }
    }
  }

  _drawObstacles(obstacles) {
    const { ctx, colors, cellSize } = this;
    ctx.fillStyle = colors.obstacle;
    const pad = cellSize * 0.06;
    obstacles.forEach((key) => {
      const [x, y] = key.split(',').map(Number);
      ctx.fillRect(x * cellSize + pad, y * cellSize + pad, cellSize - pad * 2, cellSize - pad * 2);
    });
  }

  _roundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  _drawFood(food) {
    if (!food) return;
    const { ctx, colors, cellSize } = this;
    const cx = food.x * cellSize + cellSize / 2;
    const cy = food.y * cellSize + cellSize / 2;
    ctx.fillStyle = colors.food;
    ctx.beginPath();
    ctx.arc(cx, cy, cellSize * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawPowerup(powerup, blinking, now) {
    if (!powerup) return;
    const { ctx, colors, cellSize } = this;
    const colorKey = {
      SPEED_UP: 'powerup-speed',
      SLOW_DOWN: 'powerup-slow',
      GHOST: 'powerup-ghost',
      GOLDEN: 'powerup-golden',
    }[powerup.type];

    let alpha = 1;
    if (blinking) {
      alpha = 0.4 + 0.6 * Math.abs(Math.sin(now / 120));
    }

    const cx = powerup.x * cellSize + cellSize / 2;
    const cy = powerup.y * cellSize + cellSize / 2;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colors[colorKey] || colors.accent;
    ctx.beginPath();
    ctx.moveTo(cx, cy - cellSize * 0.34);
    ctx.lineTo(cx + cellSize * 0.34, cy);
    ctx.lineTo(cx, cy + cellSize * 0.34);
    ctx.lineTo(cx - cellSize * 0.34, cy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _lerp(a, b, t) {
    return a + (b - a) * t;
  }

  _drawSnake(body, prevBody, alpha, ghostActive, reducedMotion, direction) {
    const { ctx, colors, cellSize } = this;
    const useInterp = !reducedMotion && prevBody && prevBody.length === body.length;

    ctx.save();
    if (ghostActive) {
      ctx.shadowColor = colors['powerup-ghost'];
      ctx.shadowBlur = cellSize * 0.6;
    }

    for (let i = body.length - 1; i >= 0; i--) {
      const seg = body[i];
      let x = seg.x;
      let y = seg.y;
      if (useInterp) {
        const prev = prevBody[i];
        // 若座標差距過大（例如穿牆瞬移），不做內插，直接使用目前座標
        if (Math.abs(prev.x - seg.x) <= 1 && Math.abs(prev.y - seg.y) <= 1) {
          x = this._lerp(prev.x, seg.x, alpha);
          y = this._lerp(prev.y, seg.y, alpha);
        }
      }
      const px = x * cellSize;
      const py = y * cellSize;
      const pad = cellSize * 0.08;
      ctx.fillStyle = i === 0 ? colors['snake-head'] : colors['snake-body'];
      this._roundRect(px + pad, py + pad, cellSize - pad * 2, cellSize - pad * 2, cellSize * 0.28);
      ctx.fill();
    }
    ctx.restore();

    // 蛇頭眼睛
    if (body.length > 0) {
      const head = body[0];
      const hx = head.x * cellSize;
      const hy = head.y * cellSize;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      const eyeR = cellSize * 0.07;
      const offsets = this._eyeOffsets(direction);
      offsets.forEach(([ox, oy]) => {
        ctx.beginPath();
        ctx.arc(hx + cellSize * ox, hy + cellSize * oy, eyeR, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  _eyeOffsets(direction) {
    // 依移動方向決定眼睛位置，落在頭部前緣兩側
    switch (direction) {
      case 'UP': return [[0.28, 0.28], [0.72, 0.28]];
      case 'DOWN': return [[0.28, 0.72], [0.72, 0.72]];
      case 'LEFT': return [[0.28, 0.28], [0.28, 0.72]];
      case 'RIGHT': default: return [[0.72, 0.28], [0.72, 0.72]];
    }
  }

  clear() {
    this.ctx.clearRect(0, 0, this.cssWidth, this.cssHeight);
  }

  render(state) {
    this._lastState = state;
    const { snakeBody, prevSnakeBody, direction, obstacles, food, powerup, powerupBlinking, ghostActive, alpha, reducedMotion, now } = state;
    this.clear();
    this._drawBackground();
    this._drawObstacles(obstacles);
    this._drawFood(food);
    this._drawPowerup(powerup, powerupBlinking, now);
    this._drawSnake(snakeBody, prevSnakeBody, alpha, ghostActive, reducedMotion, direction);
  }
}
