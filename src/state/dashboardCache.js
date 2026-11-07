let dashboardCache = null;
let scope = null;
const currentScope = () => typeof localStorage === 'undefined' ? null : localStorage.getItem('kooleh:session');

export const getDashboardCache = () => {
  if (scope !== currentScope()) { dashboardCache = null; scope = currentScope(); }
  return dashboardCache;
};

export const setDashboardCache = (nextValue) => {
  scope = currentScope();
  dashboardCache = nextValue
    ? {
        decks: Array.isArray(nextValue.decks) ? nextValue.decks : [],
        assignments: Array.isArray(nextValue.assignments)
          ? nextValue.assignments
          : [],
        groups: Array.isArray(nextValue.groups) ? nextValue.groups : [],
        deckQueryKey: nextValue.deckQueryKey ?? null,
        dueCount: Number.isFinite(nextValue.dueCount) ? nextValue.dueCount : null,
      }
    : null;
};

const mutateDashboardCache = (updater) => {
  const current = getDashboardCache();
  if (!current) return;
  const nextValue = updater(current);
  if (!nextValue) return;
  setDashboardCache(nextValue);
};

export const upsertDeckInDashboardCache = (deckPatch) => {
  mutateDashboardCache((current) => {
    const code = deckPatch?.code;
    if (!code) return current;

    const nextDecks = [...current.decks];
    const index = nextDecks.findIndex((item) => item?.code === code);

    if (index === -1) {
      nextDecks.unshift(deckPatch);
    } else {
      nextDecks[index] = { ...nextDecks[index], ...deckPatch };
    }

    return { ...current, decks: nextDecks };
  });
};

export const removeDeckFromDashboardCache = (code) => {
  mutateDashboardCache((current) => ({
    ...current,
    decks: current.decks.filter((item) => item?.code !== code),
  }));
};

export const updateDeckCardCountInDashboardCache = (code, delta) => {
  mutateDashboardCache((current) => ({
    ...current,
    decks: current.decks.map((item) => {
      if (item?.code !== code) return item;
      const currentCount = Number(item.card_count) || 0;
      return {
        ...item,
        card_count: Math.max(0, currentCount + delta),
      };
    }),
  }));
};
