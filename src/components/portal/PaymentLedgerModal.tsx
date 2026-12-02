import React, { useState, useEffect } from 'react';
import { CreditCard, X, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatVND } from '../common/PriceDisplay';
import { AccessibleModal } from '../common/AccessibleModal';
import {
  paymentService,
  AdminPaymentItem,
  AdminPaymentsResponse,
} from '../../services/paymentService';

const PAYMENT_LEDGER_STATUS_OPTIONS = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  { value: 'SUCCESS', label: 'Thành công' },
  { value: 'PENDING', label: 'Chờ thanh toán' },
  { value: 'UNPAID', label: 'Chờ thu COD' },
  { value: 'CUSTOMER_NOTIFIED', label: 'Khách báo đã CK' },
  { value: 'REFUND_PENDING', label: 'Chờ hoàn tiền' },
  { value: 'EXPIRED', label: 'Hết hạn' },
  { value: 'FAILED', label: 'Thất bại' },
  { value: 'REFUNDED', label: 'Đã hoàn tiền' },
  { value: 'CANCELLED', label: 'Đã hủy' },
] as const;

const PAYMENT_LEDGER_METHOD_OPTIONS = [
  { value: 'ALL', label: 'Tất cả phương thức' },
  { value: 'BANK_TRANSFER', label: 'Chuyển khoản (QR)' },
  { value: 'COD', label: 'COD (Thu hộ)' },
] as const;

const getLedgerStatusBadge = (status: AdminPaymentItem['status'] | string) => {
  switch (status) {
    case 'SUCCESS':
      return { label: 'Thành công', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'PENDING':
      return { label: 'Chờ duyệt', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'UNPAID':
      return { label: 'Chờ thu COD', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'CUSTOMER_NOTIFIED':
      return { label: 'Khách báo đã CK', cls: 'bg-blue-50 text-blue-700 border-blue-200' };
    case 'REFUND_PENDING':
      return { label: 'Chờ hoàn tiền', cls: 'bg-orange-50 text-orange-700 border-orange-200' };
    case 'EXPIRED':
      return { label: 'Hết hạn', cls: 'bg-slate-100 text-slate-600 border-slate-300' };
    case 'FAILED':
      return { label: 'Thất bại', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
    case 'REFUNDED':
      return { label: 'Đã hoàn tiền', cls: 'bg-purple-50 text-purple-700 border-purple-200' };
    case 'CANCELLED':
    default:
      return { label: 'Đã hủy', cls: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
};

export interface PaymentLedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PaymentLedgerModal: React.FC<PaymentLedgerModalProps> = ({ isOpen, onClose }) => {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string>('ALL');
  const [method, setMethod] = useState<string>('ALL');
  const [payments, setPayments] = useState<AdminPaymentsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setIsLoading(true);
    setError(null);
    paymentService
      .getAdminPayments({
        page,
        size: 10,
        status,
        method,
      })
      .then((res) => {
        if (active) setPayments(res);
      })
      .catch((err: unknown) => {
        if (active) {
          const message =
            err instanceof Error ? err.message : 'Không thể tải sổ cái giao dịch thanh toán.';
          setError(message || 'Không thể tải sổ cái giao dịch thanh toán.');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, page, status, method, refreshCount]);

  return (
    <AccessibleModal
      isOpen={isOpen}
      onClose={onClose}
      labelledBy="payment-ledger-modal-title"
      backdropClassName="ng-modal-backdrop bg-slate-900/50 backdrop-blur-sm"
      className="ng-modal-panel bg-white rounded-2xl border border-slate-200 max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
    >
        <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <CreditCard size={18} />
            </div>
            <div>
              <h3 id="payment-ledger-modal-title" className="font-extrabold text-sm text-slate-900">
                Sổ cái giao dịch thanh toán
              </h3>
              <p className="text-[11px] text-slate-500">
                Đối soát thu chi theo đơn hàng, phương thức và trạng thái giao dịch
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white flex items-center justify-center transition"
          >
            <X size={16} />
          </button>
        </div>

        {/* Bộ lọc */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold text-xs focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            >
              {PAYMENT_LEDGER_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={method}
              onChange={(e) => {
                setMethod(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold text-xs focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            >
              {PAYMENT_LEDGER_METHOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={() => setRefreshCount((prev) => prev + 1)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold transition disabled:opacity-50"
          >
            <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
            <span>Làm mới</span>
          </button>
        </div>

        {/* Bảng giao dịch */}
        <div className="flex-1 overflow-auto p-4 sm:p-5">
          {error ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setRefreshCount((prev) => prev + 1)}
                className="px-3 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 transition"
              >
                Thử lại
              </button>
            </div>
          ) : isLoading && !payments ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Đang tải dữ liệu sổ cái thanh toán...
            </div>
          ) : !payments?.items || payments.items.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Không có giao dịch thanh toán nào phù hợp với bộ lọc.
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600 font-bold uppercase tracking-wider">
                    <th className="py-2.5 px-3">Mã đơn / GD</th>
                    <th className="py-2.5 px-3">Khách hàng</th>
                    <th className="py-2.5 px-3">Phương thức</th>
                    <th className="py-2.5 px-3 text-right">Số tiền</th>
                    <th className="py-2.5 px-3 text-center">Trạng thái</th>
                    <th className="py-2.5 px-3 text-right">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.items.map((tx) => {
                    const badge = getLedgerStatusBadge(tx.status);
                    const timeLabel = tx.paidAt || tx.createdAt;
                    return (
                      <tr key={tx.paymentId} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900 font-mono">
                            #{tx.orderCode || tx.orderId}
                          </div>
                          <div
                            className="text-[10px] text-slate-500 font-mono truncate max-w-[160px]"
                            title={tx.transactionRef}
                          >
                            {tx.transactionRef}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-800">
                            {tx.customerName || 'Khách hàng'}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {tx.customerPhone || '—'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]">
                            {tx.paymentMethod === 'BANK_TRANSFER'
                              ? 'Chuyển khoản'
                              : tx.paymentMethod}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-slate-900 font-mono tabular-nums">
                          {formatVND(tx.amount)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right text-[11px] text-slate-500 font-mono whitespace-nowrap">
                          {timeLabel ? new Date(timeLabel).toLocaleString('vi-VN') : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer phân trang */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Tổng{' '}
              <strong className="text-slate-900">{payments?.pageInfo?.totalElements ?? 0}</strong>{' '}
              giao dịch
            </span>
            {typeof (payments as (AdminPaymentsResponse & { totalRefundPending?: number }) | null)?.totalRefundPending === 'number' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-50 border border-orange-200 text-orange-700 font-semibold">
                Chờ hoàn tiền:{' '}
                <strong className="font-mono">
                  {formatVND(
                    (payments as (AdminPaymentsResponse & { totalRefundPending?: number }) | null)
                      ?.totalRefundPending ?? 0
                  )}
                </strong>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold transition"
            >
              <ChevronLeft size={13} />
              <span>Trước</span>
            </button>
            <span className="font-mono font-bold text-slate-800 px-1.5">
              Trang {payments?.pageInfo?.page ?? page} /{' '}
              {Math.max(1, payments?.pageInfo?.totalPages ?? 1)}
            </span>
            <button
              type="button"
              disabled={!payments?.pageInfo?.hasNext || isLoading}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 font-semibold transition"
            >
              <span>Sau</span>
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
    </AccessibleModal>
  );
};
