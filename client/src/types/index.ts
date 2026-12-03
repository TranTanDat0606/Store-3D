export type UserRole = 'admin' | 'customer'

export interface User {
  _id: string
  fullname: string
  email: string
  phone?: string
  avatar?: string
  role: UserRole
  address?: string
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface Address {
  _id: string
  userId: string
  label: string
  recipientName: string
  phone: string
  province: string
  district?: string
  ward: string
  street: string
  /** Optional delivery note collected by the simplified address form. */
  detail?: string
  isDefault: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateAddressPayload {
  label?: string
  recipientName: string
  phone: string
  province?: string
  district?: string
  ward?: string
  street: string
  detail?: string
  isDefault?: boolean
}

export type ProductMaterial = 'PLA' | 'PETG' | 'ABS' | 'Resin'
export type PrinterType = 'FDM' | 'Resin Printer'
export type ProductStatus = 'active' | 'inactive' | 'out-of-stock'

export interface Category {
  _id: string
  name: string
  slug: string
  image: string
  description?: string
  productCount?: number
  createdAt: string
  updatedAt: string
}

export interface Product {
  _id: string
  name: string
  slug: string
  description: string
  images: string[]
  category: string | { _id: string; name: string; slug: string; image?: string }
  material: ProductMaterial
  printerType: PrinterType
  size: string
  stock: number
  originalPrice: number
  salePrice: number
  rating: number
  reviewCount: number
  status: ProductStatus
  featured: boolean
  createdAt: string
  updatedAt: string
}

export type OrderStatus = 'pending' | 'confirmed' | 'shipping' | 'completed' | 'cancelled'
export type PaymentMethod = 'cash' | 'bank-transfer'
export type PaymentStatus = 'unpaid' | 'pending_payment' | 'paid'

export interface OrderItem {
  _id: string
  order: string
  product: string | Product
  name: string
  image: string
  price: number
  quantity: number
  createdAt: string
  updatedAt: string
}

export interface Order {
  _id: string
  user: string
  items: OrderItem[]
  customer: {
    name: string
    phone: string
    email: string
    address: string
  }
  note?: string
  subtotal: number
  discount: number
  shipping: number
  total: number
  coupon?: {
    code: string
    discount: number
  }
  payment: {
    method: PaymentMethod
    status: PaymentStatus
    orderCode?: string
    qrExpiresAt?: string
  }
  paidAt?: string
  status: OrderStatus
  createdAt: string
  updatedAt: string
}

export interface Wishlist {
  _id: string
  user: string
  products: Product[]
  createdAt: string
  updatedAt: string
}

export interface Review {
  _id: string
  user: string | { _id: string; fullname: string; avatar?: string }
  product: string | { _id: string; name: string; slug: string }
  rating: number
  comment: string
  images: string[]
  createdAt: string
  updatedAt: string
}

export type CouponType = 'percent' | 'fixed'

export interface Coupon {
  _id: string
  code: string
  discount: number
  type: CouponType
  expiredDate: string
  quantity: number
  usedCount: number
  minOrder: number
  createdAt: string
  updatedAt: string
}

/**
 * Cross-plan contract §2 (backend-trust-track): preview basis —
 * 'server-priced' = discount computed from DB prices (authoritative preview),
 * 'client-claimed' = computed from a client-claimed subtotal (estimate only).
 */
export type CouponPreviewBasis = 'server-priced' | 'client-claimed'

/** Cross-plan contract §1/§2: one cart line for server-priced previews. */
export interface CouponPreviewItem {
  product: string
  quantity: number
}

/** POST /coupons/apply response (server `couponController.apply` data shape). */
export interface CouponPreview {
  coupon: Coupon
  discount: number
  discountVnd: number
  subtotalVnd: number
  basis: CouponPreviewBasis
  capped: boolean
}

export interface CouponWithAvailability extends Coupon {
  isApplicable: boolean
  reason?: string
  basis?: CouponPreviewBasis
}

export interface EligibleCoupon {
  _id: string
  code: string
  discount: number
  type: CouponType
  expiredDate: string
  quantity: number
  usedCount: number
  minOrder: number
  source: 'admin' | 'game'
  estimatedDiscountAmount: number
  isApplicable: boolean
  reason?: string
  basis?: CouponPreviewBasis
}

export interface News {
  _id: string
  title: string
  slug: string
  excerpt: string
  content: string
  thumbnail: string
  category: string
  author: string
  status: 'draft' | 'published'
  publishedAt?: string
  createdAt: string
  updatedAt: string
}

export type ContactStatus = 'new' | 'in_progress' | 'resolved' | 'rejected'

export type ContactCategory =
  | 'order_support'
  | 'product'
  | 'payment'
  | 'account'
  | 'voucher'
  | 'mini_game'
  | 'feedback'
  | 'complaint'
  | 'other'

export type AttachmentCategory = 'image' | 'document' | '3d_model' | 'archive'
export type AttachmentEntity = 'contact_request' | 'custom_request'
export type AttachmentStatus = 'pending' | 'linked' | 'deleted'

export interface Attachment {
  _id: string
  originalName: string
  storageFilename?: string
  storageType?: 'local_private' | 'cloudinary_authenticated'
  mimeType?: string
  extension: string
  category: AttachmentCategory
  size: number
  formattedSize?: string
  uploadedBy?: string
  entityType?: AttachmentEntity
  entityId?: string
  status?: AttachmentStatus
  guestAccessToken?: string
  createdAt: string
  updatedAt?: string
}

export interface ContactRequest {
  _id: string
  userId?: string
  fullname: string
  email: string
  phone?: string
  category: ContactCategory
  orderCode?: string
  subject: string
  message: string
  status: ContactStatus
  adminNote?: string
  resolutionContent?: string
  resolvedAt?: string
  sentAt?: string
  emailStatus?: 'not_sent' | 'sent' | 'failed' | 'not_configured'
  emailError?: string
  attachments?: Attachment[]
  guestAccessToken?: string
  createdAt: string
  updatedAt: string
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
  pagination?: PaginationMeta
  meta?: Record<string, unknown>
  errors?: unknown[]
}

export interface ReviewEligibility {
  product: string
  purchased: boolean
  hasReviewed: boolean
  canReview: boolean
  review: Review | null
}

export interface StatsOverview {
  totalRevenue: number
  todayRevenue: number
  monthRevenue: number
  totalOrders: number
  totalProducts: number
  totalCustomers: number
  pendingOrders: number
  completedOrders: number
}

export interface RevenuePoint {
  date: string
  revenue: number
}

export type RevenuePeriod = 'day' | 'week' | 'month' | 'year'

export interface RevenuePeriodResult {
  period: RevenuePeriod
  from: string
  to: string
  revenue: number
  orders: number
}

export interface BestSellingProduct {
  _id: string
  name: string
  slug: string
  image: string
  totalSold: number
  revenue: number
}

export interface OrdersByStatus {
  status: OrderStatus
  count: number
}

export interface UserCoupon {
  _id: string
  user: string
  code: string
  /** Percent (1-100) or fixed VND amount, per `type`. */
  discount: number
  type: 'percent' | 'fixed'
  minOrder?: number
  maxDiscount?: number | null
  orderId?: string | null
  game?: string | null
  rewardTier?: string | null
  label?: string
  source: 'game'
  expiresAt: string
  usedAt?: string
  createdAt: string
  updatedAt: string
}
