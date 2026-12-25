import { useMemo, useState } from 'react';
import { getWrappedData } from '../utils/wrappedData';
import { WrappedMonthPage } from '../components/wrapped/WrappedCard';
import { WrappedDeck } from '../components/wrapped/WrappedDeck';
import { useTheme } from '../hooks/useTheme';

const SAMPLE_BOOKS = [
  { title: 'Dune', author: 'Frank Herbert' },
  { title: 'The Left Hand of Darkness', author: 'Ursula K. Le Guin' },
  { title: 'Piranesi', author: 'Susanna Clarke' },
  { title: 'In Praise of Shadows', author: 'Junichiro Tanizaki' },
  { title: 'The Remains of the Day', author: 'Kazuo Ishiguro' },
  { title: 'Earthsea', author: 'Ursula K. Le Guin' },
  { title: 'Norwegian Wood', author: 'Haruki Murakami' },
  { title: 'Station Eleven', author: 'Emily St. John Mandel' },
  { title: 'The Overstory', author: 'Richard Powers' },
  { title: 'Pachinko', author: 'Min Jin Lee' },
  { title: 'The Secret History', author: 'Donna Tartt' },
  { title: 'Braiding Sweetgrass', author: 'Robin Wall Kimmerer' },
];

// Create a small SVG data URL cover for half the sample books so both real-aspect covers
// and missing-cover placeholders are exercised in the preview.
function makeCoverSvg(index, title, author) {
  const swatches = ['#4A5A73', '#66785F', '#8A6A55', '#5E574E'];
  const bg = swatches[index % swatches.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="360" viewBox="0 0 240 360">
    <rect width="240" height="360" fill="${bg}"/>
    <rect x="14" y="14" width="212" height="332" fill="none" stroke="#F5F1E8" stroke-opacity="0.35"/>
    <text x="120" y="165" text-anchor="middle" fill="#F5F1E8" font-family="Georgia, serif" font-size="20">${title.slice(0, 16)}</text>
    <text x="120" y="205" text-anchor="middle" fill="#F5F1E8" fill-opacity="0.8" font-family="sans-serif" font-size="11">${author.slice(0, 20)}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function makeBook(index, dateCompleted, status = 'completed') {
  const sample = SAMPLE_BOOKS[index % SAMPLE_BOOKS.length];
  const hasCover = index % 2 === 0;
  return {
    id: `preview-${index}-${dateCompleted || 'undated'}`,
    title: sample.title,
    author: sample.author,
    status,
    dateCompleted,
    cover: hasCover ? makeCoverSvg(index, sample.title, sample.author) : null,
  };
}

function buildScenario(key) {
  const refNow = new Date(2026, 11, 22, 12, 0, 0); // Dec 22, 2026
  const readingBook = makeBook(99, null, 'reading');

  if (key === '1') {
    return getWrappedData(
      [makeBook(0, '2026-03-14T12:00:00.000Z'), readingBook],
      2026,
      refNow
    );
  }

  if (key === '4') {
    return getWrappedData(
      [
        makeBook(0, '2026-01-11T12:00:00.000Z'),
        makeBook(1, '2026-04-08T12:00:00.000Z'),
        makeBook(2, '2026-09-21T12:00:00.000Z'),
        makeBook(3, null),
        readingBook,
      ],
      2026,
      refNow
    );
  }

  if (key === '12') {
    const books = Array.from({ length: 12 }, (_, i) => {
      const mm = String(i + 1).padStart(2, '0');
      return makeBook(i, `2026-${mm}-15T12:00:00.000Z`);
    });
    return getWrappedData(books, 2026, refNow);
  }

  if (key === '6-in-month') {
    const books = [
      ...Array.from({ length: 6 }, (_, i) =>
        makeBook(i, `2026-05-${String(2 + i * 4).padStart(2, '0')}T12:00:00.000Z`)
      ),
      readingBook,
    ];
    return getWrappedData(books, 2026, refNow);
  }

  if (key === '20') {
    const books = [
      ...Array.from({ length: 5 }, (_, i) =>
        makeBook(i, `2026-06-${String(3 + i * 4).padStart(2, '0')}T12:00:00.000Z`)
      ),
      ...Array.from({ length: 13 }, (_, i) => {
        const m = (i % 10) + 1;
        const mm = String(m === 6 ? 11 : m).padStart(2, '0');
        return makeBook(i + 5, `2026-${mm}-${String(5 + (i % 20)).padStart(2, '0')}T12:00:00.000Z`);
      }),
      makeBook(18, null),
      makeBook(19, null),
      readingBook,
    ];
    return getWrappedData(books, 2026, refNow);
  }

  // '40'
  const books = [
    ...Array.from({ length: 37 }, (_, i) => {
      const monthIdx = i % 11; // Jan-Nov, leaving Dec empty with still reading
      const mm = String(monthIdx + 1).padStart(2, '0');
      const day = String(2 + Math.floor(i / 11) * 6).padStart(2, '0');
      return makeBook(i, `2026-${mm}-${day}T12:00:00.000Z`);
    }),
    makeBook(37, null),
    makeBook(38, null),
    makeBook(39, null),
    readingBook,
  ];
  return getWrappedData(books, 2026, refNow);
}

const SCENARIOS = [
  { key: '1', label: '1 book' },
  { key: '4', label: '4 books' },
  { key: '12', label: '12 books' },
  { key: '20', label: '20 books' },
  { key: '40', label: '40 books' },
  { key: '6-in-month', label: '6 in one month' },
];

function ScaledFrame({ size, children }) {
  const scale = size === 'story' ? 0.36 : 0.48;
  const width = 1080 * scale;
  const height = (size === 'story' ? 1920 : 1080) * scale;

  return (
    <div style={{ width, height, position: 'relative', flexShrink: 0 }}>
      <div
        style={{
          width: 1080,
          height: size === 'story' ? 1920 : 1080,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function WrappedPreview() {
  const [scenario, setScenario] = useState('6-in-month');
  const [size, setSize] = useState('story');
  const [showTitles, setShowTitles] = useState(true);
  const { isDark, toggleTheme } = useTheme();

  const data = useMemo(() => buildScenario(scenario), [scenario]);
  const continuationMonths = useMemo(
    () => data.months.filter((m) => m.books.length > 4),
    [data]
  );

  return (
    <div className="min-h-screen bg-background text-foreground p-6 md:p-10 font-sans">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-foreground-tertiary/20 pb-4">
          <div>
            <h1 className="font-serif text-3xl font-normal">Wrapped Card Preview</h1>
            <p className="text-xs text-foreground-tertiary mt-1">
              1080×1920 Story (256px top / 270px bottom safe area) & 1080×1080 Square
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSize((s) => (s === 'story' ? 'square' : 'story'))}
              className="px-3 py-1.5 text-xs border border-foreground-tertiary/30 hover:border-indigo"
            >
              Size: {size === 'story' ? '1080×1920 (9:16)' : '1080×1080 (1:1)'}
            </button>
            <button
              type="button"
              onClick={() => setShowTitles((v) => !v)}
              className="px-3 py-1.5 text-xs border border-foreground-tertiary/30 hover:border-indigo"
            >
              showTitles: {String(showTitles)}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="px-3 py-1.5 text-xs border border-foreground-tertiary/30 hover:border-indigo"
            >
              Theme: {isDark ? 'Dark' : 'Light'}
            </button>
          </div>
        </header>

        <div className="flex flex-wrap gap-2">
          {SCENARIOS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setScenario(item.key)}
              className={`px-3 py-1.5 text-xs border transition ${
                scenario === item.key
                  ? 'bg-indigo text-white border-indigo'
                  : 'border-foreground-tertiary/30 text-foreground-secondary hover:border-indigo'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-8 items-start">
          <div className="space-y-2">
            <p className="text-xs font-accent uppercase tracking-widest text-foreground-tertiary">
              Animated Deck ({data.total} total · tap card to skip)
            </p>
            <WrappedDeck
              key={`${scenario}-${size}`}
              data={data}
              size={size}
              showTitles={showTitles}
              scale={size === 'story' ? 0.36 : 0.48}
            />
          </div>

          {continuationMonths.map((monthEntry) => (
            <div key={monthEntry.month} className="space-y-2">
              <p className="text-xs font-accent uppercase tracking-widest text-foreground-tertiary">
                Follow-up Page: {monthEntry.name} ({monthEntry.books.length} books)
              </p>
              <ScaledFrame size={size}>
                <WrappedMonthPage
                  year={data.year}
                  monthEntry={monthEntry}
                  size={size}
                  showTitles={showTitles}
                />
              </ScaledFrame>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default WrappedPreview;
