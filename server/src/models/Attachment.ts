import { Schema, model, models, Types, type Model } from 'mongoose';

export enum AttachmentCategory {
  Image = 'image',
  Document = 'document',
  Model3D = '3d_model',
  Archive = 'archive',
}

export enum AttachmentEntity {
  ContactRequest = 'contact_request',
}

export enum AttachmentStatus {
  Pending = 'pending',
  Linked = 'linked',
  Deleted = 'deleted',
}

export interface IAttachment {
  _id: Types.ObjectId;
  originalName: string;
  storageFilename: string;
  storageType: 'local_private' | 'cloudinary_authenticated';
  storagePath: string; // Cloudinary public_id or local relative path
  publicId?: string;   // Cloudinary public_id if uploaded to Cloudinary
  secureUrl?: string;  // Cloudinary secure URL (authenticated, not publicly accessible without signature)
  mimeType: string;
  extension: string;
  category: AttachmentCategory;
  size: number;
  uploadedBy?: Types.ObjectId;
  ipAddress: string;
  entityType?: AttachmentEntity;
  entityId?: Types.ObjectId;
  status: AttachmentStatus;
  guestAccessToken?: string; // Token for guest authorization
  expiresAt?: Date;          // TTL for unlinked pending attachments
  createdAt: Date;
  updatedAt: Date;
}

const attachmentSchema = new Schema<IAttachment>(
  {
    originalName: {
      type: String,
      required: [true, 'Tên tệp là bắt buộc'],
      trim: true,
      maxlength: [255, 'Tên tệp tối đa 255 ký tự'],
    },
    storageFilename: {
      type: String,
      required: true,
      trim: true,
    },
    storageType: {
      type: String,
      enum: ['local_private', 'cloudinary_authenticated'],
      default: 'local_private',
    },
    storagePath: {
      type: String,
      required: true,
      trim: true,
    },
    publicId: {
      type: String,
      trim: true,
    },
    secureUrl: {
      type: String,
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
      trim: true,
    },
    extension: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    category: {
      type: String,
      enum: Object.values(AttachmentCategory),
      required: true,
    },
    size: {
      type: Number,
      required: true,
      min: 1,
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    ipAddress: {
      type: String,
      trim: true,
      default: '',
    },
    entityType: {
      type: String,
      enum: Object.values(AttachmentEntity),
    },
    entityId: {
      type: Schema.Types.ObjectId,
    },
    status: {
      type: String,
      enum: Object.values(AttachmentStatus),
      default: AttachmentStatus.Pending,
    },
    guestAccessToken: {
      type: String,
      trim: true,
    },
    expiresAt: {
      type: Date,
      index: { expires: 0 }, // MongoDB TTL index: automatically deletes pending files after expiresAt
    },
  },
  { timestamps: true }
);

attachmentSchema.index({ status: 1, createdAt: -1 });
attachmentSchema.index({ entityType: 1, entityId: 1 });
attachmentSchema.index({ uploadedBy: 1 });

export const Attachment: Model<IAttachment> =
  models.Attachment || model<IAttachment>('Attachment', attachmentSchema);
