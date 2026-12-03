import { z } from 'zod';

/**
 * Delivery address payload.
 *
 * The simplified form collects the whole address on one line, so `street`
 * carries it and `detail` is the optional delivery note (house number, floor,
 * alley landmark...). `province` / `district` / `ward` remain accepted as
 * optional fields so existing records and older payloads keep validating; the
 * simplified form simply omits them.
 *
 * `street` is trimmed before the length check, so a whitespace-only address is
 * rejected and a 5-character address padded with spaces is accepted.
 */
export const addressSchema = z.object({
  label: z.string().trim().max(50, 'Tên địa chỉ tối đa 50 ký tự').optional().default(''),
  recipientName: z
    .string()
    .trim()
    .min(1, 'Tên người nhận là bắt buộc')
    .max(100, 'Tên người nhận tối đa 100 ký tự'),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/, 'Số điện thoại không hợp lệ'),
  province: z.string().trim().max(100, 'Tỉnh/Thành phố tối đa 100 ký tự').optional().default(''),
  district: z.string().trim().max(100, 'Quận/Huyện tối đa 100 ký tự').optional().default(''),
  ward: z.string().trim().max(100, 'Phường/Xã tối đa 100 ký tự').optional().default(''),
  street: z
    .string({ required_error: 'Vui lòng nhập địa chỉ nhận hàng' })
    .trim()
    .min(5, 'Địa chỉ nhận hàng phải có ít nhất 5 ký tự')
    .max(500, 'Địa chỉ nhận hàng tối đa 500 ký tự'),
  detail: z.string().trim().max(300, 'Mô tả chi tiết tối đa 300 ký tự').optional().default(''),
  isDefault: z.boolean().optional(),
});

/** Update payload: every field optional, so partial edits never wipe data. */
export const addressUpdateSchema = addressSchema.partial();

export type AddressPayload = z.infer<typeof addressSchema>;
