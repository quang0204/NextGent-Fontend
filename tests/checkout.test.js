import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcCheckoutSubtotal,
  calcVoucherPercentageDiscount,
  calcAvailableQty,
  resolveCheckoutItems,
} from '../src/utils/orderFormatters.ts';

test('Checkout: subtotal calculation sums items price * quantity', () => {
  const items = [
    { variantId: 101, unitPrice: 32990000, quantity: 1 },
    { variantId: 102, unitPrice: 4500000, quantity: 2 },
  ];
  assert.equal(calcCheckoutSubtotal(items), 41990000);
});

test('Checkout: voucher percentage discount with maximum cap', () => {
  const subtotal = 32990000;
  const computedDiscount = calcVoucherPercentageDiscount(subtotal, 10, 2000000);
  assert.equal(computedDiscount, 2000000);
  assert.equal(subtotal - computedDiscount, 30990000);
});

test('Inventory: availableQty formula equals max(0, onHandQty - reservedQty)', () => {
  assert.equal(calcAvailableQty(25, 5), 20);
  assert.equal(calcAvailableQty(5, 5), 0);
  assert.equal(calcAvailableQty(2, 5), 0);
});

test('Checkout items resolution: returns empty when no cart items are selected instead of selecting entire cart', () => {
  const cartItems = [
    { id: '1', variantId: 101 },
    { id: '2', variantId: 102 },
  ];

  assert.deepEqual(
    resolveCheckoutItems({ isBuyNow: false, buyNowItem: null, cartItems, selectedItemIds: [] }),
    []
  );
  assert.deepEqual(
    resolveCheckoutItems({ isBuyNow: false, buyNowItem: null, cartItems, selectedItemIds: ['2'] }),
    [{ id: '2', variantId: 102 }]
  );
  assert.deepEqual(
    resolveCheckoutItems({ isBuyNow: true, buyNowItem: { id: 'bn', variantId: 999 }, cartItems, selectedItemIds: [] }),
    [{ id: 'bn', variantId: 999 }]
  );
});
