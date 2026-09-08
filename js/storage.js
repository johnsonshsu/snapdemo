// localStorage 存取：最高分、排行榜、設定，讀取失敗時回退預設值
import { STORAGE_KEYS, DEFAULT_SETTINGS, LEADERBOARD_SIZE } from './config.js';

function safeGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    return parsed;
  } catch {
    return fallback;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getHighScore() {
  const value = safeGet(STORAGE_KEYS.HIGH_SCORE, 0);
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function setHighScore(score) {
  safeSet(STORAGE_KEYS.HIGH_SCORE, score);
}

export function getLeaderboard() {
  const value = safeGet(STORAGE_KEYS.LEADERBOARD, []);
  if (!Array.isArray(value)) return [];
  return value.filter(
    (e) => e && typeof e.score === 'number' && typeof e.difficulty === 'string'
  );
}

export function addLeaderboardEntry(entry) {
  const list = getLeaderboard();
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  const trimmed = list.slice(0, LEADERBOARD_SIZE);
  safeSet(STORAGE_KEYS.LEADERBOARD, trimmed);
  return trimmed;
}

export function getSettings() {
  const value = safeGet(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
  if (!value || typeof value !== 'object') return { ...DEFAULT_SETTINGS };
  return { ...DEFAULT_SETTINGS, ...value };
}

export function setSettings(partial) {
  const merged = { ...getSettings(), ...partial };
  safeSet(STORAGE_KEYS.SETTINGS, merged);
  return merged;
}

// 開發除錯用，不對外露出於 UI
export function reset() {
  try {
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}
