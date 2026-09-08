// 鍵盤／觸控滑動／虛擬方向鍵，含方向緩衝佇列
import { DIRECTION_QUEUE_MAX, SWIPE_MIN_DISTANCE } from './config.js';

const KEY_TO_DIRECTION = {
  ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT',
  w: 'UP', s: 'DOWN', a: 'LEFT', d: 'RIGHT',
  W: 'UP', S: 'DOWN', A: 'LEFT', D: 'RIGHT',
};

const NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Spacebar']);

export class InputManager {
  /**
   * @param {Object} opts
   * @param {HTMLElement} opts.swipeTarget - 接收滑動手勢的元素（遊戲區）
   * @param {HTMLElement} [opts.dpadTarget] - 虛擬方向鍵容器，內含 [data-dir] 按鈕
   * @param {() => void} opts.onPauseToggle
   * @param {() => void} opts.onStartOrRestart
   * @param {() => void} opts.onMuteToggle
   * @param {() => boolean} opts.isPlaying - 目前是否處於 PLAYING，決定是否吃掉方向鍵預設行為
   */
  constructor({ swipeTarget, dpadTarget, onPauseToggle, onStartOrRestart, onMuteToggle, isPlaying }) {
    this.queue = [];
    this.onPauseToggle = onPauseToggle;
    this.onStartOrRestart = onStartOrRestart;
    this.onMuteToggle = onMuteToggle;
    this.isPlaying = isPlaying || (() => false);

    this._bindKeyboard();
    if (swipeTarget) this._bindSwipe(swipeTarget);
    if (dpadTarget) this._bindDpad(dpadTarget);
  }

  pushDirection(dir) {
    if (this.queue.length >= DIRECTION_QUEUE_MAX) return;
    if (this.queue[this.queue.length - 1] === dir) return;
    this.queue.push(dir);
  }

  /**
   * 每個邏輯 tick 呼叫一次，取出佇列前端方向（呼叫端負責過濾 180° 迴頭）
   */
  dequeueDirection() {
    return this.queue.shift() || null;
  }

  clearQueue() {
    this.queue = [];
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (NAV_KEYS.has(e.key) && this.isPlaying()) {
        e.preventDefault();
      }
      const dir = KEY_TO_DIRECTION[e.key];
      if (dir) {
        this.pushDirection(dir);
        return;
      }
      if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        this.onPauseToggle?.();
        return;
      }
      if (e.key === 'Enter') {
        this.onStartOrRestart?.();
        return;
      }
      if (e.key === 'm' || e.key === 'M') {
        this.onMuteToggle?.();
      }
    });
  }

  _bindSwipe(target) {
    let startX = 0;
    let startY = 0;
    let tracking = false;

    target.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      tracking = true;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }, { passive: true });

    target.addEventListener('touchend', (e) => {
      if (!tracking) return;
      tracking = false;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      if (Math.max(absX, absY) < SWIPE_MIN_DISTANCE) return;
      if (absX > absY) {
        this.pushDirection(dx > 0 ? 'RIGHT' : 'LEFT');
      } else {
        this.pushDirection(dy > 0 ? 'DOWN' : 'UP');
      }
    }, { passive: true });
  }

  _bindDpad(container) {
    container.querySelectorAll('[data-dir]').forEach((btn) => {
      const fire = (e) => {
        e.preventDefault();
        this.pushDirection(btn.dataset.dir);
      };
      btn.addEventListener('click', fire);
      btn.addEventListener('touchstart', fire, { passive: false });
    });
  }
}
