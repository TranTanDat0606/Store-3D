import { z } from 'zod';
import { CONTACT_CATEGORIES } from '../models/ContactRequest';

/** Empty optional text inputs arrive as '' from the form; store them as absent. */
const blankToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export const contactSchema = z.object({
  fullname: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(100),
  email: z.string().trim().email('Email không hợp lệ').max(100),
  phone: z.preprocess(
    blankToUndefined,
    z
      .string()
      .trim()
      .regex(/^[0-9+\-\s]{8,15}$/, 'Số điện thoại không hợp lệ')
      .optional(),
  ),
  category: z.enum(CONTACT_CATEGORIES as [string, ...string[]], {
    errorMap: () => ({ message: 'Vui lòng chọn danh mục hỗ trợ' }),
  }),
  orderCode: z.preprocess(
    blankToUndefined,
    z.string().trim().max(50, 'Mã đơn hàng tối đa 50 ký tự').optional(),
  ),
  subject: z
    .string()
    .trim()
    .min(3, 'Chủ đề tối thiểu 3 ký tự')
    .max(200, 'Chủ đề tối đa 200 ký tự'),
  message: z
    .string()
    .trim()
    .min(10, 'Nội dung tối thiểu 10 ký tự')
    .max(2000, 'Nội dung tối đa 2000 ký tự'),
});

export type ContactInput = z.infer<typeof contactSchema>;
