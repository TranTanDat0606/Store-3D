import { Schema, model, models, type Model } from 'mongoose';

/**
 * Mini-game definition + admin-managed configuration.
 *
 * One document per game. `status` is the single source of truth for random
 * assignment: only `active` games can be picked for a real play.
 */
export enum MiniGameStatus {
  Active = 'active',
  Disabled = 'disabled',
  Locked = 'locked',
}

export interface IMiniGameConfig {
  /** Round length in seconds (game UI timer). */
  durationSeconds: number;
  /** Score the player is expected to reach (used for the result rank). */
  targetScore: number;
  /** Hard upper bound the server accepts for a submitted score. */
  maxScore: number;
  /** Short instruction lines shown before/while playing. */
  instructions: string[];
}

export interface IMiniGame {
  key: string;
  name: string;
  description: string;
  /** lucide-react icon name used by the client. */
  icon: string;
  status: MiniGameStatus;
  /** Admin note explaining a temporary lock. */
  statusNote?: string;
  order: number;
  config: IMiniGameConfig;
  /** False for catalogue entries that are not part of the random pool. */
  assignable: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const miniGameSchema = new Schema<IMiniGame>(
  {
    key: {
      type: String,
      required: [true, 'Mã trò chơi là bắt buộc'],
      unique: true,
      trim: true,
      lowercase: true,
    },
    name: {
      type: String,
      required: [true, 'Tên trò chơi là bắt buộc'],
      trim: true,
      maxlength: [120, 'Tên trò chơi tối đa 120 ký tự'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Mô tả tối đa 500 ký tự'],
    },
    icon: { type: String, default: 'Gamepad2', trim: true },
    status: {
      type: String,
      enum: Object.values(MiniGameStatus),
      default: MiniGameStatus.Active,
    },
    statusNote: { type: String, default: '', trim: true, maxlength: 300 },
    order: { type: Number, default: 0 },
    config: {
      durationSeconds: { type: Number, default: 45, min: 10, max: 300 },
      targetScore: { type: Number, default: 80, min: 1, max: 10_000 },
      maxScore: { type: Number, default: 200, min: 1, max: 10_000 },
      instructions: {
        type: [String],
        default: [],
        validate: {
          validator: (v: string[]) => v.length <= 8 && v.every((line) => line.length <= 240),
          message: 'Tối đa 8 dòng hướng dẫn, mỗi dòng 240 ký tự',
        },
      },
    },
    assignable: { type: Boolean, default: true },
  },
  { timestamps: true },
);

miniGameSchema.index({ status: 1, order: 1 });

export const MiniGame: Model<IMiniGame> =
  models.MiniGame || model<IMiniGame>('MiniGame', miniGameSchema);
