export const WRAPPED_COPY = {
  brand: 'garder.',
  url: 'garder-alpha.vercel.app',
  empty: 'Add the books you finished',
  skipQuotes: 'Skip quotes',
  hideTitles: 'Hide titles',
  showTitles: 'Show titles',
  startScreen: {
    button: 'Start your Wrapped',
    soundOn: 'Sound on',
    soundOff: 'Sound off',
    privacy: 'Garder only counts how many people open and share Wrapped, never who you are or what you read.',
  },
  share: {
    button: 'Share',
    recapPrimary: 'Share Story (9:16)',
    recapAll: (count) => `Share All 9:16 (${count})`,
    square: 'Share Square (1:1)',
    squareAll: (count) => `Share All 1:1 (${count})`,
    preparing: 'Preparing…',
    error: 'Could not export image.',
  },
  open: {
    headline: (year) => `${year}, in books.`,
  },
  number: {
    headline: (total) => `You finished ${total} ${total === 1 ? 'book' : 'books'}.`,
    tierSubline: (total) => {
      if (total <= 1) return 'One book. Finished.';
      if (total <= 5) return 'Not bad at all.';
      if (total <= 15) return 'You were busy.';
      return 'Guy. Who sent you?';
    },
  },
  topMonth: {
    headline: (monthName) => `${monthName} was your month.`,
    countLabel: (count) => `${count} ${count === 1 ? 'book' : 'books'}.`,
  },
  undated: {
    countLabel: (count) => `${count} ${count === 1 ? 'book' : 'books'}`,
    caption: 'These ones slipped past the calendar. Still counted.',
  },
  quotes: {
    intro: (count) => `You kept ${count} ${count === 1 ? 'quote' : 'quotes'}.`,
    empty: "You didn't save a quote this year. Don't let brilliant discovery slip away next year.",
    partLabel: (partIndex, totalParts) => `Part ${partIndex + 1} of ${totalParts}`,
    pageLabel: (pageNumber) => `p. ${pageNumber}`,
  },
  topAuthor: {
    headline: (author, count) => `${author} showed up ${count} times.`,
  },
  genres: {
    headline: (count) => `You read across ${count} genres.`,
    subline: (taggedCount) => `from the ${taggedCount} ${taggedCount === 1 ? 'book' : 'books'} you tagged.`,
  },
  formatSplit: {
    both: (physical, ebook) => `${physical} on paper, ${ebook} on screen.`,
    allPaper: (physical) => `All ${physical} on paper.`,
    allScreen: (ebook) => `All ${ebook} on screen.`,
    paperLabel: 'Paper',
    screenLabel: 'Screen',
  },
  recap: {
    headline: (year) => `${year}, read.`,
    countLabel: (total) => `${total} ${total === 1 ? 'book' : 'books'}`,
    stillReading: 'Still reading',
    pageLabel: (pageIndex, totalPages) => `Page ${pageIndex + 1} of ${totalPages}`,
  },
};
