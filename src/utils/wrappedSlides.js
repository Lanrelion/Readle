/**
 * Slide registry for the Wrapped story player.
 * Each slide declares an `isVisible(data)` rule derived from `getWrappedData`.
 * When `data.total === 0`, only the single empty-state slide is returned.
 */
export const WRAPPED_SLIDE_REGISTRY = [
  {
    id: 'empty',
    title: 'Empty',
    isQuotesSegment: false,
    isVisible: (data) => (data?.total ?? 0) === 0,
  },
  {
    id: 'open',
    title: 'Open',
    isQuotesSegment: false,
    isVisible: (data) => (data?.total ?? 0) > 0,
  },
  {
    id: 'number',
    title: 'The Number',
    isQuotesSegment: false,
    isVisible: (data) => (data?.total ?? 0) > 0,
  },
  {
    id: 'topMonth',
    title: 'Your Month',
    isQuotesSegment: false,
    isVisible: (data) => (data?.total ?? 0) > 0 && Boolean(data?.topMonth),
  },
  {
    id: 'undated',
    title: 'Undated Books',
    isQuotesSegment: false,
    isVisible: (data) => (data?.total ?? 0) > 0 && (data?.undated?.length ?? 0) > 0,
  },
  {
    id: 'quotes',
    title: 'Quotes',
    isQuotesSegment: true,
    isVisible: (data) => (data?.total ?? 0) > 0,
  },
  {
    id: 'topAuthor',
    title: 'Top Author',
    isQuotesSegment: false,
    isVisible: (data) => (data?.total ?? 0) > 0 && Boolean(data?.topAuthor),
  },
  {
    id: 'genres',
    title: 'Genres',
    isQuotesSegment: false,
    isVisible: (data) => (data?.total ?? 0) > 0 && (data?.genres?.length ?? 0) >= 2,
  },
  {
    id: 'formatSplit',
    title: 'Formats',
    isQuotesSegment: false,
    isVisible: (data) =>
      (data?.total ?? 0) > 0 &&
      ((data?.formatSplit?.physical ?? 0) + (data?.formatSplit?.ebook ?? 0)) > 0,
  },
  {
    id: 'recap',
    title: 'Recap',
    isQuotesSegment: false,
    isVisible: (data) => (data?.total ?? 0) > 0 && (data?.recapBooks?.length ?? 0) > 0,
  },
];

export function getVisibleWrappedSlides(data) {
  return WRAPPED_SLIDE_REGISTRY.filter((slide) => slide.isVisible(data));
}
