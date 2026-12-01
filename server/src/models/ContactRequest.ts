import { Schema, model, models, Types, type Model } from 'mongoose';

export enum ContactStatus {
  New = 'new',
  InProgress = 'in_progress',
  Resolved = 'resolved',
  Rejected = 'rejected',
}

/** Support categories offered to the customer on `/lien-he`. */
export enum ContactCategory {
  OrderSupport = 'order_support',
  Product = 'product',
  Payment = 'payment',
  Account = 'account',
  Voucher = 'voucher',
  MiniGame = 'mini_game',
  Feedback = 'feedback',
  Complaint = 'complaint',
  Other = 'other',
}

export const CONTACT_CATEGORIES = Object.values(ContactCategory);

export type EmailStatus = 'not_sent' | 'sent' | 'failed' | 'not_configured';

export interface IContactRequest {
  userId?: Types.ObjectId;
  fullname: string;
  email: string;
  phone?: string;
  category: ContactCategory;
  orderCode?: string;
  subject: string;
  message: string;
  status: ContactStatus;
  adminNote?: string;
  resolutionContent?: string;
  resolvedAt?: Date;
  sentAt?: Date;
  emailStatus: EmailStatus;
  emailError?: string;
  attachments?: Types.ObjectId[];
  guestAccessToken?: string;
  createdAt: Date;
  updatedAt: Date;
}

const contactRequestSchema = new Schema<IContactRequest>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    fullname: {
      type: String,
      required: [true, 'Họ tên là bắt buộc'],
      trim: true,
      maxlength: [100, 'Họ tên tối đa 100 ký tự'],
    },
    email: {
      type: String,
      required: [true, 'Email là bắt buộc'],
      trim: true,
      lowercase: true,
      maxlength: [100, 'Email tối đa 100 ký tự'],
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: String,
      enum: CONTACT_CATEGORIES,
      default: ContactCategory.Other,
    },
    orderCode: {
      type: String,
      trim: true,
      maxlength: [50, 'Mã đơn hàng tối đa 50 ký tự'],
      default: '',
    },
    subject: {
      type: String,
      required: [true, 'Chủ đề là bắt buộc'],
      trim: true,
      maxlength: [200, 'Chủ đề tối đa 200 ký tự'],
    },
    message: {
      type: String,
      required: [true, 'Nội dung là bắt buộc'],
      trim: true,
      maxlength: [2000, 'Nội dung tối đa 2000 ký tự'],
    },
    status: {
      type: String,
      enum: Object.values(ContactStatus),
      default: ContactStatus.New,
    },
    adminNote: {
      type: String,
      trim: true,
      default: '',
    },
    resolutionContent: {
      type: String,
      trim: true,
      default: '',
    },
    resolvedAt: {
      type: Date,
    },
    sentAt: {
      type: Date,
    },
    emailStatus: {
      type: String,
      enum: ['not_sent', 'sent', 'failed', 'not_configured'],
      default: 'not_sent',
    },
    emailError: {
      type: String,
      trim: true,
      default: '',
    },
    attachments: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Attachment',
        default: [],
      },
    ],
    guestAccessToken: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true },
);

contactRequestSchema.index({ status: 1, createdAt: -1 });
contactRequestSchema.index({ category: 1, createdAt: -1 });
contactRequestSchema.index({ email: 1 });
contactRequestSchema.index({ userId: 1 });

export const ContactRequest: Model<IContactRequest> =
  models.ContactRequest || model<IContactRequest>('ContactRequest', contactRequestSchema);
