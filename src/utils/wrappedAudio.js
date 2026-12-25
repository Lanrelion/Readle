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
 * Self-contained audio controller for Wrapped (in-app only, zero analytics).
 *
 * - Music bed uses a direct HTML5 <audio loop> element started synchronously
 *   inside the user's click/tap gesture for maximum reliability across desktop
 *   and mobile browsers (and shows the browser tab speaker indicator).
 * - Short UI sound effects use Web Audio API oscillators/noise so they stay
 *   sample-accurate and independent of the music bed.
 */
export function createWrappedAudio({ onError, onDebug } = {}) {
  const cfg = WRAPPED_MOTION.audio;
  let ctx = null;
  let sfxGain = null;
  let musicEl = null;
  let musicGain = null;
  let loopSource = null;
  let usingWebAudioFallback = false;
  let fadeRaf = null;
  let started = false;
  let closed = false;
  let muted = getStoredMuted();
  let targetLevel = cfg.baseVolume;
  let lastPageTurnMs = 0;
  let playCalled = false;
  let playResult = 'not-called';
  let lastError = null;
  const events = [];

  function record(event) {
    const line = `${new Date().toISOString().slice(11, 23)} ${event}`;
    events.push(line);
    if (events.length > 16) events.shift();
    if (typeof onDebug === 'function') {
      onDebug(getDebugState());
    }
  }

  function getDebugState() {
    return {
      storedMuted: getStoredMuted(),
      muted,
      started,
      closed,
      targetLevel,
      playCalled,
      playResult,
      lastError,
      src: musicEl?.currentSrc || musicEl?.src || cfg.loopUrl,
      paused: musicEl ? musicEl.paused : null,
      elMuted: musicEl ? musicEl.muted : null,
      volume: musicEl ? Number(musicEl.volume.toFixed(3)) : null,
      currentTime: musicEl ? Number(musicEl.currentTime.toFixed(3)) : null,
      readyState: musicEl ? musicEl.readyState : null,
      networkState: musicEl ? musicEl.networkState : null,
      mediaError: musicEl?.error ? `${musicEl.error.code}:${musicEl.error.message || ''}` : null,
      audioCtxState: ctx ? ctx.state : 'none',
      events: [...events],
    };
  }

  function reportError(message) {
    lastError = message;
    record(`error: ${message}`);
    console.warn('[Wrapped Audio]', message);
    if (typeof onError === 'function') onError(message);
  }

  function ensureMusicElement() {
    if (musicEl || typeof Audio === 'undefined') return musicEl;
    const el = new Audio(cfg.loopUrl);
    el.loop = true;
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    el.addEventListener('error', () => {
      const code = el.error?.code;
      record(`audio element error code=${code ?? 'unknown'}`);
      if (!closed && !muted && !usingWebAudioFallback) {
        startWebAudioFallback();
        return;
      }
      reportError(`Audio failed to load (code ${code ?? 'unknown'}).`);
    });
    el.addEventListener('playing', () => record('event: playing'));
    el.addEventListener('canplay', () => record('event: canplay'));
    el.addEventListener('pause', () => record('event: pause'));
    musicEl = el;
    return el;
  }

  function cancelVolumeRamp() {
    if (fadeRaf !== null) {
      window.cancelAnimationFrame(fadeRaf);
      fadeRaf = null;
    }
  }

  function rampMusicVolume(nextTarget, durationSec = cfg.duckRampSec) {
    if (!musicEl) return;
    cancelVolumeRamp();
    const clampedTarget = Math.max(0, Math.min(1, nextTarget));
    const startVol = musicEl.volume;
    const durationMs = Math.max(0, durationSec * 1000);

    if (durationMs < 16 || Math.abs(startVol - clampedTarget) < 0.005) {
      musicEl.volume = clampedTarget;
      return;
    }

    const startTime = performance.now();
    const step = (now) => {
      if (!musicEl) {
        fadeRaf = null;
        return;
      }
      const t = Math.min(1, (now - startTime) / durationMs);
      musicEl.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * t));
      if (t < 1) {
        fadeRaf = window.requestAnimationFrame(step);
      } else {
        fadeRaf = null;
      }
    };
    fadeRaf = window.requestAnimationFrame(step);
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    // Request playback audio session on iOS 17+ so Wrapped audio isn't silenced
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

  function startWebAudioFallback() {
    if (closed || muted || usingWebAudioFallback || loopSource) return;
    const audioCtx = ensureContext();
    if (!audioCtx || !musicGain) return;
    usingWebAudioFallback = true;
    record('starting WebAudio fallback');

    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    fetch(cfg.loopUrl, { cache: 'reload' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => audioCtx.decodeAudioData(arr.slice(0)))
      .then((decoded) => {
        if (closed || muted || loopSource) return;
        const src = audioCtx.createBufferSource();
        src.buffer = decoded;
        src.loop = true;
        src.connect(musicGain);
        src.start(0);
        loopSource = src;
        playResult = 'resolved-webaudio';
        lastError = null;
        if (typeof onError === 'function') onError(null);
        record('WebAudio fallback playing');
      })
      .catch((err) => {
        usingWebAudioFallback = false;
        reportError(`Audio fallback failed: ${err?.message || err}`);
      });
  }

  function unlockSfxContext() {
    const audioCtx = ensureContext();
    if (!audioCtx) return null;
    try {
      const silent = audioCtx.createBuffer(1, 1, audioCtx.sampleRate);
      const src = audioCtx.createBufferSource();
      src.buffer = silent;
      src.connect(audioCtx.destination);
      src.start(0);
    } catch {
      // Ignore
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    if (sfxGain) {
      sfxGain.gain.setValueAtTime(muted ? 0 : cfg.sfxVolume, audioCtx.currentTime);
    }
    return audioCtx;
  }

  function startMusicPlayback() {
    const el = ensureMusicElement();
    if (!el || closed) return;

    el.muted = muted;
    el.volume = muted ? 0 : Math.max(0, Math.min(1, targetLevel));
    record(`startMusicPlayback muted=${muted} vol=${el.volume}`);

    if (muted) {
      playResult = 'skipped-muted';
      record('play skipped (muted)');
      return;
    }

    playCalled = true;
    playResult = 'pending';
    record('play() called');
    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          playResult = 'resolved';
          record('play() resolved');
        })
        .catch((err) => {
          const name = err?.name || 'Error';
          const msg = err?.message || String(err);
          playResult = `rejected:${name}`;
          record(`play() rejected: ${name}: ${msg}`);
          if (closed || muted) return;
          if (name === 'NotSupportedError') {
            startWebAudioFallback();
            return;
          }
          reportError(`Playback blocked (${name}): ${msg}`);
        });
    } else {
      playResult = 'sync-no-promise';
      record('play() returned no promise');
    }
  }

  function unlockAndStart(initialMuted) {
    if (typeof initialMuted === 'boolean') {
      muted = initialMuted;
      setStoredMuted(muted);
    }
    started = true;
    closed = false;
    record(`unlockAndStart initialMuted=${String(initialMuted)} resolvedMuted=${muted}`);

    // 1. Start HTML5 <audio> synchronously inside the user gesture
    startMusicPlayback();

    // 2. Unlock Web Audio synchronously for SFX
    unlockSfxContext();
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    setStoredMuted(muted);

    if (musicEl) {
      musicEl.muted = muted;
      if (muted) {
        rampMusicVolume(0, cfg.duckRampSec);
      } else if (started && !closed) {
        rampMusicVolume(targetLevel, cfg.duckRampSec);
        if (musicEl.paused) {
          const playPromise = musicEl.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch((err) => {
              if (!closed && !muted) {
                reportError(`Playback blocked: ${err?.message || err}`);
              }
            });
          }
        }
      }
    }

    if (ctx && sfxGain) {
      if (!muted && started && !closed && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      sfxGain.gain.cancelScheduledValues(ctx.currentTime);
      sfxGain.gain.setValueAtTime(muted ? 0 : cfg.sfxVolume, ctx.currentTime);
    }
    if (ctx && musicGain) {
      musicGain.gain.cancelScheduledValues(ctx.currentTime);
      musicGain.gain.setValueAtTime(muted ? 0 : targetLevel, ctx.currentTime);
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
    if (musicEl && !muted && !closed) {
      rampMusicVolume(targetLevel, cfg.duckRampSec);
    }
    if (ctx && musicGain && !muted && !closed) {
      const now = ctx.currentTime;
      musicGain.gain.cancelScheduledValues(now);
      musicGain.gain.setValueAtTime(musicGain.gain.value, now);
      musicGain.gain.linearRampToValueAtTime(Math.max(0, targetLevel), now + cfg.duckRampSec);
    }
  }

  function setHidden(hidden) {
    if (!started || closed) return;
    if (musicEl) {
      if (hidden) {
        musicEl.pause();
      } else if (!muted) {
        musicEl.play().catch(() => {});
      }
    }
    if (ctx) {
      if (hidden) {
        if (ctx.state === 'running') ctx.suspend().catch(() => {});
      } else if (!muted && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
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

    if (musicEl) {
      const refEl = musicEl;
      musicEl = null;
      cancelVolumeRamp();
      const startVol = refEl.volume;
      const durationMs = Math.max(0, cfg.fadeOutSec * 1000);
      const startTime = performance.now();

      const fadeStep = (now) => {
        const t = durationMs > 0 ? Math.min(1, (now - startTime) / durationMs) : 1;
        refEl.volume = Math.max(0, startVol * (1 - t));
        if (t < 1) {
          window.requestAnimationFrame(fadeStep);
        } else {
          try {
            refEl.pause();
            refEl.src = '';
          } catch {
            // Ignore
          }
        }
      };
      window.requestAnimationFrame(fadeStep);
    }

    if (!ctx) return;
    const refCtx = ctx;
    const refLoop = loopSource;
    loopSource = null;
    ctx = null;
    musicGain = null;
    sfxGain = null;
    try {
      refLoop?.stop();
    } catch {
      // Ignore
    }
    refCtx.close().catch(() => {});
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
    getDebugState,
    getMusicElement: () => musicEl,
  };
}
