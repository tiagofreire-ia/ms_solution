// assets/js/audio.js
// Sintetizador de Áudio Nativo via Web Audio API (Zero arquivos externos MP3)
const AudioService = (function() {
  const SOUND_PREF_KEY = 'ms_solucoes_sound_enabled';
  let soundEnabled = true;
  let audioCtx = null;

  function getContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function loadSoundPreference() {
    const saved = localStorage.getItem(SOUND_PREF_KEY);
    soundEnabled = saved !== 'false';
    return soundEnabled;
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    localStorage.setItem(SOUND_PREF_KEY, soundEnabled ? 'true' : 'false');
    if (soundEnabled) {
      playClickSound();
    }
    return soundEnabled;
  }

  function isSoundEnabled() {
    return soundEnabled;
  }

  function playClickSound() {
    if (!soundEnabled) return;
    try {
      const ctx = getContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(580, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.09);
    } catch (e) {}
  }

  function playSuccessSound() {
    if (!soundEnabled) return;
    try {
      const ctx = getContext();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const start = ctx.currentTime + idx * 0.07;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.12, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.25);
      });
    } catch (e) {}
  }

  function playAlarmChime() {
    if (!soundEnabled) return;
    try {
      const ctx = getContext();
      if (!ctx) return;
      const pattern = [880, 1174.66, 880, 1174.66];
      pattern.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const start = ctx.currentTime + idx * 0.14;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.16, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.13);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.135);
      });
    } catch (e) {}
  }

  return {
    loadSoundPreference,
    toggleSound,
    isSoundEnabled,
    playClickSound,
    playSuccessSound,
    playAlarmChime
  };
})();

window.AudioService = AudioService;
