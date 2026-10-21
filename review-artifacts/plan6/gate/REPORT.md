# Plan 6 Task 10 — Playwright Gate REPORT: Admin Matrix & Integration Audit

**Date:** 2026-10-21T16:45:22.625Z · **Branch:** `dev` · **Runner:** Playwright Chromium Headless

## 1. Executive Summary

- **Total Admin Screens Checked:** 11
- **Overflow Violations (scrollWidth > innerWidth):** 0 (Target: 0)
- **Unexpected Console Errors:** 0 (Target: 0)
- **Unexpected Network Failures:** 0 (Target: 0)

## 2. Overflow Matrix (px)

| Screen | 1920px (Desktop) | 834px (Tablet) | 390px (Mobile) | 375px (Mobile Small) | Verdict |
|---|---|---|---|---|---|
| `dashboard` | 0px | 0px | 0px | 0px | PASS |
| `products` | 0px | 0px | 0px | 0px | PASS |
| `categories` | 0px | 0px | 0px | 0px | PASS |
| `orders` | 0px | 0px | 0px | 0px | PASS |
| `coupons` | 0px | 0px | 0px | 0px | PASS |
| `reviews` | 0px | 0px | 0px | 0px | PASS |
| `users` | 0px | 0px | 0px | 0px | PASS |
| `news` | 0px | 0px | 0px | 0px | PASS |
| `support` | 0px | 0px | 0px | 0px | PASS |
| `mini-game` | 0px | 0px | 0px | 0px | PASS |
| `settings` | 0px | 0px | 0px | 0px | PASS |
| `storefront-home` | 0px | 0px | 0px | 0px | PASS |
| `storefront-san-pham` | 0px | 0px | 0px | 0px | PASS |
| `storefront-tin-tuc` | 0px | 0px | 0px | 0px | PASS |

## 3. Page Titles & Document Title Verification

| Screen | Actual `<title>` | Matches Expected? |
|---|---|---|
| `dashboard` | `Bảng điều khiển | Store 3D` | WARN |
| `products` | `Quản lý sản phẩm | Store 3D` | WARN |
| `categories` | `Quản lý danh mục | Store 3D` | WARN |
| `orders` | `Quản lý đơn hàng | Store 3D` | WARN |
| `coupons` | `Mã giảm giá | Store 3D` | PASS |
| `reviews` | `Quản lý đánh giá | Store 3D` | WARN |
| `users` | `Quản lý khách hàng | Store 3D` | WARN |
| `news` | `Bài viết | Store 3D` | PASS |
| `support` | `Yêu cầu hỗ trợ | Store 3D` | PASS |
| `mini-game` | `Mini Game | Store 3D` | PASS |
| `settings` | `Cài đặt | Store 3D` | PASS |

## 4. Console & Network Log

- **Console Errors:** None detected ✓
- **Network Failures:** None detected ✓

## 5. Artifacts Generated

All screenshots stored in `review-artifacts/plan6/gate/`.
