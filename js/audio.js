/* =========================================================================
 * 5. Web Audio API 五聲音階音效系統
 * ========================================================================= */
let audioCtx = null, soundEnabled = true;
function ensureAudio() {
  if (!audioCtx) { const C = window.AudioContext || window.webkitAudioContext; if (C) audioCtx = new C(); }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
}
function toggleSound() {
  soundEnabled = !soundEnabled;
  ['lobby-sound-btn', 'battle-sound-btn'].forEach(id => {
    const el = document.getElementById(id); if (!el) return;
    el.textContent = id === 'lobby-sound-btn' ? (soundEnabled ? '🔊 音效' : '🔇 音效') : (soundEnabled ? '🔊' : '🔇');
  });
  if (soundEnabled) { ensureAudio(); playTone(523.25, 0.08, 'triangle', 0.07); }
}
function playTone(freq, dur = 0.12, type = 'triangle', vol = 0.08, slideTo = null) {
  if (!soundEnabled) return; ensureAudio(); if (!audioCtx) return;
  const now = audioCtx.currentTime, osc = audioCtx.createOscillator(), g = audioCtx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(vol, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(g); g.connect(audioCtx.destination); osc.start(now); osc.stop(now + dur + 0.02);
}
const playSwapSound        = () => playTone(415, 0.05, 'sine', 0.05, 530);
const playComboSound       = (c) => { const s = [261.6,293.7,329.6,392,440,523.3,587.3,659.3,784,880,1046.5]; playTone(s[Math.min(c-1, s.length-1)], 0.2, 'triangle', 0.11); };
const playHealSound        = () => { playTone(659.3, 0.16, 'sine', 0.07); setTimeout(() => playTone(880, 0.24, 'sine', 0.07), 80); };
const playSkillSound       = () => { playTone(220, 0.3, 'sawtooth', 0.07, 660); setTimeout(() => playTone(523.3, 0.28, 'triangle', 0.1), 85); };
const playJadeBlastSound   = () => { playTone(180, 0.28, 'sawtooth', 0.11, 55); setTimeout(() => playTone(720, 0.25, 'triangle', 0.09, 260), 40); };
const playShieldOpenSound  = () => { playTone(165, 0.42, 'sine', 0.11, 220); setTimeout(() => playTone(330, 0.36, 'triangle', 0.07), 60); };
const playShieldBreakSound = () => { playTone(980, 0.18, 'triangle', 0.1, 240); setTimeout(() => playTone(440, 0.22, 'sawtooth', 0.07, 110), 40); };
const playEvadeSound       = () => playTone(520, 0.16, 'sine', 0.07, 1320);
const playHitSound         = (e) => playTone(e ? 125 : 190, 0.13, 'square', 0.07, 60);
const playVictorySound     = () => [523.3,659.3,784,1046.5].forEach((f,i) => setTimeout(() => playTone(f, 0.28, 'triangle', 0.09), i*110));
const playDefeatSound      = () => [329.6,293.7,261.6,196].forEach((f,i) => setTimeout(() => playTone(f, 0.3, 'sawtooth', 0.06), i*140));