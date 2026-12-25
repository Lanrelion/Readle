import { useLayoutEffect, useRef } from 'react';
import { BookmarkSimple, Books } from '@phosphor-icons/react';
import { gsap, prefersReducedMotion } from '../../utils/gsapSetup';
import { WRAPPED_MOTION } from '../../utils/wrappedMotion';
import { WrappedCover as CoverTile } from './WrappedCover';

function MonthCell({ entry, isPastEmpty, isCurrentEmpty, readingBook, showTitles }) {
  const count = entry.books.length;
  const visibleBooks = count > 4 ? entry.books.slice(0, 4) : entry.books;
  const extraCount = count > 4 ? count - 4 : 0;

  return (
    <div
      className="wrapped-month-cell"
      style={{
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--background-secondary)',
        border: '1px solid var(--border)',
        padding: 12,
        minHeight: 0,
        minWidth: 0,
        overflow: 'hidden',
      }}
    >
      <div
        className="wrapped-month-label"
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 6,
          marginBottom: 8,
          flexShrink: 0,
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-accent)',
            fontSize: 13,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: 'var(--foreground-secondary)',
          }}
        >
          {entry.shortName}
        </span>
        {extraCount > 0 && (
          <span
            style={{
              fontFamily: 'var(--font-sans)',
              fontSize: 10,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: 'var(--color-indigo)',
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            +{extraCount} continued
          </span>
        )}
      </div>

      <div
        className="wrapped-month-cover"
        style={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        }}
      >
        {count === 0 ? (
          isCurrentEmpty ? (
            <div
              className="wrapped-still-reading"
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                gap: 6,
              }}
            >
              {readingBook ? (
                <div style={{ position: 'relative', width: '78%', height: '74%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CoverTile book={readingBook} showTitles={showTitles} dimmed compact />
                  <div
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: 10,
                      color: 'var(--color-gold)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <BookmarkSimple size={24} weight="fill" aria-hidden="true" />
                  </div>
                </div>
              ) : (
                <BookmarkSimple
                  size={28}
                  weight="thin"
                  style={{ color: 'var(--color-moss)' }}
                  aria-hidden="true"
                />
              )}
              <span
                style={{
                  fontFamily: 'var(--font-accent)',
                  fontSize: 11,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: 'var(--foreground-tertiary)',
                }}
              >
                still reading
              </span>
            </div>
          ) : isPastEmpty ? (
            <span
              style={{
                fontFamily: 'var(--font-serif)',
                fontStyle: 'italic',
                fontSize: 16,
                color: 'var(--foreground-tertiary)',
              }}
            >
              rest month
            </span>
          ) : (
            <span
              style={{
                width: 18,
                height: 1,
                backgroundColor: 'var(--border)',
              }}
            />
          )
        ) : count === 1 ? (
          <div style={{ width: '100%', height: '100%', padding: 4 }}>
            <CoverTile book={visibleBooks[0]} showTitles={showTitles} />
          </div>
        ) : count === 2 ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 6,
              alignItems: 'center',
            }}
          >
            {visibleBooks.map((book) => (
              <CoverTile key={book.id} book={book} showTitles={showTitles} compact />
            ))}
          </div>
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
              gap: 6,
              alignItems: 'center',
            }}
          >
            {visibleBooks.map((book) => (
              <CoverTile key={book.id} book={book} showTitles={showTitles} compact />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CardShell({ year, size, url, innerRef, onClick, children }) {
  const isStory = size === 'story';
  const width = 1080;
  const height = isStory ? 1920 : 1080;

  return (
    <article
      ref={innerRef}
      onClick={onClick}
      data-wrapped-size={size}
      style={{
        width,
        height,
        backgroundColor: 'var(--background)',
        color: 'var(--foreground)',
        fontFamily: 'var(--font-sans)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        paddingTop: isStory ? 256 : 52,
        paddingBottom: isStory ? 270 : 48,
        paddingLeft: 64,
        paddingRight: 64,
        boxSizing: 'border-box',
        position: 'relative',
        overflow: 'hidden',
        border: '1px solid var(--border)',
      }}
    >
      {/* Top Lockup (at least 25% of card width) */}
      <header
        className="wrapped-lockup"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--border)',
          paddingBottom: isStory ? 24 : 16,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            minWidth: '28%',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <Books size={isStory ? 44 : 36} weight="light" style={{ color: 'var(--color-indigo)', flexShrink: 0 }} aria-hidden="true" />
          <span
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: isStory ? 48 : 38,
              fontWeight: 500,
              letterSpacing: '-0.02em',
              lineHeight: 1,
              color: 'var(--foreground)',
            }}
          >
            garder.
          </span>
        </div>
        <span
          style={{
            fontFamily: 'var(--font-accent)',
            fontSize: 16,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: 'var(--foreground-tertiary)',
          }}
        >
          {year} Reading Log
        </span>
      </header>

      {/* Main Content */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          paddingTop: isStory ? 28 : 18,
          paddingBottom: isStory ? 24 : 14,
          gap: isStory ? 24 : 14,
        }}
      >
        {children}
      </div>

      {/* Footer */}
      <footer
        className="wrapped-footer"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTop: '1px solid var(--border)',
          paddingTop: isStory ? 18 : 12,
          flexShrink: 0,
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 26,
            letterSpacing: '-0.02em',
            color: 'var(--foreground)',
          }}
        >
          garder.
        </span>
        <span
          style={{
            fontFamily: 'var(--font-accent)',
            fontSize: 18,
            fontWeight: 500,
            letterSpacing: '0.1em',
            color: 'var(--foreground)',
          }}
        >
          {url}
        </span>
      </footer>
    </article>
  );
}

export function WrappedMonthPage({
  year,
  monthEntry,
  size = 'story',
  showTitles = true,
  url = 'garder-alpha.vercel.app',
}) {
  const isStory = size === 'story';
  const count = monthEntry.books.length;
  const cols = count <= 4 ? 2 : count <= 9 ? 3 : 4;

  return (
    <CardShell year={year} size={size} url={url}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexShrink: 0 }}>
        <h2
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: isStory ? 64 : 46,
            fontWeight: 400,
            lineHeight: 1.05,
            color: 'var(--foreground)',
            margin: 0,
          }}
        >
          {monthEntry.name}, {year}.
        </h2>
        <span
          style={{
            fontFamily: 'var(--font-accent)',
            fontSize: 18,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: 'var(--foreground-secondary)',
          }}
        >
          {count} {count === 1 ? 'volume' : 'volumes'}
        </span>
      </div>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gap: isStory ? 20 : 14,
          alignItems: 'center',
          alignContent: 'center',
        }}
      >
        {monthEntry.books.map((book) => (
          <div
            key={book.id}
            style={{
              width: '100%',
              height: isStory ? 240 : 165,
              padding: 6,
              backgroundColor: 'var(--background-secondary)',
              border: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CoverTile book={book} showTitles={showTitles} />
          </div>
        ))}
      </div>
    </CardShell>
  );
}

export function WrappedCard({
  data,
  size = 'story',
  showTitles = true,
  url = 'garder-alpha.vercel.app',
  animate = true,
  replayKey = 0,
  onComplete,
}) {
  const isStory = size === 'story';
  const pastEmptySet = new Set((data.pastEmptyMonths || []).map((m) => m.month));
  const cardRef = useRef(null);
  const totalRef = useRef(null);
  const tlRef = useRef(null);

  useLayoutEffect(() => {
    const root = cardRef.current;
    if (!root) return undefined;

    if (!animate || prefersReducedMotion()) {
      if (totalRef.current) totalRef.current.textContent = String(data.total);
      return undefined;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ onComplete });
      tlRef.current = tl;

      const lockup = root.querySelector('.wrapped-lockup');
      const headline = root.querySelector('.wrapped-headline');
      const monthCovers = gsap.utils.toArray('.wrapped-month-cover', root);
      const monthLabels = gsap.utils.toArray('.wrapped-month-label', root);
      const stillReading = root.querySelector('.wrapped-still-reading');
      const undated = root.querySelector('.wrapped-undated');
      const footer = root.querySelector('.wrapped-footer');

      if (lockup) {
        tl.fromTo(
          lockup,
          { opacity: 0, y: WRAPPED_MOTION.lockup.dropY },
          {
            opacity: 1,
            y: 0,
            duration: WRAPPED_MOTION.lockup.duration,
            ease: WRAPPED_MOTION.lockup.ease,
          },
          WRAPPED_MOTION.lockup.at
        );
      }

      if (headline) {
        tl.fromTo(
          headline,
          { opacity: 0, clipPath: 'inset(0 100% 0 0)' },
          {
            opacity: 1,
            clipPath: 'inset(0 0% 0 0)',
            duration: WRAPPED_MOTION.headline.duration,
            ease: WRAPPED_MOTION.headline.ease,
          },
          WRAPPED_MOTION.headline.at
        );
      }

      if (monthCovers.length) {
        tl.fromTo(
          monthCovers,
          { opacity: 0, scale: WRAPPED_MOTION.months.coverStartScale },
          {
            opacity: 1,
            scale: 1,
            duration: WRAPPED_MOTION.months.coverDuration,
            stagger: WRAPPED_MOTION.months.stagger,
            ease: WRAPPED_MOTION.months.ease,
          },
          WRAPPED_MOTION.months.at
        );
      }

      if (monthLabels.length) {
        tl.fromTo(
          monthLabels,
          { opacity: 0, y: WRAPPED_MOTION.months.labelDropY },
          {
            opacity: 1,
            y: 0,
            duration: WRAPPED_MOTION.months.labelDuration,
            stagger: WRAPPED_MOTION.months.stagger,
            ease: WRAPPED_MOTION.months.ease,
          },
          WRAPPED_MOTION.months.at + WRAPPED_MOTION.months.labelOffset
        );
      }

      if (totalRef.current) {
        const counter = { value: 0 };
        totalRef.current.textContent = '0';
        tl.to(
          counter,
          {
            value: data.total,
            duration: WRAPPED_MOTION.total.duration,
            ease: WRAPPED_MOTION.total.ease,
            onUpdate: () => {
              if (totalRef.current) {
                totalRef.current.textContent = String(Math.round(counter.value));
              }
            },
          },
          WRAPPED_MOTION.total.at
        );
      }

      if (undated) {
        tl.fromTo(
          undated,
          { opacity: 0, y: WRAPPED_MOTION.undated.dropY },
          {
            opacity: 1,
            y: 0,
            duration: WRAPPED_MOTION.undated.duration,
            ease: WRAPPED_MOTION.undated.ease,
          },
          WRAPPED_MOTION.undated.at
        );
      }

      if (stillReading) {
        tl.fromTo(
          stillReading,
          { opacity: 0 },
          {
            opacity: 1,
            duration: WRAPPED_MOTION.stillReading.duration,
            ease: WRAPPED_MOTION.stillReading.ease,
          },
          WRAPPED_MOTION.stillReading.at
        );
      }

      if (footer) {
        tl.fromTo(
          footer,
          { opacity: 0 },
          {
            opacity: 1,
            duration: WRAPPED_MOTION.footer.duration,
            ease: WRAPPED_MOTION.footer.ease,
          },
          WRAPPED_MOTION.footer.at
        );
      }

      // Hold on final frame
      tl.to({}, { duration: WRAPPED_MOTION.hold.duration });
    }, cardRef);

    return () => {
      tlRef.current = null;
      ctx.revert();
    };
  }, [animate, replayKey, data, size, onComplete]);

  const handleSkip = () => {
    tlRef.current?.progress(1);
  };

  return (
    <CardShell
      year={data.year}
      size={size}
      url={url}
      innerRef={cardRef}
      onClick={animate ? handleSkip : undefined}
    >
      {/* Headline */}
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}
      >
        <h1
          className="wrapped-headline"
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: isStory ? 72 : 52,
            fontWeight: 700,
            lineHeight: 1,
            color: 'var(--foreground)',
            margin: 0,
          }}
        >
          {data.year}, read.
        </h1>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span
            ref={totalRef}
            className="wrapped-total"
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: isStory ? 88 : 64,
              fontWeight: 700,
              lineHeight: 0.9,
              color: 'var(--foreground)',
            }}
          >
            {data.total}
          </span>
          <span
            style={{
              fontFamily: 'var(--font-accent)',
              fontSize: 18,
              fontWeight: 500,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: 'var(--foreground)',
            }}
          >
            {data.total === 1 ? 'book' : 'books'}
          </span>
        </div>
      </div>

      {/* 3 rows x 4 columns Jan-Dec grid */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gridTemplateRows: 'repeat(3, minmax(0, 1fr))',
          gap: isStory ? 14 : 10,
        }}
      >
        {data.months.map((entry) => (
          <MonthCell
            key={entry.month}
            entry={entry}
            isPastEmpty={pastEmptySet.has(entry.month)}
            isCurrentEmpty={
              data.currentMonth?.month === entry.month && data.currentMonth.isEmpty
            }
            readingBook={data.currentMonth?.readingBook || null}
            showTitles={showTitles}
          />
        ))}
      </div>

      {/* Optional Undated strip (hidden if empty) */}
      {data.undated.length > 0 && (
        <section
          className="wrapped-undated"
          aria-label="Undated completed books"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            padding: isStory ? '12px 16px' : '8px 14px',
            backgroundColor: 'var(--background-secondary)',
            border: '1px solid var(--border)',
            height: isStory ? 116 : 82,
            flexShrink: 0,
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
            <span
              style={{
                fontFamily: 'var(--font-accent)',
                fontSize: 13,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: 'var(--foreground-secondary)',
              }}
            >
              Undated
            </span>
            <span
              style={{
                fontFamily: 'var(--font-sans)',
                fontSize: 12,
                color: 'var(--foreground-tertiary)',
              }}
            >
              {data.undated.length} {data.undated.length === 1 ? 'volume' : 'volumes'}
            </span>
          </div>

          <div
            style={{
              flex: 1,
              minWidth: 0,
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              overflow: 'hidden',
            }}
          >
            {data.undated.slice(0, 8).map((book) => (
              <div key={book.id} style={{ height: '100%', width: isStory ? 62 : 44, flexShrink: 0 }}>
                <CoverTile book={book} showTitles={showTitles} compact />
              </div>
            ))}
            {data.undated.length > 8 && (
              <span
                style={{
                  fontFamily: 'var(--font-accent)',
                  fontSize: 13,
                  color: 'var(--foreground-tertiary)',
                }}
              >
                +{data.undated.length - 8}
              </span>
            )}
          </div>
        </section>
      )}
    </CardShell>
  );
}
