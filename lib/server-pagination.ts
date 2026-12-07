export type ServerPagination = {
  page: number;
  pageSize: number;
  skip: number;
};

export function parseServerPagination(
  params: URLSearchParams,
  options: { defaultPageSize?: number; maxPageSize?: number } = {},
): ServerPagination {
  const defaultPageSize = options.defaultPageSize ?? 25;
  const maxPageSize = options.maxPageSize ?? 100;
  const parsePositive = (value: string | null, fallback: number, max: number) => {
    if (value === null || value.trim() === '') return fallback;
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) return fallback;
    return Math.min(parsed, max);
  };
  const page = parsePositive(params.get('page'), 1, 1_000_000);
  const pageSize = parsePositive(params.get('pageSize'), defaultPageSize, maxPageSize);
  return { page, pageSize, skip: (page - 1) * pageSize };
}

export function serverPaginationMetadata(page: number, pageSize: number, total: number) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return {
    page,
    pageSize,
    total,
    totalPages,
    hasPrevious: page > 1,
    hasNext: page < totalPages,
  };
}
