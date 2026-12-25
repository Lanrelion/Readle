const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_SHORT_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function normalizeAuthor(author) {
  return String(author || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeIsbn(isbn) {
  return String(isbn || '')
    .toUpperCase()
    .replace(/[^0-9X]/g, '');
}

function getBookDedupeKey(book) {
  const isbn = normalizeIsbn(book?.isbn);
  if (isbn) return `isbn:${isbn}`;
  const title = normalizeText(book?.title);
  const author = normalizeText(book?.author);
  if (!title && !author) return `id:${book?.id}`;
  return `ta:${title}|${author}`;
}

function toTime(value) {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function hasUsableCover(book) {
  return Boolean(
    book?.cover &&
    book.cover !== 'null' &&
    !String(book.cover).startsWith('book-cover://')
  );
}

/**
 * Pure data aggregation for the Reading Wrapped summary of a given year.
 * Deduplicates completed books strictly in memory (never modifies user records).
 *
 * @param {Array<object>} books - Local book records from Dexie.
 * @param {Array<object>|number} quotesOrYear - Local quote records from Dexie (or year if omitted).
 * @param {number|Date} [yearOrNow] - Calendar year to summarize (e.g. 2026).
 * @param {Date} [maybeNow=new Date()] - Reference date for current/past month calculation.
 */
export function getWrappedData(books = [], quotesOrYear = [], yearOrNow, maybeNow = new Date()) {
  const quotes = Array.isArray(quotesOrYear) ? quotesOrYear : [];
  const year = typeof quotesOrYear === 'number' ? quotesOrYear : yearOrNow;
  const now = typeof quotesOrYear === 'number'
    ? (yearOrNow instanceof Date ? yearOrNow : new Date())
    : (maybeNow instanceof Date ? maybeNow : new Date());

  const validBooks = (Array.isArray(books) ? books : []).filter((b) => b && !b._skeletonOnly);
  const validQuotes = Array.isArray(quotes) ? quotes : [];

  // Deduplicate completed books by normalised ISBN, or (when no ISBN) normalised title + author.
  // Keep earliest valid dateCompleted, prefer a record with a usable cover, and redirect
  // quotes from duplicate IDs to the canonical book so no quote is ever dropped.
  const dedupeMap = new Map();
  const idToCanonical = new Map();
  const uniqueCompleted = [];
  const nonCompletedBooks = [];

  for (const book of validBooks) {
    if (book.status !== 'completed') {
      nonCompletedBooks.push(book);
      idToCanonical.set(book.id, book);
      continue;
    }

    const key = getBookDedupeKey(book);
    const existing = dedupeMap.get(key);

    if (!existing) {
      const canonical = { ...book };
      dedupeMap.set(key, canonical);
      uniqueCompleted.push(canonical);
      idToCanonical.set(book.id, canonical);
    } else {
      const existingMs = toTime(existing.dateCompleted);
      const candidateMs = toTime(book.dateCompleted);
      if (candidateMs !== null && (existingMs === null || candidateMs < existingMs)) {
        existing.dateCompleted = book.dateCompleted;
      }
      if (!hasUsableCover(existing) && hasUsableCover(book)) {
        existing.cover = book.cover;
      }
      if (Array.isArray(book.tags) && book.tags.length > 0) {
        const merged = [...(Array.isArray(existing.tags) ? existing.tags : []), ...book.tags];
        existing.tags = merged;
      }
      idToCanonical.set(book.id, existing);
    }
  }

  const datedByMonth = MONTH_NAMES.map((name, index) => ({
    month: index,
    monthNumber: index + 1,
    name,
    shortName: MONTH_SHORT_NAMES[index],
    books: [],
  }));

  const undated = [];
  const datedCompleted = [];

  for (const book of uniqueCompleted) {
    const completedMs = toTime(book.dateCompleted);
    if (completedMs === null) {
      undated.push(book);
      continue;
    }

    const parsed = new Date(completedMs);
    if (parsed.getFullYear() === year) {
      datedByMonth[parsed.getMonth()].books.push(book);
      datedCompleted.push(book);
    }
  }

  for (const entry of datedByMonth) {
    entry.books.sort((a, b) => toTime(a.dateCompleted) - toTime(b.dateCompleted));
  }

  datedCompleted.sort((a, b) => toTime(a.dateCompleted) - toTime(b.dateCompleted));
  const recapBooks = [...datedCompleted, ...undated];

  const datedTotal = datedByMonth.reduce((sum, entry) => sum + entry.books.length, 0);
  const total = datedTotal + undated.length;

  // topMonth: null if no dated books or if top count is tied across multiple months
  const nonEmptyMonths = datedByMonth.filter((m) => m.books.length > 0);
  let topMonth = null;
  if (nonEmptyMonths.length > 0) {
    const maxCount = Math.max(...nonEmptyMonths.map((m) => m.books.length));
    const leaders = nonEmptyMonths.filter((m) => m.books.length === maxCount);
    if (leaders.length === 1) {
      const winner = leaders[0];
      topMonth = {
        month: winner.month,
        monthNumber: winner.monthNumber,
        name: winner.name,
        shortName: winner.shortName,
        count: maxCount,
      };
    }
  }

  // topAuthor: 2+ completed books (normalized case/whitespace); tie -> earliest completed book
  const authorStats = new Map();
  recapBooks.forEach((book, recapIndex) => {
    const key = normalizeAuthor(book.author);
    if (!key) return;
    const completedMs = toTime(book.dateCompleted);
    const existing = authorStats.get(key);
    if (!existing) {
      authorStats.set(key, {
        author: String(book.author).trim().replace(/\s+/g, ' '),
        count: 1,
        firstCompletedMs: completedMs,
        firstRecapIndex: recapIndex,
      });
    } else {
      existing.count += 1;
      if (
        completedMs !== null &&
        (existing.firstCompletedMs === null || completedMs < existing.firstCompletedMs)
      ) {
        existing.firstCompletedMs = completedMs;
      }
    }
  });

  const eligibleAuthors = [...authorStats.values()].filter((entry) => entry.count >= 2);
  let topAuthor = null;
  if (eligibleAuthors.length > 0) {
    eligibleAuthors.sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      if (a.firstCompletedMs !== null && b.firstCompletedMs !== null) {
        if (a.firstCompletedMs !== b.firstCompletedMs) {
          return a.firstCompletedMs - b.firstCompletedMs;
        }
      } else if (a.firstCompletedMs !== null) {
        return -1;
      } else if (b.firstCompletedMs !== null) {
        return 1;
      }
      return a.firstRecapIndex - b.firstRecapIndex;
    });
    topAuthor = {
      author: eligibleAuthors[0].author,
      count: eligibleAuthors[0].count,
    };
  }

  // genres: distinct normalised tags across completed books
  const genreMap = new Map();
  let taggedBooksCount = 0;
  let untaggedBooksCount = 0;
  for (const book of recapBooks) {
    const rawTags = Array.isArray(book.tags) ? book.tags : [];
    const cleanedBookTags = rawTags
      .map((tag) => String(tag || '').trim().replace(/\s+/g, ' '))
      .filter(Boolean);
    if (cleanedBookTags.length > 0) {
      taggedBooksCount += 1;
      for (const tag of cleanedBookTags) {
        const key = tag.toLowerCase();
        if (!genreMap.has(key)) {
          genreMap.set(key, key);
        }
      }
    } else {
      untaggedBooksCount += 1;
    }
  }
  const genres = [...genreMap.values()].sort((a, b) => a.localeCompare(b));

  // formatSplit: physical vs ebook among completed books
  const formatSplit = { physical: 0, ebook: 0 };
  for (const book of recapBooks) {
    if (book.type === 'physical') {
      formatSplit.physical += 1;
    } else if (book.type === 'ebook' || book.type === 'pdf') {
      formatSplit.ebook += 1;
    }
  }

  // stillReading: most recently updated book with status === 'reading', or null
  const readingBooks = nonCompletedBooks
    .filter((b) => b.status === 'reading')
    .sort((a, b) => {
      const aTime = toTime(a.updatedAt || a.dateAdded) ?? 0;
      const bTime = toTime(b.updatedAt || b.dateAdded) ?? 0;
      return bTime - aTime;
    });
  const stillReading = readingBooks[0] || null;

  // quotes: ALL quotes, grouped by canonical book in completion order
  // (dated -> undated -> reading -> other), within a book by pageNumber asc (nulls last),
  // then dateSaved asc.
  const otherBooks = nonCompletedBooks.filter((b) => b.status !== 'reading');
  const orderedBooks = [...datedCompleted, ...undated, ...readingBooks, ...otherBooks];
  const bookOrder = new Map(orderedBooks.map((b, idx) => [b.id, idx]));

  const sortedQuotes = [...validQuotes].sort((a, b) => {
    const aCanon = idToCanonical.get(a.bookId);
    const bCanon = idToCanonical.get(b.bookId);
    const aOrder = aCanon && bookOrder.has(aCanon.id) ? bookOrder.get(aCanon.id) : Number.MAX_SAFE_INTEGER;
    const bOrder = bCanon && bookOrder.has(bCanon.id) ? bookOrder.get(bCanon.id) : Number.MAX_SAFE_INTEGER;
    if (aOrder !== bOrder) return aOrder - bOrder;

    const aHasPage = typeof a.pageNumber === 'number' && !Number.isNaN(a.pageNumber);
    const bHasPage = typeof b.pageNumber === 'number' && !Number.isNaN(b.pageNumber);
    if (aHasPage && bHasPage && a.pageNumber !== b.pageNumber) {
      return a.pageNumber - b.pageNumber;
    }
    if (aHasPage !== bHasPage) return aHasPage ? -1 : 1;

    const aSaved = toTime(a.dateSaved) ?? 0;
    const bSaved = toTime(b.dateSaved) ?? 0;
    return aSaved - bSaved;
  });

  const formattedQuotes = sortedQuotes.map((q) => {
    const book = idToCanonical.get(q.bookId);
    return {
      quoteText: q.quoteText,
      bookTitle: book?.title || '',
      bookAuthor: book?.author || '',
      pageNumber: q.pageNumber ?? null,
    };
  });

  // Compatibility helpers for card rendering
  const currentYear = now.getFullYear();
  const currentMonthIndex = currentYear === year ? now.getMonth() : null;
  const currentMonth = {
    month: currentMonthIndex,
    isEmpty: currentMonthIndex !== null ? datedByMonth[currentMonthIndex].books.length === 0 : false,
    readingBook: currentMonthIndex !== null ? stillReading : null,
  };

  let pastCutoff = 0;
  if (year < currentYear) {
    pastCutoff = 12;
  } else if (year === currentYear) {
    pastCutoff = now.getMonth();
  }
  const pastEmptyMonths = datedByMonth
    .slice(0, pastCutoff)
    .filter((entry) => entry.books.length === 0);

  return {
    year,
    total,
    datedByMonth,
    months: datedByMonth,
    topMonth,
    undated,
    quotes: formattedQuotes,
    topAuthor,
    genres,
    taggedBooksCount,
    untaggedBooksCount,
    formatSplit,
    stillReading,
    recapBooks,
    currentMonth,
    pastEmptyMonths,
  };
}
