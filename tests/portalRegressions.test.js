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

const { apiClient } = await import('../src/services/apiClient.ts');
const {
  shipmentService,
  mapShipmentStatus,
  toBackendShipmentStatus,
} = await import('../src/services/shipmentService.ts');
const { reviewService } = await import('../src/services/feedbackService.ts');
const { paymentService, getLedgerStatusBadge } = await import('../src/services/paymentService.ts');
const { validateScheduleWindow, toLocalDateTimeInputValue } = await import('../src/services/promotionService.ts');

test('shipmentService: reverse-maps FE status filters to BE DB statuses and maps BE->FE consistently', async () => {
  assert.equal(toBackendShipmentStatus('PREPARING'), 'READY_TO_PICK');
  assert.equal(toBackendShipmentStatus('PICKED_UP'), 'PICKED');
  assert.equal(toBackendShipmentStatus('DELIVERY_FAILED'), 'FAILED_DELIVERY');
  assert.equal(toBackendShipmentStatus('IN_TRANSIT'), 'IN_TRANSIT');
  assert.equal(toBackendShipmentStatus('DELIVERED'), 'DELIVERED');
  assert.equal(toBackendShipmentStatus('RETURNED'), 'RETURNED');
  assert.equal(toBackendShipmentStatus('ALL'), 'ALL');
  assert.equal(toBackendShipmentStatus(undefined), 'ALL');

  assert.equal(mapShipmentStatus('READY_TO_PICK'), 'PREPARING');
  assert.equal(mapShipmentStatus('PICKED'), 'PICKED_UP');
  assert.equal(mapShipmentStatus('FAILED_DELIVERY'), 'DELIVERY_FAILED');
  assert.equal(mapShipmentStatus('IN_TRANSIT'), 'IN_TRANSIT');

  const capturedParams = [];
  const originalGet = apiClient.get;
  apiClient.get = async (_url, config) => {
    capturedParams.push(config?.params);
    return {
      data: {
        success: true,
        data: {
          content: [
            {
              shipmentId: 101,
              orderId: 501,
              orderCode: 'DH-261203-0001',
              carrier: 'GHN',
              trackingCode: 'GHN101',
              status: 'READY_TO_PICK',
            },
          ],
          page: 1,
          size: 10,
          totalElements: 1,
          totalPages: 1,
          hasNext: false,
        },
      },
    };
  };

  try {
    const res = await shipmentService.getAdminShipments({ page: 1, size: 10, status: 'PREPARING' });
    assert.equal(capturedParams[0].status, 'READY_TO_PICK');
    assert.equal(res.content[0].status, 'PREPARING');

    await shipmentService.getAdminShipments({ page: 1, size: 10, status: 'PICKED_UP' });
    assert.equal(capturedParams[1].status, 'PICKED');

    await shipmentService.getAdminShipments({ page: 1, size: 10, status: 'DELIVERY_FAILED' });
    assert.equal(capturedParams[2].status, 'FAILED_DELIVERY');
  } finally {
    apiClient.get = originalGet;
  }
});

test('reviewService.createReview: returns success:false on network/5xx failure instead of fake success', async () => {
  const originalPost = apiClient.post;
  apiClient.post = async () => {
    const err = new Error('Network Error');
    throw err;
  };

  try {
    const networkFail = await reviewService.createReview({
      orderItemId: 42,
      rating: 5,
      comment: 'Rất tốt',
    });
    assert.equal(networkFail.success, false);
    assert.ok(networkFail.message.length > 0);

    apiClient.post = async () => {
      const err = new Error('Internal Server Error');
      err.response = { status: 500, data: { message: 'Lỗi máy chủ đánh giá' } };
      throw err;
    };
    const serverFail = await reviewService.createReview({
      orderItemId: 42,
      rating: 5,
      comment: 'Rất tốt',
    });
    assert.equal(serverFail.success, false);
    assert.equal(serverFail.message, 'Lỗi máy chủ đánh giá');
  } finally {
    apiClient.post = originalPost;
  }
});

test('paymentService: PARTIALLY_REFUNDED badge renders distinct label and getPaymentSummary preserves totalRefundPending', async () => {
  const partialBadge = getLedgerStatusBadge('PARTIALLY_REFUNDED');
  assert.equal(partialBadge.label, 'Hoàn tiền một phần');
  assert.notEqual(partialBadge.label, 'Đã hủy');

  const cancelledBadge = getLedgerStatusBadge('CANCELLED');
  assert.equal(cancelledBadge.label, 'Đã hủy');

  const originalGet = apiClient.get;
  apiClient.get = async (url) => {
    assert.equal(url, '/admin/payments/summary');
    return {
      data: {
        success: true,
        data: {
          totalTransactions: 12,
          successTransactions: 8,
          pendingTransactions: 2,
          failedTransactions: 1,
          refundedTransactions: 1,
          totalCollected: 50000000,
          totalPending: 5000000,
          totalRefunded: 2000000,
          totalRefundPending: 1500000,
          collectedByMethod: { BANK_TRANSFER: 30000000, COD: 20000000 },
        },
      },
    };
  };

  try {
    const summary = await paymentService.getPaymentSummary();
    assert.equal(summary.totalRefundPending, 1500000);
    assert.equal(summary.totalCollected, 50000000);
  } finally {
    apiClient.get = originalGet;
  }
});

test('promotionService.validateScheduleWindow: blocks past start/end times and accepts valid windows', () => {
  const fixedNow = new Date('2026-12-04T09:00:00.000Z').getTime();

  assert.ok(validateScheduleWindow('2026-12-04T08:50:00.000Z', '2026-12-05T09:00:00.000Z', fixedNow));
  assert.ok(validateScheduleWindow('2026-12-04T09:00:00.000Z', '2026-12-04T08:59:00.000Z', fixedNow));
  assert.ok(validateScheduleWindow('2026-12-05T10:00:00.000Z', '2026-12-05T09:00:00.000Z', fixedNow));

  assert.equal(validateScheduleWindow('2026-12-04T08:59:00.000Z', '2026-12-05T09:00:00.000Z', fixedNow), null);
  assert.equal(validateScheduleWindow('2026-12-04T10:00:00.000Z', '2026-12-05T09:00:00.000Z', fixedNow), null);
  assert.match(toLocalDateTimeInputValue(0, fixedNow), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
});
