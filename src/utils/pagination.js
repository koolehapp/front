export const rows = (data) => Array.isArray(data) ? data : data?.results || [];
export const pageNumber = (value) => Math.max(1, Number.parseInt(value, 10) || 1);
export const pageSize = (value) => Math.min(100, Math.max(1, Number.parseInt(value, 10) || 20));
export const pageQuery = (query = {}) => ({ ...query, page: pageNumber(query.page), page_size: pageSize(query.page_size) });

// Follow only query parameters, never a server-provided host or path.
export async function allPages(list, query = {}) {
  const result = [];
  const seen = new Set();
  let nextQuery = { ...query, page_size: 100 };
  while (nextQuery) {
    const key = JSON.stringify(Object.entries(nextQuery).sort());
    if (seen.has(key)) throw new Error('دریافت فهرست کامل نشد. دوباره تلاش کنید.');
    seen.add(key);
    const page = await list(nextQuery);
    result.push(...rows(page));
    nextQuery = page?.next
      ? { ...query, page_size: 100, page: new URL(page.next, 'https://pagination.local').searchParams.get('page') || '1' }
      : null;
  }
  return result;
}
