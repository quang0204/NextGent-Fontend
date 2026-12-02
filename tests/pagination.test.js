import test from 'node:test';
import assert from 'node:assert/strict';
import { paginateItems } from '../src/utils/orderFormatters.ts';

test('Pagination: 24 items with pageSize 10 calculates 3 pages and correct slices', () => {
  const source = Array.from({ length: 24 }, (_, idx) => ({ id: idx + 1 }));

  const page1 = paginateItems(source, 1, 10);
  assert.equal(page1.totalPages, 3);
  assert.equal(page1.startItem, 1);
  assert.equal(page1.endItem, 10);
  assert.equal(page1.items.length, 10);
  assert.deepEqual(page1.pages, [1, 2, 3]);

  const page3 = paginateItems(source, 3, 10);
  assert.equal(page3.startItem, 21);
  assert.equal(page3.endItem, 24);
  assert.equal(page3.items.length, 4);
  assert.deepEqual(page3.items.map((x) => x.id), [21, 22, 23, 24]);
});
