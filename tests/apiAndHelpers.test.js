import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import ts from 'typescript';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith('file://')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      for (const ext of ['.ts', '.tsx', '.js', '/index.ts', '/index.tsx']) {
        const candidate = path.resolve(parentDir, specifier + ext);
        if (existsSync(candidate)) {
          return nextResolve(specifier + ext, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file://') && (url.endsWith('.ts') || url.endsWith('.tsx'))) {
      const filePath = fileURLToPath(url);
      const source = readFileSync(filePath, 'utf8');
      const { outputText } = ts.transpileModule(source, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      });
      return {
        format: 'module',
        shortCircuit: true,
        source: outputText,
      };
    }
    return nextLoad(url, context);
  },
});

const { formatFullAddress } = await import('../src/types/user.ts');
const { apiClient, refreshAccessToken } = await import('../src/services/apiClient.ts');
const { orderService } = await import('../src/services/orderService.ts');
const { wishlistService } = await import('../src/services/wishlistService.ts');

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

test('formatFullAddress: preserves duplicate administrative level names', () => {
  assert.equal(
    formatFullAddress('123 Lê Lợi', 'Bình Dương', 'Bình Dương', 'Bình Dương'),
    '123 Lê Lợi, Bình Dương, Bình Dương, Bình Dương'
  );
  assert.equal(
    formatFullAddress('Số 10', 'Phường Hà Đông', 'Quận Hà Đông', 'Hà Nội'),
    'Số 10, Phường Hà Đông, Quận Hà Đông, Hà Nội'
  );
  assert.equal(
    formatFullAddress('  ', undefined, 'Quận 1', 'TP. Hồ Chí Minh'),
    'Quận 1, TP. Hồ Chí Minh'
  );
});

test('orderService.createOrder: forwards buyNow flag in POST /orders payload', async () => {
  const origPost = apiClient.post;
  let capturedUrl = '';
  let capturedPayload = null;

  apiClient.post = async (url, data) => {
    capturedUrl = url;
    capturedPayload = data;
    return {
      data: {
        success: true,
        data: {
          orderId: 101,
          orderCode: 'ORD-101',
          status: 'WAITING_CONFIRMATION',
          totalAmount: 1000000,
          createdAt: '2026-12-03T00:00:00Z',
        },
      },
    };
  };

  try {
    const res = await orderService.createOrder({
      recipientName: 'Nguyen Van A',
      recipientPhone: '0901234567',
      shippingAddress: '123 Le Loi',
      paymentMethod: 'COD',
      shippingMethod: 'standard',
      shippingFee: 0,
      buyNow: true,
      items: [{ variantId: 1, quantity: 1 }],
    });
    assert.equal(capturedUrl, '/orders');
    assert.equal(capturedPayload.buyNow, true);
    assert.equal(res.orderCode, 'ORD-101');
  } finally {
    apiClient.post = origPost;
  }
});

test('orderService.getAdminOrders: passes search, fromDate, toDate query params', async () => {
  const origGet = apiClient.get;
  let capturedParams = null;

  apiClient.get = async (_url, config) => {
    capturedParams = config?.params;
    return {
      data: {
        success: true,
        data: {
          content: [],
          page: 1,
          size: 10,
          totalElements: 0,
          totalPages: 0,
          hasNext: false,
        },
      },
    };
  };

  try {
    await orderService.getAdminOrders({
      page: 1,
      size: 10,
      search: 'ORD-99',
      fromDate: '2026-11-01',
      toDate: '2026-11-30',
    });
    assert.equal(capturedParams.search, 'ORD-99');
    assert.equal(capturedParams.fromDate, '2026-11-01');
    assert.equal(capturedParams.toDate, '2026-11-30');
  } finally {
    apiClient.get = origGet;
  }
});

test('orderService.trackOrder: passes phone query param and throws 403 when phone verification required', async () => {
  const origGet = apiClient.get;
  const prevWindow = globalThis.window;
  globalThis.window = undefined;
  let capturedUrl = '';
  let capturedParams = null;

  apiClient.get = async (url, config) => {
    capturedUrl = url;
    capturedParams = config?.params;
    return {
      data: {
        success: true,
        data: {
          shipmentId: 1,
          orderCode: 'ORD-555',
          status: 'IN_TRANSIT',
        },
      },
    };
  };

  try {
    const detail = await orderService.trackOrder('#ORD-555', ' 0901234567 ');
    assert.equal(capturedUrl, '/shipments/track/ORD-555');
    assert.deepEqual(capturedParams, { phone: '0901234567' });
    assert.equal(detail?.orderCode, 'ORD-555');

    apiClient.get = async () => {
      const err = new Error('Forbidden');
      err.response = { status: 403, data: { message: 'Yêu cầu 4 số cuối SĐT' } };
      throw err;
    };

    await assert.rejects(
      () => orderService.trackOrder('ORD-555'),
      (err) => err?.status === 403 && err?.message === 'Yêu cầu 4 số cuối SĐT'
    );
  } finally {
    apiClient.get = origGet;
    globalThis.window = prevWindow;
  }
});

test('wishlistService.getWishlist: supports both object params and positional args', async () => {
  const origGet = apiClient.get;
  const calls = [];

  apiClient.get = async (_url, config) => {
    calls.push(config?.params);
    return {
      data: {
        success: true,
        data: {
          items: [],
          total: 0,
          pageInfo: { page: 1, size: 100, totalPages: 0, totalElements: 0, hasNext: false },
        },
      },
    };
  };

  try {
    await wishlistService.getWishlist({ page: 1, size: 100 });
    await wishlistService.getWishlist(2, 50);
    assert.deepEqual(calls[0], { page: 1, size: 100 });
    assert.deepEqual(calls[1], { page: 2, size: 50 });
  } finally {
    apiClient.get = origGet;
  }
});

test('refreshAccessToken: adopts new token written by another tab instead of clearing session', async () => {
  const prevStorage = globalThis.localStorage;
  const prevWindow = globalThis.window;
  const storage = createMemoryStorage();
  storage.setItem('access_token', 'old-token');
  globalThis.localStorage = storage;

  const axiosModule = await import('axios');
  const origAxiosPost = axiosModule.default.post;
  let clearedEventFired = false;
  globalThis.window = {
    dispatchEvent: (evt) => {
      if (evt?.type === 'auth:session-expired') {
        clearedEventFired = true;
      }
      return true;
    },
  };

  axiosModule.default.post = async () => {
    storage.setItem('access_token', 'new-token-from-tab-2');
    const err = new Error('Unauthorized');
    err.response = { status: 401, data: { error: 'INVALID_REFRESH' } };
    throw err;
  };

  try {
    const token = await refreshAccessToken();
    assert.equal(token, 'new-token-from-tab-2');
    assert.equal(clearedEventFired, false);
    assert.equal(storage.getItem('access_token'), 'new-token-from-tab-2');
  } finally {
    axiosModule.default.post = origAxiosPost;
    globalThis.localStorage = prevStorage;
    globalThis.window = prevWindow;
  }
});
