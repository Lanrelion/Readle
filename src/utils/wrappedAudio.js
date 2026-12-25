import { WRAPPED_MOTION } from './wrappedMotion';

export const WRAPPED_MUTED_KEY = 'garder-wrapped-muted';

export function getStoredMuted() {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(WRAPPED_MUTED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setStoredMuted(muted) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WRAPPED_MUTED_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore storage quota/privacy mode failures
  }
}

/**
 * Self-contained Web Audio controller for Wrapped (in-app only, zero analytics).
 * Lazy-loads the music loop only when unlocked by the user's tap on the start screen.
 */
export function createWrappedAudio() {
  const cfg = WRAPPED_MOTION.audio;
  let ctx = null;
  let musicGain = null;
  let sfxGain = null;
  let loopSource = null;
  let loopBuffer = null;
  let loadingPromise = null;
  let fallbackAudio = null;
  let usingFallback = false;
  let started = false;
  let closed = false;
  let muted = getStoredMuted();
  let targetLevel = cfg.baseVolume;
  let lastPageTurnMs = 0;

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    // Request playback audio session on iOS 17+ so Wrapped audio plays smoothly
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        navigator.audioSession.type = 'playback';
      }
    } catch {
      // Ignore unsupported audioSession APIs
    }

    ctx = new AudioCtx();
    musicGain = ctx.createGain();
    musicGain.gain.setValueAtTime(muted ? 0 : targetLevel, ctx.currentTime);
    musicGain.connect(ctx.destination);

    sfxGain = ctx.createGain();
    sfxGain.gain.setValueAtTime(muted ? 0 : cfg.sfxVolume, ctx.currentTime);
    sfxGain.connect(ctx.destination);
    return ctx;
  }

  function unlockGestureBuffer(audioCtx) {
    try {
      const silent = audioCtx.createBuffer(1, 1, audioCtx.sampleRate);
      const src = audioCtx.createBufferSource();
      src.buffer = silent;
      src.connect(audioCtx.destination);
      src.start(0);
    } catch {
      // Ignore
    }
  }

  function startFallbackAudio() {
    if (closed || typeof Audio === 'undefined') return;
    try {
      if (!fallbackAudio) {
        fallbackAudio = new Audio(cfg.loopUrl);
        fallbackAudio.loop = true;
        fallbackAudio.preload = 'auto';
      }
      fallbackAudio.volume = muted ? 0 : Math.max(0, Math.min(1, targetLevel));
      fallbackAudio.muted = muted;
      usingFallback = true;
      const playPromise = fallbackAudio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => {
          console.warn('[Wrapped Audio] Fallback audio play blocked:', err);
        });
      }
    } catch (err) {
      console.warn('[Wrapped Audio] Fallback audio failed:', err);
    }
  }

  function syncFallbackLevel() {
    if (!fallbackAudio) return;
    fallbackAudio.muted = muted;
    fallbackAudio.volume = muted ? 0 : Math.max(0, Math.min(1, targetLevel));
  }

  function rampMusic(value, durationSec = cfg.duckRampSec) {
    if (usingFallback) {
      syncFallbackLevel();
      return;
    }
    if (!ctx || !musicGain) return;
    const now = ctx.currentTime;
    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setValueAtTime(musicGain.gain.value, now);
    musicGain.gain.linearRampToValueAtTime(Math.max(0, value), now + durationSec);
  }

  async function loadLoopBuffer() {
    if (loopBuffer) return loopBuffer;
    if (loadingPromise) return loadingPromise;
    const audioCtx = ensureContext();
    if (!audioCtx) return null;

    loadingPromise = fetch(cfg.loopUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => audioCtx.decodeAudioData(arr.slice(0)))
      .then((decoded) => {
        loopBuffer = decoded;
        return decoded;
      })
      .catch((err) => {
        console.warn('[Wrapped Audio] Could not load loop:', err);
        loadingPromise = null;
        return null;
      });
    return loadingPromise;
  }

  function startLoopNode() {
    if (closed || !ctx || !loopBuffer || loopSource) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = loopBuffer;
      src.loop = true;
      src.connect(musicGain);
      src.start(0);
      loopSource = src;
    } catch {
      // Ignore if context is suspended or torn down
    }
  }

  async function unlockAndStart(initialMuted) {
    if (typeof initialMuted === 'boolean') {
      muted = initialMuted;
      setStoredMuted(muted);
    }
    started = true;
    closed = false;

    const audioCtx = ensureContext();
    if (!audioCtx) {
      startFallbackAudio();
      return;
    }

    // Synchronously unlock inside the user gesture for iOS Safari / mobile Chrome
    unlockGestureBuffer(audioCtx);
    const resumePromise = audioCtx.state === 'suspended'
      ? audioCtx.resume().catch(() => {})
      : Promise.resolve();

    musicGain.gain.setValueAtTime(muted ? 0 : targetLevel, audioCtx.currentTime);
    sfxGain.gain.setValueAtTime(muted ? 0 : cfg.sfxVolume, audioCtx.currentTime);

    // Kick off loop fetch immediately inside the gesture flow
    const bufferPromise = loadLoopBuffer();

    await resumePromise;

    if (!muted && !closed && audioCtx.state === 'running') {
      playPageTurn();
    }

    const decoded = await bufferPromise;
    if (closed) return;

    if (decoded) {
      if (audioCtx.state === 'suspended' && !muted) {
        await audioCtx.resume().catch(() => {});
      }
      if (audioCtx.state === 'running') {
        startLoopNode();
      } else {
        startFallbackAudio();
      }
    } else {
      startFallbackAudio();
    }
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    setStoredMuted(muted);
    if (usingFallback) {
      syncFallbackLevel();
      if (!muted && started && !closed && fallbackAudio?.paused) {
        fallbackAudio.play().catch(() => {});
      }
      return;
    }
    if (!ctx) return;
    if (!muted && started && !closed && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    rampMusic(muted ? 0 : targetLevel, cfg.duckRampSec);
    if (sfxGain) {
      sfxGain.gain.cancelScheduledValues(ctx.currentTime);
      sfxGain.gain.setValueAtTime(muted ? 0 : cfg.sfxVolume, ctx.currentTime);
    }
    // Start loop if it finished loading while muted or failed earlier
    if (!muted && started && !closed && !loopSource) {
      loadLoopBuffer().then((decoded) => {
        if (decoded && !closed && !loopSource) {
          startLoopNode();
        } else if (!decoded && !closed) {
          startFallbackAudio();
        }
      });
    }
  }

  function setContextLevel({ isQuote = false, isPaused = false } = {}) {
    if (isPaused) {
      targetLevel = cfg.pausedVolume;
    } else if (isQuote) {
      targetLevel = cfg.quoteVolume;
    } else {
      targetLevel = cfg.baseVolume;
    }
    if (usingFallback) {
      syncFallbackLevel();
      return;
    }
    if (ctx && !muted && !closed) {
      rampMusic(targetLevel, cfg.duckRampSec);
    }
  }

  function setHidden(hidden) {
    if (!started || closed) return;
    if (usingFallback && fallbackAudio) {
      if (hidden) {
        fallbackAudio.pause();
      } else if (!muted) {
        fallbackAudio.play().catch(() => {});
      }
      return;
    }
    if (!ctx) return;
    if (hidden) {
      if (ctx.state === 'running') ctx.suspend().catch(() => {});
    } else if (!muted && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function playPageTurn() {
    if (!started || muted || closed || !ctx || !sfxGain || ctx.state !== 'running') return;
    const nowMs = Date.now();
    if (nowMs - lastPageTurnMs < 120) return;
    lastPageTurnMs = nowMs;
    try {
      const dur = 0.14;
      const sampleCount = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i += 1) {
        const env = Math.sin((i / sampleCount) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * env * 0.45;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(650, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(1400, ctx.currentTime + dur);
      filter.Q.value = 1.4;

      noise.connect(filter);
      filter.connect(sfxGain);
      noise.start();
    } catch {
      // Ignore SFX errors
    }
  }

  function playCountTick(ratio = 0) {
    if (!started || muted || closed || !ctx || !sfxGain || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420 + ratio * 260, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(now);
      osc.stop(now + 0.045);
    } catch {
      // Ignore SFX errors
    }
  }

  function playLandingChime() {
    if (!started || muted || closed || !ctx || !sfxGain || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      [523.25, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);
        gain.gain.setValueAtTime(0.28, now + idx * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.55);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(now + idx * 0.05);
        osc.stop(now + idx * 0.05 + 0.6);
      });
    } catch {
      // Ignore SFX errors
    }
  }

  function playCoverTap(index = 0, total = 1) {
    if (!started || muted || closed || !ctx || !sfxGain || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const ratio = total > 1 ? index / (total - 1) : 0;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280 + ratio * 220, now);
      osc.frequency.exponentialRampToValueAtTime(160 + ratio * 90, now + 0.055);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(now);
      osc.stop(now + 0.065);
    } catch {
      // Ignore SFX errors
    }
  }

  function playBookmarkClick() {
    if (!started || muted || closed || !ctx || !sfxGain || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      [0, 0.06].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(i === 0 ? 520 : 390, now + offset);
        gain.gain.setValueAtTime(0.24, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(now + offset);
        osc.stop(now + offset + 0.05);
      });
    } catch {
      // Ignore SFX errors
    }
  }

  function fadeOutAndClose() {
    if (closed) return;
    closed = true;
    if (fallbackAudio) {
      try {
        fallbackAudio.pause();
        fallbackAudio.src = '';
      } catch {
        // Ignore
      }
      fallbackAudio = null;
      usingFallback = false;
    }
    if (!ctx) return;

    try {
      rampMusic(0, cfg.fadeOutSec);
      const refCtx = ctx;
      const refSource = loopSource;
      loopSource = null;
      window.setTimeout(() => {
        try {
          refSource?.stop();
        } catch {
          // Ignore
        }
        refCtx.close().catch(() => {});
      }, Math.round(cfg.fadeOutSec * 1000) + 50);
    } catch {
      ctx.close().catch(() => {});
    }
    ctx = null;
    musicGain = null;
    sfxGain = null;
  }

  return {
    unlockAndStart,
    setMuted,
    setContextLevel,
    setHidden,
    playPageTurn,
    playCountTick,
    playLandingChime,
    playCoverTap,
    playBookmarkClick,
    fadeOutAndClose,
  };
}
