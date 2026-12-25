/**
 * Pure layout & pagination helpers for the Wrapped Recap card(s).
 * Guarantees every completed book is shown and never dropped.
 */

export const RECAP_MAX_SINGLE_PAGE = 40;
export const RECAP_PAGE_SIZE = 20;

export function getRecapColumns(count) {
  if (count <= 1) return 1;
  if (count <= 4) return 2;
  if (count <= 9) return 3;
  if (count <= 20) return 4;
  return 5;
}

/**
 * Landscape recap column count: uses more columns and fewer rows
 * than portrait while keeping every cover readable and uncropped.
 */
export function getLandscapeRecapColumns(count) {
  if (count <= 1) return 1;
  if (count <= 3) return count;
  if (count <= 8) return 4;
  if (count <= 12) return 6;
  if (count <= 20) return 7;
  if (count <= 30) return 8;
  return 10;
}

/**
 * Returns an array of recap pages.
 * - Up to 40 books: a single page containing all books.
 * - Over 40 books: paginated into pages of up to 20 books each.
 */
export function paginateRecapBooks(books = []) {
  const list = Array.isArray(books) ? books : [];
  if (list.length === 0) return [];

  if (list.length <= RECAP_MAX_SINGLE_PAGE) {
    return [
      {
        pageIndex: 0,
        totalPages: 1,
        cols: getRecapColumns(list.length),
        books: list,
      },
    ];
  }

  const pages = [];
  for (let i = 0; i < list.length; i += RECAP_PAGE_SIZE) {
    pages.push(list.slice(i, i + RECAP_PAGE_SIZE));
  }

  return pages.map((pageBooks, pageIndex) => ({
    pageIndex,
    totalPages: pages.length,
    cols: getRecapColumns(pageBooks.length),
    books: pageBooks,
  }));
}

export function normalizeAuthorKey(author) {
  return String(author || '').trim().replace(/\s+/g, ' ').toLowerCase();
}
