import type { GameRewardTypeValue } from '../models/GameRewardTier';

/**
 * The six assignable mini games.
 *
 * This is the seed catalogue only: after the first boot the admin-managed
 * `MiniGame` documents are the source of truth (status, gameplay config,
 * instructions). Seeds are idempotent — existing documents are never
 * overwritten, so admin edits survive restarts.
 */
export interface MiniGameSeed {
  key: string;
  name: string;
  description: string;
  icon: string;
  order: number;
  config: {
    durationSeconds: number;
    targetScore: number;
    maxScore: number;
    instructions: string[];
  };
}

export const MINI_GAME_SEEDS: MiniGameSeed[] = [
  {
    key: 'lucky-wheel',
    name: 'Vòng quay may mắn',
    description: 'Quay bánh xe để nhận phần thưởng do hệ thống quyết định.',
    icon: 'Disc3',
    order: 1,
    config: {
      durationSeconds: 30,
      targetScore: 60,
      maxScore: 100,
      instructions: ['Nhấn “Quay” để bánh xe quay.', 'Bánh xe tự dừng sau vài giây.', 'Kết quả được xác nhận bởi hệ thống.'],
    },
  },
  {
    key: 'scratch-card',
    name: 'Thẻ cào bí mật',
    description: 'Cào lớp phủ để mở phần thưởng ẩn bên dưới.',
    icon: 'Ticket',
    order: 2,
    config: {
      durationSeconds: 45,
      targetScore: 60,
      maxScore: 100,
      instructions: ['Dùng chuột hoặc ngón tay để cào lớp phủ.', 'Cào mở trên 60% diện tích để lật thẻ.', 'Kết quả do hệ thống xác nhận.'],
    },
  },
  {
    key: 'memory-match',
    name: 'Ghép cặp ghi nhớ',
    description: 'Lật thẻ và ghép các cặp hình giống nhau trước khi hết giờ.',
    icon: 'LayoutGrid',
    order: 3,
    config: {
      durationSeconds: 90,
      targetScore: 80,
      maxScore: 200,
      instructions: ['Lật 2 thẻ mỗi lượt.', 'Ghép đúng cặp để ghi điểm.', 'Hoàn thành càng nhanh điểm càng cao.'],
    },
  },
  {
    key: 'whack-a-mole',
    name: 'Đập chuột chũi',
    description: 'Chạm vào mục tiêu xuất hiện trong thời gian giới hạn.',
    icon: 'Target',
    order: 4,
    config: {
      durationSeconds: 45,
      targetScore: 80,
      maxScore: 200,
      instructions: ['Chạm vào chú chuột khi xuất hiện.', 'Mỗi lần trúng được cộng điểm.', 'Bỏ lỡ không bị trừ điểm.'],
    },
  },
  {
    key: 'catch-gifts',
    name: 'Hứng quà rơi',
    description: 'Di chuyển giỏ để hứng những món quà đang rơi xuống.',
    icon: 'Gift',
    order: 5,
    config: {
      durationSeconds: 45,
      targetScore: 80,
      maxScore: 200,
      instructions: ['Di chuyển giỏ bằng phím mũi tên hoặc kéo ngang.', 'Hứng quà để ghi điểm.', 'Bỏ lỡ quà sẽ mất cơ hội.'],
    },
  },
  {
    key: 'treasure-hunt',
    name: 'Đào kho báu',
    description: 'Đào các ô để tìm kho báu, tránh bẫy và hoàn thành trước khi hết giờ.',
    icon: 'Gem',
    order: 6,
    config: {
      durationSeconds: 30,
      targetScore: 80,
      maxScore: 120,
      instructions: [
        'Chạm vào ô để đào. Có 5 kho báu và 3 bẫy.',
        'Mỗi kho báu +10 điểm, mỗi bẫy −5 điểm.',
        'Đào đủ 5 kho báu hoặc sống sót đến khi hết giờ để nhận thưởng.',
      ],
    },
  },
];

/** Default reward tiers for a freshly seeded game (spec sample values). */
export interface RewardTierSeed {
  key: string;
  label: string;
  probability: number;
  type: GameRewardTypeValue;
  value: number;
  minOrder: number;
  maxDiscount: number | null;
  validDays: number;
  stock: number | null;
  order: number;
}

export const DEFAULT_REWARD_TIER_SEEDS: RewardTierSeed[] = [
  {
    key: 'special',
    label: 'Đặc biệt',
    probability: 5,
    type: 'percent',
    value: 30,
    minOrder: 0,
    maxDiscount: null,
    validDays: 14,
    stock: null,
    order: 1,
  },
  {
    key: 'first',
    label: 'Hạng nhất',
    probability: 15,
    type: 'percent',
    value: 15,
    minOrder: 0,
    maxDiscount: null,
    validDays: 14,
    stock: null,
    order: 2,
  },
  {
    key: 'second',
    label: 'Hạng nhì',
    probability: 30,
    type: 'percent',
    value: 10,
    minOrder: 0,
    maxDiscount: null,
    validDays: 14,
    stock: null,
    order: 3,
  },
  {
    key: 'consolation',
    label: 'Khuyến khích',
    probability: 40,
    type: 'percent',
    value: 5,
    minOrder: 0,
    maxDiscount: null,
    validDays: 14,
    stock: null,
    order: 4,
  },
  {
    key: 'none',
    label: 'Không trúng',
    probability: 10,
    type: 'none',
    value: 0,
    minOrder: 0,
    maxDiscount: null,
    validDays: 14,
    stock: null,
    order: 5,
  },
];

/** Tolerance for the "probabilities sum to 100" rule. */
export const PROBABILITY_TOTAL_TOLERANCE = 0.01;

/** Session lifetime: the customer must finish the assigned round within this window. */
export const MINI_GAME_SESSION_TIMEOUT_MS = 10 * 60 * 1000;

/** Admin statistics window default (days). */
export const MINI_GAME_STATS_DAYS = 30;
