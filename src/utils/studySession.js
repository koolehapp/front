import { isDeckOwner } from './access.js';
import { allPages } from './pagination.js';

export const ratings = [
  { value: 'again', label: 'یادم نبود' },
  { value: 'hard', label: 'سخت یادم آمد' },
  { value: 'good', label: 'یادم آمد' },
  { value: 'easy', label: 'راحت یادم آمد' },
];

export function readingCards(data) {
  if (!Array.isArray(data)) throw new Error('دریافت کارت‌های دسته کامل نشد. دوباره تلاش کنید.');
  return [...data].sort((first, second) => first.position - second.position || first.id - second.id);
}

export async function practiceCards(api, user, deckCode) {
  if (deckCode) return readingCards(await api.decks.reading(deckCode));
  if (!user?.username) throw new Error('برای دریافت کارت‌ها، صفحه را دوباره باز کنید.');
  const decks = (await allPages(api.decks.list)).filter((deck) => isDeckOwner(deck, user) || deck.is_following || deck.is_studying);
  const cards = new Map();
  for (let index = 0; index < decks.length; index += 4) {
    const batches = await Promise.all(decks.slice(index, index + 4).map((deck) => api.decks.reading(deck.code)));
    for (const batch of batches) for (const card of readingCards(batch)) cards.set(card.id, card);
  }
  return [...cards.values()];
}

export function dueCards(data) {
  if (!Array.isArray(data) || data.some((card) => !Number.isInteger(card.card_id) || typeof card.front !== 'string' || !card.turn_id || !Number.isInteger(card.content_version) || !Number.isInteger(card.state_version))) {
    throw new Error('صف مرور معتبر نیست. دوباره تلاش کنید.');
  }
  return data.map(({ card_id, front, deck_code, turn_id, content_version, state_version }) => ({ card_id, front, deck_code, turn_id, content_version, state_version }));
}

export function reviewPayload(card, rating) {
  if (!ratings.some((item) => item.value === rating)) throw new Error('ارزیابی معتبر نیست.');
  return { turn_id: card.turn_id, event_id: crypto.randomUUID(), rating, content_version: card.content_version, state_version: card.state_version };
}
