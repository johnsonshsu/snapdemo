// 進入點：組裝各模組、綁定 UI 事件
import { Renderer } from './renderer.js';
import { InputManager } from './input.js';
import { Game, STATES } from './game.js';
import { getSettings, setSettings } from './storage.js';
import * as audio from './audio.js';
import { POWERUP_TYPES } from './config.js';

const $ = (sel) => document.querySelector(sel);

const els = {
  soundToggle: $('#soundToggle'),
  themeToggle: $('#themeToggle'),
  scoreValue: $('#scoreValue'),
  highScoreValue: $('#highScoreValue'),
  lengthValue: $('#lengthValue'),
  levelValue: $('#levelValue'),
  powerupStatus: $('#powerupStatus'),
  powerupLabel: $('#powerupLabel'),
  powerupBarFill: $('#powerupBarFill'),
  canvas: $('#gameCanvas'),
  gameArea: $('.game-area'),
  gameStatusText: $('#gameStatusText'),

  startOverlay: $('#startOverlay'),
  startHighScore: $('#startHighScore'),
  difficultyRadios: document.querySelectorAll('input[name="difficulty"]'),
  startBtn: $('#startBtn'),

  pauseOverlay: $('#pauseOverlay'),
  resumeBtn: $('#resumeBtn'),
  restartFromPauseBtn: $('#restartFromPauseBtn'),

  levelUpOverlay: $('#levelUpOverlay'),
  levelUpTitle: $('#levelUpTitle'),
  levelUpNext: $('#levelUpNext'),

  gameOverOverlay: $('#gameOverOverlay'),
  finalScore: $('#finalScore'),
  newRecordBadge: $('#newRecordBadge'),
  leaderboardList: $('#leaderboardList'),
  restartBtn: $('#restartBtn'),

  pauseBtn: $('#pauseBtn'),
  restartBtn2: $('#restartBtn2'),
  dpad: document.querySelector('.dpad'),
};

const DIFFICULTY_LABEL = { EASY: '簡單', NORMAL: '普通', HARD: '困難' };

// ===== 設定初始化（主題／音效／難度）=====
const settings = getSettings();
applyTheme(settings.theme);
audio.setMuted(!settings.soundEnabled);
updateSoundIcon();
els.difficultyRadios.forEach((r) => {
  r.checked = r.value === settings.difficulty;
});

// ===== 建立核心模組 =====
const renderer = new Renderer(els.canvas);
const game = new Game({ renderer, input: null }); // input 稍後補上，避免循環相依

const input = new InputManager({
  swipeTarget: els.gameArea,
  dpadTarget: els.dpad,
  isPlaying: () => game.state === STATES.PLAYING,
  onPauseToggle: () => {
    unlockAudio();
    if (game.state === STATES.PLAYING || game.state === STATES.PAUSED) game.togglePause();
  },
  onStartOrRestart: () => {
    unlockAudio();
    if (game.state === STATES.IDLE) startGame();
    else if (game.state === STATES.GAME_OVER) startGame();
  },
  onMuteToggle: toggleSound,
});
game.input = input;

els.startHighScore.textContent = game.highScore;
els.highScoreValue.textContent = game.highScore;

// ===== Game 事件綁定 =====
game.on('stateChange', (state) => {
  els.startOverlay.hidden = state !== STATES.IDLE;
  els.pauseOverlay.hidden = state !== STATES.PAUSED;

  els.pauseBtn.textContent = state === STATES.PAUSED ? '繼續' : '暫停';
  els.pauseBtn.disabled = state === STATES.IDLE || state === STATES.GAME_OVER;

  const statusMap = {
    [STATES.IDLE]: '準備開始',
    [STATES.PLAYING]: '遊戲進行中',
    [STATES.PAUSED]: '已暫停',
    [STATES.GAME_OVER]: '遊戲結束',
  };
  els.gameStatusText.textContent = statusMap[state] || '';
});

game.on('frame', ({ score, highScore, length, levelNumber, effect }) => {
  els.scoreValue.textContent = score;
  els.highScoreValue.textContent = highScore;
  els.lengthValue.textContent = length;
  els.levelValue.textContent = levelNumber;

  if (effect) {
    els.powerupStatus.hidden = false;
    const seconds = Math.max(0, effect.remaining / 1000).toFixed(1);
    els.powerupLabel.textContent = `${effect.label} ${seconds}s`;
    const pct = Math.max(0, Math.min(100, (effect.remaining / effect.total) * 100));
    els.powerupBarFill.style.width = `${pct}%`;
  } else {
    els.powerupStatus.hidden = true;
  }
});

game.on('levelClear', ({ clearedLevelNumber, nextLevelName, durationMs }) => {
  els.levelUpTitle.textContent = `第 ${clearedLevelNumber} 關完成！`;
  els.levelUpNext.textContent = `下一關：${nextLevelName}`;
  els.levelUpOverlay.hidden = false;
  window.setTimeout(() => {
    els.levelUpOverlay.hidden = true;
  }, durationMs);
});

game.on('gameOver', ({ score, isNewRecord, leaderboard }) => {
  els.finalScore.textContent = score;
  els.newRecordBadge.hidden = !isNewRecord;
  renderLeaderboard(leaderboard);
  els.gameOverOverlay.hidden = false;
});

// 開始遊戲時要先隱藏結束畫面（若是從 GAME_OVER 重玩）
function startGame() {
  els.gameOverOverlay.hidden = true;
  game.start();
}

function renderLeaderboard(list) {
  els.leaderboardList.innerHTML = '';
  if (!list || list.length === 0) {
    const li = document.createElement('li');
    li.textContent = '尚無紀錄';
    els.leaderboardList.appendChild(li);
    return;
  }
  list.forEach((entry) => {
    const li = document.createElement('li');
    const date = new Date(entry.date);
    const dateStr = Number.isNaN(date.getTime())
      ? ''
      : `${date.getMonth() + 1}/${date.getDate()}`;
    const diffLabel = DIFFICULTY_LABEL[entry.difficulty] || entry.difficulty;
    li.textContent = `${entry.score} 分．${diffLabel}．第 ${entry.level} 關．${dateStr}`;
    els.leaderboardList.appendChild(li);
  });
}

// ===== 主題 =====
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  els.themeToggle.textContent = theme === 'dark' ? '🌙' : '☀️';
  els.themeToggle.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  setSettings({ theme: next });
  renderer.refreshColors();
}

// ===== 音效 =====
function unlockAudio() {
  audio.unlockAudio();
}

function updateSoundIcon() {
  const muted = audio.isMuted();
  els.soundToggle.textContent = muted ? '🔇' : '🔊';
  els.soundToggle.setAttribute('aria-pressed', muted ? 'false' : 'true');
}

function toggleSound() {
  unlockAudio();
  const nextMuted = !audio.isMuted();
  audio.setMuted(nextMuted);
  updateSoundIcon();
  setSettings({ soundEnabled: !nextMuted });
}

// ===== 事件綁定 =====
els.startBtn.addEventListener('click', () => {
  unlockAudio();
  const selected = document.querySelector('input[name="difficulty"]:checked');
  const diff = selected ? selected.value : 'NORMAL';
  game.setDifficulty(diff);
  setSettings({ difficulty: diff });
  startGame();
});

els.resumeBtn.addEventListener('click', () => {
  unlockAudio();
  game.resume();
});

els.restartFromPauseBtn.addEventListener('click', () => {
  unlockAudio();
  startGame();
});

els.restartBtn.addEventListener('click', () => {
  unlockAudio();
  startGame();
});

els.restartBtn2.addEventListener('click', () => {
  unlockAudio();
  startGame();
});

els.pauseBtn.addEventListener('click', () => {
  unlockAudio();
  game.togglePause();
});

els.themeToggle.addEventListener('click', toggleTheme);
els.soundToggle.addEventListener('click', toggleSound);

els.difficultyRadios.forEach((radio) => {
  radio.addEventListener('change', () => {
    if (radio.checked) setSettings({ difficulty: radio.value });
  });
});

// 分頁失焦時自動暫停，避免回來時瞬間死亡
document.addEventListener('visibilitychange', () => {
  if (document.hidden) game.pause();
});

// 視窗縮放時重新計算 Canvas 尺寸（debounce）
let resizeTimer = null;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => renderer.resize(), 120);
});

// 保險：確保版面（含字型／樣式表）完全就緒後，Canvas 尺寸一定正確
window.addEventListener('load', () => renderer.resize());

// 初始畫面渲染一次（IDLE 狀態下也要看得到蛇與場地）
game.emit('stateChange', game.state);
renderer.render({
  snakeBody: game.snake.body,
  prevSnakeBody: game.snake.body,
  direction: game.snake.direction,
  obstacles: game.obstacles,
  food: null,
  powerup: null,
  powerupBlinking: false,
  ghostActive: false,
  alpha: 0,
  reducedMotion: game.reducedMotion,
  now: performance.now(),
});
