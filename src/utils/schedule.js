export const weekdays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
export const periods = [1, 2, 3, 4];
export const slotKey = (slot) => `${slot.weekday}:${slot.period}`;

// Never turn a partial or malformed response into a destructive full-week write.
export function weekSlots(slots) {
  const keys = new Set(slots?.map(slotKey));
  if (!Array.isArray(slots) || slots.length !== 28 || keys.size !== 28 || slots.some((slot) =>
    !Number.isInteger(slot.weekday) || slot.weekday < 0 || slot.weekday > 6 ||
    !periods.includes(slot.period) || (slot.subject !== null && !Number.isInteger(slot.subject)))) {
    throw new Error('برنامهٔ کامل هفته دریافت نشد. دوباره تلاش کنید.');
  }
  return [...slots].sort((a, b) => a.weekday - b.weekday || a.period - b.period);
}

export function weekPayload(week, slots) {
  if (!Number.isInteger(week.version) || week.version < 0) throw new Error('نسخهٔ برنامه معتبر نیست. برنامه را دوباره دریافت کنید.');
  return { version: week.version, slots: weekSlots(slots).map(({ weekday, period, subject }) => ({ weekday, period, subject })) };
}

// Merge independent edits; ask explicitly when both people changed the same slot.
export function mergeWeek(base, local, remote) {
  const before = new Map(weekSlots(base).map((slot) => [slotKey(slot), slot]));
  const mine = new Map(weekSlots(local).map((slot) => [slotKey(slot), slot]));
  const conflicts = [];
  const slots = weekSlots(remote).map((theirs) => {
    const key = slotKey(theirs);
    const own = mine.get(key);
    if (own.subject === before.get(key).subject) return theirs;
    if (theirs.subject !== before.get(key).subject && theirs.subject !== own.subject) {
      conflicts.push({ key, mine: own, theirs });
    }
    return own;
  });
  return { slots, conflicts };
}
