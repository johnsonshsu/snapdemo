// WebAudio 合成音效：吃食物、吃道具、過關、遊戲結束
// 不引入任何外部音檔；AudioContext 於首次使用者互動後才建立/resume

let ctx = null;
let masterGain = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : 1;
    masterGain.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') {
    ctx.resume();
  }
  return ctx;
}

/**
 * 必須在使用者互動事件（click / keydown）的處理函式中呼叫一次以解鎖音訊
 */
export function unlockAudio() {
  ensureContext();
}

export function setMuted(value) {
  muted = value;
  if (masterGain) masterGain.gain.value = muted ? 0 : 1;
}

export function isMuted() {
  return muted;
}

function playTone({ type = 'sine', freqStart, freqEnd = freqStart, duration = 0.15, delay = 0, gain = 0.2 }) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  const startTime = ctx.currentTime + delay;
  osc.frequency.setValueAtTime(freqStart, startTime);
  if (freqEnd !== freqStart) {
    osc.frequency.linearRampToValueAtTime(freqEnd, startTime + duration);
  }
  g.gain.setValueAtTime(gain, startTime);
  g.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  osc.connect(g);
  g.connect(masterGain);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playEat() {
  if (!ctx) return;
  playTone({ type: 'square', freqStart: 440, freqEnd: 660, duration: 0.08, gain: 0.18 });
}

export function playPowerup() {
  if (!ctx) return;
  playTone({ type: 'triangle', freqStart: 520, freqEnd: 780, duration: 0.08, gain: 0.18 });
  playTone({ type: 'triangle', freqStart: 780, freqEnd: 1040, duration: 0.08, delay: 0.08, gain: 0.18 });
}

export function playLevelUp() {
  if (!ctx) return;
  playTone({ type: 'sine', freqStart: 523, duration: 0.12, delay: 0, gain: 0.2 });
  playTone({ type: 'sine', freqStart: 659, duration: 0.12, delay: 0.12, gain: 0.2 });
  playTone({ type: 'sine', freqStart: 784, duration: 0.16, delay: 0.24, gain: 0.2 });
}

export function playGameOver() {
  if (!ctx) return;
  playTone({ type: 'sawtooth', freqStart: 440, freqEnd: 110, duration: 0.6, gain: 0.2 });
}
