export async function activePages<T>(read: (params: {status: string; limit: number; page: number}) =>
  Promise<{data: T[]; pagination: {pages: number}}>) {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const result = await read({ status: "ACTIVE", limit: 100, page });
    rows.push(...result.data);
    if (!result.data.length || page >= result.pagination.pages) return rows;
  }
}
