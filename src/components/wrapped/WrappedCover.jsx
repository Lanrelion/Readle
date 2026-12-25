import { hashString } from '../../utils/bookArt';

const COVER_PALETTE = [
  { bg: 'var(--color-moss)', fg: 'var(--background)' },
  { bg: 'var(--color-clay)', fg: 'var(--background)' },
  { bg: 'var(--color-indigo)', fg: 'var(--background)' },
  { bg: 'var(--color-gold)', fg: 'var(--foreground)' },
  { bg: 'var(--foreground-secondary)', fg: 'var(--background)' },
];

function getPlaceholderTone(book) {
  const seed = hashString(`${book?.title || ''}|${book?.author || ''}`);
  return COVER_PALETTE[seed % COVER_PALETTE.length];
}

function hasUsableCover(book) {
  return Boolean(
    book?.cover &&
    book.cover !== 'null' &&
    !String(book.cover).startsWith('book-cover://')
  );
}

/**
 * Renders a book cover or deterministic 2:3 placeholder without cropping.
 * Placeholder typography scales from the cover's own width via container units (`cqw`)
 * with a minimum legible size, bold heading serif title, and smaller author below.
 * When `showTitles` is false, renders no text anywhere.
 */
export function WrappedCover({ book, showTitles = true, dimmed = false }) {
  const tone = getPlaceholderTone(book);
  const usableCover = hasUsableCover(book);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: dimmed ? 0.35 : 1,
        overflow: 'hidden',
      }}
    >
      {usableCover ? (
        <img
          src={book.cover}
          alt={showTitles ? book.title || '' : ''}
          style={{
            maxWidth: '100%',
            maxHeight: '100%',
            width: 'auto',
            height: 'auto',
            objectFit: 'contain',
            display: 'block',
            boxShadow: '0 4px 12px color-mix(in srgb, var(--foreground) 14%, transparent)',
          }}
        />
      ) : (
        <div
          style={{
            aspectRatio: '2 / 3',
            height: '100%',
            maxWidth: '100%',
            maxHeight: '100%',
            containerType: 'inline-size',
            backgroundColor: tone.bg,
            color: tone.fg,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '10cqw 8cqw',
            gap: '6cqw',
            boxSizing: 'border-box',
            border: '1px solid color-mix(in srgb, var(--foreground) 12%, transparent)',
            boxShadow: '0 4px 12px color-mix(in srgb, var(--foreground) 14%, transparent)',
            overflow: 'hidden',
          }}
        >
          {showTitles && (
            <>
              <span
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontSize: 'clamp(9px, 14cqw, 42px)',
                  lineHeight: 1.12,
                  fontWeight: 700,
                  maxWidth: '100%',
                  overflowWrap: 'break-word',
                  wordBreak: 'break-word',
                  hyphens: 'auto',
                }}
              >
                {book.title}
              </span>
              {book.author && (
                <span
                  style={{
                    fontFamily: 'var(--font-accent)',
                    fontSize: 'clamp(7px, 8.5cqw, 22px)',
                    lineHeight: 1.2,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    opacity: 0.88,
                    maxWidth: '100%',
                    overflowWrap: 'break-word',
                    wordBreak: 'break-word',
                  }}
                >
                  {book.author}
                </span>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
