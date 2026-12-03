import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export type PolicySlug = 'warranty' | 'return' | 'shipping' | 'privacy' | 'terms';

interface PolicySection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

interface PolicyDocument {
  slug: PolicySlug;
  path: string;
  navLabel: string;
  title: string;
  updatedAt: string;
  summary: string;
  sections: PolicySection[];
}

const POLICIES: Record<PolicySlug, PolicyDocument> = {
  warranty: {
    slug: 'warranty',
    path: '/chinh-sach-bao-hanh',
    navLabel: 'Bảo hành chính hãng',
    title: 'Chính sách bảo hành chính hãng',
    updatedAt: '01/12/2026',
    summary:
      'Tất cả sản phẩm điện thoại, laptop, tablet, đồng hồ và phụ kiện phân phối tại NextGen đều là hàng chính hãng 100%, kích hoạt bảo hành điện tử theo số IMEI/Serial từ 12 đến 24 tháng.',
    sections: [
      {
        heading: '1. Thời hạn bảo hành tiêu chuẩn',
        table: {
          headers: ['Nhóm sản phẩm', 'Thời hạn bảo hành', 'Hình thức tiếp nhận'],
          rows: [
            ['Điện thoại & Máy tính bảng', '12 – 24 tháng (tùy hãng)', 'Bảo hành điện tử theo IMEI/Serial'],
            ['Laptop & Ultrabook', '12 – 24 tháng chính hãng', 'Trung tâm bảo hành hãng hoặc NextGen'],
            ['Đồng hồ thông minh & Âm thanh', '12 tháng chính hãng', 'Kiểm tra & bảo hành theo Serial'],
            ['Phụ kiện (cáp, sạc, ốp, pin dự phòng)', '6 – 12 tháng', 'Đổi mới nếu lỗi kỹ thuật từ NSX'],
          ],
        },
      },
      {
        heading: '2. Điều kiện được tiếp nhận bảo hành',
        bullets: [
          'Sản phẩm còn trong thời hạn bảo hành tính từ ngày xuất hóa đơn điện tử hoặc ngày kích hoạt bảo hành trên hệ thống.',
          'Số IMEI/Serial trên thân máy, hộp và hóa đơn điện tử khớp với dữ liệu đơn hàng tại NextGen.',
          'Lỗi phát sinh do linh kiện hoặc quy trình sản xuất của nhà sản xuất trong điều kiện sử dụng bình thường.',
        ],
      },
      {
        heading: '3. Trường hợp từ chối bảo hành',
        bullets: [
          'Thiết bị có dấu hiệu vào nước, ẩm mốc, cháy nổ, biến dạng khung vỏ, nứt vỡ màn hình hoặc hư hỏng do tác động vật lý bên ngoài.',
          'Sản phẩm bị can thiệp phần cứng, thay thế linh kiện hoặc sửa chữa tại đơn vị không thuộc hệ thống ủy quyền.',
          'Tài khoản bảo mật cá nhân (iCloud, Google Account, Mi Account...) chưa được đăng xuất khi bàn giao kiểm tra.',
        ],
      },
      {
        heading: '4. Quy trình gửi và theo dõi bảo hành',
        paragraphs: [
          'Quý khách có thể mang thiết bị trực tiếp đến trung tâm tiếp nhận của NextGen tại Hà Nội hoặc TP.HCM, hoặc gửi yêu cầu hỗ trợ qua mục Tra cứu đơn hàng để được hướng dẫn gửi chuyển phát nhanh bảo hiểm.',
          'Thời gian xử lý tiêu chuẩn từ 3 đến 7 ngày làm việc (không tính thời gian vận chuyển liên tỉnh). Trong trường hợp cần thay thế linh kiện đặc thù từ hãng, bộ phận CSKH sẽ thông báo tiến độ cụ thể qua email và tin nhắn.',
        ],
      },
    ],
  },

  return: {
    slug: 'return',
    path: '/chinh-sach-doi-tra',
    navLabel: 'Đổi trả 1-1 trong 7 ngày',
    title: 'Chính sách đổi trả 1-1 trong 7 ngày',
    updatedAt: '01/12/2026',
    summary:
      'NextGen áp dụng chính sách đổi mới 1-1 trong vòng 7 ngày đầu tiên kể từ thời điểm nhận hàng đối với sản phẩm phát sinh lỗi phần cứng từ nhà sản xuất hoặc giao sai phiên bản/màu sắc.',
    sections: [
      {
        heading: '1. Phạm vi áp dụng đổi mới 1-1',
        bullets: [
          'Sản phẩm gặp lỗi kỹ thuật phần cứng (lỗi nguồn, màn hình, loa, mic, camera, kết nối không dây) được kỹ thuật viên xác nhận.',
          'Sản phẩm giao đến không đúng model, dung lượng, màu sắc hoặc thiếu phụ kiện so với đơn đặt hàng.',
          'Thời gian yêu cầu đổi trả nằm trong 7 ngày dương lịch tính từ ngày trạng thái đơn hàng chuyển sang Đã giao.',
        ],
      },
      {
        heading: '2. Điều kiện sản phẩm khi hoàn trả',
        bullets: [
          'Máy không bị trầy xước, móp méo, nứt vỡ hoặc vào chất lỏng so với tình trạng ban đầu khi mở hộp.',
          'Đầy đủ hộp, phụ kiện đi kèm, sách hướng dẫn và quà tặng khuyến mãi (nếu có).',
          'Đã đăng xuất toàn bộ tài khoản cá nhân và tắt khóa bảo mật (Tìm thiết bị / Find My) trước khi bàn giao.',
        ],
      },
      {
        heading: '3. Quy trình tạo yêu cầu & hoàn tiền',
        paragraphs: [
          'Khách hàng truy cập mục Tra cứu đơn hàng, chọn đơn đã giao và gửi Yêu cầu đổi trả kèm mô tả lỗi và hình ảnh/video minh họa. Đội ngũ kiểm định sẽ phản hồi trong vòng 24 giờ làm việc.',
          'Nếu sản phẩm cùng phiên bản hết hàng tại thời điểm đổi, quý khách có thể chọn sang phiên bản khác (bù/hoàn chênh lệch) hoặc nhận hoàn tiền 100% về tài khoản ngân hàng / ví thanh toán trong 1–3 ngày làm việc.',
        ],
      },
      {
        heading: '4. Chi phí vận chuyển đổi trả',
        paragraphs: [
          'NextGen chịu 100% cước vận chuyển hai chiều đối với các đơn hàng đổi trả do lỗi từ nhà sản xuất hoặc lỗi đóng gói/giao nhầm từ kho.',
        ],
      },
    ],
  },

  shipping: {
    slug: 'shipping',
    path: '/chinh-sach-giao-nhan',
    navLabel: 'Giao nhận & COD / QR',
    title: 'Chính sách giao nhận & Thanh toán COD / QR',
    updatedAt: '01/12/2026',
    summary:
      'Hệ thống tự động giữ chỗ tồn kho theo thời gian thực ngay khi đặt hàng, hỗ trợ giao nhanh 2H nội thành Hà Nội & TP.HCM và vận chuyển toàn quốc qua Viettel Post, GHTK.',
    sections: [
      {
        heading: '1. Thời gian & phạm vi giao hàng',
        table: {
          headers: ['Khu vực', 'Hình thức giao', 'Thời gian dự kiến'],
          rows: [
            ['Nội thành Hà Nội & TP.HCM', 'Giao hỏa tốc NextGen 2H', '2 giờ (đơn xác nhận trước 19:00)'],
            ['Các quận/huyện ngoại thành', 'Giao tiêu chuẩn nội vùng', '1 – 2 ngày làm việc'],
            ['Tỉnh thành khác toàn quốc', 'Viettel Post / GHTK có bảo hiểm', '2 – 4 ngày làm việc'],
          ],
        },
      },
      {
        heading: '2. Chính sách đồng kiểm khi nhận hàng',
        bullets: [
          'Quý khách được quyền kiểm tra ngoại quan kiện hàng, tem niêm phong chống tráo hàng và đối chiếu mã đơn trước khi thanh toán.',
          'Khuyến khích quay video liền mạch quá trình mở hộp để làm cơ sở đối chiếu nhanh nếu có phát sinh thiếu phụ kiện hoặc hư hại vận chuyển.',
        ],
      },
      {
        heading: '3. Hình thức thanh toán COD & Chuyển khoản QR',
        bullets: [
          'Thanh toán khi nhận hàng (COD): Thanh toán tiền mặt hoặc quét mã cho bưu tá sau khi kiểm tra kiện hàng.',
          'Thanh toán VietQR / Chuyển khoản ngân hàng: Hệ thống tạo mã QR chứa sẵn số tiền và mã đơn hàng để đối soát tự động, xác nhận đơn ngay sau khi giao dịch thành công.',
          'Mọi giao dịch thanh toán trực tuyến đều được mã hóa và không lưu trữ thông tin thẻ/tài khoản ngân hàng trên máy chủ NextGen.',
        ],
      },
      {
        heading: '4. Cơ chế giữ chỗ kho thời gian thực',
        paragraphs: [
          'Khi đơn hàng được tạo, số lượng sản phẩm tương ứng tại kho Hà Nội hoặc TP.HCM sẽ được giữ chỗ tạm thời để tránh tình trạng hết hàng giữa chừng. Với đơn thanh toán QR chưa hoàn tất trong thời gian quy định, hệ thống sẽ tự động nhả giữ chỗ để phục vụ khách hàng khác.',
        ],
      },
    ],
  },

  privacy: {
    slug: 'privacy',
    path: '/chinh-sach-bao-mat',
    navLabel: 'Bảo mật',
    title: 'Chính sách bảo mật thông tin',
    updatedAt: '01/12/2026',
    summary:
      'NextGen cam kết bảo vệ dữ liệu cá nhân, lịch sử đơn hàng và thông tin giao dịch của khách hàng theo nguyên tắc thu thập tối thiểu và sử dụng đúng mục đích.',
    sections: [
      {
        heading: '1. Thông tin chúng tôi thu thập',
        bullets: [
          'Thông tin định danh tài khoản: Họ tên, địa chỉ email, số điện thoại liên hệ.',
          'Thông tin giao nhận: Địa chỉ nhận hàng, ghi chú giao hàng và lịch sử đơn hàng.',
          'Thông tin hỗ trợ: Nội dung phiếu hỗ trợ (ticket), đánh giá sản phẩm và yêu cầu đổi trả/bảo hành.',
        ],
      },
      {
        heading: '2. Mục đích sử dụng dữ liệu',
        bullets: [
          'Xử lý đơn đặt hàng, giữ chỗ tồn kho, xuất hóa đơn điện tử và điều phối giao nhận.',
          'Gửi mã xác thực OTP cho đăng nhập, đăng ký, khôi phục mật khẩu và cập nhật trạng thái đơn hàng.',
          'Tiếp nhận bảo hành, đổi trả và giải quyết khiếu nại phát sinh.',
        ],
      },
      {
        heading: '3. Lưu trữ, mã hóa & chia sẻ dữ liệu',
        paragraphs: [
          'Mật khẩu tài khoản được băm một chiều trước khi lưu trữ. Phiên đăng nhập sử dụng token có thời hạn và cơ chế thu hồi khi đăng xuất hoặc phát hiện bất thường.',
          'NextGen không bán, cho thuê hoặc trao đổi thông tin khách hàng cho bên thứ ba vì mục đích thương mại. Dữ liệu địa chỉ và số điện thoại chỉ được chia sẻ ở mức cần thiết cho đơn vị vận chuyển (Viettel Post, GHTK) để thực hiện giao hàng.',
        ],
      },
      {
        heading: '4. Quyền của khách hàng',
        paragraphs: [
          'Khách hàng có quyền xem, chỉnh sửa thông tin cá nhân, quản lý sổ địa chỉ trong trang Tài khoản hoặc yêu cầu khóa/xóa tài khoản qua kênh hỗ trợ chính thức.',
        ],
      },
    ],
  },

  terms: {
    slug: 'terms',
    path: '/dieu-khoan',
    navLabel: 'Điều khoản',
    title: 'Điều khoản sử dụng dịch vụ',
    updatedAt: '01/12/2026',
    summary:
      'Khi truy cập và đặt hàng trên nền tảng NextGen, khách hàng đồng ý tuân thủ các quy định về tài khoản, đặt hàng, khuyến mãi và giải quyết tranh chấp dưới đây.',
    sections: [
      {
        heading: '1. Tài khoản & trách nhiệm người dùng',
        bullets: [
          'Người dùng cam kết cung cấp thông tin liên hệ chính xác để phục vụ xác thực OTP, giao nhận hàng và kích hoạt bảo hành điện tử.',
          'Người dùng có trách nhiệm bảo mật mật khẩu, mã OTP và không chia sẻ phiên đăng nhập cho bên thứ ba.',
        ],
      },
      {
        heading: '2. Đặt hàng, giá bán & mã giảm giá',
        bullets: [
          'Giá sản phẩm hiển thị đã bao gồm thuế GTGT (VAT) theo quy định hiện hành.',
          'Mỗi đơn hàng được áp dụng tối đa 01 mã giảm giá hợp lệ đáp ứng đủ điều kiện giá trị đơn tối thiểu và thời hạn sử dụng.',
          'NextGen có quyền hủy đơn hàng và hoàn tiền (nếu đã thanh toán) trong trường hợp phát hiện gian lận mã giảm giá hoặc sai sót kỹ thuật nghiêm trọng về giá niêm yết.',
        ],
      },
      {
        heading: '3. Quyền sở hữu trí tuệ',
        paragraphs: [
          'Toàn bộ giao diện, logo, hình ảnh biên tập, tài liệu mô tả và mã nguồn trên website NextGen thuộc quyền sở hữu của dự án NextGen và được bảo vệ theo quy định pháp luật hiện hành.',
        ],
      },
      {
        heading: '4. Giải quyết khiếu nại & thay đổi điều khoản',
        paragraphs: [
          'Mọi vướng mắc liên quan đến đơn hàng, giao nhận hoặc chất lượng dịch vụ sẽ được ưu tiên giải quyết thông qua thương lượng trực tiếp qua tổng đài 1800 6018 hoặc Trung tâm Hỗ trợ của NextGen.',
          'NextGen có thể cập nhật nội dung điều khoản để phù hợp với quy định pháp luật và vận hành thực tế; phiên bản mới có hiệu lực ngay khi được công bố trên trang này.',
        ],
      },
    ],
  },
};

const POLICY_NAV_ORDER: PolicySlug[] = ['warranty', 'return', 'shipping', 'privacy', 'terms'];

export const PolicyPage: React.FC<{ slug: PolicySlug }> = ({ slug }) => {
  const policy = POLICIES[slug];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 font-sans space-y-6">
      {/* Breadcrumb: Trang chủ / Tên trang */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-steel">
        <Link to="/" className="hover:text-primary transition-colors whitespace-nowrap">
          Trang chủ
        </Link>
        <ChevronRight size={14} className="text-stone shrink-0" aria-hidden="true" />
        <span className="font-semibold text-ink-deep truncate">{policy.title}</span>
      </nav>

      {/* Quick switch between the 5 policies */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-hairline-soft">
        {POLICY_NAV_ORDER.map((key) => {
          const item = POLICIES[key];
          const isActive = key === slug;
          return (
            <Link
              key={key}
              to={item.path}
              className={`whitespace-nowrap px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
                isActive
                  ? 'border-primary text-primary'
                  : 'border-transparent text-steel hover:text-ink-deep'
              }`}
            >
              {item.navLabel}
            </Link>
          );
        })}
      </div>

      {/* Document Header */}
      <header className="space-y-3 pt-1">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-steel">
          Cập nhật lần cuối: {policy.updatedAt} • Áp dụng toàn hệ thống NextGen
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-ink-deep tracking-tight leading-snug">
          {policy.title}
        </h1>
        <div className="p-4 sm:p-5 rounded-xl bg-surface-soft border border-hairline-soft">
          <p className="text-sm text-charcoal leading-relaxed">{policy.summary}</p>
        </div>
      </header>

      {/* Document Body */}
      <article className="space-y-7 pt-2">
        {policy.sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-ink-deep tracking-tight">
              {section.heading}
            </h2>

            {section.paragraphs?.map((text, idx) => (
              <p key={idx} className="text-sm text-charcoal leading-relaxed">
                {text}
              </p>
            ))}

            {section.bullets && (
              <ul className="space-y-2 pl-5 list-disc marker:text-steel">
                {section.bullets.map((item, idx) => (
                  <li key={idx} className="text-sm text-charcoal leading-relaxed">
                    {item}
                  </li>
                ))}
              </ul>
            )}

            {section.table && (
              <div className="overflow-x-auto rounded-xl border border-hairline-soft">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-surface-soft border-b border-hairline-soft">
                      {section.table.headers.map((header) => (
                        <th
                          key={header}
                          className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-ink-deep whitespace-nowrap"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline-soft bg-canvas">
                    {section.table.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-4 py-2.5 text-charcoal ${
                              cIdx === 0 ? 'font-medium text-ink-deep' : ''
                            }`}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
      </article>

      {/* Footer Support Strip */}
      <div className="pt-6 border-t border-hairline-soft flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-steel">
        <span>
          Cần hỗ trợ thêm về đơn hàng hoặc chính sách? Liên hệ tổng đài{' '}
          <a href="tel:18006018" className="font-semibold text-ink-deep hover:text-primary">
            1800 6018
          </a>
          .
        </span>
        <Link
          to="/faq"
          className="font-semibold text-primary hover:underline whitespace-nowrap"
        >
          Đến Trung tâm Hỗ trợ &amp; FAQ →
        </Link>
      </div>
    </div>
  );
};
