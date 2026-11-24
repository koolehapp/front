export const MAX_BULK_CARDS = 500;

function decodeJSON(source) {
  const text = source.replace(/^\uFEFF/, '').trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i, '$1');
  return JSON.parse(text);
}

export function parseBulkCards(source) {
  let data;
  try { data = decodeJSON(source); } catch { throw new Error('ساختار JSON معتبر نیست.'); }
  const cards = Array.isArray(data) ? data : data?.cards;
  if (!Array.isArray(cards) || cards.some((card) => !card || typeof card.front !== 'string' || typeof card.back !== 'string')) {
    throw new Error('هر کارت باید دو مقدار متنی front و back داشته باشد.');
  }
  if (!cards.length) throw new Error('هیچ کارتی در JSON وجود ندارد.');
  if (cards.length > MAX_BULK_CARDS) throw new Error('در هر نوبت حداکثر ۵۰۰ کارت می‌توانید اضافه کنید.');
  return cards.map(({ front, back }) => ({ front: front.trim(), back: back.trim() }));
}

// Ordinary text (including unrelated JSON) follows the browser's normal paste behavior.
export function getPastedCards(source) {
  let data;
  try { data = decodeJSON(source); } catch { return null; }
  const cards = Array.isArray(data) ? data : data?.cards;
  if (!Array.isArray(cards) || cards.some((card) => !card || typeof card !== 'object' || !('front' in card) || !('back' in card))) return null;
  return parseBulkCards(source);
}

export function appendPastedCards(current, incoming) {
  const retained = current.filter((card) => card.front.trim() || card.back.trim());
  if (retained.length + incoming.length > MAX_BULK_CARDS) {
    throw new Error(`ظرفیت کافی نیست؛ فقط ${(MAX_BULK_CARDS - retained.length).toLocaleString('fa-IR')} کارت دیگر می‌توانید اضافه کنید.`);
  }
  return [...retained, ...incoming];
}

export function inspectBulkCards(cards, existingCards = []) {
  const seen = new Set(existingCards.map(({ front, back }) => JSON.stringify([front.trim(), back.trim()])));
  return cards.map(({ front, back }) => {
    const key = JSON.stringify([front.trim(), back.trim()]);
    const duplicate = seen.has(key);
    seen.add(key);
    return { front: !front.trim(), back: !back.trim(), duplicate };
  });
}
