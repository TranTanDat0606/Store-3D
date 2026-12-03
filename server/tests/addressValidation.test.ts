import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addressSchema, addressUpdateSchema } from '../src/validators/address';

const base = {
  recipientName: 'Nguyễn Văn A',
  phone: '0901234567',
  street: '123 Nguyễn Văn A, Bình Dương, TP.HCM',
};

function firstError(payload: unknown): string | null {
  const result = addressSchema.safeParse(payload);
  return result.success ? null : (result.error.errors[0]?.message ?? null);
}

// --- required + minimum length on the single address line ---

test('address rejects a missing or blank address line', () => {
  assert.equal(firstError({ ...base, street: undefined }), 'Vui lòng nhập địa chỉ nhận hàng');
  assert.equal(firstError({ ...base, street: '' }), 'Địa chỉ nhận hàng phải có ít nhất 5 ký tự');
  assert.equal(firstError({ ...base, street: '     ' }), 'Địa chỉ nhận hàng phải có ít nhất 5 ký tự');
});

test('address enforces the 5-character minimum after trimming', () => {
  assert.equal(firstError({ ...base, street: '1234' }), 'Địa chỉ nhận hàng phải có ít nhất 5 ký tự');
  // 4 real characters padded with spaces is still too short...
  assert.equal(firstError({ ...base, street: '  1234  ' }), 'Địa chỉ nhận hàng phải có ít nhất 5 ký tự');
  // ...while 5 real characters padded with spaces is accepted and trimmed.
  const parsed = addressSchema.parse({ ...base, street: '  12345  ' });
  assert.equal(parsed.street, '12345');
});

test('address accepts a long Vietnamese address with diacritics', () => {
  const street =
    'Số 12/3 đường Nguyễn Thị Minh Khai, phường Đa Kao, Quận 1, Thành phố Hồ Chí Minh';
  const parsed = addressSchema.parse({ ...base, street });
  assert.equal(parsed.street, street);
});

// --- optional detail ---

test('detail is optional and defaults to an empty string', () => {
  const parsed = addressSchema.parse({ ...base });
  assert.equal(parsed.detail, '');
});

test('detail is trimmed and preserved when provided', () => {
  const parsed = addressSchema.parse({ ...base, detail: '  Nhà số 5, tầng 2  ' });
  assert.equal(parsed.detail, 'Nhà số 5, tầng 2');
});

test('detail longer than 300 characters is rejected', () => {
  assert.equal(
    firstError({ ...base, detail: 'x'.repeat(301) }),
    'Mô tả chi tiết tối đa 300 ký tự',
  );
});

// --- backward compatibility with the structured payload ---

test('legacy structured payload (province/ward, no detail) still validates', () => {
  const parsed = addressSchema.parse({
    ...base,
    province: 'Hà Nội',
    district: 'Cầu Giấy',
    ward: 'Dịch Vọng',
    label: 'Nhà riêng',
    isDefault: true,
  });
  assert.equal(parsed.province, 'Hà Nội');
  assert.equal(parsed.ward, 'Dịch Vọng');
  assert.equal(parsed.detail, '');
  assert.equal(parsed.isDefault, true);
});

test('province/district/ward are optional for simplified payloads', () => {
  const parsed = addressSchema.parse({ ...base });
  assert.equal(parsed.province, '');
  assert.equal(parsed.district, '');
  assert.equal(parsed.ward, '');
});

// --- update payload never requires a field ---

test('update payload accepts a detail-only edit', () => {
  const parsed = addressUpdateSchema.parse({ detail: 'Gọi trước khi giao' });
  assert.deepEqual(parsed, { detail: 'Gọi trước khi giao' });
});

test('update payload still rejects an invalid street when present', () => {
  const result = addressUpdateSchema.safeParse({ street: '123' });
  assert.equal(result.success, false);
});

// --- identity fields stay required ---

test('recipient name and phone stay required', () => {
  assert.equal(firstError({ ...base, recipientName: '' }), 'Tên người nhận là bắt buộc');
  assert.equal(firstError({ ...base, phone: 'abc' }), 'Số điện thoại không hợp lệ');
});
