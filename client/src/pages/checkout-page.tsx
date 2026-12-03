import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  CheckCircle2,
  ChevronDown,
  CircleCheck,
  Headset,
  History,
  Info,
  Lock,
  MapPin,
  Minus,
  Pencil,
  Plus,
  PlusCircle,
  QrCode,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react'
import { orderApi, couponApi, addressApi, authApi, type CreateOrderPayload } from '@/services'
import { useCart } from '@/contexts/CartContext'
import { useAuth } from '@/contexts/AuthContext'
import { getErrorMessage } from '@/services/apiClient'
import { getApiErrorInfo } from '@/lib/apiError'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { EmptyState } from '@/components/common/empty-state'
import { LoginPromptDialog } from '@/components/auth/login-prompt-dialog'
import { CouponInput } from '@/components/checkout/coupon-input'
import { cn, formatCurrency, resolveImageUrl } from '@/lib'
import type { Address, Coupon, CouponPreviewBasis, CouponPreviewItem, EligibleCoupon, PaymentMethod } from '@/types'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { toast } from 'sonner'

const SHIPPING_FEE = 0
const FREE_SHIPPING_THRESHOLD = 0
const PAYMENT_MIN_THRESHOLD = 1000
const USER_ADDRESS_SENTINEL = '__user_address__'

const checkoutSchema = z.object({
  name: z.string().min(2, 'Vui lòng nhập họ tên'),
  phone: z.string().min(1, 'Vui lòng nhập số điện thoại').regex(/^(\+84|0)\d{9,10}$/, 'Số điện thoại không hợp lệ'),
  email: z.string().email('Email không hợp lệ'),
  address: z.string().min(5, 'Vui lòng nhập địa chỉ nhận hàng'),
  note: z.string().optional(),
})

type CheckoutValues = z.infer<typeof checkoutSchema>

function formatAddress(addr: Address): string {
  return [addr.street, addr.ward, addr.district, addr.province].filter(Boolean).join(', ')
}

/**
 * Base address plus the optional delivery note. The order stores one address
 * string, so the note must travel with it to reach the shipper.
 */
function formatAddressFull(addr: Address): string {
  return [formatAddress(addr), addr.detail?.trim()].filter(Boolean).join(' — ')
}

/**
 * Single source of truth for the simplified address field. Trims first so a
 * whitespace-only value is "empty", not "5 characters".
 */
function validateAddressLine(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return 'Vui lòng nhập địa chỉ nhận hàng'
  if (trimmed.length < 5) return 'Địa chỉ nhận hàng phải có ít nhất 5 ký tự'
  return null
}

export default function CheckoutPage() {
  useDocumentTitle('Thanh toán')
  const { items, subtotal, clearCart, updateQuantity, removeItem, openCart } = useCart()
  const { user, updateUser, isAuthenticated, isLoading } = useAuth()
  const navigate = useNavigate()
  const addressDropdownRef = useRef<HTMLDivElement>(null)

  // Plan 4 T4: VietQR preselected per `checkout`/`checkout-states` screens ("Khuyên dùng",
  // radio checked) — starts disabled→cash below the 1.000₫ gate via the existing effect.
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() =>
    subtotal >= PAYMENT_MIN_THRESHOLD ? 'bank-transfer' : 'cash'
  )
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null)
  const [discount, setDiscount] = useState(0)
  // Cross-plan contract §2/§3: server-priced preview truth — subtotal + basis
  // come from the `POST /coupons/apply` response, never recomputed client-side.
  const [previewSubtotal, setPreviewSubtotal] = useState<number | null>(null)
  const [previewBasis, setPreviewBasis] = useState<CouponPreviewBasis | null>(null)
  const [applying, setApplying] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [availableCoupons, setAvailableCoupons] = useState<EligibleCoupon[]>([])
  const [loadingCoupons, setLoadingCoupons] = useState(false)
  const [addresses, setAddresses] = useState<Address[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null)
  const [loadingAddresses, setLoadingAddresses] = useState(true)
  const [addressDropdownOpen, setAddressDropdownOpen] = useState(false)
  const [addressEditOpen, setAddressEditOpen] = useState(false)
  const [addressEditTarget, setAddressEditTarget] = useState<{ type: 'user' | 'address'; id?: string } | null>(null)
  const [addressEditValue, setAddressEditValue] = useState('')
  const [addressEditDetail, setAddressEditDetail] = useState('')
  const [addressEditIsDefault, setAddressEditIsDefault] = useState(false)
  const [addressEditError, setAddressEditError] = useState('')
  const [addressFieldError, setAddressFieldError] = useState('')
  const [addressEditSubmitting, setAddressEditSubmitting] = useState(false)

  const form = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      name: user?.fullname ?? '',
      phone: user?.phone ?? '',
      email: user?.email ?? '',
      address: '',
      note: '',
    },
  })

  const loadAddresses = useCallback(async () => {
    setLoadingAddresses(true)
    try {
      const res = await addressApi.list()

      const hasUserAddress = Boolean(user?.address?.trim())
      let allAddresses: Address[] = res

      if (hasUserAddress) {
        const userAddressEntry: Address = {
          _id: USER_ADDRESS_SENTINEL,
          userId: user!._id,
          label: '',
          recipientName: user!.fullname,
          phone: user!.phone ?? '',
          street: user!.address!.trim(),
          ward: '',
          district: '',
          province: '',
          isDefault: res.length === 0,
          createdAt: user!.createdAt,
          updatedAt: user!.updatedAt,
        }
        allAddresses = [userAddressEntry, ...res]
      }

      setAddresses(allAddresses)

      const defaultAddr = allAddresses.find((a) => a.isDefault) ?? allAddresses[0] ?? null
      if (defaultAddr) {
        setSelectedAddressId(defaultAddr._id)
        form.setValue('name', defaultAddr.recipientName, { shouldValidate: true })
        form.setValue('phone', defaultAddr.phone, { shouldValidate: true })
        form.setValue('address', formatAddressFull(defaultAddr), { shouldValidate: true })
      } else {
        setSelectedAddressId(null)
        form.setValue('name', user?.fullname ?? '', { shouldValidate: true })
        form.setValue('phone', user?.phone ?? '', { shouldValidate: true })
        form.setValue('address', '', { shouldValidate: true })
      }
    } catch {
      setAddresses([])
      setSelectedAddressId(null)
    } finally {
      setLoadingAddresses(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Plan 4 T4: page now renders for guests (login-prompt overlay) — skip authed fetches while logged out.
  useEffect(() => {
    if (isAuthenticated) loadAddresses()
  }, [loadAddresses, isAuthenticated])

  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : SHIPPING_FEE
  // Cross-plan contract §3: displayed totals are server-derived — the server-priced
  // subtotal from the preview response when a coupon preview has run, the cart
  // subtotal otherwise; `discount` is only ever set from preview response fields.
  // The grand row is a pre-submit ESTIMATE (binding total = order.total, §6).
  const displaySubtotal = previewSubtotal ?? subtotal
  const total = Math.max(0, displaySubtotal - discount) + shipping
  const isBankTransferEnabled = total >= PAYMENT_MIN_THRESHOLD

  useEffect(() => {
    if (!isBankTransferEnabled && paymentMethod === 'bank-transfer') {
      setPaymentMethod('cash')
    }
  }, [isBankTransferEnabled, paymentMethod])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (addressDropdownRef.current && !addressDropdownRef.current.contains(e.target as Node)) {
        setAddressDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const selectAddress = (addr: Address) => {
    setSelectedAddressId(addr._id)
    form.setValue('name', addr.recipientName)
    form.setValue('phone', addr.phone)
    form.setValue('address', formatAddressFull(addr))
    setAddressDropdownOpen(false)
  }

  // Cross-plan contract §1: cart lines in the server preview shape
  // `items: [{product, quantity}]` — server prices them from DB records.
  const previewItems = useMemo<CouponPreviewItem[]>(
    () => items.map((i) => ({ product: i.productId, quantity: i.quantity })),
    [items]
  )
  const previewItemsKey = useMemo(() => JSON.stringify(previewItems), [previewItems])
  // Last previewed `code:items` key — keeps the cart-change refresh effect from
  // re-fetching immediately after a manual apply.
  const lastPreviewKeyRef = useRef<string | null>(null)

  const applyCoupon = async (code: string) => {
    if (!code.trim()) return
    setApplying(true)
    setError('')
    try {
      // §1/§3: server-priced preview — `items` in the POST body (top-level
      // `basis` + `subtotalVnd` + `discountVnd` in the response).
      const result = await couponApi.apply(code.trim(), { subtotal, items: previewItems })
      lastPreviewKeyRef.current = `${result.coupon.code}:${previewItemsKey}`
      setAppliedCoupon(result.coupon)
      setDiscount(result.discountVnd)
      setPreviewSubtotal(result.subtotalVnd)
      setPreviewBasis(result.basis)
      toast.success('Áp dụng mã giảm giá thành công')
    } catch (err) {
      // §4: 409 is owned by the global apiClient toast — no page-level double surface.
      const info = getApiErrorInfo(err)
      if (info.kind !== 'conflict') setError(info.message)
    } finally {
      setApplying(false)
    }
  }

  const removeCoupon = () => {
    lastPreviewKeyRef.current = null
    setAppliedCoupon(null)
    setDiscount(0)
    setPreviewSubtotal(null)
    setPreviewBasis(null)
  }

  // Cross-plan contract §1/§3: every cart price change (qty ±, item add/remove)
  // re-runs the server-priced preview for the applied coupon. Server preview
  // takes no address/shipping input — address changes do NOT refresh (not invented).
  useEffect(() => {
    if (!appliedCoupon) return
    const key = `${appliedCoupon.code}:${previewItemsKey}`
    if (lastPreviewKeyRef.current === key) return
    lastPreviewKeyRef.current = key
    let cancelled = false
    ;(async () => {
      try {
        const result = await couponApi.apply(appliedCoupon.code, { subtotal, items: previewItems })
        if (cancelled) return
        setDiscount(result.discountVnd)
        setPreviewSubtotal(result.subtotalVnd)
        setPreviewBasis(result.basis)
      } catch {
        // Keep the last server values on transient failure; 409 surfaces via the
        // global toast only (§4).
      }
    })()
    return () => {
      cancelled = true
    }
  }, [appliedCoupon, previewItems, previewItemsKey, subtotal])

  const handleAddressSubmit = async () => {
    setAddressEditError('')
    const trimmed = addressEditValue.trim()
    const fieldError = validateAddressLine(addressEditValue)
    if (fieldError) {
      setAddressFieldError(fieldError)
      return
    }
    setAddressFieldError('')

    const detail = addressEditDetail.trim()
    const isAddressRecordMode = addressEditTarget?.type === 'address'
    // The simplified form has no name/phone inputs: reuse what the checkout
    // form already holds (required before ordering), then the profile.
    const recipientName = (form.getValues('name') || user?.fullname || '').trim()
    const phone = (form.getValues('phone') || user?.phone || '').trim()

    if (isAddressRecordMode && !recipientName) {
      setAddressEditError('Vui lòng nhập họ tên người nhận ở trang thanh toán trước khi lưu địa chỉ.')
      return
    }
    if (isAddressRecordMode && !phone) {
      setAddressEditError('Vui lòng nhập số điện thoại nhận hàng ở trang thanh toán trước khi lưu địa chỉ.')
      return
    }

    setAddressEditSubmitting(true)
    try {
      if (addressEditTarget?.type === 'user') {
        const updated = await authApi.updateProfile({ address: trimmed })
        updateUser(updated)
        toast.success('Cập nhật địa chỉ thành công')
      } else if (addressEditTarget?.type === 'address' && addressEditTarget.id) {
        const current = addresses.find((a) => a._id === addressEditTarget.id)
        // Untouched legacy row: keep province/district/ward exactly as stored
        // and only write the note/default flag. Rewriting the line flattens it.
        const legacyUnchanged = current ? trimmed === formatAddress(current) : false
        await addressApi.update(
          addressEditTarget.id,
          legacyUnchanged
            ? { detail, isDefault: addressEditIsDefault }
            : {
                recipientName,
                phone,
                province: '',
                district: '',
                ward: '',
                street: trimmed,
                detail,
                isDefault: addressEditIsDefault,
              }
        )
        toast.success('Cập nhật địa chỉ thành công')
      } else {
        const newAddr = await addressApi.create({
          recipientName,
          phone,
          province: '',
          district: '',
          ward: '',
          street: trimmed,
          detail,
          isDefault: addressEditIsDefault,
        })
        toast.success('Thêm địa chỉ thành công')
        setSelectedAddressId(newAddr._id)
        form.setValue('name', newAddr.recipientName)
        form.setValue('phone', newAddr.phone)
        form.setValue('address', formatAddressFull(newAddr))
      }
      setAddressEditOpen(false)
      await loadAddresses()
    } catch (err) {
      setAddressEditError(getErrorMessage(err))
    } finally {
      setAddressEditSubmitting(false)
    }
  }

  const fetchAvailableCoupons = useCallback(async () => {
    if (subtotal > 0 && !appliedCoupon) {
      setLoadingCoupons(true)
      try {
        // §1: GET preview sends `items` as URL-encoded JSON (server parsePreviewItems).
        const coupons = await couponApi.eligible(subtotal, { items: previewItems })
        setAvailableCoupons(coupons)
      } catch {
        setAvailableCoupons([])
      } finally {
        setLoadingCoupons(false)
      }
    }
  }, [subtotal, appliedCoupon, previewItems])

  // Plan 4 T4: page now renders for guests (login-prompt overlay) — skip authed fetches while logged out.
  useEffect(() => {
    if (isAuthenticated) fetchAvailableCoupons()
  }, [fetchAvailableCoupons, isAuthenticated])

  const onSubmit = async (values: CheckoutValues) => {
    if (items.length === 0) return
    setSubmitting(true)
    setError('')
    const payload: CreateOrderPayload = {
      customer: {
        name: values.name,
        phone: values.phone,
        email: values.email,
        address: values.address,
        ...(selectedAddressId && selectedAddressId !== USER_ADDRESS_SENTINEL ? { addressId: selectedAddressId } : {}),
      },
      items: items.map((i) => ({ product: i.productId, quantity: i.quantity })),
      note: values.note || undefined,
      paymentMethod,
      ...(appliedCoupon ? { couponCode: appliedCoupon.code } : {}),
    }
    try {
      const order = await orderApi.create(payload)
      clearCart()
      if (order.payment.method === 'bank-transfer') {
        navigate(`/thanh-toan-qr/${order._id}`)
      } else {
        navigate(`/thanh-toan-thanh-cong/${order._id}`)
      }
    } catch (err) {
      // §4: 409 surfaces via the global apiClient toast only (no page-level double).
      const info = getApiErrorInfo(err)
      if (info.kind !== 'conflict') setError(info.message)
    } finally {
      setSubmitting(false)
    }
  }

  const isCreateAddressMode = addressEditTarget?.type === 'address' && !addressEditTarget.id

  // Plan 4 T4 / decision #1: auth refresh in flight → keep the shared loader (no overlay flash).
  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <div className="bg-primary/10 text-primary flex size-12 animate-pulse items-center justify-center rounded-xl">
          <span className="text-lg font-bold">3D</span>
        </div>
        <Skeleton className="h-4 w-48" />
      </div>
    )
  }

  // Plan 4 T4 / decision #1: unauthenticated at /thanh-toan → overlays-spec login prompt
  // (verbatim copy) → login carries state.from (pathname+search) so T1's guard returns here.
  if (!isAuthenticated) {
    return (
      <LoginPromptDialog
        open
        onOpenChange={(open) => {
          if (!open) navigate('/san-pham')
        }}
      />
    )
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <EmptyState
          title="Giỏ hàng trống"
          description="Thêm sản phẩm vào giỏ hàng trước khi thanh toán."
          icon={<ShoppingBag className="size-7" />}
          action={
            <Button asChild>
              <Link to="/san-pham">Xem sản phẩm</Link>
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      {/* Breadcrumb + title (Figma checkout frame) */}
      <nav
        aria-label="Đường dẫn trang"
        className="flex flex-wrap items-center gap-2 text-[13px] leading-5"
      >
        <Link to="/" className="text-[#6B7280] transition-colors hover:text-primary">
          Trang chủ
        </Link>
        <span className="text-[#D1D5DB]">/</span>
        <span className="text-[#111827]">Thanh toán</span>
      </nav>
      <h1 className="mt-3 text-[28px] leading-9 font-bold text-[#111827] sm:text-[34px] sm:leading-[42px]">
        Thanh toán
      </h1>
      <p className="mt-2 text-[14px] leading-6 text-[#6B7280]">
        Hoàn tất đơn để bắt đầu hành trình lắp ghép mới.
      </p>

      {/* ==================== STEPPER ==================== */}
      <div className="mt-6 flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-4 sm:gap-4 sm:px-6">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="bg-primary flex size-5 shrink-0 items-center justify-center rounded-full text-white sm:size-7">
            <CheckCircle2 className="size-3 sm:size-4" aria-hidden />
          </span>
          <span className="text-[12px] leading-5 font-semibold whitespace-nowrap text-[#111827] sm:text-[13px]">
            Giỏ hàng
          </span>
        </div>
        <span className="bg-primary/30 h-px min-w-2 flex-1" />
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="bg-primary flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white sm:size-7 sm:text-[12px]">
            2
          </span>
          <span className="text-primary text-[12px] leading-5 font-semibold whitespace-nowrap sm:text-[13px]">
            Thanh toán
          </span>
        </div>
        <span className="h-px min-w-2 flex-1 bg-[#E5E7EB]" />
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#F3F4F6] text-[10px] font-bold text-[#9CA3AF] sm:size-7 sm:text-[12px]">
            3
          </span>
          <span className="text-[12px] leading-5 font-medium whitespace-nowrap text-[#6B7280] sm:text-[13px]">
            Hoàn tất
          </span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        {/* ==================== LEFT: FORM SECTIONS ==================== */}
        <div className="flex min-w-0 flex-col gap-5">
          <Form {...form}>
            <form
              id="checkout-form"
              onSubmit={form.handleSubmit(onSubmit)}
              className="flex flex-col gap-5"
            >
              {/* 1. Contact */}
              <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
                <h2 className="text-[16px] leading-6 font-bold text-[#111827]">
                  1. Thông tin liên hệ
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[13px] font-medium text-[#4B5563]">
                          Email <span className="text-primary">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="ban@example.com"
                            className="h-10 rounded-lg border-[#E5E7EB]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[13px] font-medium text-[#4B5563]">
                          Số điện thoại <span className="text-primary">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="tel"
                            placeholder="0901 234 567"
                            className="h-10 rounded-lg border-[#E5E7EB]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <p className="mt-2 text-[12px] leading-5 text-[#6B7280]">
                  Thông tin đơn hàng sẽ được gửi đến email này.
                </p>
              </section>

              {/* 2. Shipping address */}
              <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[16px] leading-6 font-bold text-[#111827]">
                    2. Địa chỉ giao hàng
                  </h2>
                  <button
                    type="button"
                    onClick={() => setAddressDropdownOpen((prev) => !prev)}
                    className="text-primary flex items-center gap-1 text-[12px] font-semibold transition-colors hover:underline"
                  >
                    <History className="size-3.5" />
                    Lịch sử địa chỉ
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  {/* Saved address picker (existing selector, restyled) */}
                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[13px] font-medium text-[#4B5563]">
                          Địa chỉ <span className="text-primary">*</span>
                        </FormLabel>
                        <div ref={addressDropdownRef} className="relative">
                          <FormControl>
                            <div className="relative">
                              <Input
                                {...field}
                                readOnly
                                placeholder={
                                  loadingAddresses
                                    ? 'Đang tải địa chỉ...'
                                    : 'Chọn hoặc thêm địa chỉ nhận hàng'
                                }
                                className="h-10 cursor-pointer rounded-lg border-[#E5E7EB] pr-10"
                                autoComplete="off"
                                disabled={loadingAddresses}
                                onClick={() =>
                                  !loadingAddresses && setAddressDropdownOpen((prev) => !prev)
                                }
                              />
                              <button
                                type="button"
                                tabIndex={-1}
                                disabled={loadingAddresses}
                                onClick={() =>
                                  !loadingAddresses && setAddressDropdownOpen((prev) => !prev)
                                }
                                className="text-muted-foreground hover:text-foreground absolute top-0 right-0 flex h-full items-center px-3 transition-colors disabled:opacity-40"
                              >
                                {loadingAddresses ? (
                                  <span className="border-primary/30 border-t-primary size-4 animate-spin rounded-full border-2" />
                                ) : (
                                  <ChevronDown
                                    className={cn(
                                      'size-4 transition-transform',
                                      addressDropdownOpen && 'rotate-180'
                                    )}
                                  />
                                )}
                              </button>
                            </div>
                          </FormControl>
                          <FormMessage />

                          {addressDropdownOpen && !loadingAddresses && (
                            <div className="border-popover bg-popover animate-in fade-in-0 zoom-in-95 absolute right-0 left-0 z-50 mt-1 overflow-hidden rounded-xl border shadow-lg">
                              {addresses.length > 0 ? (
                                <div className="max-h-64 overflow-y-auto">
                                  {addresses.map((addr) => {
                                    const isUserAddress = addr._id === USER_ADDRESS_SENTINEL
                                    return (
                                      <div key={addr._id}>
                                        <button
                                          type="button"
                                          onClick={() => selectAddress(addr)}
                                          className={cn(
                                            'hover:bg-primary/5 flex w-full items-start gap-3 border-b px-3 py-3 text-left transition-colors last:border-b-0',
                                            selectedAddressId === addr._id &&
                                              'bg-primary/5 border-primary/40'
                                          )}
                                        >
                                          <MapPin
                                            className={cn(
                                              'mt-0.5 size-4 shrink-0',
                                              selectedAddressId === addr._id
                                                ? 'text-primary'
                                                : 'text-muted-foreground'
                                            )}
                                          />
                                          <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                              {isUserAddress && (
                                                <span className="text-muted-foreground text-xs font-medium">
                                                  Địa chỉ từ hồ sơ
                                                </span>
                                              )}
                                              {!isUserAddress && addr.label && (
                                                <span className="bg-muted text-muted-foreground rounded-full border px-2 py-0.5 text-[10px] font-medium">
                                                  {addr.label}
                                                </span>
                                              )}
                                              <span className="text-foreground text-xs font-semibold">
                                                {addr.recipientName}
                                              </span>
                                              {addr.phone && (
                                                <span className="text-muted-foreground text-xs">
                                                  • {addr.phone}
                                                </span>
                                              )}
                                              {addr.isDefault && (
                                                <span className="text-primary flex items-center gap-0.5 text-[11px] font-medium">
                                                  <Star className="fill-primary size-2.5" />
                                                  Mặc định
                                                </span>
                                              )}
                                            </div>
                                            <p className="text-muted-foreground mt-0.5 truncate text-xs">
                                              {formatAddress(addr)}
                                            </p>
                                            {addr.detail && (
                                              <p className="text-muted-foreground/80 mt-0.5 truncate text-[11px]">
                                                {addr.detail}
                                              </p>
                                            )}
                                          </div>
                                          {selectedAddressId === addr._id && (
                                            <CircleCheck className="text-primary mt-0.5 size-4 shrink-0" />
                                          )}
                                        </button>
                                        {selectedAddressId === addr._id && (
                                          <div className="flex justify-end border-b px-3 py-1.5">
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation()
                                                setAddressDropdownOpen(false)
                                                setAddressEditTarget(
                                                  isUserAddress
                                                    ? { type: 'user' }
                                                    : { type: 'address', id: addr._id }
                                                )
                                                // Show the stored address exactly as the
                                                // dropdown renders it, so a legacy
                                                // structured row is not silently flattened
                                                // just by opening the dialog.
                                                setAddressEditValue(
                                                  isUserAddress
                                                    ? (user?.address ?? '')
                                                    : formatAddress(addr)
                                                )
                                                setAddressEditDetail(
                                                  isUserAddress ? '' : (addr.detail ?? '')
                                                )
                                                setAddressEditIsDefault(
                                                  isUserAddress ? false : addr.isDefault
                                                )
                                                setAddressEditError('')
                                                setAddressFieldError('')
                                                setAddressEditOpen(true)
                                              }}
                                              className="text-muted-foreground hover:text-primary flex items-center gap-1 text-xs font-medium transition-colors"
                                            >
                                              <Pencil className="size-3" />
                                              Chỉnh sửa
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    )
                                  })}
                                </div>
                              ) : (
                                <div className="text-muted-foreground px-3 py-4 text-center text-sm">
                                  Chưa có địa chỉ nào
                                </div>
                              )}

                              <div className="border-t">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAddressDropdownOpen(false)
                                    setAddressEditTarget({ type: 'address' })
                                    setAddressEditValue('')
                                    setAddressEditDetail('')
                                    setAddressEditIsDefault(false)
                                    setAddressEditError('')
                                    setAddressFieldError('')
                                    setAddressEditOpen(true)
                                  }}
                                  className="text-primary hover:bg-primary/5 flex w-full items-center gap-2 px-3 py-3 text-sm font-medium transition-colors"
                                >
                                  <PlusCircle className="size-4" />
                                  Thêm địa chỉ giao hàng mới
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[13px] font-medium text-[#4B5563]">
                          Họ và tên <span className="text-primary">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Nguyễn Văn A"
                            className="h-10 rounded-lg border-[#E5E7EB]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="note"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-[13px] font-medium text-[#4B5563]">
                          Ghi chú giao hàng (không bắt buộc)
                        </FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Giao giờ hành chính, đóng gói cẩn thận..."
                            rows={2}
                            className="rounded-lg border-[#E5E7EB]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </section>
            </form>
          </Form>

          {/* Address Edit Dialog (unified) */}
          <Dialog open={addressEditOpen} onOpenChange={setAddressEditOpen}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>
                  {isCreateAddressMode ? 'Thêm địa chỉ nhận hàng mới' : 'Sửa địa chỉ'}
                </DialogTitle>
                <DialogDescription className={isCreateAddressMode ? 'sr-only' : undefined}>
                  {isCreateAddressMode ? 'Thêm địa chỉ nhận hàng mới' : 'Cập nhật thông tin địa chỉ'}
                </DialogDescription>
              </DialogHeader>
              {addressEditError && (
                <Alert variant="destructive">
                  <AlertDescription>{addressEditError}</AlertDescription>
                </Alert>
              )}
              <div className="space-y-4">
                <div className="space-y-2">
                  <label
                    htmlFor="address-line"
                    className="text-muted-foreground text-sm font-medium"
                  >
                    Địa chỉ nhận hàng <span className="text-destructive">*</span>
                  </label>
                  <Textarea
                    id="address-line"
                    placeholder="Ví dụ: 123 Nguyễn Văn A, Bình Dương, TP.HCM"
                    value={addressEditValue}
                    onChange={(e) => {
                      const next = e.target.value
                      setAddressEditValue(next)
                      // Clear a stale error as soon as the value becomes valid.
                      if (addressFieldError && !validateAddressLine(next)) {
                        setAddressFieldError('')
                      }
                    }}
                    onBlur={() => {
                      if (addressEditValue.trim()) {
                        setAddressFieldError(validateAddressLine(addressEditValue) ?? '')
                      }
                    }}
                    rows={2}
                    aria-invalid={Boolean(addressFieldError)}
                    aria-describedby={addressFieldError ? 'address-line-error' : undefined}
                    className={cn(addressFieldError && 'border-destructive focus-visible:ring-destructive')}
                  />
                  {addressFieldError && (
                    <p id="address-line-error" role="alert" className="text-destructive text-xs">
                      {addressFieldError}
                    </p>
                  )}
                </div>
                {addressEditTarget?.type !== 'user' && (
                  <>
                    <div className="space-y-2">
                      <label
                        htmlFor="address-detail"
                        className="text-muted-foreground text-sm font-medium"
                      >
                        Mô tả chi tiết địa chỉ{' '}
                        <span className="text-muted-foreground/70 font-normal">(không bắt buộc)</span>
                      </label>
                      <Textarea
                        id="address-detail"
                        placeholder="Ví dụ: Nhà số 5, tầng 2, hẻm bên cạnh cửa hàng..."
                        value={addressEditDetail}
                        onChange={(e) => setAddressEditDetail(e.target.value)}
                        rows={2}
                      />
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={addressEditIsDefault}
                        onChange={(e) => setAddressEditIsDefault(e.target.checked)}
                        className="border-border rounded"
                      />
                      Đặt làm địa chỉ nhận hàng mặc định
                    </label>
                  </>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setAddressEditOpen(false)}>
                  Hủy
                </Button>
                <Button onClick={handleAddressSubmit} disabled={addressEditSubmitting}>
                  {addressEditSubmitting
                    ? 'Đang lưu...'
                    : isCreateAddressMode
                      ? 'Lưu địa chỉ'
                      : 'Cập nhật'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* In-page error banner (above payment options) */}
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* 3. Shipping method — single real option */}
          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
            <h2 className="text-[16px] leading-6 font-bold text-[#111827]">
              3. Phương thức giao hàng
            </h2>
            <div className="border-primary/60 bg-primary/5 mt-4 flex items-center gap-3 rounded-lg border-2 p-4">
              <input
                type="radio"
                name="shipping_method"
                checked
                readOnly
                aria-label="Giao hàng tiêu chuẩn"
                className="accent-primary size-4 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] leading-5 font-semibold text-[#111827]">
                  Giao hàng tiêu chuẩn
                </p>
                <p className="text-[12px] leading-5 text-[#6B7280]">
                  3–5 ngày làm việc sau khi xác nhận đơn
                </p>
              </div>
              <span className="text-[13px] font-semibold text-[#111827]">
                {shipping === 0 ? 'Miễn phí' : formatCurrency(shipping)}
              </span>
            </div>
            {/* Omitted (no backend support): "Nhận tại cửa hàng" pickup option. */}
          </section>

          {/* 4. Payment method — real options only */}
          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
            <h2 className="text-[16px] leading-6 font-bold text-[#111827]">
              4. Phương thức thanh toán
            </h2>
            <div className="mt-4 space-y-3">
              {/* VietQR (preselected when eligible) */}
              <div>
                <label
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-lg border-2 p-4 transition-colors',
                    paymentMethod === 'bank-transfer'
                      ? 'border-primary/60 bg-primary/5'
                      : 'border-[#E5E7EB] bg-white hover:border-[#D1D5DB]',
                    !isBankTransferEnabled && 'cursor-not-allowed opacity-60'
                  )}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    className="accent-primary mt-0.5 size-4 shrink-0"
                    checked={paymentMethod === 'bank-transfer'}
                    disabled={!isBankTransferEnabled}
                    onChange={() => setPaymentMethod('bank-transfer')}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex flex-wrap items-center gap-2 text-[13px] leading-5 font-semibold text-[#111827]">
                        Chuyển khoản VietQR
                        <span className="bg-primary/10 text-primary rounded px-1.5 py-0.5 text-[10px] font-bold uppercase">
                          Khuyên dùng
                        </span>
                      </span>
                      <QrCode className="size-4 text-[#9CA3AF]" aria-hidden />
                    </div>
                    <p className="mt-1 text-[12px] leading-5 text-[#6B7280]">
                      Mã QR động kèm nội dung chuyển khoản, hiệu lực 15 phút và kích hoạt chế tác
                      ngay.
                    </p>
                    {!isBankTransferEnabled && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] leading-4 text-[#9CA3AF]">
                        <Info className="size-3 shrink-0" />
                        Không khả dụng với đơn dưới {formatCurrency(PAYMENT_MIN_THRESHOLD)}
                      </p>
                    )}
                  </div>
                </label>
              </div>

              {/* COD */}
              <label
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-lg border-2 p-4 transition-colors',
                  paymentMethod === 'cash'
                    ? 'border-primary/60 bg-primary/5'
                    : 'border-[#E5E7EB] bg-white hover:border-[#D1D5DB]'
                )}
              >
                <input
                  type="radio"
                  name="payment_method"
                  className="accent-primary mt-0.5 size-4 shrink-0"
                  checked={paymentMethod === 'cash'}
                  onChange={() => setPaymentMethod('cash')}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] leading-5 font-semibold text-[#111827]">
                      Thanh toán khi nhận hàng (COD)
                    </span>
                    <span className="text-[12px] font-medium text-[#6B7280]">Phụ phí 0₫</span>
                  </div>
                  <p className="mt-1 text-[12px] leading-5 text-[#6B7280]">
                    Đồng kiểm mô hình trước khi thanh toán tiền mặt cho shipper.
                  </p>
                </div>
              </label>
            </div>
          </section>
        </div>

        {/* ==================== RIGHT: SUMMARY ==================== */}
        <aside className="min-w-0 lg:sticky lg:top-24">
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-4">
              <h2 className="text-[15px] leading-6 font-bold text-[#111827]">
                Tóm tắt đơn hàng
              </h2>
              <button
                type="button"
                onClick={openCart}
                className="text-primary text-[12px] font-semibold transition-colors hover:underline"
              >
                Sửa giỏ hàng
              </button>
            </div>

            <div className="max-h-[320px] divide-y divide-[#F3F4F6] overflow-y-auto">
              {items.map((item) => (
                <div key={item.productId} className="flex gap-3 py-3.5">
                  <div className="size-16 shrink-0 overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
                    <img
                      src={resolveImageUrl(item.image)}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-2 text-[13px] leading-5 font-semibold text-[#111827]">
                        {item.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        aria-label={`Xóa ${item.name} khỏi giỏ hàng`}
                        title="Xóa sản phẩm"
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 -mt-1 shrink-0 rounded-md p-1 transition-colors"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-4 text-[#6B7280]">
                      {formatCurrency(item.price)} / sản phẩm
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-lg border border-[#E5E7EB]">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                          aria-label="Giảm số lượng"
                          className="hover:bg-muted flex size-7 items-center justify-center rounded-l-lg transition-colors disabled:pointer-events-none disabled:opacity-40"
                        >
                          <Minus className="size-3" />
                        </button>
                        <span className="flex size-7 items-center justify-center border-x border-[#E5E7EB] text-[11px] font-medium text-[#111827]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                          aria-label="Tăng số lượng"
                          className="hover:bg-muted flex size-7 items-center justify-center rounded-r-lg transition-colors"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>
                      <span className="text-[13px] font-semibold text-[#111827] tabular-nums">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Coupon — wiring unchanged */}
            <div className="mt-4 border-t border-[#E5E7EB] pt-4">
              <label
                htmlFor="coupon-code-input"
                className="mb-2 block text-[12px] font-medium text-[#4B5563]"
              >
                Mã ưu đãi / Phiếu quà tặng
              </label>
              <CouponInput
                coupons={availableCoupons}
                loading={loadingCoupons}
                appliedCoupon={appliedCoupon}
                discount={discount}
                applying={applying}
                onApply={applyCoupon}
                onRemove={removeCoupon}
              />
            </div>

            {/* Totals (server-derived, pre-submit estimate) */}
            <dl className="mt-4 space-y-2.5 border-t border-[#E5E7EB] pt-4 text-[13px] leading-6">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B7280]">Tạm tính ({items.length} sản phẩm)</dt>
                <dd className="font-medium text-[#111827] tabular-nums">
                  {formatCurrency(displaySubtotal)}
                </dd>
              </div>
              {discount > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex flex-wrap items-center gap-1 text-[#6B7280]">
                    Giảm giá voucher
                    {appliedCoupon && (
                      <span className="bg-muted text-primary rounded px-1.5 py-0.5 text-[10px] font-bold">
                        {appliedCoupon.code}
                      </span>
                    )}
                    {previewBasis === 'client-claimed' && (
                      <span className="text-[10px] font-medium">(Ước tính)</span>
                    )}
                  </dt>
                  <dd className="text-[#16A34A] font-medium tabular-nums">
                    -{formatCurrency(discount)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#6B7280]">Phí giao hàng</dt>
                <dd className="font-medium text-[#111827] tabular-nums">
                  {shipping === 0 ? 'Miễn phí' : formatCurrency(shipping)}
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4">
              <span className="flex flex-wrap items-center gap-1.5 text-[14px] font-semibold text-[#111827]">
                Tổng cộng
                <span className="bg-muted text-primary rounded px-1.5 py-0.5 text-[10px] font-bold uppercase">
                  Ước tính
                </span>
              </span>
              <span className="text-[20px] leading-7 font-bold text-[#111827] tabular-nums">
                {formatCurrency(total)}
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-4 text-[#9CA3AF]">
              Tất cả giá được niêm yết bằng VNĐ.
            </p>

            <Button
              type="submit"
              form="checkout-form"
              className="bg-primary hover:bg-primary/90 mt-4 h-12 w-full rounded-lg text-[14px] font-semibold text-white"
              disabled={submitting || loadingAddresses || !selectedAddressId}
            >
              {submitting ? (
                <span className="flex items-center gap-2">
                  <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Đang đặt hàng...
                </span>
              ) : (
                `Đặt hàng • ${formatCurrency(total)}`
              )}
            </Button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] leading-4 text-[#6B7280]">
              <Lock className="text-primary size-3 shrink-0" aria-hidden />
              Thanh toán an toàn • Thông tin của bạn được bảo mật.
            </p>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[12px] leading-5 text-[#6B7280]">
              <Headset className="text-primary size-3.5 shrink-0" aria-hidden />
              Cần hỗ trợ?{' '}
              <Link to="/lien-he" className="text-primary font-semibold hover:underline">
                Liên hệ với chúng tôi
              </Link>
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
