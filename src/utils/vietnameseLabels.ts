/**
 * Quy chuẩn chuyển đổi mã trạng thái, vai trò và hành động hệ thống sang tiếng Việt thống nhất.
 */

export function getRoleLabel(role?: string | null): string {
  switch ((role || '').toUpperCase()) {
    case 'ADMIN':
      return 'Quản trị viên';
    case 'STAFF':
      return 'Nhân viên';
    case 'CUSTOMER':
      return 'Khách hàng';
    default:
      return 'Thành viên';
  }
}

export function getOrderStatusLabel(status?: string | null): string {
  switch ((status || '').toUpperCase()) {
    case 'PENDING_PAYMENT':
      return 'Chờ thanh toán';
    case 'PENDING':
    case 'PENDING_CONFIRMATION':
      return 'Chờ xác nhận';
    case 'CONFIRMED':
      return 'Đã xác nhận';
    case 'PROCESSING':
    case 'PACKING':
      return 'Đang đóng gói';
    case 'READY_TO_PICK':
      return 'Chờ lấy hàng';
    case 'SHIPPING':
    case 'SHIPPED':
    case 'PICKED':
    case 'IN_TRANSIT':
      return 'Đang giao hàng';
    case 'DELIVERED':
      return 'Đã giao hàng';
    case 'COMPLETED':
      return 'Hoàn thành';
    case 'CANCELLED':
    case 'CANCELED':
      return 'Đã hủy';
    case 'FAILED':
    case 'DELIVERY_FAILED':
      return 'Giao hàng thất bại';
    case 'RETURNED':
    case 'REFUNDED':
      return 'Đã hoàn trả';
    case 'RETURN_REQUESTED':
      return 'Yêu cầu đổi trả';
    default:
      return status || 'Đang xử lý';
  }
}

export function getReturnStatusLabel(status?: string | null): string {
  switch ((status || '').toUpperCase()) {
    case 'PENDING':
      return 'Chờ xét duyệt';
    case 'APPROVED':
      return 'Đã chấp thuận';
    case 'RECEIVING':
    case 'RECEIVED':
      return 'Đã nhận hàng hoàn';
    case 'INSPECTING':
      return 'Đang kiểm định';
    case 'REFUNDED':
      return 'Đã hoàn tiền';
    case 'COMPLETED':
      return 'Hoàn tất đổi trả';
    case 'REJECTED':
      return 'Từ chối yêu cầu';
    case 'CANCELLED':
      return 'Đã hủy yêu cầu';
    default:
      return status || 'Đang xử lý';
  }
}

export function getInventoryTxnLabel(txnType?: string | null): string {
  switch ((txnType || '').toUpperCase()) {
    case 'IMPORT':
      return 'Nhập kho';
    case 'EXPORT':
      return 'Xuất kho';
    case 'RETURN':
      return 'Hoàn nhập kho';
    case 'ADJUST':
    case 'ADJUSTMENT':
      return 'Kiểm kê điều chỉnh';
    case 'RESERVE':
      return 'Giữ hàng cho đơn';
    case 'RELEASE':
      return 'Nhả giữ hàng';
    default:
      return txnType || 'Biến động kho';
  }
}

export function getAuditActionLabel(action?: string | null): string {
  const map: Record<string, string> = {
    CONFIRM_ORDER: 'Xác nhận đơn hàng',
    CANCEL_ORDER: 'Hủy đơn hàng',
    PACK_EXPORT_ORDER: 'Đóng gói và xuất kho',
    UPDATE_ORDER_STATUS: 'Cập nhật trạng thái đơn',
    UPDATE_SHIPMENT: 'Cập nhật vận đơn',
    CREATE_PRODUCT: 'Tạo sản phẩm mới',
    UPDATE_PRODUCT: 'Cập nhật sản phẩm',
    DELETE_PRODUCT: 'Xóa sản phẩm',
    CREATE_VARIANT: 'Thêm phiên bản sản phẩm',
    UPDATE_VARIANT: 'Cập nhật phiên bản',
    ADJUST_STOCK: 'Điều chỉnh tồn kho',
    IMPORT_STOCK: 'Nhập kho hàng hóa',
    CREATE_PROMOTION: 'Tạo chương trình khuyến mãi',
    UPDATE_PROMOTION: 'Cập nhật khuyến mãi',
    CREATE_VOUCHER: 'Tạo mã giảm giá',
    UPDATE_VOUCHER: 'Cập nhật mã giảm giá',
    LOCK_USER: 'Khóa tài khoản',
    UNLOCK_USER: 'Mở khóa tài khoản',
    UPDATE_USER_ROLE: 'Thay đổi vai trò tài khoản',
    CREATE_USER: 'Tạo tài khoản mới',
    CHANGE_PASSWORD: 'Đổi mật khẩu',
    APPROVE_RETURN: 'Duyệt yêu cầu đổi trả',
    REJECT_RETURN: 'Từ chối yêu cầu đổi trả',
    REFUND_RETURN: 'Hoàn tiền đổi trả',
    CREATE_BRAND: 'Tạo thương hiệu mới',
    UPDATE_BRAND: 'Cập nhật thương hiệu',
    CREATE_CATEGORY: 'Tạo danh mục mới',
    UPDATE_CATEGORY: 'Cập nhật danh mục',
    REPLY_REVIEW: 'Phản hồi đánh giá',
    HIDE_REVIEW: 'Ẩn đánh giá vi phạm',
    REPLY_TICKET: 'Phản hồi yêu cầu hỗ trợ',
    CLOSE_TICKET: 'Đóng yêu cầu hỗ trợ',
  };
  const key = (action || '').toUpperCase();
  return map[key] || action || 'Thao tác hệ thống';
}

export function getEntityNameLabel(entity?: string | null): string {
  const map: Record<string, string> = {
    ORDER: 'Đơn hàng',
    ORDERS: 'Đơn hàng',
    USER: 'Người dùng',
    USERS: 'Người dùng',
    PRODUCT: 'Sản phẩm',
    PRODUCTS: 'Sản phẩm',
    PRODUCTVARIANT: 'Phiên bản sản phẩm',
    PRODUCTVARIANTS: 'Phiên bản sản phẩm',
    PRODUCT_VARIANTS: 'Phiên bản sản phẩm',
    INVENTORY: 'Tồn kho',
    PROMOTION: 'Khuyến mãi',
    VOUCHER: 'Mã giảm giá',
    SHIPMENT: 'Vận đơn',
    RETURN: 'Yêu cầu đổi trả',
    RETURNREQUEST: 'Yêu cầu đổi trả',
    BRAND: 'Thương hiệu',
    CATEGORY: 'Danh mục',
    REVIEW: 'Đánh giá',
    TICKET: 'Yêu cầu hỗ trợ',
    FAQ: 'Câu hỏi thường gặp',
  };
  const key = (entity || '').replace(/[^a-zA-Z0-9_]/g, '').toUpperCase();
  return map[key] || entity || 'Hệ thống';
}

export function getOrderFormTypeLabel(type?: string | null): string {
  switch ((type || '').toUpperCase()) {
    case 'ORDER':
      return 'Phiếu đặt hàng';
    case 'CONFIRM':
      return 'Phiếu xác nhận đơn hàng';
    case 'EXPORT':
      return 'Phiếu xuất kho';
    case 'RETURN':
      return 'Biên bản hoàn trả hàng';
    default:
      return 'Biểu mẫu đơn hàng';
  }
}

export function getPromotionStatusLabel(status?: string | null): string {
  switch ((status || '').toUpperCase()) {
    case 'ACTIVE':
      return 'Đang diễn ra';
    case 'SCHEDULED':
    case 'UPCOMING':
      return 'Sắp diễn ra';
    case 'PAUSED':
    case 'INACTIVE':
      return 'Tạm dừng';
    case 'ENDED':
    case 'EXPIRED':
      return 'Đã kết thúc';
    default:
      return status || 'Không xác định';
  }
}
