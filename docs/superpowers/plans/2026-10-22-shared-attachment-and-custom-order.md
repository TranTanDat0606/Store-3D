# IMPLEMENTATION PLAN: SHARED ATTACHMENT SYSTEM & CUSTOM ORDER WORKFLOW

> **Project:** 3D RUBY (Branch: `dev`)  
> **Date:** 2026-10-22  
> **Status:** Proposal & Plan (Draft for Owner Approval)  
> **Authors:** AI Senior Architect & Tech Lead  

---

## 1. ARCHITECTURE AUDIT & EXECUTIVE SUMMARY

### 1.1 Hiện trạng hệ thống hiện tại (As-Is)
1. **Hệ thống Contact (`ContactRequest`):**
   - Chỉ lưu text phẳng `{ fullname, email, phone, subject, message }`.
   - Hoàn toàn **chưa có trường lưu attachment** trong schema, validator và controller.
   - Giao diện Admin Support Inbox (`support-page.tsx`) đã có sẵn vị trí thiết kế theo `.stitch/designs/admin-support.html:597-635` nhưng trước đây phải ẩn đi vì backend chưa hỗ trợ.
2. **Hệ thống Upload (`upload.ts`):**
   - Chỉ có route admin `POST /api/upload` dùng cho ảnh sản phẩm catalog (`store3d/products`).
   - Dùng `multer.memoryStorage()` (giới hạn 5MB, chỉ nhận `image/*`).
   - File tải lên Cloudinary là **công khai hoàn toàn (public URL)**, bất kỳ ai có link đều xem được.
   - Hoàn toàn **không hỗ trợ file 3D, PDF hay ZIP**, và **không có cơ chế phân quyền xem file riêng tư**.
3. **Hệ thống Order (`Order` & `OrderItem`):**
   - `Order` hiện tại phục vụ giỏ hàng sản phẩm catalog có sẵn, liên kết `OrderItem -> Product`.
   - Hệ thống thanh toán (COD, VietQR, webhook polling, transition guard) hoạt động rất chuẩn mực và ổn định (**88/88 test suite PASS**).
   - **Chưa có luồng Custom Request / Báo giá riêng biệt.** Trước đây khách hàng bấm "Đặt in theo yêu cầu" ở trang chủ chỉ cuộn trang hoặc dẫn về trang liên hệ chung.

### 1.2 Mục tiêu kiến trúc mới (To-Be)
1. **Shared Attachment Service dùng chung:**
   - Một service backend tập trung duy nhất quản lý file đính kèm cho cả Contact và Custom Order.
   - Lưu trữ riêng tư (Private Storage): File không bao giờ bị lộ ra URL công khai.
   - Hỗ trợ đa dạng định dạng: Ảnh (`png, jpg, webp`), Bản vẽ kỹ thuật (`pdf`), File mô hình 3D (`stl, obj, step, 3mf`) và File nén (`zip`).
   - Kiểm duyệt mime-type thực tế bằng magic bytes, chặn triệt để mã độc thực thi.
   - Phân quyền tải/xem file nghiêm ngặt: Admin, chính chủ khách hàng hoặc token ký số dùng một lần cho khách vãng lai.
2. **Custom Order Workflow hoàn chỉnh:**
   - Quy trình 4 bước chuẩn công nghiệp: `Yêu cầu khách hàng` → `Thẩm định & Báo giá kỹ thuật` → `Khách duyệt giá` → `Tạo đơn thanh toán`.
   - Chống tạo đơn trùng lặp (Idempotent concurrency lock `findOneAndUpdate`).
   - Bảo mật tài chính tuyệt đối: Giá hoàn toàn do Server/Database kiểm soát, client không thể can thiệp hoặc sửa giá.
   - Tái sử dụng 100% luồng đơn hàng và thanh toán VietQR sẵn có của 3D RUBY.

---

## 2. DETAILED ARCHITECTURE & DATA DESIGN

### 2.1 Storage & Capacity Analysis (Đánh giá hạ tầng & Định mức dung lượng)
Mô hình 3D STL/STEP và bản vẽ CAD có dung lượng lớn hơn nhiều so với ảnh thông thường. Tuy nhiên, nếu cho phép upload không giới hạn sẽ gây nghẽn băng thông và cạn kiệt tài nguyên máy chủ.

| Loại tệp | Định dạng | Giới hạn/file | Cơ chế kiểm duyệt | Lưu trữ & Quyền truy cập |
| :--- | :--- | :--- | :--- | :--- |
| **Ảnh tham khảo** | `.jpg`, `.png`, `.webp` | **10 MB** | Magic bytes `FF D8 FF`, `89 50 4E 47`, `RIFF/WEBP` | Private Disk / Cloudinary Authenticated |
| **Bản vẽ kỹ thuật** | `.pdf` | **20 MB** | Magic bytes `%PDF-` | Private Disk / Cloudinary Authenticated |
| **Mô hình 3D** | `.stl`, `.obj`, `.step`, `.stp`, `.3mf` | **50 MB** | Kiểm tra binary/ascii header của STL/OBJ/STEP | Private Disk (streaming direct) |
| **File nén dự án** | `.zip` | **50 MB** | Magic bytes `PK\x03\x04` | Private Disk |

- **Giới hạn mỗi lần gửi:** Tối đa **5 files**, tổng dung lượng toàn bộ payload không quá **100 MB**.
- **Cơ chế lưu trữ Private Disk:**
  - File được lưu tại thư mục riêng tư `server/storage/private_attachments/` (hoàn toàn nằm ngoài static web root của Express).
  - Tên file trên đĩa được băm bằng UUIDv4 + timestamp ngẫu nhiên (`cr_att_<uuid>.<ext>`) để tránh trùng tên và chống Directory Traversal (`../`).
  - Đường dẫn thực tế không bao giờ gửi về client. Client chỉ nhận `attachmentId` (`ObjectId`).

---

### 2.2 Database Schema

#### Schema 1: `Attachment` (Shared Attachment Model)
```ts
// server/src/models/Attachment.ts
export enum AttachmentCategory {
  Image = 'image',
  Document = 'document',
  Model3D = '3d_model',
  Archive = 'archive',
}

export enum AttachmentEntity {
  ContactRequest = 'contact_request',
  CustomRequest = 'custom_request',
}

export enum AttachmentStatus {
  Pending = 'pending',   // Mới upload tạm, chưa liên kết với form
  Linked = 'linked',     // Đã liên kết với Contact hoặc Custom Order
  Deleted = 'deleted',   // Đã đánh dấu xóa
}

export interface IAttachment {
  _id: Types.ObjectId;
  originalName: string;
  storageFilename: string;     // Tên file trên đĩa an toàn
  storagePath: string;         // Đường dẫn file riêng tư
  storageType: 'local_private' | 'cloudinary_authenticated';
  mimeType: string;
  extension: string;           // stl, obj, step, 3mf, pdf, png, jpg, zip
  category: AttachmentCategory;
  size: number;                // bytes
  uploadedBy?: Types.ObjectId; // User._id nếu đã đăng nhập
  ipAddress: string;           // Rate-limit audit
  entityType?: AttachmentEntity;
  entityId?: Types.ObjectId;
  status: AttachmentStatus;
  expiresAt: Date;             // TTL 24h cho file pending (tự dọn dẹp file mồ côi)
  createdAt: Date;
  updatedAt: Date;
}
```

#### Schema 2: Cập nhật `ContactRequest`
```ts
// server/src/models/ContactRequest.ts (Bổ sung trường attachments)
attachments: [{
  type: Schema.Types.ObjectId,
  ref: 'Attachment',
  default: [],
}]
```

#### Schema 3: `CustomRequest` (Yêu cầu đặt in theo yêu cầu)
```ts
// server/src/models/CustomRequest.ts
export enum CustomRequestStatus {
  PendingReview = 'pending_review', // Khách mới gửi, chờ Admin thẩm định
  Quoted = 'quoted',               // Admin đã duyệt và báo giá, chờ khách xác nhận
  Accepted = 'accepted',           // Khách đồng ý giá -> Đã tạo đơn hàng thành công
  Rejected = 'rejected',           // Admin từ chối (file lỗi/không khả thi) hoặc khách từ chối giá
  Cancelled = 'cancelled',         // Khách chủ động hủy yêu cầu
}

export interface ICustomRequest {
  _id: Types.ObjectId;
  requestCode: string;             // Mã yêu cầu: CR-2026-XXXX (ngẫu nhiên, duy nhất)
  user?: Types.ObjectId;           // Liên kết User nếu có
  customer: {
    name: string;
    email: string;
    phone: string;
    address?: string;
  };
  title: string;                   // Tên mô hình hoặc dự án cần in
  description: string;             // Mô tả chi tiết yêu cầu
  material: string;                // Resin 8K Ultra, PLA+, PETG Chịu Nhiệt, ABS, etc.
  color?: string;                  // Màu sắc mong muốn
  quantity: number;                // Số lượng (mặc định: 1)
  dimensions?: string;             // Kích thước ước tính (D x R x C cm)
  attachments: Types.ObjectId[];   // Danh sách file đính kèm (ref: Attachment)
  status: CustomRequestStatus;
  
  // Báo giá từ Admin
  quote?: {
    price: number;                 // Đơn giá in do Admin chốt (VNĐ)
    shippingFee: number;           // Phí vận chuyển ước tính (VNĐ)
    estimatedDays: number;         // Số ngày gia công hoàn thiện (VD: 3 ngày)
    technicalNotes?: string;       // Ghi chú thẩm định kỹ thuật từ xưởng
    quotedAt: Date;
    quotedBy: Types.ObjectId;      // Admin đã thẩm định
    validUntil: Date;              // Thời hạn báo giá có hiệu lực (VD: 7 ngày)
  };
  
  // Liên kết đơn hàng sau khi khách duyệt
  order?: Types.ObjectId;          // Ref: Order
  rejectionReason?: string;        // Lý do từ chối (từ Admin hoặc từ Khách)
  guestAccessToken?: string;       // Token bảo mật truy cập cho khách vãng lai
  createdAt: Date;
  updatedAt: Date;
}
```

---

## 3. SECURITY & AUTHORIZATION MODEL

### 3.1 Upload Security (Chặn đứng rủi ro upload)
1. **Kiểm duyệt 3 lớp:**
   - **Lớp 1 (Extension Whitelist):** Chỉ chấp nhận đuôi mở rộng: `.stl`, `.obj`, `.step`, `.stp`, `.3mf`, `.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.zip`. Mọi đuôi khác bị từ chối ngay lập tức.
   - **Lớp 2 (MIME & Magic Bytes Check):** Đọc buffer nhị phân 512 bytes đầu tiên để nhận diện cấu trúc file thực tế (chống trường hợp đổi tên `malware.exe` thành `model.stl`).
   - **Lớp 3 (Size Check per Type):** Giới hạn dung lượng theo từng nhóm file (ảnh ≤10MB, PDF ≤20MB, 3D ≤50MB).
2. **Streaming Disk Write:** Sử dụng `multer.diskStorage()` ghi trực tiếp vào thư mục tạm trên đĩa, không giữ buffer lớn trong bộ nhớ RAM, tránh tấn công DoS làm sập server Node.js.
3. **Rate Limiting:**
   - Route upload file: Tối đa **10 lượt upload / 15 phút** cho mỗi IP.
   - Chống spam form: Tối đa **5 lượt gửi yêu cầu / 15 phút**.

### 3.2 Access Control & Download Endpoint
File đính kèm không có URL tĩnh công khai. Mọi thao tác xem/tải đều phải qua route:
- `GET /api/attachments/:id/download` (Bắt buộc tải xuống)
- `GET /api/attachments/:id/preview` (Xem trực tiếp với ảnh/PDF)

**Thuật toán xác thực quyền truy cập:**
```
Client Request GET /api/attachments/:id
         │
         ▼
  Tìm Attachment trong DB
  (Nếu không thấy -> 404)
         │
         ▼
  User hiện tại có role === 'admin'?
    ├── CÓ  ──> CHO PHÉP (Admin có toàn quyền hỗ trợ và thẩm định)
    └── KHÔNG
         │
         ▼
  User hiện tại đã đăng nhập và userId === attachment.uploadedBy?
    ├── CÓ  ──> CHO PHÉP (Chính chủ tải file của mình)
    └── KHÔNG
         │
         ▼
  Request có kèm `guestToken` hợp lệ khớp với guestAccessToken của Custom/Contact?
    ├── CÓ  ──> CHO PHÉP (Khách vãng lai xem báo giá của chính họ)
    └── KHÔNG ──> 403 FORBIDDEN (Chặn tuyệt đối truy cập chéo)
```

Khi trả file về client:
- Header: `Content-Disposition: attachment; filename="Tên_Gốc_Của_Khách.stl"`
- Header bảo mật: `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-cache, no-store`.

### 3.3 Orphan Cleanup Service (Chống đầy ổ đĩa)
Nếu khách upload file lên nhưng sau đó đóng trình duyệt không gửi form:
- Các file này có trạng thái `AttachmentStatus.Pending` với `expiresAt = Date.now() + 24 * 3600 * 1000`.
- Cron-job định kỳ hàng đêm (hoặc script sweep) sẽ quét và xóa triệt để cả file vật lý trên đĩa lẫn record trong DB của các file `pending` đã quá 24h.

---

## 4. API CONTRACT SPECIFICATIONS

### 4.1 Shared Attachment API
1. **`POST /api/attachments/upload`**
   - **Mục đích:** Tải lên một hoặc nhiều tệp trước khi gửi form.
   - **Headers:** `Content-Type: multipart/form-data`
   - **Form data:** `files: File[]` (tối đa 5 files)
   - **Phản hồi thành công (201):**
     ```json
     {
       "success": true,
       "message": "Tải lên tệp thành công",
       "data": {
         "attachments": [
           {
             "_id": "6717a812...",
             "originalName": "gundam_barbatos_arm.stl",
             "extension": "stl",
             "category": "3d_model",
             "size": 18456120,
             "formattedSize": "17.6 MB"
           }
         ]
       }
     }
     ```
2. **`GET /api/attachments/:id/download` & `GET /api/attachments/:id/preview`**
   - **Quyền:** Admin hoặc Owner hoặc Signed Guest Token.
   - **Phản hồi:** File stream trực tiếp hoặc 302 Redirect đến Cloudinary Authenticated URL có chữ ký hết hạn sau 15 phút.

---

### 4.2 Contact API (Nâng cấp)
1. **`POST /api/contact`**
   - **Payload:**
     ```json
     {
       "fullname": "Nguyễn Văn A",
       "email": "vana@example.com",
       "phone": "0987654321",
       "message": "Tôi cần tư vấn in mô hình kèm file 3D...",
       "attachmentIds": ["6717a812..."]
     }
     ```
   - **Xử lý:** Lưu `attachments`, chuyển trạng thái các file từ `pending` sang `linked`.

---

### 4.3 Custom Order Workflow API
1. **`POST /api/custom-requests` (Khách gửi yêu cầu in)**
   - **Quyền:** Public / Authenticated.
   - **Payload:**
     ```json
     {
       "title": "Tượng Mecha Gundam RX-78-2 Custom 45cm",
       "description": "Cần in phóng to tỉ lệ 1:45, chi tiết sắc nét, chân đế chịu lực",
       "material": "resin_8k",
       "color": "Xám nguyên bản",
       "quantity": 1,
       "dimensions": "45x25x20 cm",
       "customer": {
         "name": "Trần Văn B",
         "email": "vanb@example.com",
         "phone": "0912345678",
         "address": "Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội"
       },
       "attachmentIds": ["6717a812...", "6717b934..."]
     }
     ```
   - **Phản hồi (201):** Trả về `requestCode` (VD: `CR-748921`) và `guestAccessToken` (nếu chưa đăng nhập).

2. **`GET /api/custom-requests/mine` (Khách xem lịch sử yêu cầu của mình)**
   - **Quyền:** Authenticated.

3. **`GET /api/custom-requests/:requestCode` (Khách hoặc Admin xem chi tiết yêu cầu & báo giá)**
   - **Quyền:** Owner (userId hoặc `?token=...`) hoặc Admin.

4. **`PUT /api/admin/custom-requests/:id/quote` (Admin thẩm định & Gửi báo giá)**
   - **Quyền:** Admin only.
   - **Payload:**
     ```json
     {
       "price": 1850000,
       "shippingFee": 40000,
       "estimatedDays": 4,
       "technicalNotes": "Khuyên dùng Resin 8K Ultra, độ dày thành 2.5mm để đảm bảo kết cấu vững chắc.",
       "validDays": 7
     }
     ```
   - **Tác vụ:** Chuyển trạng thái sang `quoted`, tự động gửi Email báo giá chi tiết cho khách hàng kèm link xem & duyệt báo giá.

5. **`POST /api/custom-requests/:id/accept` (Khách chốt giá & Sinh đơn hàng thanh toán)**
   - **Quyền:** Owner (userId hoặc `?token=...`).
   - **Payload:**
     ```json
     {
       "paymentMethod": "bank-transfer",
       "shippingAddress": "Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội",
       "note": "Giao hàng giờ hành chính"
     }
     ```
   - **Thuật toán tạo đơn bảo mật:**
     ```ts
     // 1. Khóa trạng thái nguyên tử (Chống tạo đơn đúp)
     const cr = await CustomRequest.findOneAndUpdate(
       { _id: id, status: CustomRequestStatus.Quoted },
       { status: CustomRequestStatus.Accepted },
       { new: false }
     );
     if (!cr) throw new AppError('Báo giá không khả dụng hoặc đã được xác nhận trước đó', 409);
     
     // 2. Tính toán tiền Authoritative từ Quote của DB (Client không gửi tiền)
     const subtotal = cr.quote.price * cr.quantity;
     const shipping = cr.quote.shippingFee;
     const total = subtotal + shipping;
     
     // 3. Tạo OrderItem & Order chính thức
     const order = await orderService.createFromCustomRequest(cr, {
       paymentMethod: req.body.paymentMethod,
       shippingAddress: req.body.shippingAddress,
       note: req.body.note
     });
     
     // 4. Trả về mã đơn hàng để chuyển sang luồng thanh toán VietQR / COD
     return { success: true, data: { orderCode: order.payment.orderCode, total: order.total } };
     ```

6. **`POST /api/custom-requests/:id/reject` (Khách hoặc Admin từ chối)**
   - **Payload:** `{ "reason": "Chi phí vượt quá ngân sách dự tính" }`

---

## 5. UI / UX SPECIFICATIONS (STOREFRONT & ADMIN)

### 5.1 Storefront: Trang Liên Hệ (`/lien-he`)
- Bổ sung Dropzone Upload file vào form liên hệ theo đúng thiết kế `.stitch/designs/contact.html:268-283`.
- Hiển thị danh sách file đã chọn: Icon loại file (3D/Ảnh/PDF), tên file, dung lượng, thanh tiến trình upload và nút xóa file.
- Gửi kèm danh sách `attachmentIds` khi submit form.

### 5.2 Storefront: Trang Đặt In Custom (`/dat-in-theo-yeu-cau`)
- Form chuyên dụng cho khách đặt mô hình theo yêu cầu:
  - Chọn vật liệu (Resin 8K, PLA+, PETG, TPU...).
  - Kích thước mong muốn, số lượng.
  - Dropzone upload file 3D / ảnh bản vẽ.
  - Thông tin giao nhận.
- Trang Chi tiết Báo giá (`/yeu-cau-in/:requestCode`):
  - Hiển thị timeline tiến trình: `Đã gửi` → `Xưởng đang thẩm định` → `Đã có báo giá` → `Đã xác nhận`.
  - Bảng chi tiết báo giá từ Admin: Đơn giá in, Phí ship, Ngày dự kiến xong, Ghi chú kỹ thuật.
  - 2 nút hành động lớn: **[Chấp nhận báo giá & Đặt hàng]** (Mở popup chọn COD/VietQR) hoặc **[Từ chối báo giá]**.

### 5.3 Admin Portal: Nâng cấp Support Inbox (`/admin/ho-tro`)
- Tích hợp khối **Tệp đính kèm từ khách hàng** đúng theo `.stitch/designs/admin-support.html:597-635`.
- Mỗi tệp hiển thị:
  - Icon phân loại: `view_in_ar` (STL/OBJ/3MF), `image` (JPG/PNG), `picture_as_pdf` (PDF), `folder_zip` (ZIP).
  - Tên file cắt gọn, dung lượng định dạng đẹp (VD: `18.4 MB • 3D Mesh`).
  - Nút **Tải xuống an toàn** (gọi route phân quyền) và nút **Xem trước** với file ảnh/PDF.

### 5.4 Admin Portal: Quản lý Yêu cầu In Custom (`/admin/custom-orders`)
- Bảng danh sách yêu cầu in custom với các tab trạng thái: `Chờ thẩm định`, `Đã báo giá`, `Khách đã chốt`, `Từ chối`.
- Màn hình thẩm định chi tiết:
  - Xem thông số khách gửi + danh sách file 3D / bản vẽ đính kèm (có nút tải file gốc về kiểm tra trên phần mềm slicer như Chitubox / Bambu Studio).
  - Khối nhập báo giá: Nhập giá in, phí ship, số ngày hoàn thành, ghi chú kỹ thuật xưởng.
  - Nút **[Gửi báo giá cho khách hàng]** (Tự động kích hoạt email thông báo).

---

## 6. STEP-BY-STEP IMPLEMENTATION PHASES

### Phase 1: Shared Attachment Engine & Backend Security (Tasks 1 – 4)
- **Task 1:** Tạo model `Attachment.ts` + cấu hình thư mục lưu trữ private disk an toàn `server/storage/private_attachments/`.
- **Task 2:** Xây dựng `attachmentService.ts` (upload, magic-bytes mime validation, sanitize filename, disk streaming, orphan cleanup sweep).
- **Task 3:** Xây dựng routes `POST /api/attachments/upload` và `GET /api/attachments/:id/{download,preview}` kèm middleware phân quyền (Admin / Customer Owner / Guest HMAC Token).
- **Task 4:** Viết Unit Tests bảo mật: test whitelist mime, test chặn file giả mạo đuôi `.exe`, test kiểm tra phân quyền truy cập chéo 403.

### Phase 2: Nâng cấp Contact Attachments (Tasks 5 – 7)
- **Task 5:** Cập nhật schema `ContactRequest.ts`, validator `validators/contact.ts` và `contactService.ts` để lưu và liên kết `attachmentIds`.
- **Task 6:** Cập nhật UI Trang Liên hệ (`client/src/pages/contact-page.tsx`): Thêm Dropzone upload file chuẩn Mecha 3D RUBY, validate client, hiển thị danh sách file đang chọn.
- **Task 7:** Cập nhật Admin Support Inbox (`client/src/pages/admin/support-page.tsx`): Hiển thị khối file đính kèm với nút preview ảnh/PDF và tải xuống an toàn file 3D.

### Phase 3: Custom Order Workflow & Order Integration (Tasks 8 – 11)
- **Task 8:** Tạo model `CustomRequest.ts`, validators và `customRequestService.ts` với đầy đủ state machine transitions.
- **Task 9:** Tích hợp logic sinh `Order` chính thức khi khách duyệt báo giá (Idempotent lock, authoritative quote pricing, reuse `orderService.ts`).
- **Task 10:** Xây dựng UI Trang gửi yêu cầu in Custom (`/dat-in-theo-yeu-cau`) và trang Chi tiết Báo giá cho khách hàng (`/yeu-cau-in/:requestCode`).
- **Task 11:** Xây dựng UI Quản trị yêu cầu in Custom trong Admin (`/admin/custom-orders`): Danh sách yêu cầu, form thẩm định kỹ thuật và gửi báo giá.

### Phase 4: Verification, Quality Gate & Documentation (Tasks 12 – 14)
- **Task 12:** Email Notifications: Mẫu email báo giá custom và thông báo xác nhận đơn hàng custom.
- **Task 13:** Playwright E2E Gate:
  - Test luồng Contact kèm 2 file (1 STL + 1 JPG) → Xuất hiện và tải được trong Admin Support.
  - Test luồng Custom Request: Gửi yêu cầu → Admin báo giá → Khách xác nhận → Đơn hàng sinh ra đúng giá tiền → Chuyển sang màn hình thanh toán VietQR.
  - Test chặn sửa giá client và chặn truy cập trái phép file private.
- **Task 14:** Cập nhật `.ai/CURRENT_STATE.md` và nghiệm thu hoàn thành.

---

## 7. VERIFICATION MATRIX & ACCEPTANCE CRITERIA

| # | Hạng mục kiểm thử | Tiêu chuẩn đạt (Acceptance Criteria) |
|---|------------------|-------------------------------------|
| **AC1** | File Type Validation | Chỉ nhận `.stl`, `.obj`, `.step`, `.3mf`, `.pdf`, `.png`, `.jpg`, `.webp`, `.zip`. Đổi tên file `.exe` hay script giả mạo bị từ chối 400 ngay lập tức. |
| **AC2** | Dung lượng & Tài nguyên | Quá 10MB (ảnh), 20MB (PDF) hoặc 50MB (3D/ZIP) bị chặn kèm thông báo tiếng Việt rõ ràng. Upload file lớn qua streaming không gây tràn RAM máy chủ. |
| **AC3** | Phân quyền File Riêng Tư | Khách hàng A không thể tải file của Khách hàng B (403 Forbidden). File không thể truy cập trực tiếp qua static URL. |
| **AC4** | Admin Support Attachments | Yêu cầu liên hệ có đính kèm hiển thị đầy đủ danh sách tệp trong Admin Support Inbox; tải được file 3D và xem trước được ảnh. |
| **AC5** | Tính Toàn Vẹn Giá Custom | Đơn hàng sinh ra có tổng tiền bằng đúng `price * qty + shipping` từ Quote trong Database; Client gửi payload giá giả mạo bị bỏ qua hoàn toàn. |
| **AC6** | Chống Tạo Đơn Trùng | Khách click đúp hoặc 2 request đồng thời vào nút xác nhận báo giá chỉ sinh ra DUY NHẤT 1 đơn hàng (Atomic single-winner lock). |
| **AC7** | Chống Thất Thoát File Mồ Côi | Tệp upload dở dang không gửi form bị dọn dẹp sạch sẽ sau 24h bởi cleanup sweeper. |
| **AC8** | Regression & Build Gate | Client build 100% clean; Server suite giữ vững 88/88 test pass; Playwright test luồng E2E 0 lỗi console/overflow. |
