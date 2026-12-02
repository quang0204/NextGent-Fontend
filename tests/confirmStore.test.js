import test from 'node:test';
import assert from 'node:assert/strict';
import { useConfirmStore, confirmAction } from '../src/stores/confirmStore.ts';

test('confirmStore: starts closed with empty options and resolver', () => {
  const state = useConfirmStore.getState();
  assert.equal(state.isOpen, false);
  assert.equal(state.options, null);
  assert.equal(state.resolver, null);
});

test('confirmStore: showConfirm opens dialog with defaults and resolves true on confirm', async () => {
  const promise = useConfirmStore.getState().showConfirm({
    title: 'Xóa sản phẩm',
    message: 'Bạn có chắc chắn muốn xóa?',
  });

  const openState = useConfirmStore.getState();
  assert.equal(openState.isOpen, true);
  assert.equal(openState.options?.title, 'Xóa sản phẩm');
  assert.equal(openState.options?.message, 'Bạn có chắc chắn muốn xóa?');
  assert.equal(openState.options?.confirmText, 'Xác nhận');
  assert.equal(openState.options?.cancelText, 'Hủy');
  assert.equal(openState.options?.variant, 'primary');

  openState.resolveConfirm(true);
  const result = await promise;
  assert.equal(result, true);

  const closedState = useConfirmStore.getState();
  assert.equal(closedState.isOpen, false);
  assert.equal(closedState.options, null);
  assert.equal(closedState.resolver, null);
});

test('confirmAction: resolves false and closes dialog when cancelled', async () => {
  const promise = confirmAction({
    title: 'Hủy đơn hàng',
    message: 'Thao tác này không thể hoàn tác.',
    confirmText: 'Đồng ý hủy',
    cancelText: 'Quay lại',
    variant: 'danger',
  });

  const openState = useConfirmStore.getState();
  assert.equal(openState.isOpen, true);
  assert.equal(openState.options?.variant, 'danger');
  assert.equal(openState.options?.confirmText, 'Đồng ý hủy');
  assert.equal(openState.options?.cancelText, 'Quay lại');

  openState.resolveConfirm(false);
  const result = await promise;
  assert.equal(result, false);
  assert.equal(useConfirmStore.getState().isOpen, false);
});

test('confirmStore: opening a second confirm safely resolves the previous pending one with false', async () => {
  const firstPromise = confirmAction({
    title: 'First',
    message: 'First message',
  });
  const secondPromise = confirmAction({
    title: 'Second',
    message: 'Second message',
  });

  assert.equal(await firstPromise, false);
  assert.equal(useConfirmStore.getState().options?.title, 'Second');

  useConfirmStore.getState().resolveConfirm(true);
  assert.equal(await secondPromise, true);
  assert.equal(useConfirmStore.getState().isOpen, false);
});
