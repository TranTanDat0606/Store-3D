import { LegalPage, type LegalSection } from '@/components/legal/legal-page'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

const SECTIONS: LegalSection[] = [
  {
    id: 'thong-tin-duoc-cung-cap',
    title: 'Thông tin được cung cấp',
    paragraphs: [
      'Khi tạo tài khoản, bạn cung cấp tên, địa chỉ email và mật khẩu. Khi đặt hàng, bạn bổ sung số điện thoại, địa chỉ nhận hàng và các sản phẩm đã chọn. Biểu mẫu hỗ trợ có thể chứa mã đơn, nội dung yêu cầu và thông tin liên hệ của bạn.',
      'Chỉ nhập thông tin cần thiết cho việc sử dụng tài khoản và xử lý đơn hàng. Không đưa mật khẩu hoặc thông tin thẻ đầy đủ vào nội dung hỗ trợ.',
    ],
  },
  {
    id: 'muc-dich-su-dung',
    title: 'Mục đích sử dụng',
    paragraphs: [
      'Thông tin tài khoản giúp nhận diện người dùng và lưu các tùy chọn như địa chỉ hoặc sản phẩm yêu thích. Thông tin đơn hàng phục vụ việc xác nhận, chuẩn bị, giao hàng và hỗ trợ sau mua.',
      'Email có thể được sử dụng để gửi thông tin liên quan đến tài khoản, khôi phục mật khẩu và cập nhật đơn hàng. Các lựa chọn nhận nội dung khác cần được trình bày riêng trước khi sử dụng.',
    ],
  },
  {
    id: 'thong-tin-thanh-toan',
    title: 'Thông tin thanh toán',
    paragraphs: [
      'Luồng thanh toán hiện tại hiển thị phương thức quốc tế. Phần thông tin đơn hàng chỉ thể hiện trạng thái thanh toán và số thẻ đã che, ví dụ •••• 0000.',
      'Bản thiết kế này không thực hiện xử lý thanh toán. Việc lưu trữ hoặc truyền thông tin thẻ khi triển khai cần được xác định với đơn vị cung cấp dịch vụ thanh toán phù hợp.',
    ],
  },
  {
    id: 'chia-se-va-luu-giu',
    title: 'Chia sẻ và lưu giữ',
    paragraphs: [
      'Trong phương án vận hành dự kiến, thông tin cần thiết có thể được chuyển cho bên giao hàng hoặc bên hỗ trợ thanh toán để thực hiện đơn hàng. Không chia sẻ vượt quá mục đích xử lý đã thông báo.',
      'Thời hạn lưu dữ liệu, quyền truy cập và quy trình xóa cần được xác định trước khi cửa hàng hoạt động. Không có thời hạn lưu giữ cụ thể nào được cam kết trong nội dung minh họa này.',
    ],
  },
  {
    id: 'kiem-soat-thong-tin',
    title: 'Kiểm soát thông tin của bạn',
    paragraphs: [
      'Bạn có thể xem và sửa hồ sơ cung cấp địa chỉ trong Thông tin tài khoản & Địa chỉ. Nếu không thể tự chỉnh sửa hoặc cần hỗ trợ về dữ liệu, hãy gửi yêu cầu qua Trợ giúp & Liên hệ.',
      'Không gửi thông tin nhạy cảm trong yêu cầu. Cửa hàng cần xác nhận người yêu cầu trước khi thực hiện những thay đổi ảnh hưởng đến tài khoản.',
    ],
  },
  {
    id: 'an-toan-tai-khoan',
    title: 'An toàn tài khoản và cập nhật',
    paragraphs: [
      'Dùng mật khẩu riêng, không chia sẻ tài khoản và đăng xuất khi dùng máy tính chung. Nếu nghi ngờ mật khẩu bị lộ, hãy sử dụng chức năng Quên mật khẩu để yêu cầu đặt lại.',
      'Khi phạm vi dịch vụ hoặc cách sử dụng dữ liệu thay đổi, nội dung chính sách cần được rà soát và cập nhật trước khi áp dụng cho người dùng.',
    ],
  },
]

export default function PrivacyPage() {
  useDocumentTitle('Chính sách riêng tư')

  return (
    <LegalPage
      title="Chính sách riêng tư"
      subtitle="Cách thông tin tài khoản, đơn hàng và liên hệ được sử dụng."
      notice="Bản nháp chính sách cho cửa hàng 3D RUBY. Nội dung minh họa, cần được rà soát trước khi vận hành thực tế."
      sections={SECTIONS}
      helpPrompt="Bạn cần hỗ trợ về thông tin cá nhân?"
      nextLinks={[
        { label: 'Điều khoản dịch vụ', to: '/dieu-khoan-dich-vu', accent: true },
        { label: 'Thông tin tài khoản & Địa chỉ', to: '/tai-khoan/ho-so' },
      ]}
    />
  )
}
