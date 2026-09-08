// 遊戲狀態機與主迴圈（固定時間步進）
import {
  DIFFICULTIES,
  GROWTH_STEP,
  INITIAL_SNAKE_LENGTH,
  MAX_FRAME_DELTA_MS,
  SCORE,
  POWERUP_TYPES,
} from './config.js';
import { Snake } from './snake.js';
import { FoodManager } from './food.js';
import { getLevel, parseObstacles } from './levels.js';
import * as audio from './audio.js';
import { getHighScore, setHighScore, addLeaderboardEntry } from './storage.js';

export const STATES = {
  IDLE: 'IDLE',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
};

const LEVEL_TRANSITION_MS = 1500;

export class Game {
  constructor({ renderer, input }) {
    this.renderer = renderer;
    this.input = input;

    this.state = STATES.IDLE;
    this.difficulty = 'NORMAL';
    this.snake = new Snake();
    this.foodManager = new FoodManager();
    this.levelIndex = 0;
    this.currentLevel = getLevel(0);
    this.obstacles = new Set();

    this.score = 0;
    this.highScore = getHighScore();
    this.combo = 0;
    this.lastEatTime = 0;

    this.speedEffect = null; // { type: 'SPEED_UP' | 'SLOW_DOWN', expiresAt }
    this.ghostEffect = null; // { expiresAt }
    this.ghostActive = false;

    this.tickInterval = DIFFICULTIES.NORMAL.tickInterval;
    this.accumulator = 0;
    this.lastFrameTime = 0;
    this.transitionUntil = null;
    this.rafId = null;
    this.prevBody = null;

    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.listeners = {};
    this._loop = this._loop.bind(this);
  }

  on(event, cb) {
    (this.listeners[event] ??= []).push(cb);
  }

  emit(event, payload) {
    (this.listeners[event] || []).forEach((cb) => cb(payload));
  }

  setDifficulty(diff) {
    if (this.state === STATES.IDLE && DIFFICULTIES[diff]) {
      this.difficulty = diff;
    }
  }

  start() {
    this.score = 0;
    this.combo = 0;
    this.lastEatTime = 0;
    this.levelIndex = 0;
    this.speedEffect = null;
    this.ghostEffect = null;
    this.ghostActive = false;
    this.transitionUntil = null;

    this._loadLevel(0);
    this.snake.reset();
    this.prevBody = this._cloneBody(this.snake.body);
    this.foodManager.reset(this._occupiedSet());

    this.tickInterval = this._computeTickInterval();
    this.accumulator = 0;
    this.lastFrameTime = performance.now();
    this.input.clearQueue();

    this.state = STATES.PLAYING;
    this.emit('stateChange', this.state);

    if (this.rafId === null) {
      this.rafId = requestAnimationFrame(this._loop);
    }
  }

  restart() {
    this.start();
  }

  pause() {
    if (this.state !== STATES.PLAYING) return;
    this.state = STATES.PAUSED;
    this.emit('stateChange', this.state);
  }

  resume() {
    if (this.state !== STATES.PAUSED) return;
    this.state = STATES.PLAYING;
    this.lastFrameTime = performance.now();
    this.accumulator = 0;
    // 暫停期間累積的方向輸入一律捨棄，避免繼續後蛇突然轉向
    this.input.clearQueue();
    this.emit('stateChange', this.state);
  }

  togglePause() {
    if (this.state === STATES.PLAYING) this.pause();
    else if (this.state === STATES.PAUSED) this.resume();
  }

  destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _loadLevel(index) {
    this.currentLevel = getLevel(index);
    this.obstacles = parseObstacles(this.currentLevel);
  }

  _occupiedSet() {
    const set = this.snake.occupiesSet();
    this.obstacles.forEach((k) => set.add(k));
    if (this.foodManager.food) set.add(`${this.foodManager.food.x},${this.foodManager.food.y}`);
    if (this.foodManager.powerup) set.add(`${this.foodManager.powerup.x},${this.foodManager.powerup.y}`);
    return set;
  }

  _cloneBody(body) {
    return body.map((s) => ({ ...s }));
  }

  _computeTickInterval() {
    const diff = DIFFICULTIES[this.difficulty];
    const growthSteps = Math.floor((this.snake.length - INITIAL_SNAKE_LENGTH) / GROWTH_STEP);
    let interval = Math.max(diff.minInterval, diff.tickInterval - growthSteps * diff.accelPerGrowth);
    if (this.speedEffect) {
      interval *= POWERUP_TYPES[this.speedEffect.type].tickMultiplier;
    }
    return interval;
  }

  _updateEffects(now) {
    if (this.speedEffect && now >= this.speedEffect.expiresAt) {
      this.speedEffect = null;
    }
    if (this.ghostEffect && now >= this.ghostEffect.expiresAt) {
      this.ghostEffect = null;
      this.ghostActive = false;
    }
  }

  _loop(now) {
    this.rafId = requestAnimationFrame(this._loop);
    if (this.state === STATES.PLAYING) {
      this._advance(now);
    } else {
      this.lastFrameTime = now;
    }
    this._render(now);
  }

  _advance(now) {
    let delta = now - this.lastFrameTime;
    this.lastFrameTime = now;
    if (delta > MAX_FRAME_DELTA_MS) delta = MAX_FRAME_DELTA_MS;

    if (this.transitionUntil !== null) {
      if (now < this.transitionUntil) return;
      this.transitionUntil = null;
      this.accumulator = 0;
      return;
    }

    this.accumulator += delta;
    this.tickInterval = this._computeTickInterval();
    this.foodManager.update(now);
    this._updateEffects(now);

    while (this.accumulator >= this.tickInterval && this.state === STATES.PLAYING) {
      this._step(now);
      this.accumulator -= this.tickInterval;
    }
  }

  /**
   * 一次邏輯步進：解析方向佇列（丟棄非法 180° 迴頭）→ 移動 → 碰撞判定 → 進食/道具 → 過關判定
   */
  _step(now) {
    let dir = this.input.dequeueDirection();
    while (dir) {
      if (this.snake.setDirection(dir)) break;
      dir = this.input.dequeueDirection();
    }

    this.prevBody = this._cloneBody(this.snake.body);

    const ghostActive = this.ghostActive;
    const nextHead = this.snake.peekNextHead(ghostActive);

    if (!ghostActive && this.snake.isOutOfBounds(nextHead)) {
      this._gameOver();
      return;
    }

    const food = this.foodManager.food;
    const powerup = this.foodManager.powerup;
    const foodHit = !!food && food.x === nextHead.x && food.y === nextHead.y;
    const powerupHit = !!powerup && powerup.x === nextHead.x && powerup.y === nextHead.y;
    const grow = foodHit;

    if (this.snake.willSelfCollide(nextHead, grow)) {
      this._gameOver();
      return;
    }
    if (this.obstacles.has(`${nextHead.x},${nextHead.y}`)) {
      this._gameOver();
      return;
    }

    this.snake.move(nextHead, grow);

    if (foodHit) this._onEatFood(now);
    if (powerupHit) this._onEatPowerup(now);
    if (foodHit) this.foodManager.trySpawnPowerup(this._occupiedSet(), now);

    if (this.snake.length >= this.currentLevel.targetLength) {
      this._onLevelClear(now);
    }
  }

  _onEatFood(now) {
    if (this.lastEatTime && now - this.lastEatTime <= SCORE.COMBO_WINDOW_MS) {
      this.combo = Math.min(this.combo + 1, SCORE.COMBO_MAX);
    } else {
      this.combo = 0;
    }
    this.lastEatTime = now;

    const comboMultiplier = 1 + this.combo * SCORE.COMBO_STEP;
    const diffMultiplier = DIFFICULTIES[this.difficulty].scoreMultiplier;
    const speedBoost = this.speedEffect && this.speedEffect.type === 'SPEED_UP'
      ? POWERUP_TYPES.SPEED_UP.scoreMultiplier
      : 1;
    const gained = Math.round(SCORE.FOOD * diffMultiplier * comboMultiplier * speedBoost);
    this.score += gained;

    audio.playEat();
    this.foodManager.spawnFood(this._occupiedSet());
    this.emit('eat', { gained, combo: this.combo, comboMultiplier });
  }

  _onEatPowerup(now) {
    const pu = this.foodManager.powerup;
    if (!pu) return;
    const def = POWERUP_TYPES[pu.type];
    this.foodManager.removePowerup();
    audio.playPowerup();

    if (pu.type === 'GOLDEN') {
      const diffMultiplier = DIFFICULTIES[this.difficulty].scoreMultiplier;
      this.score += Math.round(SCORE.GOLDEN * diffMultiplier);
    } else if (pu.type === 'SPEED_UP' || pu.type === 'SLOW_DOWN') {
      this.speedEffect = { type: pu.type, expiresAt: now + def.effectMs };
    } else if (pu.type === 'GHOST') {
      this.ghostEffect = { expiresAt: now + def.effectMs };
      this.ghostActive = true;
    }
    this.emit('powerup', { type: pu.type });
  }

  _onLevelClear(now) {
    const clearedLevelNumber = this.levelIndex + 1;
    this.score += SCORE.LEVEL_CLEAR * clearedLevelNumber;
    audio.playLevelUp();

    this.levelIndex += 1;
    const next = getLevel(this.levelIndex);
    this._loadLevel(this.levelIndex);

    this.snake.reset();
    this.speedEffect = null;
    this.ghostEffect = null;
    this.ghostActive = false;
    this.combo = 0;
    this.lastEatTime = 0;
    this.prevBody = this._cloneBody(this.snake.body);
    this.foodManager.reset(this._occupiedSet());

    this.transitionUntil = now + LEVEL_TRANSITION_MS;

    this.emit('levelClear', {
      clearedLevelNumber,
      nextLevelNumber: this.levelIndex + 1,
      nextLevelName: next.name,
      durationMs: LEVEL_TRANSITION_MS,
    });
  }

  _gameOver() {
    this.state = STATES.GAME_OVER;
    audio.playGameOver();

    const isNewRecord = this.score > this.highScore;
    if (isNewRecord) {
      this.highScore = this.score;
      setHighScore(this.score);
    }
    const leaderboard = addLeaderboardEntry({
      score: this.score,
      difficulty: this.difficulty,
      level: this.levelIndex + 1,
      date: new Date().toISOString(),
    });

    this.emit('gameOver', { score: this.score, isNewRecord, leaderboard });
    this.emit('stateChange', this.state);
  }

  _effectSnapshot(now) {
    if (this.speedEffect) {
      const def = POWERUP_TYPES[this.speedEffect.type];
      return { label: def.label, remaining: this.speedEffect.expiresAt - now, total: def.effectMs };
    }
    if (this.ghostEffect) {
      const def = POWERUP_TYPES.GHOST;
      return { label: def.label, remaining: this.ghostEffect.expiresAt - now, total: def.effectMs };
    }
    return null;
  }

  _render(now) {
    const alpha = this.tickInterval > 0 ? Math.min(this.accumulator / this.tickInterval, 1) : 0;
    this.renderer.render({
      snakeBody: this.snake.body,
      prevSnakeBody: this.prevBody,
      direction: this.snake.direction,
      obstacles: this.obstacles,
      food: this.foodManager.food,
      powerup: this.foodManager.powerup,
      powerupBlinking: this.foodManager.isPowerupBlinking(now),
      ghostActive: this.ghostActive,
      alpha,
      reducedMotion: this.reducedMotion,
      now,
    });

    this.emit('frame', {
      score: this.score,
      highScore: this.highScore,
      length: this.snake.length,
      levelNumber: this.levelIndex + 1,
      effect: this._effectSnapshot(now),
    });
  }
}
