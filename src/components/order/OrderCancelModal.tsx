import React from 'react';
import { OrderDetail } from '../../types/order';
import { formatVND } from '../common/PriceDisplay';
import { AccessibleModal } from '../common/AccessibleModal';

interface OrderCancelModalProps {
  isOpen: boolean;
  order: OrderDetail | null;
  cancelReason: string;
  onCancelReasonChange: (value: string) => void;
  cancelBankName: string;
  onCancelBankNameChange: (value: string) => void;
  cancelAccountNumber: string;
  onCancelAccountNumberChange: (value: string) => void;
  cancelAccountHolder: string;
  onCancelAccountHolderChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export const OrderCancelModal: React.FC<OrderCancelModalProps> = ({
  isOpen,
  order,
  cancelReason,
  onCancelReasonChange,
  cancelBankName,
  onCancelBankNameChange,
  cancelAccountNumber,
  onCancelAccountNumberChange,
  cancelAccountHolder,
  onCancelAccountHolderChange,
  onClose,
  onConfirm,
}) => {
  return (
    <AccessibleModal
      isOpen={isOpen}
      onClose={onClose}
      labelledBy="order-cancel-modal-title"
      className="bg-canvas border border-hairline-soft rounded-xxl max-w-md w-full p-6 sm:p-8 shadow-sticky space-y-4 text-xs"
    >
      <h3 id="order-cancel-modal-title" className="text-base font-medium text-ink-deep">
        Xác nhận hủy đơn hàng #{order?.orderCode}
      </h3>
        <p className="text-steel leading-relaxed">
          Bạn có chắc chắn muốn hủy đơn hàng này không? Sau khi hủy, suất sản phẩm đang được <strong>giữ chỗ trong kho sẽ được giải phóng</strong> và hoàn lại cho khách hàng khác mua.
        </p>

        {(order?.paymentStatus === 'PAID' || order?.paymentStatus === 'CUSTOMER_NOTIFIED') && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-xl space-y-2.5 text-[11px] text-amber-900 dark:text-amber-200">
            <p className="font-semibold leading-relaxed">
              Đơn hàng đã thanh toán QR ({formatVND(order.totalAmount)}). Sau khi hủy đơn, hệ thống sẽ tạo <strong>yêu cầu hoàn tiền riêng (Chờ hoàn tiền)</strong> để kế toán đối soát và chuyển khoản lại cho bạn.
            </p>
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Tên ngân hàng nhận hoàn (VD: Vietcombank, MB Bank...)"
                value={cancelBankName}
                onChange={(e) => onCancelBankNameChange(e.target.value)}
                className="w-full h-9 px-3 bg-canvas border border-hairline rounded-lg text-ink text-xs focus:border-fb-blue focus:outline-none"
              />
              <input
                type="text"
                placeholder="Số tài khoản nhận hoàn tiền"
                value={cancelAccountNumber}
                onChange={(e) => onCancelAccountNumberChange(e.target.value)}
                className="w-full h-9 px-3 bg-canvas border border-hairline rounded-lg text-ink text-xs focus:border-fb-blue focus:outline-none"
              />
              <input
                type="text"
                placeholder="Tên chủ tài khoản (VIẾT HOA KHÔNG DẤU)"
                value={cancelAccountHolder}
                onChange={(e) => onCancelAccountHolderChange(e.target.value)}
                className="w-full h-9 px-3 bg-canvas border border-hairline rounded-lg text-ink text-xs focus:border-fb-blue focus:outline-none"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block font-medium text-charcoal mb-1.5">Lý do hủy đơn:</label>
          <select
            value={cancelReason}
            onChange={(e) => onCancelReasonChange(e.target.value)}
            className="w-full h-10 px-3 bg-canvas border border-hairline rounded-lg text-ink text-xs focus:border-2 focus:border-fb-blue focus:outline-none"
          >
            <option value="Đổi ý không có nhu cầu mua nữa">Đổi ý không có nhu cầu mua nữa</option>
            <option value="Muốn đổi màu sắc hoặc phiên bản bộ nhớ khác">Muốn đổi màu sắc hoặc phiên bản bộ nhớ khác</option>
            <option value="Thời gian giao hàng không phù hợp">Thời gian giao hàng không phù hợp</option>
            <option value="Tìm thấy mức giá tốt hơn ở nơi khác">Tìm thấy mức giá tốt hơn ở nơi khác</option>
          </select>
        </div>

        <div className="flex gap-2.5 justify-end pt-3 border-t border-hairline-soft">
          <button
            onClick={onClose}
            className="btn-secondary px-4 py-2 text-xs font-bold rounded-full"
          >
            Không, giữ lại đơn
          </button>
          <button
            onClick={onConfirm}
            className="px-5 py-2 bg-critical hover:bg-critical/90 text-canvas text-xs font-bold rounded-full shadow-xs transition"
          >
            Xác nhận hủy đơn
          </button>
        </div>
    </AccessibleModal>
  );
};
