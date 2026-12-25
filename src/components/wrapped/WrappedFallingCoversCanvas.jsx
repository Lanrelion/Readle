import { useEffect, useRef } from 'react';
import { bookArt } from '../../utils/bookArt';

// Deterministic Mulberry32 PRNG so frozen/export frames and reduced-motion scatters are identical every run.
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
          // Cover aspect ratio fill without distortion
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
  { name: 'far', scale: 0.62, speed: 24, opacity: 0.28, blur: 1.4, sway: 10 },
  { name: 'mid', scale: 0.85, speed: 42, opacity: 0.45, blur: 0.5, sway: 16 },
  { name: 'near', scale: 1.12, speed: 68, opacity: 0.62, blur: 0, sway: 22 },
];

function createParticle({ rng, width, height, coverIndex, startY, layerIdx }) {
  const layer = LAYERS[layerIdx ?? Math.floor(rng() * LAYERS.length)];
  return {
    x: rng() * width,
    y: startY !== undefined ? startY : rng() * height,
    baseX: 0,
    layer,
    coverIndex,
    phase: rng() * Math.PI * 2,
    swayFreq: 0.35 + rng() * 0.45,
    angle: (rng() - 0.5) * 0.55,
    rotSpeed: (rng() - 0.5) * 0.22,
    speedMul: 0.82 + rng() * 0.36,
  };
}

/**
 * Single-canvas falling cover particle layer for the Number and Top Month slides.
 * Uses pre-rendered tiny bitmaps, 3 depth layers, adaptive FPS shedding, and
 * a soft scrim/fade in the center so foreground text stays >= 4.5:1 contrast.
 */
export function WrappedFallingCoversCanvas({
  books = [],
  mode = 'ambient', // 'number' | 'ambient'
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
    let width = 0;
    let height = 0;
    let dpr = 1;
    let maxParticles = 60;
    let activeCap = 60;
    let lastTime = performance.now();
    let startTime = performance.now();
    let tickReleased = 0;
    let ambientTimer = 0;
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

    const drawParticle = (p, scaleFactor) => {
      if (!assets.length) return;
      const item = assets[p.coverIndex % assets.length];
      const w = item.width * scaleFactor * p.layer.scale;
      const h = item.height * scaleFactor * p.layer.scale;

      // Fade covers out smoothly in the center text/headline zone for >=4.5:1 contrast
      const cx = width * 0.5;
      const cy = height * 0.5;
      const dx = (p.x - cx) / (width * (isLandscape ? 0.34 : 0.42));
      const dy = (p.y - cy) / (height * (isLandscape ? 0.36 : 0.3));
      const distSq = dx * dx + dy * dy;
      const zoneFade = distSq < 1 ? Math.max(0.08, distSq * distSq) : 1;

      const alpha = p.layer.opacity * zoneFade;
      if (alpha < 0.02) return;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      if (p.layer.blur > 0 && !frozen) {
        ctx.filter = `blur(${p.layer.blur}px)`;
      } else {
        ctx.filter = 'none';
      }
      ctx.drawImage(item.asset, -w / 2, -h / 2, w, h);
      ctx.restore();
    };

    const renderFrame = (scaleFactor) => {
      ctx.clearRect(0, 0, width, height);
      // Draw far -> mid -> near for true depth layering
      for (let li = 0; li < LAYERS.length; li += 1) {
        const layerName = LAYERS[li].name;
        for (let i = 0; i < particles.length; i += 1) {
          if (particles[i].layer.name === layerName) {
            drawParticle(particles[i], scaleFactor);
          }
        }
      }
    };

    const seedStaticScatter = (count) => {
      particles = [];
      for (let i = 0; i < count; i += 1) {
        const p = createParticle({
          rng,
          width,
          height,
          coverIndex: i,
          layerIdx: i % LAYERS.length,
        });
        p.baseX = p.x;
        particles.push(p);
      }
    };

    resize();
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement && !frozen) {
      ro = new ResizeObserver(() => {
        resize();
        if (frozen || reduceMotion) {
          const scaleFactor = Math.max(0.65, Math.min(1.2, width / 1080));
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

      // Frozen export frame or reduced motion: static deterministic scatter, no RAF loop
      if (frozen || reduceMotion) {
        const staticCount = Math.min(maxParticles, Math.max(18, Math.min(36, total || assets.length * 4)));
        seedStaticScatter(staticCount);
        renderFrame(scaleFactor);
        return;
      }

      activeCap = maxParticles;
      if (mode === 'number') {
        // Release exactly one cover per count-up tick, then continue sparse ambient fall
        particles = [];
        tickReleased = 0;
        startTime = performance.now();
      } else {
        // Top-month slide starts populated with gentle ambient fall
        const initialCount = Math.min(activeCap, Math.max(16, Math.min(34, assets.length * 6)));
        seedStaticScatter(initialCount);
      }

      lastTime = performance.now();

      const tick = (now) => {
        if (cancelled) return;
        rafId = window.requestAnimationFrame(tick);

        if (pausedRef.current || document.visibilityState === 'hidden') {
          lastTime = now;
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
        if (mode === 'number') {
          // Release exactly 1 cover per count-up tick matching the total
          const targetCount = Math.max(0, Math.min(total, activeCap));
          const progress = countUpDurationMs > 0
            ? Math.max(0, Math.min(1, (elapsedMs - countUpStartMs) / countUpDurationMs))
            : 1;
          const expectedReleased = Math.min(targetCount, Math.floor(progress * targetCount));
          while (tickReleased < expectedReleased && particles.length < activeCap) {
            const p = createParticle({
              rng,
              width,
              height,
              coverIndex: tickReleased,
              startY: -50 - rng() * 60,
              layerIdx: tickReleased % LAYERS.length,
            });
            p.baseX = p.x;
            particles.push(p);
            tickReleased += 1;
          }

          // Sparse ambient refill so few-book libraries never look empty
          const minAmbient = Math.min(activeCap, 16);
          if (elapsedMs > countUpStartMs + countUpDurationMs && particles.length < minAmbient) {
            ambientTimer += dt;
            if (ambientTimer > 0.65) {
              ambientTimer = 0;
              const p = createParticle({
                rng,
                width,
                height,
                coverIndex: Math.floor(rng() * assets.length),
                startY: -55,
              });
              p.baseX = p.x;
              particles.push(p);
            }
          }
        }

        const tSec = elapsedMs / 1000;
        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          p.y += p.layer.speed * p.speedMul * dt;
          p.x = p.baseX + Math.sin(tSec * p.swayFreq + p.phase) * p.layer.sway;
          p.angle += p.rotSpeed * dt;

          if (p.y > height + 80) {
            p.y = -60 - rng() * 60;
            p.baseX = rng() * width;
            p.x = p.baseX;
          }
        }

        renderFrame(scaleFactor);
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
      {/* Soft scrim behind foreground headline/count so text always stays >= 4.5:1 contrast */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse 68% 54% at 50% 50%, color-mix(in srgb, var(--background) 88%, transparent) 0%, color-mix(in srgb, var(--background) 55%, transparent) 55%, transparent 100%)',
        }}
      />
    </div>
  );
}
