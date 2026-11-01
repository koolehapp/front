import { isDeckOwner, rows } from './access.js';

// Reuse the resource method so pagination never follows an arbitrary API host.
export async function practiceCards(api, user, deckCode) {
  if (!user?.username) throw new Error('برای دریافت کارت‌ها، صفحه را دوباره باز کن.');
  let query = {};
  const decks = new Map();
  const visited = new Set();
  while (query) {
    const key = JSON.stringify(query);
    if (visited.has(key)) throw new Error('دریافت فهرست دسته‌ها کامل نشد. دوباره تلاش کن.');
    visited.add(key);
    const page = await api.decks.list(query);
    for (const deck of rows(page)) {
      if ((isDeckOwner(deck, user) || deck.is_following) && (!deckCode || String(deck.code) === String(deckCode))) {
        decks.set(deck.code, deck);
      }
    }
    query = page?.next ? Object.fromEntries(new URL(page.next, 'https://pagination.local/').searchParams) : null;
  }
  const cards = new Map();
  // Small batches avoid flooding the API for large libraries. Any failure rejects
  // the entire session rather than silently practicing an incomplete library.
  const codes = [...decks.keys()];
  for (let index = 0; index < codes.length; index += 4) {
    const details = await Promise.all(codes.slice(index, index + 4).map((code) => api.decks.retrieve(code)));
    for (const deck of details) {
      if (!Array.isArray(deck.cards)) throw new Error('دریافت کارت‌های دسته کامل نشد. دوباره تلاش کن.');
      for (const card of deck.cards) cards.set(card.id, card);
    }
  }
  return [...cards.values()];
}

export async function recordStudyAnswer(api, mode, cardId, success) {
  if (mode !== 'practice') await api.study.review(cardId, { success });
}
