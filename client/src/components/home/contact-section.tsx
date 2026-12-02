import { Link } from 'react-router-dom'
import { ArrowRight, Clock, LifeBuoy, MessageSquare, Package, ShieldCheck } from 'lucide-react'

/**
 * "Liên hệ" home section — the CTA block requested between News and Footer.
 *
 * It is intentionally asset-free (no image that could 404): the visual is a
 * dark brand panel with lucide icons, so it renders identically offline. The
 * primary action routes to the full support page at `/lien-he`, where the real
 * form, FAQ and ticket flow live.
 */
export function ContactSection() {
  return (
    <section className="pb-16" aria-labelledby="home-contact-title">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10">
        <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#0B0D12] px-6 py-10 text-white sm:px-10 lg:flex lg:items-center lg:justify-between lg:gap-12 lg:px-12 lg:py-10">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/15 px-3 py-1 text-[12px] font-semibold text-primary">
              <LifeBuoy className="size-3.5" aria-hidden />
              Hỗ trợ 3D RUBY
            </span>
            <h2
              id="home-contact-title"
              className="mt-4 text-[26px] leading-9 font-extrabold tracking-tight sm:text-[32px] sm:leading-[42px] lg:text-[29px] lg:leading-[38px]"
            >
              Cần tư vấn mô hình hoặc hỗ trợ đơn hàng?
            </h2>
            <p className="mt-3 text-[14px] leading-6 text-gray-400">
              Gửi yêu cầu cho đội ngũ 3D RUBY — chúng tôi phản hồi về đơn hàng, thanh toán,
              voucher, mini game hoặc bất kỳ vấn đề kỹ thuật in 3D nào.
            </p>

            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link
                to="/lien-he"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary/90"
              >
                Liên hệ với chúng tôi
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                to="/tai-khoan/don-hang"
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/20 px-5 text-[14px] font-semibold text-white transition-colors hover:border-primary hover:text-primary"
              >
                <Package className="size-4" aria-hidden />
                Đơn hàng của tôi
              </Link>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:mt-0 lg:w-[380px] lg:shrink-0">
            {[
              { icon: MessageSquare, title: 'Phản hồi qua email', text: 'Xác nhận và trả lời từng yêu cầu' },
              { icon: Clock, title: 'Trong giờ hỗ trợ', text: 'Ưu tiên đơn hàng đang xử lý' },
              { icon: ShieldCheck, title: 'Bảo mật thông tin', text: 'Chỉ dùng để phản hồi yêu cầu' },
              { icon: LifeBuoy, title: 'Nhiều chủ đề', text: 'Đơn hàng, thanh toán, voucher…' },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-white/10 bg-white/[0.04] p-4"
              >
                <item.icon className="size-4 text-primary" aria-hidden />
                <p className="mt-2 text-[13px] font-semibold text-white">{item.title}</p>
                <p className="mt-0.5 text-[12px] leading-5 text-gray-400">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
