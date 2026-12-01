import { LegalPage, type LegalSection } from '@/components/legal/legal-page'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

const SECTIONS: LegalSection[] = [
  {
    id: 'tai-khoan-va-thong-tin-mua-hang',
    title: 'Tài khoản và thông tin mua hàng',
    paragraphs: [
      'Bạn nên cung cấp thông tin chính xác, sử dụng mật khẩu riêng và giữ an toàn cho tài khoản. Kiểm tra email, số điện thoại và địa chỉ nhận hàng trước khi xác nhận đơn.',
      'Có thể cập nhật hồ sơ hoặc địa chỉ trong phần tài khoản. Thay đổi địa chỉ đã lưu không tự động thay đổi thông tin trên một đơn hàng đã đặt.',
    ],
  },
  {
    id: 'san-pham-va-gia-niem-yet',
    title: 'Sản phẩm và giá niêm yết',
    paragraphs: [
      'Danh mục gồm mô hình Gundam, Transformer, mô hình cơ khí và các tác phẩm in 3D theo chủ đề. Giá hiển thị theo từng sản phẩm trên trang cửa hàng. Hãy đọc mô tả, thông số và tình trạng sản phẩm trước khi mua.',
      'Hình ảnh giúp minh họa sản phẩm. Kiểm tra tên sản phẩm, số lượng và tổng tiền trong phần tóm tắt đơn hàng thay vì chỉ dựa vào ảnh.',
    ],
  },
  {
    id: 'dat-hang-va-thanh-toan',
    title: 'Đặt hàng và thanh toán',
    paragraphs: [
      'Bạn có thể chọn Mua ngay hoặc Thêm vào giỏ, sau đó điền thông tin nhận hàng và kiểm tra đơn. Luồng thanh toán hiển thị rõ phương thức, phí giao hàng và thuế bổ sung (nếu có) trong dữ liệu đơn hàng.',
      'Thao tác thành công và các xác nhận xử lý là hai trạng thái riêng. Đơn đã thanh toán có thể vẫn ở trạng thái Chờ xác nhận trước khi được chuẩn bị. Bản thiết kế không thực hiện thu tiền.',
    ],
  },
  {
    id: 'chuan-bi-va-giao-hang',
    title: 'Chuẩn bị và giao hàng',
    paragraphs: [
      'Tiến trình đơn gồm Chờ xác nhận, Đang chuẩn bị, Đang giao hàng và Đã giao hàng. Theo dõi trạng thái tại Đơn hàng của tôi; mở chi tiết để xem thông tin đã cung cấp khi mua.',
      'Không có thời gian giao hàng cố định được cam kết ở đây. Nếu cần thay đổi thông tin hoặc kiểm tra tiến độ, hãy liên hệ kèm mã đơn; thay đổi cần được xem xét theo tình trạng xử lý.',
    ],
  },
  {
    id: 'huy-doi-tra-hoan-tien',
    title: 'Yêu cầu hủy, đổi trả và hoàn tiền',
    paragraphs: [
      'Nếu cần hủy đơn, đổi trả hoặc báo vấn đề về sản phẩm, gửi yêu cầu qua Trợ giúp & Liên hệ. Cung cấp mã đơn, mô tả vấn đề và hình ảnh liên quan khi cần; không gửi dữ liệu thẻ đầy đủ.',
      'Yêu cầu cần được kiểm tra trước khi thống nhất hướng xử lý. Điều kiện, thời hạn, chi phí đổi trả và thời gian hoàn tiền cần được công bố rõ khi cửa hàng vận hành; nội dung này không đưa ra cam kết hoàn tiền tự động.',
    ],
  },
  {
    id: 'su-dung-dich-vu-va-ho-tro',
    title: 'Sử dụng dịch vụ và hỗ trợ',
    paragraphs: [
      'Không sử dụng tài khoản để cung cấp thông tin sai lệch, gây gián đoạn dịch vụ hoặc truy cập dữ liệu không thuộc quyền của mình. Các tên thương hiệu và tên sản phẩm được giữ để giúp nhận diện bộ mô hình.',
      'Đọc Chính sách riêng tư để hiểu cách thông tin được sử dụng. Khi cần giải thích về đơn hàng hoặc tài khoản, sử dụng mục Trợ giúp & Liên hệ và giữ lại mã đơn để tra cứu.',
    ],
  },
]

export default function TermsPage() {
  useDocumentTitle('Điều khoản dịch vụ')

  return (
    <LegalPage
      title="Điều khoản dịch vụ"
      subtitle="Những thông tin cần biết khi sử dụng tài khoản và mua sắm tại 3D RUBY."
      notice="Bản nháp điều khoản cho cửa hàng 3D RUBY. Nội dung minh họa, cần được rà soát trước khi vận hành thực tế."
      sections={SECTIONS}
      helpPrompt="Bạn cần giải thích về đơn hàng?"
      nextLinks={[
        { label: 'Chính sách riêng tư', to: '/chinh-sach-rieng-tu', accent: true },
        { label: 'Trợ giúp & Liên hệ', to: '/lien-he' },
      ]}
    />
  )
}
