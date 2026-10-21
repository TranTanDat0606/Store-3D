import type { SupportReplyEmailData } from '../email.service';

const STATUS_LABELS: Record<string, string> = {
  new: 'Mới',
  in_progress: 'Đang xử lý',
  resolved: 'Đã xử lý',
  rejected: 'Từ chối xử lý',
};

export function supportReplyTemplate(data: SupportReplyEmailData) {
  const subject = `3D RUBY — Phản hồi yêu cầu hỗ trợ #${data.ticketId}`;
  const statusLabel = STATUS_LABELS[data.status] || data.status;

  const html = `
  <!DOCTYPE html>
  <html>
  <head><meta charset="utf-8"></head>
  <body style="margin:0;padding:0;background:#0B0D12;font-family:'Segoe UI',Tahoma,sans-serif;">
    <div style="max-width:600px;margin:0 auto;padding:24px;">
      <div style="background:#12151E;border:1px solid #1e293b;border-radius:12px;padding:32px;">
        <h1 style="color:#C8102E;font-size:20px;margin:0 0 16px;text-align:center;">3D RUBY</h1>
        <p style="color:#9CA3AF;font-size:14px;margin:0 0 24px;text-align:center;">Phản hồi yêu cầu hỗ trợ</p>

        <div style="background:#171C26;border-radius:8px;padding:20px;margin-bottom:20px;">
          <p style="color:#e2e8f0;font-size:14px;margin:0 0 8px;">Xin chào <strong>${data.customerName}</strong>,</p>
          <p style="color:#e2e8f0;font-size:14px;margin:0 0 8px;">Chúng tôi là bộ phận hỗ trợ của 3D RUBY.</p>
          <p style="color:#e2e8f0;font-size:14px;margin:0;">3D RUBY đã xem xét yêu cầu hỗ trợ của bạn.</p>
        </div>

        <div style="background:#0f172a;border-radius:8px;padding:16px;margin-bottom:16px;text-align:left;">
          <p style="color:#9CA3AF;font-size:12px;margin:0 0 8px;">Thông tin yêu cầu:</p>
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="padding:3px 0;color:#9CA3AF;font-size:13px;width:120px;">Mã phiếu:</td>
              <td style="padding:3px 0;color:#C8102E;font-size:13px;font-weight:bold;">#${data.ticketId}</td>
            </tr>
            <tr>
              <td style="padding:3px 0;color:#9CA3AF;font-size:13px;">Chủ đề:</td>
              <td style="padding:3px 0;color:#e2e8f0;font-size:13px;">${data.subject}</td>
            </tr>
            <tr>
              <td style="padding:3px 0;color:#9CA3AF;font-size:13px;">Ngày gửi:</td>
              <td style="padding:3px 0;color:#e2e8f0;font-size:13px;">${data.submittedAt}</td>
            </tr>
            <tr>
              <td style="padding:3px 0;color:#9CA3AF;font-size:13px;">Trạng thái:</td>
              <td style="padding:3px 0;color:#C8102E;font-size:13px;">${statusLabel}</td>
            </tr>
          </table>
        </div>

        ${data.originalMessage ? `
        <div style="background:#0f172a;border-radius:8px;padding:16px;margin-bottom:16px;text-align:left;">
          <p style="color:#9CA3AF;font-size:12px;margin:0 0 8px;">Nội dung yêu cầu ban đầu:</p>
          <p style="color:#e2e8f0;font-size:14px;margin:0;line-height:1.6;white-space:pre-wrap;">"${data.originalMessage}"</p>
        </div>
        ` : ''}

        <div style="background:#171C26;border-radius:8px;padding:16px;margin-bottom:20px;text-align:left;">
          <p style="color:#9CA3AF;font-size:12px;margin:0 0 8px;">Hướng giải quyết:</p>
          <p style="color:#e2e8f0;font-size:14px;margin:0;line-height:1.6;white-space:pre-wrap;">${data.adminReply}</p>
        </div>

        <div style="background:#0f172a;border-radius:8px;padding:16px;margin-bottom:20px;text-align:left;">
          <p style="color:#e2e8f0;font-size:14px;margin:0;">Chúng tôi hy vọng hướng dẫn trên có thể giúp bạn giải quyết vấn đề.</p>
          <p style="color:#e2e8f0;font-size:14px;margin:8px 0 0;">Nếu bạn vẫn cần hỗ trợ thêm, vui lòng liên hệ lại với 3D RUBY.</p>
        </div>

        <div style="background:#171C26;border-radius:8px;padding:16px;margin-bottom:20px;text-align:left;">
          <p style="color:#9CA3AF;font-size:12px;margin:0 0 8px;">Thông tin liên hệ 3D RUBY:</p>
          <p style="color:#e2e8f0;font-size:13px;margin:0 0 4px;">Email: <a href="mailto:${data.contactEmail}" style="color:#C8102E;">${data.contactEmail}</a></p>
          <p style="color:#e2e8f0;font-size:13px;margin:0;">Website: <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}" style="color:#C8102E;">${process.env.CLIENT_URL || 'http://localhost:5173'}</a></p>
        </div>

        <div style="border-top:1px solid #1e293b;padding-top:16px;margin-top:8px;">
          <p style="color:#e2e8f0;font-size:13px;margin:0 0 4px;">Cảm ơn bạn <strong>${data.customerName}</strong> đã sử dụng dịch vụ bên 3D RUBY.</p>
          <p style="color:#9CA3AF;font-size:12px;margin:8px 0 0;">Trân trọng,<br/><strong style="color:#e2e8f0;">Bộ phận hỗ trợ 3D RUBY</strong></p>
        </div>
      </div>
    </div>
  </body>
  </html>`;

  return { subject, html };
}
