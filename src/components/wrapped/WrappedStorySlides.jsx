import { BookmarkSimple, Books, Quotes } from '@phosphor-icons/react';
import { WRAPPED_COPY } from '../../utils/wrappedCopy';
import { getQuoteFontSize } from '../../utils/wrappedQuotes';
import {
  getLandscapeRecapColumns,
  normalizeAuthorKey,
  paginateRecapBooks,
} from '../../utils/wrappedRecap';
import { WrappedCover } from './WrappedCover';
import { WrappedFallingCoversCanvas } from './WrappedFallingCoversCanvas';
import { WrappedStaticBackground } from './WrappedStaticBackground';

function getFluidQuoteFontSize(text, isLandscape) {
  const len = String(text || '').trim().length;
  if (isLandscape) {
    if (len <= 90) return 'clamp(1.6rem, 6.2cqmin, 4.2rem)';
    if (len <= 170) return 'clamp(1.4rem, 5.1cqmin, 3.4rem)';
    if (len <= 280) return 'clamp(1.2rem, 4.2cqmin, 2.75rem)';
    if (len <= 420) return 'clamp(1.05rem, 3.5cqmin, 2.2rem)';
    return 'clamp(0.95rem, 3.0cqmin, 1.9rem)';
  }
  if (len <= 90) return 'clamp(1.5rem, 6.2cqi, 3.8rem)';
  if (len <= 170) return 'clamp(1.3rem, 5.0cqi, 3.2rem)';
  if (len <= 280) return 'clamp(1.1rem, 4.2cqi, 2.6rem)';
  if (len <= 420) return 'clamp(0.98rem, 3.5cqi, 2.2rem)';
  return 'clamp(0.9rem, 3.0cqi, 1.95rem)';
}

function OpenSlide({ year, isLandscape, fluid }) {
  if (!fluid) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 44,
          textAlign: 'center',
        }}
      >
        <div
          data-motion="rise"
          style={{
            minWidth: '30%',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 18,
            paddingBottom: 20,
            borderBottom: '1px solid var(--border)',
          }}
        >
          <Books size={56} weight="light" style={{ color: 'var(--color-indigo)', flexShrink: 0 }} aria-hidden="true" />
          <span
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: 64,
              fontWeight: 500,
              letterSpacing: '-0.02em',
              lineHeight: 1,
              color: 'var(--foreground)',
            }}
          >
            {WRAPPED_COPY.brand}
          </span>
        </div>

        <h1
          data-motion="rise"
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 88,
            fontWeight: 700,
            lineHeight: 1.05,
            color: 'var(--foreground)',
            margin: 0,
          }}
        >
          {WRAPPED_COPY.open.headline(year)}
        </h1>
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? 'clamp(2rem, 6cqi, 6rem)' : 'clamp(1.5rem, 4.5cqb, 3.5rem)',
        textAlign: isLandscape ? 'left' : 'center',
        padding: 'clamp(1rem, 4cqmin, 3.5rem)',
        boxSizing: 'border-box',
      }}
    >
      <div
        data-motion="rise"
        style={{
          minWidth: isLandscape ? 'auto' : '30%',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 'clamp(0.6rem, 1.8cqmin, 1.25rem)',
          paddingBottom: isLandscape ? 0 : 'clamp(0.75rem, 2cqmin, 1.4rem)',
          paddingRight: isLandscape ? 'clamp(1.5rem, 4cqi, 4rem)' : 0,
          borderBottom: isLandscape ? 'none' : '1px solid var(--border)',
          borderRight: isLandscape ? '1px solid var(--border)' : 'none',
        }}
      >
        <Books
          style={{
            width: 'clamp(2rem, 6cqmin, 4.25rem)',
            height: 'clamp(2rem, 6cqmin, 4.25rem)',
            color: 'var(--color-indigo)',
            flexShrink: 0,
          }}
          weight="light"
          aria-hidden="true"
        />
        <span
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 'clamp(2rem, 6.5cqmin, 4.75rem)',
            fontWeight: 500,
            letterSpacing: '-0.02em',
            lineHeight: 1,
            color: 'var(--foreground)',
          }}
        >
          {WRAPPED_COPY.brand}
        </span>
      </div>

      <h1
        data-motion="rise"
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: isLandscape
            ? 'clamp(2.5rem, 9cqmin, 6.5rem)'
            : 'clamp(2.4rem, 10cqi, 5.5rem)',
          fontWeight: 700,
          lineHeight: 1.05,
          color: 'var(--foreground)',
          margin: 0,
        }}
      >
        {WRAPPED_COPY.open.headline(year)}
      </h1>
    </div>
  );
}

function NumberSlide({ total, isLandscape, fluid }) {
  if (!fluid) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 28,
          textAlign: 'center',
        }}
      >
        <span
          data-motion="count"
          data-target={total}
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 220,
            fontWeight: 700,
            lineHeight: 0.9,
            color: 'var(--foreground)',
          }}
        >
          {total}
        </span>

        <h2
          data-motion="rise"
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 64,
            fontWeight: 700,
            lineHeight: 1.1,
            color: 'var(--foreground)',
            margin: 0,
          }}
        >
          {WRAPPED_COPY.number.headline(total)}
        </h2>

        <p
          data-motion="rise"
          style={{
            fontFamily: 'var(--font-accent)',
            fontSize: 26,
            letterSpacing: '0.08em',
            color: 'var(--foreground-secondary)',
            margin: 0,
          }}
        >
          {WRAPPED_COPY.number.tierSubline(total)}
        </p>
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? 'clamp(2.5rem, 7cqi, 7rem)' : 'clamp(1rem, 3cqb, 2rem)',
        textAlign: isLandscape ? 'left' : 'center',
        padding: 'clamp(1rem, 4cqmin, 3.5rem)',
        boxSizing: 'border-box',
      }}
    >
      <span
        data-motion="count"
        data-target={total}
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: isLandscape
            ? 'clamp(5.5rem, 26cqmin, 16rem)'
            : 'clamp(5rem, 24cqi, 13rem)',
          fontWeight: 700,
          lineHeight: 0.9,
          color: 'var(--foreground)',
          flexShrink: 0,
        }}
      >
        {total}
      </span>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'clamp(0.6rem, 1.8cqmin, 1.4rem)',
          alignItems: isLandscape ? 'flex-start' : 'center',
        }}
      >
        <h2
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: isLandscape
              ? 'clamp(2rem, 6.5cqmin, 4.75rem)'
              : 'clamp(1.9rem, 7cqi, 4rem)',
            fontWeight: 700,
            lineHeight: 1.1,
            color: 'var(--foreground)',
            margin: 0,
          }}
        >
          {WRAPPED_COPY.number.headline(total).split(' ').map((word, idx, arr) => (
            <span key={idx} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'bottom', marginRight: idx < arr.length - 1 ? '0.26em' : 0 }}>
              <span data-motion="word" style={{ display: 'inline-block' }}>
                {word}
              </span>
            </span>
          ))}
        </h2>

        <p
          data-motion="rise"
          style={{
            fontFamily: 'var(--font-accent)',
            fontSize: 'clamp(1rem, 2.8cqmin, 1.75rem)',
            letterSpacing: '0.08em',
            color: 'var(--foreground-secondary)',
            margin: 0,
          }}
        >
          {WRAPPED_COPY.number.tierSubline(total)}
        </p>
      </div>
    </div>
  );
}

function TopMonthSlide({ data, showTitles, isLandscape, fluid }) {
  const { topMonth } = data;
  const monthEntry = data.datedByMonth[topMonth.month];
  const books = monthEntry?.books || [];
  const previewBooks = books.slice(0, 6);
  const cols = isLandscape && fluid
    ? Math.min(previewBooks.length || 1, previewBooks.length <= 3 ? previewBooks.length : 3)
    : (previewBooks.length <= 1 ? 1 : previewBooks.length <= 4 ? 2 : 3);
  const rows = Math.max(1, Math.ceil(previewBooks.length / cols));

  if (!fluid) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 36,
          textAlign: 'center',
        }}
      >
        <div data-motion="rise" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: 72,
              fontWeight: 700,
              lineHeight: 1.05,
              color: 'var(--foreground)',
              margin: 0,
            }}
          >
            {WRAPPED_COPY.topMonth.headline(topMonth.name)}
          </h2>
          <p
            style={{
              fontFamily: 'var(--font-accent)',
              fontSize: 28,
              fontWeight: 500,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: 'var(--foreground)',
              margin: 0,
            }}
          >
            {WRAPPED_COPY.topMonth.countLabel(topMonth.count)}
          </p>
        </div>

        {previewBooks.length > 0 && (
          <div
            style={{
              width: '100%',
              maxHeight: 720,
              flex: 1,
              minHeight: 0,
              display: 'grid',
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              gap: 20,
              alignItems: 'center',
              alignContent: 'center',
            }}
          >
            {previewBooks.map((book) => (
              <div key={book.id} data-motion="cover" style={{ width: '100%', height: previewBooks.length === 1 ? 480 : 300 }}>
                <WrappedCover book={book} showTitles={showTitles} />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? 'clamp(1.5rem, 5cqi, 4.5rem)' : 'clamp(1.25rem, 3.5cqb, 2.5rem)',
        textAlign: isLandscape ? 'left' : 'center',
        padding: 'clamp(0.75rem, 3cqmin, 2.5rem)',
        boxSizing: 'border-box',
      }}
    >
      <div
        data-motion="rise"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'clamp(0.5rem, 1.4cqmin, 1rem)',
          flex: isLandscape ? '0 0 36%' : '0 0 auto',
          alignItems: isLandscape ? 'flex-start' : 'center',
        }}
      >
        <h2
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: isLandscape
              ? 'clamp(1.9rem, 6.5cqmin, 4.75rem)'
              : 'clamp(2rem, 8cqi, 4.5rem)',
            fontWeight: 700,
            lineHeight: 1.05,
            color: 'var(--foreground)',
            margin: 0,
          }}
        >
          {WRAPPED_COPY.topMonth.headline(topMonth.name)}
        </h2>
        <p
          style={{
            fontFamily: 'var(--font-accent)',
            fontSize: 'clamp(0.95rem, 2.8cqmin, 1.8rem)',
            fontWeight: 500,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: 'var(--foreground)',
            margin: 0,
          }}
        >
          {WRAPPED_COPY.topMonth.countLabel(topMonth.count)}
        </p>
      </div>

      {previewBooks.length > 0 && (
        <div
          style={{
            width: isLandscape ? '64%' : '100%',
            height: isLandscape ? '100%' : undefined,
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            display: 'grid',
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
            gap: 'clamp(0.6rem, 2cqmin, 1.5rem)',
            alignItems: 'center',
          }}
        >
          {previewBooks.map((book) => (
            <div key={book.id} data-motion="cover" style={{ width: '100%', height: '100%', minHeight: 0 }}>
              <WrappedCover book={book} showTitles={showTitles} compact={previewBooks.length > 4} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function UndatedSlide({ books, showTitles, isLandscape, fluid }) {
  const previewBooks = books.slice(0, 9);
  const cols = isLandscape && fluid
    ? Math.min(previewBooks.length || 1, previewBooks.length <= 4 ? previewBooks.length : 4)
    : (previewBooks.length <= 1 ? 1 : previewBooks.length <= 4 ? 2 : 3);
  const rows = Math.max(1, Math.ceil(previewBooks.length / cols));
  const tileHeight = previewBooks.length === 1 ? 460 : previewBooks.length <= 4 ? 320 : 220;

  if (!fluid) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 32,
          textAlign: 'center',
        }}
      >
        <div data-motion="rise" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span
            style={{
              fontFamily: 'var(--font-accent)',
              fontSize: 24,
              fontWeight: 500,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: 'var(--foreground)',
            }}
          >
            {WRAPPED_COPY.undated.countLabel(books.length)}
          </span>
          <p
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: 48,
              fontWeight: 700,
              lineHeight: 1.18,
              color: 'var(--foreground)',
              margin: 0,
              maxWidth: 820,
            }}
          >
            {WRAPPED_COPY.undated.caption}
          </p>
        </div>

        <div
          style={{
            width: '100%',
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gap: 18,
            alignItems: 'center',
            alignContent: 'center',
          }}
        >
          {previewBooks.map((book) => (
            <div key={book.id} data-motion="cover" style={{ width: '100%', height: tileHeight }}>
              <WrappedCover book={book} showTitles={showTitles} compact={previewBooks.length > 4} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? 'clamp(1.5rem, 5cqi, 4.5rem)' : 'clamp(1rem, 3cqb, 2.25rem)',
        textAlign: isLandscape ? 'left' : 'center',
        padding: 'clamp(0.75rem, 3cqmin, 2.5rem)',
        boxSizing: 'border-box',
      }}
    >
      <div
        data-motion="rise"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'clamp(0.5rem, 1.4cqmin, 1rem)',
          flex: isLandscape ? '0 0 36%' : '0 0 auto',
          alignItems: isLandscape ? 'flex-start' : 'center',
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-accent)',
            fontSize: 'clamp(0.85rem, 2.4cqmin, 1.5rem)',
            fontWeight: 500,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: 'var(--foreground)',
          }}
        >
          {WRAPPED_COPY.undated.countLabel(books.length)}
        </span>
        <p
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: isLandscape
              ? 'clamp(1.5rem, 4.5cqmin, 3.25rem)'
              : 'clamp(1.4rem, 5.5cqi, 3rem)',
            fontWeight: 700,
            lineHeight: 1.18,
            color: 'var(--foreground)',
            margin: 0,
            maxWidth: '32ch',
          }}
        >
          {WRAPPED_COPY.undated.caption}
        </p>
      </div>

      <div
        style={{
          width: isLandscape ? '64%' : '100%',
          height: isLandscape ? '100%' : undefined,
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          gap: 'clamp(0.5rem, 1.8cqmin, 1.25rem)',
          alignItems: 'center',
        }}
      >
        {previewBooks.map((book) => (
          <div key={book.id} data-motion="cover" style={{ width: '100%', height: '100%', minHeight: 0 }}>
            <WrappedCover book={book} showTitles={showTitles} compact={previewBooks.length > 4} />
          </div>
        ))}
      </div>
    </div>
  );
}

function QuotesIntroSlide({ count, fluid }) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: fluid ? 'clamp(1rem, 3cqmin, 2.25rem)' : 32,
        textAlign: 'center',
        padding: fluid ? 'clamp(1rem, 4cqmin, 3rem)' : 0,
        boxSizing: 'border-box',
      }}
    >
      <Quotes
        data-motion="rise"
        size={fluid ? undefined : 72}
        weight="thin"
        style={{
          color: 'var(--color-indigo)',
          width: fluid ? 'clamp(2.5rem, 8cqmin, 5rem)' : undefined,
          height: fluid ? 'clamp(2.5rem, 8cqmin, 5rem)' : undefined,
        }}
        aria-hidden="true"
      />
      <h2
        data-motion="rise"
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: fluid ? 'clamp(2rem, 8cqmin, 5rem)' : 76,
          fontWeight: 700,
          lineHeight: 1.08,
          color: 'var(--foreground)',
          margin: 0,
          maxWidth: fluid ? '20ch' : 820,
        }}
      >
        {WRAPPED_COPY.quotes.intro(count)}
      </h2>
    </div>
  );
}

function QuotesEmptySlide({ fluid }) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: fluid ? 'clamp(1rem, 3cqmin, 2.25rem)' : 32,
        textAlign: 'center',
        padding: fluid ? 'clamp(1rem, 4cqmin, 3.5rem)' : '0 24px',
        boxSizing: 'border-box',
      }}
    >
      <Quotes
        data-motion="rise"
        size={fluid ? undefined : 64}
        weight="thin"
        style={{
          color: 'var(--foreground-tertiary)',
          width: fluid ? 'clamp(2.25rem, 7cqmin, 4.5rem)' : undefined,
          height: fluid ? 'clamp(2.25rem, 7cqmin, 4.5rem)' : undefined,
        }}
        aria-hidden="true"
      />
      <p
        data-motion="rise"
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: fluid ? 'clamp(1.5rem, 5.5cqmin, 3.5rem)' : 52,
          fontWeight: 700,
          lineHeight: 1.25,
          color: 'var(--foreground)',
          margin: 0,
          maxWidth: fluid ? '28ch' : 840,
        }}
      >
        {WRAPPED_COPY.quotes.empty}
      </p>
    </div>
  );
}

function QuoteContentSlide({ quoteSlide, showTitles, isLandscape, fluid }) {
  const fontSize = fluid
    ? getFluidQuoteFontSize(quoteSlide.quoteText, isLandscape)
    : getQuoteFontSize(quoteSlide.quoteText);
  const showAttribution = showTitles && (quoteSlide.bookTitle || quoteSlide.bookAuthor);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: fluid ? 'clamp(1rem, 3.2cqmin, 2.5rem)' : 40,
        textAlign: 'center',
        padding: fluid ? 'clamp(0.75rem, 3.5cqmin, 2.5rem)' : '24px 20px',
        boxSizing: 'border-box',
      }}
    >
      <Quotes
        data-motion="rise"
        size={fluid ? undefined : 48}
        weight="thin"
        style={{
          color: 'var(--color-gold)',
          flexShrink: 0,
          width: fluid ? 'clamp(1.75rem, 4.5cqmin, 3.25rem)' : undefined,
          height: fluid ? 'clamp(1.75rem, 4.5cqmin, 3.25rem)' : undefined,
        }}
        aria-hidden="true"
      />

      <blockquote
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize,
          fontWeight: 400,
          lineHeight: 1.32,
          color: 'var(--foreground)',
          margin: 0,
          maxWidth: fluid ? (isLandscape ? '42ch' : '32ch') : 900,
          wordBreak: 'break-word',
          whiteSpace: 'pre-wrap',
        }}
      >
        {fluid
          ? String(quoteSlide.quoteText || '')
              .split(/(?<=[.!?])\s+|\n+/)
              .filter(Boolean)
              .map((line, idx) => (
                <span
                  key={idx}
                  style={{ display: 'block', overflow: 'hidden' }}
                >
                  <span data-motion="quote-line" style={{ display: 'block' }}>
                    {line}
                  </span>
                </span>
              ))
          : quoteSlide.quoteText}
      </blockquote>

      {quoteSlide.totalParts > 1 && (
        <span
          data-motion="rise"
          style={{
            fontFamily: 'var(--font-accent)',
            fontSize: fluid ? 'clamp(0.7rem, 1.8cqmin, 1.15rem)' : 18,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: 'var(--foreground-tertiary)',
          }}
        >
          {WRAPPED_COPY.quotes.partLabel(quoteSlide.partIndex, quoteSlide.totalParts)}
        </span>
      )}

      {showAttribution && (
        <div
          data-motion="rise"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: fluid ? 'clamp(0.25rem, 0.8cqmin, 0.5rem)' : 8,
            paddingTop: fluid ? 'clamp(0.75rem, 2cqmin, 1.5rem)' : 24,
            borderTop: '1px solid var(--border)',
            minWidth: fluid ? '28%' : '40%',
            maxWidth: fluid ? '36ch' : 760,
          }}
        >
          {quoteSlide.bookTitle && (
            <span
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: fluid ? 'clamp(1.05rem, 3.2cqmin, 2rem)' : 32,
                fontWeight: 500,
                lineHeight: 1.2,
                color: 'var(--foreground)',
              }}
            >
              {quoteSlide.bookTitle}
            </span>
          )}
          {(quoteSlide.bookAuthor || quoteSlide.pageNumber != null) && (
            <span
              style={{
                fontFamily: 'var(--font-accent)',
                fontSize: fluid ? 'clamp(0.7rem, 1.9cqmin, 1.15rem)' : 18,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: 'var(--foreground-secondary)',
              }}
            >
              {[
                quoteSlide.bookAuthor,
                quoteSlide.pageNumber != null ? WRAPPED_COPY.quotes.pageLabel(quoteSlide.pageNumber) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function TopAuthorSlide({ data, showTitles, isLandscape, fluid }) {
  const { topAuthor } = data;
  const targetKey = normalizeAuthorKey(topAuthor.author);
  const books = (data.recapBooks || []).filter(
    (book) => normalizeAuthorKey(book.author) === targetKey
  );
  const cols = isLandscape && fluid
    ? Math.min(books.length || 1, books.length <= 3 ? books.length : 3)
    : (books.length <= 1 ? 1 : books.length <= 4 ? 2 : 3);
  const rows = Math.max(1, Math.ceil(books.length / cols));
  const tileHeight = books.length <= 2 ? 420 : books.length <= 4 ? 320 : 240;

  if (!fluid) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 36,
          textAlign: 'center',
        }}
      >
        <h2
          data-motion="rise"
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 64,
            fontWeight: 700,
            lineHeight: 1.12,
            color: 'var(--foreground)',
            margin: 0,
            maxWidth: 840,
          }}
        >
          {WRAPPED_COPY.topAuthor.headline(topAuthor.author, topAuthor.count)}
        </h2>

        {books.length > 0 && (
          <div
            style={{
              width: '100%',
              flex: 1,
              minHeight: 0,
              maxHeight: 780,
              display: 'grid',
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              gap: 20,
              alignItems: 'center',
              alignContent: 'center',
            }}
          >
            {books.map((book) => (
              <div key={book.id} data-motion="cover" style={{ width: '100%', height: tileHeight }}>
                <WrappedCover book={book} showTitles={showTitles} compact={books.length > 4} />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isLandscape ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isLandscape ? 'clamp(1.5rem, 5cqi, 4.5rem)' : 'clamp(1.25rem, 3.5cqb, 2.5rem)',
        textAlign: isLandscape ? 'left' : 'center',
        padding: 'clamp(0.75rem, 3cqmin, 2.5rem)',
        boxSizing: 'border-box',
      }}
    >
      <h2
        data-motion="rise"
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: isLandscape
            ? 'clamp(1.9rem, 6cqmin, 4.25rem)'
            : 'clamp(1.85rem, 7cqi, 4rem)',
          fontWeight: 700,
          lineHeight: 1.12,
          color: 'var(--foreground)',
          margin: 0,
          flex: isLandscape ? '0 0 38%' : '0 0 auto',
          maxWidth: isLandscape ? '16ch' : '24ch',
        }}
      >
        {WRAPPED_COPY.topAuthor.headline(topAuthor.author, topAuthor.count)}
      </h2>

      {books.length > 0 && (
        <div
          style={{
            width: isLandscape ? '62%' : '100%',
            height: isLandscape ? '100%' : undefined,
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            display: 'grid',
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
            gap: 'clamp(0.6rem, 2cqmin, 1.5rem)',
            alignItems: 'center',
          }}
        >
          {books.map((book) => (
            <div key={book.id} data-motion="cover" style={{ width: '100%', height: '100%', minHeight: 0 }}>
              <WrappedCover book={book} showTitles={showTitles} compact={books.length > 4} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function GenresSlide({ genres = [], taggedBooksCount = 0, untaggedBooksCount = 0, isLandscape, fluid }) {
  const count = genres.length;
  const many = count >= 14;
  const dense = count >= 24;

  const chipStyle = fluid
    ? {
        fontFamily: 'var(--font-sans)',
        fontSize: dense
          ? 'clamp(0.68rem, 1.5cqmin, 0.95rem)'
          : many
            ? 'clamp(0.78rem, 1.85cqmin, 1.15rem)'
            : 'clamp(0.9rem, 2.3cqmin, 1.4rem)',
        padding: dense
          ? '0.32em 0.65em'
          : many
            ? '0.42em 0.85em'
            : '0.52em 1.1em',
        border: '1px solid var(--border)',
        backgroundColor: 'color-mix(in srgb, var(--color-moss) 14%, var(--background-secondary))',
        color: 'var(--foreground)',
        textTransform: 'capitalize',
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
      }
    : {
        fontFamily: 'var(--font-sans)',
        fontSize: dense ? 22 : many ? 26 : 32,
        padding: dense ? '10px 18px' : many ? '12px 22px' : '16px 28px',
        border: '1px solid var(--border)',
        backgroundColor: 'color-mix(in srgb, var(--color-moss) 14%, var(--background-secondary))',
        color: 'var(--foreground)',
        textTransform: 'capitalize',
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
      };

  return (
    <div
      data-slide-id="genres"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isLandscape && fluid ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: fluid
          ? (isLandscape ? 'clamp(1.5rem, 4.5cqi, 4rem)' : 'clamp(1rem, 3cqb, 2.25rem)')
          : 40,
        textAlign: isLandscape && fluid ? 'left' : 'center',
        padding: fluid ? 'clamp(1rem, 3.5cqmin, 3rem)' : '0 24px',
        boxSizing: 'border-box',
      }}
    >
      <div
        data-motion="rise"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: fluid ? 'clamp(0.5rem, 1.4cqmin, 1rem)' : 14,
          flex: isLandscape && fluid ? '0 0 38%' : '0 0 auto',
          alignItems: isLandscape && fluid ? 'flex-start' : 'center',
        }}
      >
        <h2
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: fluid
              ? (isLandscape ? 'clamp(1.9rem, 6.2cqmin, 4.5rem)' : 'clamp(2rem, 8cqi, 4.5rem)')
              : 70,
            fontWeight: 700,
            lineHeight: 1.08,
            color: 'var(--foreground)',
            margin: 0,
            maxWidth: fluid ? '18ch' : 840,
          }}
        >
          {WRAPPED_COPY.genres.headline(count)}
        </h2>

        {untaggedBooksCount > 0 && (
          <p
            style={{
              fontFamily: 'var(--font-accent)',
              fontSize: fluid ? 'clamp(0.85rem, 2.2cqmin, 1.4rem)' : 24,
              letterSpacing: '0.06em',
              color: 'var(--foreground-secondary)',
              margin: 0,
            }}
          >
            {WRAPPED_COPY.genres.subline(taggedBooksCount)}
          </p>
        )}
      </div>

      <div
        data-motion="rise"
        style={{
          flex: isLandscape && fluid ? '1 1 62%' : '0 1 auto',
          width: '100%',
          maxWidth: fluid ? 'min(100%, 900px)' : 920,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: isLandscape && fluid ? 'flex-start' : 'center',
          gap: fluid
            ? (dense ? 'clamp(0.32rem, 0.9cqmin, 0.55rem)' : 'clamp(0.45rem, 1.2cqmin, 0.85rem)')
            : (dense ? 12 : 16),
        }}
      >
        {genres.map((genre) => (
          <span key={genre} style={chipStyle}>
            {genre}
          </span>
        ))}
      </div>
    </div>
  );
}

function FormatSplitSlide({ formatSplit, isLandscape, fluid }) {
  const physical = formatSplit?.physical ?? 0;
  const ebook = formatSplit?.ebook ?? 0;
  const total = physical + ebook;

  const headline =
    physical > 0 && ebook > 0
      ? WRAPPED_COPY.formatSplit.both(physical, ebook)
      : physical > 0
        ? WRAPPED_COPY.formatSplit.allPaper(physical)
        : WRAPPED_COPY.formatSplit.allScreen(ebook);

  const paperPct = total > 0 ? Math.round((physical / total) * 100) : 0;
  const screenPct = total > 0 ? 100 - paperPct : 0;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isLandscape && fluid ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: fluid ? 'clamp(1.5rem, 4.5cqmin, 4rem)' : 48,
        textAlign: isLandscape && fluid ? 'left' : 'center',
        padding: fluid ? 'clamp(1rem, 4cqmin, 3.5rem)' : '0 24px',
        boxSizing: 'border-box',
      }}
    >
      <h2
        data-motion="rise"
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: fluid
            ? (isLandscape ? 'clamp(2rem, 7cqmin, 4.5rem)' : 'clamp(2rem, 8cqi, 4.4rem)')
            : 70,
          fontWeight: 700,
          lineHeight: 1.12,
          color: 'var(--foreground)',
          margin: 0,
          maxWidth: fluid ? '20ch' : 820,
        }}
      >
        {headline}
      </h2>

      {physical > 0 && ebook > 0 && (
        <div
          data-motion="rise"
          style={{
            width: '100%',
            maxWidth: fluid ? 'clamp(260px, 46cqi, 720px)' : 760,
            display: 'flex',
            flexDirection: 'column',
            gap: fluid ? 'clamp(0.6rem, 1.8cqmin, 1.25rem)' : 18,
          }}
        >
          <div style={{ display: 'flex', width: '100%', height: fluid ? 'clamp(14px, 2.2cqmin, 24px)' : 22, overflow: 'hidden', border: '1px solid var(--border)' }}>
            <div style={{ width: `${paperPct}%`, backgroundColor: 'var(--color-clay)' }} />
            <div style={{ width: `${screenPct}%`, backgroundColor: 'var(--color-indigo)' }} />
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: 'var(--font-accent)',
              fontSize: fluid ? 'clamp(0.75rem, 2cqmin, 1.25rem)' : 20,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: 'var(--foreground-secondary)',
            }}
          >
            <span>{WRAPPED_COPY.formatSplit.paperLabel} · {paperPct}%</span>
            <span>{WRAPPED_COPY.formatSplit.screenLabel} · {screenPct}%</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function WrappedRecapPage({
  data,
  page,
  showTitles = true,
  url = WRAPPED_COPY.url,
  variant = 'portrait',
  fluid = false,
}) {
  const isLandscape = fluid && variant === 'landscape';
  const count = page.books.length;
  const cols = isLandscape ? getLandscapeRecapColumns(count) : page.cols;
  const rows = Math.max(1, Math.ceil(count / cols));
  const compact = count > 9;
  const stillReading = data?.stillReading || null;

  return (
    <div
      data-slide-id="recap"
      data-recap-page={page.pageIndex}
      data-motion="recap-card"
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: fluid ? 'clamp(0.6rem, 1.8cqmin, 1.5rem)' : 24,
        padding: fluid ? 'clamp(0.85rem, 2.8cqmin, 2.25rem)' : 36,
        backgroundColor: 'var(--background-secondary)',
        border: '1px solid var(--border)',
        boxSizing: 'border-box',
        textAlign: 'left',
      }}
    >
      <WrappedStaticBackground slideId="recap" isLandscape={isLandscape} frozen={!fluid} seed={data?.year || 2026} />
      {/* Header: Year + Total + Garder Mark */}
      <div
        data-motion="rise"
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--border)',
          paddingBottom: fluid ? 'clamp(0.5rem, 1.4cqmin, 1.15rem)' : 22,
          gap: fluid ? 'clamp(0.75rem, 2cqmin, 1.5rem)' : 24,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: fluid ? 'clamp(0.75rem, 2.2cqmin, 1.75rem)' : 28,
            flexWrap: fluid ? 'wrap' : 'nowrap',
            minWidth: 0,
          }}
        >
          <h2
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: fluid ? 'clamp(1.6rem, 4.8cqmin, 3.5rem)' : 52,
              fontWeight: 700,
              lineHeight: 1,
              color: 'var(--foreground)',
              margin: 0,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {WRAPPED_COPY.recap.headline(data.year)}
          </h2>
          <div
            data-motion="recap-total"
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: fluid ? 'clamp(0.45rem, 1.1cqmin, 0.85rem)' : 14,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            <span
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: fluid ? 'clamp(2.2rem, 6.8cqmin, 4.75rem)' : 76,
                fontWeight: 700,
                lineHeight: 1,
                fontVariantNumeric: 'lining-nums tabular-nums',
                color: 'var(--foreground)',
                display: 'inline-block',
              }}
            >
              {data.total}
            </span>
            <span
              style={{
                fontFamily: 'var(--font-accent)',
                fontSize: fluid ? 'clamp(0.8rem, 2cqmin, 1.35rem)' : 22,
                fontWeight: 500,
                lineHeight: 1,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: 'var(--foreground)',
                whiteSpace: 'nowrap',
                display: 'inline-block',
              }}
            >
              {data.total === 1 ? 'book' : 'books'}
              {page.totalPages > 1 ? ` · ${WRAPPED_COPY.recap.pageLabel(page.pageIndex, page.totalPages)}` : ''}
            </span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: fluid ? 'clamp(0.3rem, 0.8cqmin, 0.65rem)' : 10,
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          <Books
            size={fluid ? undefined : 30}
            weight="light"
            style={{
              color: 'var(--color-indigo)',
              flexShrink: 0,
              width: fluid ? 'clamp(1.1rem, 2.8cqmin, 2rem)' : undefined,
              height: fluid ? 'clamp(1.1rem, 2.8cqmin, 2rem)' : undefined,
            }}
            aria-hidden="true"
          />
          <span
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: fluid ? 'clamp(1.1rem, 2.8cqmin, 2rem)' : 32,
              lineHeight: 1,
              letterSpacing: '-0.02em',
              color: 'var(--foreground)',
            }}
          >
            {WRAPPED_COPY.brand}
          </span>
        </div>
      </div>

      {/* Cover Collage (never drops a book, never crops) */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          flex: 1,
          minHeight: 0,
          width: '100%',
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          gap: fluid
            ? 'clamp(0.3rem, 1cqmin, 0.9rem)'
            : (count > 20 ? 10 : count > 9 ? 14 : 18),
          alignItems: 'center',
        }}
      >
        {page.books.map((book) => (
          <div key={book.id} data-motion="cover" style={{ width: '100%', height: '100%', minHeight: 0 }}>
            <WrappedCover book={book} showTitles={showTitles} compact={compact} />
          </div>
        ))}
      </div>

      {/* Optional Still Reading line + Footer Wordmark & URL */}
      <div
        data-motion="rise"
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: fluid ? 'clamp(0.35rem, 1cqmin, 0.85rem)' : 14,
          borderTop: '1px solid var(--border)',
          paddingTop: fluid ? 'clamp(0.45rem, 1.2cqmin, 1rem)' : 16,
          flexShrink: 0,
        }}
      >
        {stillReading && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: fluid ? 'clamp(0.35rem, 0.9cqmin, 0.65rem)' : 10,
              color: 'var(--foreground-secondary)',
              fontFamily: 'var(--font-sans)',
              fontSize: fluid ? 'clamp(0.7rem, 1.7cqmin, 1.2rem)' : 20,
            }}
          >
            <BookmarkSimple
              size={fluid ? undefined : 22}
              weight="fill"
              style={{
                color: 'var(--color-gold)',
                flexShrink: 0,
                width: fluid ? 'clamp(0.85rem, 1.9cqmin, 1.4rem)' : undefined,
                height: fluid ? 'clamp(0.85rem, 1.9cqmin, 1.4rem)' : undefined,
              }}
              aria-hidden="true"
            />
            <span
              style={{
                fontFamily: 'var(--font-accent)',
                fontSize: fluid ? 'clamp(0.6rem, 1.4cqmin, 1rem)' : 16,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: 'var(--foreground-tertiary)',
                flexShrink: 0,
              }}
            >
              {WRAPPED_COPY.recap.stillReading}
            </span>
            {showTitles && stillReading.title && (
              <span
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontSize: fluid ? 'clamp(0.8rem, 2cqmin, 1.5rem)' : 24,
                  color: 'var(--foreground)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {stillReading.title}
              </span>
            )}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: fluid ? 'clamp(0.95rem, 2.2cqmin, 1.65rem)' : 26,
              letterSpacing: '-0.02em',
              color: 'var(--foreground)',
            }}
          >
            {WRAPPED_COPY.brand}
          </span>
          <span
            style={{
              fontFamily: 'var(--font-accent)',
              fontSize: fluid ? 'clamp(0.75rem, 1.85cqmin, 1.25rem)' : 20,
              fontWeight: 500,
              letterSpacing: '0.1em',
              color: 'var(--foreground)',
            }}
          >
            {url}
          </span>
        </div>
      </div>
    </div>
  );
}

export function WrappedStorySlide({
  slide,
  data,
  showTitles,
  quoteSlide,
  recapPage,
  onSkipQuotes,
  hideControls = false,
  variant = 'portrait',
  fluid = false,
  isPaused = false,
  reduceMotion = false,
  frozen = false,
}) {
  if (!slide) return null;
  const isLandscape = fluid && variant === 'landscape';

  if (slide.id === 'empty') {
    return (
      <p
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: fluid ? 'clamp(1.75rem, 6cqmin, 4rem)' : 64,
          lineHeight: 1.15,
          color: 'var(--foreground)',
          margin: 0,
        }}
      >
        {WRAPPED_COPY.empty}
      </p>
    );
  }

  const wrapWithBackground = (bg, content) => (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {bg}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {content}
      </div>
    </div>
  );

  if (slide.id === 'open') {
    return wrapWithBackground(
      <WrappedStaticBackground slideId="open" isLandscape={isLandscape} frozen={frozen || reduceMotion} seed={data.year || 2026} />,
      <OpenSlide year={data.year} isLandscape={isLandscape} fluid={fluid} />
    );
  }

  if (slide.id === 'number') {
    return wrapWithBackground(
      <WrappedFallingCoversCanvas
        books={data.recapBooks || []}
        mode="number"
        total={data.total}
        isPaused={isPaused}
        reduceMotion={reduceMotion}
        frozen={frozen}
        isLandscape={isLandscape}
        seed={(data.year || 2026) + 101}
      />,
      <NumberSlide total={data.total} isLandscape={isLandscape} fluid={fluid} />
    );
  }

  if (slide.id === 'topMonth' && data.topMonth) {
    const monthBooks = data.datedByMonth[data.topMonth.month]?.books || [];
    return wrapWithBackground(
      <WrappedFallingCoversCanvas
        books={monthBooks}
        mode="stack"
        total={monthBooks.length}
        isPaused={isPaused}
        reduceMotion={reduceMotion}
        frozen={frozen}
        isLandscape={isLandscape}
        seed={(data.year || 2026) + 202 + data.topMonth.month}
      />,
      <TopMonthSlide data={data} showTitles={showTitles} isLandscape={isLandscape} fluid={fluid} />
    );
  }

  if (slide.id === 'undated') {
    return wrapWithBackground(
      <WrappedStaticBackground
        slideId="undated"
        books={data.undated || []}
        isLandscape={isLandscape}
        seed={(data.year || 2026) + 303}
      />,
      <UndatedSlide books={data.undated} showTitles={showTitles} isLandscape={isLandscape} fluid={fluid} />
    );
  }

  if (slide.id === 'quotes') {
    return wrapWithBackground(
      <WrappedStaticBackground slideId="quotes" isLandscape={isLandscape} seed={(data.year || 2026) + 404} />,
      <div
        data-slide-id="quotes"
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: fluid ? 'clamp(0.75rem, 2cqmin, 1.5rem)' : 24,
        }}
      >
        <div style={{ flex: 1, minHeight: 0, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {!quoteSlide || quoteSlide.type === 'empty' ? (
            <QuotesEmptySlide fluid={fluid} />
          ) : quoteSlide.type === 'intro' ? (
            <QuotesIntroSlide count={quoteSlide.count} fluid={fluid} />
          ) : (
            <QuoteContentSlide quoteSlide={quoteSlide} showTitles={showTitles} isLandscape={isLandscape} fluid={fluid} />
          )}
        </div>

        {!hideControls && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSkipQuotes?.();
            }}
            style={{
              fontFamily: 'var(--font-sans)',
              fontSize: fluid ? 'clamp(0.7rem, 1.7cqmin, 1rem)' : 20,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              padding: fluid ? '0.6rem 1.25rem' : '14px 28px',
              border: '1px solid var(--border)',
              backgroundColor: 'var(--background-secondary)',
              color: 'var(--foreground-secondary)',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            {WRAPPED_COPY.skipQuotes}
          </button>
        )}
      </div>
    );
  }

  if (slide.id === 'topAuthor' && data.topAuthor) {
    const targetKey = normalizeAuthorKey(data.topAuthor.author);
    const authorBooks = (data.recapBooks || []).filter(
      (book) => normalizeAuthorKey(book.author) === targetKey
    );
    return wrapWithBackground(
      <WrappedStaticBackground
        slideId="topAuthor"
        books={authorBooks}
        isLandscape={isLandscape}
        seed={(data.year || 2026) + 505}
      />,
      <TopAuthorSlide data={data} showTitles={showTitles} isLandscape={isLandscape} fluid={fluid} />
    );
  }

  if (slide.id === 'genres') {
    return wrapWithBackground(
      <WrappedStaticBackground
        slideId="genres"
        genres={data.genres || []}
        isLandscape={isLandscape}
        frozen={frozen || reduceMotion}
        seed={(data.year || 2026) + 555}
      />,
      <GenresSlide
        genres={data.genres || []}
        taggedBooksCount={data.taggedBooksCount ?? 0}
        untaggedBooksCount={data.untaggedBooksCount ?? 0}
        isLandscape={isLandscape}
        fluid={fluid}
      />
    );
  }

  if (slide.id === 'formatSplit') {
    return wrapWithBackground(
      <WrappedStaticBackground slideId="formatSplit" isLandscape={isLandscape} seed={(data.year || 2026) + 606} />,
      <FormatSplitSlide formatSplit={data.formatSplit} isLandscape={isLandscape} fluid={fluid} />
    );
  }

  if (slide.id === 'recap') {
    const pages = paginateRecapBooks(data.recapBooks || []);
    const page = recapPage || pages[0];
    if (!page) return null;
    return <WrappedRecapPage data={data} page={page} showTitles={showTitles} variant={variant} fluid={fluid} />;
  }

  return null;
}
