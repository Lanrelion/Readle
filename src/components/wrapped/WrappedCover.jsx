import { hashString } from '../../utils/bookArt';

// Fixed light/dark ink pairs so placeholder covers stay legible in both light and dark themes.
const COVER_PALETTE = [
  { bg: 'var(--color-moss)', fg: '#F5F1E8' },
  { bg: 'var(--color-clay)', fg: '#F5F1E8' },
  { bg: 'var(--color-indigo)', fg: '#F5F1E8' },
  { bg: 'var(--color-gold)', fg: '#1D1B18' },
  { bg: '#5E574E', fg: '#F5F1E8' },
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
 * The outer wrapper uses `containerType: 'size'` so the 2:3 placeholder always
 * gets explicit dimensions (avoiding CSS size-containment collapse in flex/grid).
 * Typography scales from the placeholder's own width via `cqw` on a full-size inner box.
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
        containerType: usableCover ? undefined : 'size',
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
            width: 'min(100cqi, calc(100cqb * 2 / 3))',
            height: 'min(100cqb, calc(100cqi * 3 / 2))',
            aspectRatio: '2 / 3',
            containerType: 'inline-size',
            backgroundColor: tone.bg,
            color: tone.fg,
            boxSizing: 'border-box',
            border: '1px solid rgba(29, 27, 24, 0.14)',
            boxShadow: '0 4px 12px color-mix(in srgb, var(--foreground) 14%, transparent)',
            overflow: 'hidden',
            flexShrink: 0,
          }}
        >
          {showTitles && (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: '10cqw 8cqw',
                gap: '6cqw',
                boxSizing: 'border-box',
              }}
            >
              <span
                style={{
                  width: '100%',
                  fontFamily: 'var(--font-serif)',
                  fontSize: 'clamp(9px, 13.5cqw, 42px)',
                  lineHeight: 1.15,
                  fontWeight: 700,
                  overflowWrap: 'break-word',
                  wordBreak: 'normal',
                  hyphens: 'auto',
                }}
              >
                {book.title}
              </span>
              {book.author && (
                <span
                  style={{
                    width: '100%',
                    fontFamily: 'var(--font-accent)',
                    fontSize: 'clamp(7px, 8cqw, 22px)',
                    lineHeight: 1.25,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    opacity: 0.9,
                    overflowWrap: 'break-word',
                    wordBreak: 'normal',
                  }}
                >
                  {book.author}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
