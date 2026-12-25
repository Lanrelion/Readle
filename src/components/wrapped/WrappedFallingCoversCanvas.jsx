import { useEffect, useRef } from 'react';
import { bookArt } from '../../utils/bookArt';

// Deterministic Mulberry32 PRNG so frozen/export frames and reduced-motion stacks are identical every run.
function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dedupeBooks(books = []) {
  const seen = new Set();
  const out = [];
  for (const book of books) {
    const key = book.cover
      ? `cover:${book.cover}`
      : `art:${(book.title || '').trim().toLowerCase()}|${(book.author || '').trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(book);
  }
  return out;
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function makePlaceholderCanvas(book, width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const art = bookArt(book.title || '', book.author || '');
  ctx.fillStyle = art.color;
  ctx.fillRect(0, 0, width, height);
  // Subtle inner frame, NO text
  ctx.strokeStyle = 'rgba(245, 241, 232, 0.22)';
  ctx.lineWidth = Math.max(1, width * 0.04);
  const pad = width * 0.1;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
  return c;
}

async function buildCoverBitmaps(books, baseWidth) {
  const unique = dedupeBooks(books);
  if (!unique.length) return [];

  const targetW = Math.max(28, Math.min(56, Math.round(baseWidth)));
  const targetH = Math.round(targetW * 1.5);
  const results = [];

  for (const book of unique) {
    let source = null;
    if (book.cover) {
      const img = await loadImage(book.cover);
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const c = document.createElement('canvas');
        c.width = targetW;
        c.height = targetH;
        const ctx = c.getContext('2d');
        if (ctx) {
          const imgRatio = img.naturalWidth / img.naturalHeight;
          const boxRatio = targetW / targetH;
          let sx = 0;
          let sy = 0;
          let sw = img.naturalWidth;
          let sh = img.naturalHeight;
          if (imgRatio > boxRatio) {
            sw = img.naturalHeight * boxRatio;
            sx = (img.naturalWidth - sw) / 2;
          } else {
            sh = img.naturalWidth / boxRatio;
            sy = (img.naturalHeight - sh) / 2;
          }
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
          source = c;
        }
      }
    }

    if (!source) {
      source = makePlaceholderCanvas(book, targetW, targetH);
    }

    try {
      if (typeof createImageBitmap === 'function') {
        const bmp = await createImageBitmap(source);
        results.push({ kind: 'bitmap', asset: bmp, width: targetW, height: targetH });
      } else {
        results.push({ kind: 'canvas', asset: source, width: targetW, height: targetH });
      }
    } catch {
      results.push({ kind: 'canvas', asset: source, width: targetW, height: targetH });
    }
  }

  return results;
}

const LAYERS = [
  { name: 'far', scale: 0.72, opacity: 0.36, blur: 1.1 },
  { name: 'mid', scale: 0.9, opacity: 0.52, blur: 0.35 },
  { name: 'near', scale: 1.08, opacity: 0.68, blur: 0 },
];

/**
 * Single-canvas falling & stacking cover layer for Number and Top Month slides.
 * Covers drop with gravity and stack along the bottom edge (not an endless loop).
 * Pre-renders tiny bitmaps, caps at 60 (small) / 120 (large), sheds if FPS drops <50,
 * pauses on hold-to-pause and hidden tab, and renders a deterministic settled stack
 * when frozen (export) or prefers-reduced-motion.
 */
export function WrappedFallingCoversCanvas({
  books = [],
  mode = 'stack', // 'number' | 'stack'
  total = 0,
  isPaused = false,
  reduceMotion = false,
  frozen = false,
  isLandscape = false,
  seed = 2026,
  countUpDurationMs = 1600,
  countUpStartMs = 120,
}) {
  const canvasRef = useRef(null);
  const pausedRef = useRef(isPaused);
  const booksRef = useRef(books);

  useEffect(() => {
    pausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    booksRef.current = books;
  }, [books]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let cancelled = false;
    let rafId = null;
    let assets = [];
    let particles = [];
    let colHeights = [];
    let width = 0;
    let height = 0;
    let dpr = 1;
    let maxParticles = 60;
    let activeCap = 60;
    let lastTime = performance.now();
    let startTime = performance.now();
    let releasedCount = 0;
    let lowFpsStreak = 0;
    let ro = null;

    const rng = createRng(seed);

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = Math.max(1, parent.clientWidth || (frozen ? 1080 : window.innerWidth));
      height = Math.max(1, parent.clientHeight || (frozen ? 1920 : window.innerHeight));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isLarge = width >= 768;
      maxParticles = isLarge ? 120 : 60;
      activeCap = Math.min(activeCap, maxParticles);
    };

    const getColumnCount = (coverW) => Math.max(5, Math.min(18, Math.floor((width * 0.94) / (coverW * 0.92))));

    const reserveStackSlot = (coverW, coverH, preferredIdx) => {
      if (!colHeights.length) {
        colHeights = new Array(getColumnCount(coverW)).fill(0);
      }
      const cols = colHeights.length;
      const startX = width * 0.03;
      const spanW = width * 0.94;
      const colW = spanW / cols;

      // Pick among lowest columns so the pile grows organically across the floor
      const minH = Math.min(...colHeights);
      const candidates = [];
      for (let c = 0; c < cols; c += 1) {
        if (colHeights[c] <= minH + coverH * 0.45) {
          candidates.push(c);
        }
      }
      const col = candidates[Math.floor((preferredIdx !== undefined ? rng() : rng()) * candidates.length)] ?? 0;
      const stackY = colHeights[col];
      const step = coverH * (0.48 + rng() * 0.16);
      // Cap maximum stack height so covers never bury the centered headline/count
      const maxStackHeight = height * (isLandscape ? 0.38 : 0.28);
      colHeights[col] = Math.min(maxStackHeight, stackY + step);

      const x = startX + col * colW + colW * 0.5 + (rng() - 0.5) * (colW * 0.28);
      const landingY = height - coverH * 0.5 - stackY - 4;
      return { x, landingY };
    };

    const spawnFallingCover = (coverIndex, startY, scaleFactor) => {
      const item = assets[coverIndex % assets.length];
      const layer = LAYERS[coverIndex % LAYERS.length];
      const w = item.width * scaleFactor * layer.scale;
      const h = item.height * scaleFactor * layer.scale;
      const { x, landingY } = reserveStackSlot(w, h, coverIndex);

      return {
        x,
        y: startY,
        vy: 140 + rng() * 140,
        landingY,
        settled: false,
        layer,
        coverIndex,
        phase: rng() * Math.PI * 2,
        swayAmp: 6 + rng() * 10,
        angle: (rng() - 0.5) * 0.42,
        targetAngle: (rng() - 0.5) * 0.24,
        rotSpeed: (rng() - 0.5) * 1.1,
      };
    };

    const drawParticle = (p, scaleFactor) => {
      if (!assets.length) return;
      const item = assets[p.coverIndex % assets.length];
      const w = item.width * scaleFactor * p.layer.scale;
      const h = item.height * scaleFactor * p.layer.scale;

      ctx.save();
      ctx.globalAlpha = p.layer.opacity;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      if (p.layer.blur > 0 && !frozen && !p.settled) {
        ctx.filter = `blur(${p.layer.blur}px)`;
      } else {
        ctx.filter = 'none';
      }
      ctx.drawImage(item.asset, -w / 2, -h / 2, w, h);
      ctx.restore();
    };

    const renderFrame = (scaleFactor) => {
      ctx.clearRect(0, 0, width, height);
      for (let li = 0; li < LAYERS.length; li += 1) {
        const layerName = LAYERS[li].name;
        for (let i = 0; i < particles.length; i += 1) {
          if (particles[i].layer.name === layerName) {
            drawParticle(particles[i], scaleFactor);
          }
        }
      }
    };

    const buildSettledStack = (count, scaleFactor) => {
      particles = [];
      colHeights = [];
      for (let i = 0; i < count; i += 1) {
        const p = spawnFallingCover(i, -60, scaleFactor);
        p.y = p.landingY;
        p.angle = p.targetAngle;
        p.settled = true;
        particles.push(p);
      }
    };

    resize();
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement && !frozen) {
      ro = new ResizeObserver(() => {
        resize();
        const scaleFactor = Math.max(0.75, Math.min(1.25, (width / 1080) * 1.15));
        if (frozen || reduceMotion) {
          buildSettledStack(Math.min(maxParticles, Math.max(1, total || assets.length)), scaleFactor);
          renderFrame(scaleFactor);
        }
      });
      ro.observe(canvas.parentElement);
    }

    const bitmapBaseWidth = Math.max(28, Math.min(56, Math.round((width / 1080) * 52) || 44));
    buildCoverBitmaps(booksRef.current, bitmapBaseWidth).then((built) => {
      if (cancelled) {
        built.forEach((b) => {
          if (b.kind === 'bitmap') b.asset.close();
        });
        return;
      }

      assets = built;
      if (!assets.length) return;

      const scaleFactor = Math.max(0.75, Math.min(1.25, (width / 1080) * 1.15));
      const targetTotal = Math.max(0, Math.min(maxParticles, total || assets.length));

      // Frozen export frame or reduced motion: static settled stack on the floor, no RAF loop
      if (frozen || reduceMotion) {
        buildSettledStack(Math.max(1, targetTotal), scaleFactor);
        renderFrame(scaleFactor);
        return;
      }

      activeCap = maxParticles;
      particles = [];
      colHeights = [];
      releasedCount = 0;
      startTime = performance.now();
      lastTime = performance.now();

      const dropWindowMs = mode === 'number' ? countUpDurationMs : Math.min(1400, Math.max(450, targetTotal * 120));
      const dropStartMs = mode === 'number' ? countUpStartMs : 80;

      const tick = (now) => {
        if (cancelled) return;

        if (pausedRef.current || document.visibilityState === 'hidden') {
          lastTime = now;
          rafId = window.requestAnimationFrame(tick);
          return;
        }

        const rawDt = now - lastTime;
        lastTime = now;
        const dt = Math.min(0.05, Math.max(0.001, rawDt / 1000));

        // Adaptive particle shedding if frame rate drops below ~50 fps (>20ms/frame)
        if (rawDt > 20) {
          lowFpsStreak += 1;
          if (lowFpsStreak >= 8 && activeCap > 14) {
            activeCap = Math.max(14, Math.floor(activeCap * 0.78));
            if (particles.length > activeCap) {
              particles.length = activeCap;
            }
            lowFpsStreak = 0;
          }
        } else {
          lowFpsStreak = Math.max(0, lowFpsStreak - 1);
        }

        const elapsedMs = now - startTime;
        const releaseCap = Math.min(targetTotal, activeCap);
        const progress = dropWindowMs > 0
          ? Math.max(0, Math.min(1, (elapsedMs - dropStartMs) / dropWindowMs))
          : 1;
        const expected = Math.min(releaseCap, Math.floor(progress * releaseCap));
        while (releasedCount < expected && particles.length < activeCap) {
          particles.push(spawnFallingCover(releasedCount, -48 - rng() * 50, scaleFactor));
          releasedCount += 1;
        }

        let anyMoving = releasedCount < releaseCap;
        const gravity = 860;
        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          if (p.settled) continue;

          anyMoving = true;
          p.vy += gravity * dt;
          p.y += p.vy * dt;
          p.angle += p.rotSpeed * dt;

          if (p.y >= p.landingY) {
            p.y = p.landingY;
            p.vy = 0;
            p.angle = p.targetAngle;
            p.settled = true;
          }
        }

        renderFrame(scaleFactor);

        // Stop the RAF loop cleanly once all covers have landed & stacked!
        if (anyMoving) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          rafId = null;
        }
      };

      rafId = window.requestAnimationFrame(tick);
    });

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      assets.forEach((b) => {
        if (b.kind === 'bitmap') {
          try {
            b.asset.close();
          } catch {
            // Ignore already-closed bitmap
          }
        }
      });
      assets = [];
      particles = [];
      colHeights = [];
    };
  }, [mode, total, reduceMotion, frozen, isLandscape, seed, countUpDurationMs, countUpStartMs]);

  return (
    <div
      aria-hidden="true"
      data-wrapped-bg={mode === 'number' ? 'falling-number' : 'falling-month'}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        zIndex: 0,
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />
      {/* Subtle floor rule and center scrim so text always stays >= 4.5:1 contrast */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 2,
          backgroundColor: 'var(--border)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse 68% 54% at 50% 42%, color-mix(in srgb, var(--background) 85%, transparent) 0%, color-mix(in srgb, var(--background) 42%, transparent) 58%, transparent 100%)',
        }}
      />
    </div>
  );
}
