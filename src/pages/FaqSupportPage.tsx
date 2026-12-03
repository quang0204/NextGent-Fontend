import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { sharedStore } from '../services/sharedStore';
import { faqService, ticketService } from '../services/feedbackService';
import { useAuthStore } from '../stores/authStore';
import { PortalFaqItem } from '../types/portal';
import { HelpCircle, ChevronDown, ChevronUp, Send, CheckCircle, PhoneCall, Mail, LogIn } from 'lucide-react';

const FAQ_TOPIC_LABELS: Record<string, string> = {
  RETURN_POLICY: 'Chính sách đổi trả',
  PAYMENT: 'Thanh toán & Hoàn tiền',
  SHIPPING: 'Giao hàng & Vận chuyển',
  WARRANTY: 'Bảo hành & Sửa chữa',
  ORDER: 'Đơn hàng & Giữ chỗ',
  ACCOUNT: 'Tài khoản & Bảo mật',
  PROMOTION: 'Khuyến mãi & Mã giảm giá',
};

const formatFaqTopic = (topic?: string): string => {
  if (!topic) return 'Chung';
  const trimmed = topic.trim();
  return FAQ_TOPIC_LABELS[trimmed.toUpperCase()] || trimmed;
};

export const FaqSupportPage: React.FC = () => {
  const { isAuthenticated, user } = useAuthStore();
  const [faqs, setFaqs] = useState<PortalFaqItem[]>(sharedStore.getFaqs().filter(f => f.isVisible));
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const faqBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    faqService.getFaqs().then(groups => {
      if (groups && groups.length > 0) {
        const flatItems = groups.flatMap(g => g.items).filter(f => f.isVisible !== false);
        setFaqs(flatItems);
      }
    }).catch(() => {});
  }, []);

  // Form support
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('Bảo hành & Đổi trả');
  const [content, setContent] = useState('');
  const [formError, setFormError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      setName((prev) => prev || user.fullName || '');
      setPhone((prev) => prev || (user.phone ? user.phone.replace(/[^0-9]/g, '').slice(0, 10) : ''));
      setEmail((prev) => prev || user.email || '');
    }
  }, [isAuthenticated, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmitted(false);

    if (!isAuthenticated) {
      setFormError('Vui lòng đăng nhập tài khoản để gửi phiếu hỗ trợ.');
      return;
    }

    const cleanName = name.trim();
    const cleanPhone = phone.trim().replace(/\s+/g, '');
    const cleanEmail = email.trim();
    const cleanContent = content.trim();

    if (cleanName.length < 2 || cleanName.length > 80 || !/^[\p{L}\s.'-]+$/u.test(cleanName)) {
      setFormError('Họ và tên phải từ 2–80 ký tự và chỉ chứa chữ cái hợp lệ.');
      return;
    }
    if (!/^0\d{9}$/.test(cleanPhone)) {
      setFormError('Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Vui lòng nhập địa chỉ thư điện tử hợp lệ.');
      return;
    }
    if (cleanContent.length < 10) {
      setFormError('Nội dung chi tiết cần tối thiểu 10 ký tự để nhân viên có thể hỗ trợ.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await ticketService.createTicket({
        subject: `${category} - ${cleanName} (${cleanPhone})`,
        description: `Email liên hệ: ${cleanEmail}\n${cleanContent}`,
        priority: category.includes('Bảo hành') ? 'HIGH' : 'MEDIUM',
      });

      if (!res?.success) {
        setFormError(res?.message || 'Không thể gửi phiếu hỗ trợ lúc này.');
        return;
      }

      setSubmitted(true);
      setName('');
      setPhone('');
      setEmail('');
      setContent('');
      setTimeout(() => setSubmitted(false), 5000);
    } catch (err: any) {
      console.warn('[FaqSupportPage] createTicket error', err);
      setFormError(err?.response?.data?.message || 'Không thể gửi phiếu hỗ trợ lúc này.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-2xl sm:text-3xl font-medium text-ink-deep tracking-tight flex items-center justify-center gap-2.5">
          <HelpCircle size={26} className="text-primary" />
          <span>Trung tâm Hỗ trợ & Giải đáp</span>
        </h1>
        <p className="text-xs text-steel max-w-lg mx-auto">
          Giải đáp chi tiết các chính sách bảo hành, đổi trả, cơ chế giữ chỗ tồn kho và tiếp nhận khiếu nại
        </p>
      </div>

      {/* Grid: FAQ Accordion Left & Ticket Form Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Accordion FAQ (8 cols) */}
        <div className="lg:col-span-8 space-y-3.5">
          <h3 className="font-bold text-xs text-ink-deep uppercase tracking-wider pb-3 border-b border-hairline-soft">
            Các câu hỏi thường gặp nhất
          </h3>

          <ul className="ng-f424-ls">
            {faqs.map((faq, idx) => {
              const isOpen = openIndex === idx;
              const qId = `faq-q-${idx}`;
              const aId = `faq-a-${idx}`;
              return (
                <li key={idx} className={`ng-f424-it ${isOpen ? 'is-open' : ''}`}>
                  <button
                    ref={(el) => {
                      faqBtnRefs.current[idx] = el;
                    }}
                    id={qId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={aId}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    onKeyDown={(e) => {
                      const n = faqs.length;
                      if (n === 0) return;
                      const to =
                        e.key === 'ArrowDown'
                          ? idx + 1
                          : e.key === 'ArrowUp'
                          ? idx - 1
                          : e.key === 'Home'
                          ? 0
                          : e.key === 'End'
                          ? n - 1
                          : null;
                      if (to === null) return;
                      e.preventDefault();
                      faqBtnRefs.current[(to + n) % n]?.focus();
                    }}
                    className="ng-f424-q text-[13px] font-bold text-ink-deep focus-visible:outline-2 focus-visible:outline-primary focus-visible:-outline-offset-2"
                  >
                    <span className="flex-1 leading-snug">{faq.question}</span>
                    <i className="ng-f424-pm" aria-hidden="true" />
                  </button>
                  <div id={aId} role="region" aria-labelledby={qId} className="ng-f424-a">
                    <div>
                      <div className="ng-f424-body text-xs text-charcoal leading-relaxed space-y-2">
                        <span className="inline-block text-[10px] font-bold text-primary bg-surface-soft px-2.5 py-0.5 rounded-full border border-primary/20">
                          Chủ đề: {formatFaqTopic(faq.topic)}
                        </span>
                        <p>{faq.answer}</p>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="p-5 bg-surface-soft border border-hairline-soft rounded-xl text-xs space-y-2 text-charcoal">
            <h4 className="font-bold text-ink-deep">Cần hỗ trợ trực tiếp từ tổng đài?</h4>
            <div className="flex flex-col sm:flex-row gap-4 pt-1">
              <a href="tel:18006018" className="flex items-center gap-2 font-bold text-ink-deep hover:text-primary transition-colors">
                <PhoneCall size={14} className="text-primary" /> 1800.6018 (Miễn phí 8h00 - 21h30)
              </a>
              <a href="mailto:cskh@nextgen.vn" className="flex items-center gap-2 font-bold text-ink-deep hover:text-primary transition-colors">
                <Mail size={14} className="text-primary" /> cskh@nextgen.vn
              </a>
            </div>
          </div>
        </div>

        {/* Support Ticket Form (4 cols) */}
        <div className="lg:col-span-4 bg-canvas border border-hairline-soft rounded-xxl p-6 sm:p-7 shadow-sticky space-y-5 lg:sticky lg:top-24">
          <h3 className="font-bold text-xs text-ink-deep uppercase tracking-wider pb-3 border-b border-hairline-soft flex items-center gap-2">
            <Send size={15} className="text-primary" />
            <span>Gửi yêu cầu hỗ trợ</span>
          </h3>

          {!isAuthenticated && (
            <div className="p-3.5 bg-surface-soft border border-primary/25 text-charcoal text-xs rounded-xl flex items-center justify-between gap-3">
              <span>Vui lòng đăng nhập tài khoản để gửi và theo dõi phiếu hỗ trợ.</span>
              <Link
                to="/auth?mode=login&redirect=/faq"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary text-white font-bold whitespace-nowrap hover:opacity-90 transition-opacity"
              >
                <LogIn size={13} />
                <span>Đăng nhập</span>
              </Link>
            </div>
          )}

          {submitted && (
            <div className="p-3.5 bg-surface-soft border border-success/30 text-charcoal text-xs rounded-xl flex items-center gap-2.5">
              <CheckCircle size={16} className="text-success flex-shrink-0" />
              <span>Yêu cầu của bạn đã được gửi. Nhân viên CSKH sẽ phản hồi trong 2 giờ!</span>
            </div>
          )}

          {formError && (
            <div className="p-3.5 bg-critical/10 border border-critical/30 text-critical text-xs rounded-xl">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4 text-xs">
            <div>
              <label className="block font-medium text-charcoal mb-1.5">Họ và tên của bạn:</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                placeholder="Nguyễn Văn A"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 bg-canvas border border-hairline rounded-lg px-3.5 text-xs text-ink focus:border-2 focus:border-fb-blue focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block font-medium text-charcoal mb-1.5">Số điện thoại liên hệ:</label>
              <input
                type="tel"
                required
                maxLength={10}
                placeholder="0987654321"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                className="w-full h-11 bg-canvas border border-hairline rounded-lg px-3.5 text-xs text-ink font-mono focus:border-2 focus:border-fb-blue focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block font-medium text-charcoal mb-1.5">Email liên hệ:</label>
              <input
                type="email"
                required
                placeholder="example@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 bg-canvas border border-hairline rounded-lg px-3.5 text-xs text-ink focus:border-2 focus:border-fb-blue focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block font-medium text-charcoal mb-1.5">Vấn đề cần hỗ trợ:</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-11 bg-canvas border border-hairline rounded-lg px-3 text-xs text-ink focus:border-2 focus:border-fb-blue focus:outline-none transition-colors"
              >
                <option value="Bảo hành & Đổi trả">Bảo hành & Đổi trả</option>
                <option value="Hỏi tiến trình đơn hàng">Hỏi tiến trình giao nhận đơn hàng</option>
                <option value="Khiếu nại thái độ phục vụ">Khiếu nại dịch vụ giao nhận</option>
                <option value="Tư vấn chọn cấu hình máy">Tư vấn chọn mua máy</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-charcoal mb-1.5">Nội dung chi tiết:</label>
              <textarea
                required
                rows={3}
                placeholder="Mô tả cụ thể vấn đề hoặc mã đơn hàng cần giải quyết..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full p-3.5 bg-canvas border border-hairline rounded-lg text-xs text-ink focus:border-2 focus:border-fb-blue focus:outline-none transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-marketing w-full py-3 rounded-full text-xs font-bold shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu hỗ trợ'}
            </button>
          </form>
        </div>

      </div>

    </div>
  );
};
