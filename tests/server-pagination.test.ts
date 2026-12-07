import test from 'node:test';
import assert from 'node:assert/strict';
import { parseServerPagination, serverPaginationMetadata } from '../lib/server-pagination';

test('server pagination applies safe defaults and stable bounds', () => {
  const defaults = parseServerPagination(new URLSearchParams());
  assert.deepEqual(defaults, { page: 1, pageSize: 25, skip: 0 });

  const requested = parseServerPagination(new URLSearchParams('page=3&pageSize=50'));
  assert.deepEqual(requested, { page: 3, pageSize: 50, skip: 100 });

  const bounded = parseServerPagination(new URLSearchParams('page=999999999&pageSize=5000'));
  assert.equal(bounded.page, 1_000_000);
  assert.equal(bounded.pageSize, 100);
  assert.equal(bounded.skip, 99_999_900);
});

test('server pagination ignores invalid and non-positive values', () => {
  const parsed = parseServerPagination(new URLSearchParams('page=0&pageSize=abc'));
  assert.deepEqual(parsed, { page: 1, pageSize: 25, skip: 0 });
});

test('server pagination metadata reports exact counts and navigation', () => {
  assert.deepEqual(serverPaginationMetadata(2, 10, 25), {
    page: 2, pageSize: 10, total: 25, totalPages: 3, hasPrevious: true, hasNext: true,
  });
  assert.deepEqual(serverPaginationMetadata(1, 25, 0), {
    page: 1, pageSize: 25, total: 0, totalPages: 1, hasPrevious: false, hasNext: false,
  });
});
