import { bookArt } from '../../utils/bookArt';

// Deterministic Mulberry32 PRNG so export frames and screen match cleanly.
function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSpecks(count, seed) {
  const rng = createRng(seed);
  return Array.from({ length: count }, (_, idx) => {
    const sizePx = (3.5 + rng() * 5.5).toFixed(1);
    const dx = ((rng() - 0.5) * 64).toFixed(1);
    const dy = ((rng() - 0.5) * 56).toFixed(1);
    const dur = (4.8 + rng() * 4.5).toFixed(2);
    const delay = (-rng() * 6).toFixed(2);
    return {
      id: idx,
      left: `${(rng() * 94 + 3).toFixed(2)}%`,
      top: `${(rng() * 92 + 4).toFixed(2)}%`,
      size: `${sizePx}px`,
      dx: `${dx}px`,
      dy: `${dy}px`,
      dur: `${dur}s`,
      delay: `${delay}s`,
    };
  });
}

function SpeckField({ specks, frozen }) {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
      }}
    >
      {specks.map((s) => (
        <span
          key={s.id}
          className={frozen ? 'wrapped-speck wrapped-speck-frozen' : 'wrapped-speck'}
          style={{
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            '--dx': s.dx,
            '--dy': s.dy,
            '--dur': s.dur,
            '--delay': s.delay,
          }}
        />
      ))}
    </div>
  );
}

/**
 * Pure CSS + SVG static backgrounds for non-falling Wrapped slides.
 * Light specks on Open and Recap gently beam and drift (frozen in export/reduced-motion).
 * Uses only brand tokens and fixed deterministic seeds.
 */
export function WrappedStaticBackground({
  slideId,
  books = [],
  genres = [],
  isLandscape = false,
  frozen = false,
  seed = 2026,
}) {
  if (slideId === 'open') {
    const specks = makeSpecks(20, seed + 11);
    return (
      <div
        aria-hidden="true"
        data-wrapped-bg="open"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          overflow: 'hidden',
          zIndex: 0,
          background:
            'radial-gradient(ellipse 65% 55% at 50% 34%, color-mix(in srgb, var(--color-gold) 24%, transparent) 0%, color-mix(in srgb, var(--color-clay) 8%, transparent) 42%, transparent 78%)',
        }}
      >
        <SpeckField specks={specks} frozen={frozen} />
      </div>
    );
  }

  if (slideId === 'undated') {
    const rng = createRng(seed + 23);
    const scattered = books.slice(0, 12).map((book, idx) => {
      const art = bookArt(book.title || '', book.author || '');
      return {
        id: book.id || idx,
        left: `${(6 + rng() * 82).toFixed(1)}%`,
        top: `${(6 + rng() * 80).toFixed(1)}%`,
        rotate: `${((rng() - 0.5) * 32).toFixed(1)}deg`,
        color: art.color,
        cover: book.cover || null,
      };
    });

    return (
      <div
        aria-hidden="true"
        data-wrapped-bg="undated"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          overflow: 'hidden',
          zIndex: 0,
        }}
      >
        {/* Faded calendar grid */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0.42,
            backgroundImage:
              'linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)',
            backgroundSize: isLandscape ? '12.5% 20%' : '20% 14.28%',
          }}
        />
        {/* Scattered, tilted undated covers */}
        {scattered.map((item) => (
          <div
            key={item.id}
            style={{
              position: 'absolute',
              left: item.left,
              top: item.top,
              width: isLandscape ? 'clamp(34px, 5vw, 68px)' : 'clamp(32px, 8vw, 64px)',
              aspectRatio: '2 / 3',
              transform: `rotate(${item.rotate})`,
              opacity: 0.2,
              backgroundColor: item.color,
              overflow: 'hidden',
              border: '1px solid var(--border)',
            }}
          >
            {item.cover && (
              <img
                src={item.cover}
                alt=""
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            )}
          </div>
        ))}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(ellipse 72% 62% at 50% 50%, color-mix(in srgb, var(--background) 82%, transparent) 0%, transparent 100%)',
          }}
        />
      </div>
    );
  }

  if (slideId === 'quotes') {
    return (
      <div
        aria-hidden="true"
        data-wrapped-bg="quotes"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          overflow: 'hidden',
          zIndex: 0,
        }}
      >
        {/* Subtle paper grain texture */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: 'var(--grain)',
            opacity: 0.14,
            mixBlendMode: 'multiply',
          }}
        />
        {/* Very large faint decorative quotation mark */}
        <span
          style={{
            position: 'absolute',
            top: isLandscape ? '-6%' : '4%',
            left: isLandscape ? '4%' : '2%',
            fontFamily: 'var(--font-serif)',
            fontSize: isLandscape ? 'clamp(14rem, 46cqmin, 32rem)' : 'clamp(12rem, 52cqi, 28rem)',
            lineHeight: 0.8,
            color: 'var(--color-gold)',
            opacity: 0.12,
            userSelect: 'none',
          }}
        >
          &ldquo;
        </span>
      </div>
    );
  }

  if (slideId === 'topAuthor') {
    const stack = books.slice(0, 6).map((book, idx) => {
      const art = bookArt(book.title || '', book.author || '');
      return {
        id: book.id || idx,
        color: art.color,
        height: `${54 + (idx % 3) * 14}%`,
        tilt: idx === books.slice(0, 6).length - 1 ? -14 : (idx % 2 === 0 ? -2 : 1),
      };
    });

    return (
      <div
        aria-hidden="true"
        data-wrapped-bg="topAuthor"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          overflow: 'hidden',
          zIndex: 0,
        }}
      >
        {/* Horizontal shelf lines */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0.35,
            backgroundImage:
              'linear-gradient(to bottom, transparent calc(100% - 2px), var(--color-clay) 100%)',
            backgroundSize: '100% 25%',
            backgroundRepeat: 'repeat-y',
          }}
        />
        {/* Leaning stack of the author's books in lower corner */}
        <div
          style={{
            position: 'absolute',
            right: isLandscape ? '6%' : '8%',
            bottom: '10%',
            height: isLandscape ? '42%' : '28%',
            display: 'flex',
            alignItems: 'flex-end',
            gap: 4,
            opacity: 0.18,
          }}
        >
          {stack.map((item) => (
            <div
              key={item.id}
              style={{
                width: isLandscape ? 'clamp(14px, 2.2vw, 28px)' : 'clamp(12px, 4vw, 24px)',
                height: item.height,
                backgroundColor: item.color,
                transform: `rotate(${item.tilt}deg)`,
                transformOrigin: 'bottom center',
                border: '1px solid var(--border)',
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (slideId === 'genres') {
    const brandPalette = [
      'var(--color-moss)',
      'var(--color-clay)',
      'var(--color-indigo)',
      'var(--color-gold)',
      'var(--foreground-secondary)',
    ];
    const spineCount = Math.min(18, Math.max(8, genres.length || 10));
    const rng = createRng(seed + 71);
    const spines = Array.from({ length: spineCount }, (_, idx) => {
      const isLeaning = idx === spineCount - 1 || idx === Math.floor(spineCount * 0.45);
      return {
        id: idx,
        color: brandPalette[idx % brandPalette.length],
        height: `${58 + Math.round(rng() * 34)}%`,
        width: `${14 + Math.round(rng() * 14)}px`,
        tilt: isLeaning ? (idx === spineCount - 1 ? -16 : 9) : (rng() - 0.5) * 3,
      };
    });

    return (
      <div
        aria-hidden="true"
        data-wrapped-bg="genres"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          overflow: 'hidden',
          zIndex: 0,
        }}
      >
        {/* Static leaning spines standing on a shelf line */}
        <div
          style={{
            position: 'absolute',
            left: '6%',
            right: '6%',
            bottom: '10%',
            height: isLandscape ? '36%' : '26%',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            gap: 5,
            opacity: 0.2,
          }}
        >
          {spines.map((spine) => (
            <div
              key={spine.id}
              style={{
                width: spine.width,
                height: spine.height,
                backgroundColor: spine.color,
                transform: `rotate(${spine.tilt}deg)`,
                transformOrigin: 'bottom center',
                border: '1px solid var(--border)',
              }}
            />
          ))}
        </div>
        {/* Shelf line */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: '10%',
            height: 2,
            backgroundColor: 'var(--color-clay)',
            opacity: 0.4,
          }}
        />
        {/* Soft center scrim so headline & chips stay crisp */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(ellipse 76% 62% at 50% 45%, color-mix(in srgb, var(--background) 85%, transparent) 0%, transparent 100%)',
          }}
        />
      </div>
    );
  }

  if (slideId === 'formatSplit') {
    return (
      <div
        aria-hidden="true"
        data-wrapped-bg="formatSplit"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          overflow: 'hidden',
          zIndex: 0,
          display: 'flex',
          flexDirection: isLandscape ? 'row' : 'column',
        }}
      >
        {/* Paper side: warm rice/grain */}
        <div
          style={{
            flex: 1,
            position: 'relative',
            backgroundColor: 'color-mix(in srgb, var(--color-clay) 8%, transparent)',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: 'var(--grain)',
              opacity: 0.18,
              mixBlendMode: 'multiply',
            }}
          />
        </div>
        {/* Screen side: faint pixel grid + indigo glow */}
        <div
          style={{
            flex: 1,
            position: 'relative',
            background:
              'radial-gradient(ellipse 80% 70% at 50% 50%, color-mix(in srgb, var(--color-indigo) 18%, transparent) 0%, transparent 78%)',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              opacity: 0.18,
              backgroundImage:
                'linear-gradient(to right, var(--color-indigo) 1px, transparent 1px), linear-gradient(to bottom, var(--color-indigo) 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />
        </div>
      </div>
    );
  }

  if (slideId === 'recap') {
    const specks = makeSpecks(14, seed + 47);
    return (
      <div
        aria-hidden="true"
        data-wrapped-bg="recap"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          overflow: 'hidden',
          zIndex: 0,
          background:
            'radial-gradient(ellipse 78% 72% at 50% 50%, transparent 38%, color-mix(in srgb, var(--foreground) 9%, transparent) 100%)',
        }}
      >
        <SpeckField specks={specks} frozen={frozen} />
      </div>
    );
  }

  return null;
}
