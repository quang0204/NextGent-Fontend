import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { OrderDetail } from '../../types/order';
import { formatVND } from '../common/PriceDisplay';
import { AccessibleModal } from '../common/AccessibleModal';

interface PortalCancelOrderModalProps {
  order: OrderDetail | null;
  cancelReason: string;
  onCancelReasonChange: (value: string) => void;
  customCancelReason: string;
  onCustomCancelReasonChange: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}

export const PortalCancelOrderModal: React.FC<PortalCancelOrderModalProps> = ({
  order,
  cancelReason,
  onCancelReasonChange,
  customCancelReason,
  onCustomCancelReasonChange,
  onClose,
  onConfirm,
}) => {
  return (
    <AccessibleModal
      isOpen={Boolean(order)}
      onClose={onClose}
      labelledBy="portal-cancel-order-modal-title"
      backdropClassName="bg-slate-900/60 backdrop-blur-sm"
      className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4 text-xs animate-in fade-in zoom-in-95 duration-200"
    >
      {order && (
        <>
        <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100 text-rose-600">
          <AlertCircle size={20} />
          <h3 id="portal-cancel-order-modal-title" className="text-sm font-black text-slate-900 uppercase">
            Xác nhận hủy đơn hàng #{order.orderCode}
          </h3>
        </div>

        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-[11px] leading-relaxed">
          <strong>Cảnh báo nghiệp vụ:</strong> Thao tác hủy đơn sẽ tự động giải phóng toàn bộ số lượng đang giữ chỗ của các sản phẩm trong đơn trở về tồn kho khả dụng.
        </div>

        <div className="space-y-2">
          <label className="block font-bold text-slate-700">Lý do hủy đơn hàng:</label>
          <select
            value={cancelReason}
            onChange={(e) => onCancelReasonChange(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-800 font-medium text-xs focus:outline-none focus:border-blue-500"
          >
            <option value="Khách hàng thay đổi nhu cầu mua sắm">Khách hàng thay đổi nhu cầu mua sắm</option>
            <option value="Khách không nghe máy sau nhiều lần gọi xác nhận">Khách không nghe máy sau nhiều lần gọi xác nhận</option>
            <option value="Khách đặt nhầm màu sắc/phiên bản bộ nhớ">Khách đặt nhầm màu sắc/phiên bản bộ nhớ</option>
            <option value="Sai thông tin số điện thoại hoặc địa chỉ nhận">Sai thông tin số điện thoại hoặc địa chỉ nhận</option>
            <option value="OTHER">Lý do khác (Nhập tùy chỉnh)...</option>
          </select>

          {cancelReason === 'OTHER' && (
            <textarea
              rows={2}
              placeholder="Nhập chi tiết lý do hủy đơn..."
              value={customCancelReason}
              onChange={(e) => onCustomCancelReasonChange(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-xs focus:bg-white focus:outline-none focus:border-blue-500 font-medium mt-1"
            />
          )}
        </div>

        <div className="flex gap-2 justify-end pt-2 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition"
          >
            Hủy bỏ
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-xs transition"
          >
            Xác nhận hủy đơn & Hoàn kho
          </button>
        </div>
        </>
      )}
    </AccessibleModal>
  );
};

interface PortalRefundModalProps {
  order: OrderDetail | null;
  refundTxRef: string;
  onRefundTxRefChange: (value: string) => void;
  refundNote: string;
  onRefundNoteChange: (value: string) => void;
  submitting: boolean;
  onClose: () => void;
  onResolve: (approved: boolean) => void;
}

export const PortalRefundModal: React.FC<PortalRefundModalProps> = ({
  order,
  refundTxRef,
  onRefundTxRefChange,
  refundNote,
  onRefundNoteChange,
  submitting,
  onClose,
  onResolve,
}) => {
  return (
    <AccessibleModal
      isOpen={Boolean(order)}
      onClose={() => {
        if (!submitting) onClose();
      }}
      labelledBy="portal-refund-modal-title"
      backdropClassName="bg-slate-900/60 backdrop-blur-sm"
      className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4 text-xs animate-in fade-in zoom-in-95 duration-200"
    >
      {order && (
        <>
        <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100 text-orange-600">
          <RotateCcw size={18} />
          <h3 id="portal-refund-modal-title" className="text-sm font-black text-slate-900 uppercase">
            Xử lý hoàn tiền #{order.orderCode}
          </h3>
        </div>

        <div className="p-3 bg-orange-50 border border-orange-200 rounded-xl text-orange-950 text-[11px] space-y-1">
          <div>Số tiền cần hoàn: <strong className="text-rose-700">{formatVND(order.totalAmount)}</strong></div>
          <div>Khách hàng: <strong>{order.recipientName}</strong> ({order.recipientPhone})</div>
          {order.refundBankName || order.refundAccountNumber ? (
            <div className="pt-1 border-t border-orange-200 font-mono text-[11px]">
              <div>Ngân hàng: <strong>{order.refundBankName || '—'}</strong></div>
              <div>Số TK: <strong>{order.refundAccountNumber || '—'}</strong></div>
              <div>Chủ TK: <strong>{order.refundAccountHolder || '—'}</strong></div>
            </div>
          ) : (
            <div className="text-amber-800 italic">Khách chưa cung cấp STK — đối soát hoàn về tài khoản nguồn đã chuyển khoản.</div>
          )}
        </div>

        <div className="space-y-2">
          <label className="block font-bold text-slate-700">Mã giao dịch hoàn tiền (tùy chọn):</label>
          <input
            type="text"
            placeholder="VD: FT261201... (để trống hệ thống tự sinh)"
            value={refundTxRef}
            onChange={(e) => onRefundTxRefChange(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-xs font-mono focus:bg-white focus:outline-none focus:border-blue-500"
          />
          <label className="block font-bold text-slate-700">Ghi chú kế toán:</label>
          <textarea
            rows={2}
            placeholder="VD: Đã chuyển khoản hoàn tiền qua Vietcombank..."
            value={refundNote}
            onChange={(e) => onRefundNoteChange(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-xs focus:bg-white focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap gap-2 justify-end pt-2 border-t border-slate-100">
          <button
            disabled={submitting}
            onClick={onClose}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition"
          >
            Đóng
          </button>
          <button
            disabled={submitting}
            onClick={() => onResolve(false)}
            className="px-3 py-2 bg-slate-600 hover:bg-slate-700 text-white font-bold rounded-xl transition"
            title="Dùng khi đối soát sao kê không thấy tiền khách chuyển vào"
          >
            Chưa nhận tiền (Đóng)
          </button>
          <button
            disabled={submitting}
            onClick={() => onResolve(true)}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs transition"
          >
            Xác nhận đã hoàn tiền
          </button>
        </div>
        </>
      )}
    </AccessibleModal>
  );
};
