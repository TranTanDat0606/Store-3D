import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Types } from 'mongoose';
import { Attachment, AttachmentCategory, AttachmentEntity, AttachmentStatus, type IAttachment } from '../models/Attachment';
import { AppError } from '../utils/AppError';
import cloudinary from '../config/cloudinary';
import { config } from '../config';

// Maximum limits per category
export const FILE_LIMITS = {
  IMAGE_MAX_SIZE: 10 * 1024 * 1024,      // 10 MB
  DOCUMENT_MAX_SIZE: 20 * 1024 * 1024,   // 20 MB
  MODEL3D_MAX_SIZE: 50 * 1024 * 1024,    // 50 MB
  ARCHIVE_MAX_SIZE: 50 * 1024 * 1024,    // 50 MB
  MAX_FILES_PER_REQUEST: 5,
  TOTAL_PAYLOAD_MAX_SIZE: 100 * 1024 * 1024,
};

// Extension to category mapping
const EXTENSION_CATEGORIES: Record<string, { category: AttachmentCategory; mime: string; maxSize: number }> = {
  // Images
  jpg: { category: AttachmentCategory.Image, mime: 'image/jpeg', maxSize: FILE_LIMITS.IMAGE_MAX_SIZE },
  jpeg: { category: AttachmentCategory.Image, mime: 'image/jpeg', maxSize: FILE_LIMITS.IMAGE_MAX_SIZE },
  png: { category: AttachmentCategory.Image, mime: 'image/png', maxSize: FILE_LIMITS.IMAGE_MAX_SIZE },
  webp: { category: AttachmentCategory.Image, mime: 'image/webp', maxSize: FILE_LIMITS.IMAGE_MAX_SIZE },
  // Documents
  pdf: { category: AttachmentCategory.Document, mime: 'application/pdf', maxSize: FILE_LIMITS.DOCUMENT_MAX_SIZE },
  // 3D Models
  stl: { category: AttachmentCategory.Model3D, mime: 'model/stl', maxSize: FILE_LIMITS.MODEL3D_MAX_SIZE },
  obj: { category: AttachmentCategory.Model3D, mime: 'model/obj', maxSize: FILE_LIMITS.MODEL3D_MAX_SIZE },
  step: { category: AttachmentCategory.Model3D, mime: 'model/step', maxSize: FILE_LIMITS.MODEL3D_MAX_SIZE },
  stp: { category: AttachmentCategory.Model3D, mime: 'model/step', maxSize: FILE_LIMITS.MODEL3D_MAX_SIZE },
  '3mf': { category: AttachmentCategory.Model3D, mime: 'model/3mf', maxSize: FILE_LIMITS.MODEL3D_MAX_SIZE },
  // Archives
  zip: { category: AttachmentCategory.Archive, mime: 'application/zip', maxSize: FILE_LIMITS.ARCHIVE_MAX_SIZE },
};

/**
 * Validates the initial bytes (magic bytes) to ensure the file content matches allowed extensions
 * and detects malicious executable binaries.
 */
export function validateMagicBytes(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 4) return false;

  // Block executable headers immediately
  const isPE = buffer[0] === 0x4d && buffer[1] === 0x5a; // 'MZ'
  const isELF = buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46; // ELF
  if (isPE || isELF) return false;

  const slice = buffer.slice(0, 16);
  const strStart = buffer.slice(0, 128).toString('utf8').trim().toLowerCase();

  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return slice[0] === 0xff && slice[1] === 0xd8 && slice[2] === 0xff;

    case 'png':
      return (
        slice[0] === 0x89 &&
        slice[1] === 0x50 &&
        slice[2] === 0x4e &&
        slice[3] === 0x47 &&
        slice[4] === 0x0d &&
        slice[5] === 0x0a &&
        slice[6] === 0x1a &&
        slice[7] === 0x0a
      );

    case 'webp':
      return (
        slice.toString('ascii', 0, 4) === 'RIFF' &&
        slice.toString('ascii', 8, 12) === 'WEBP'
      );

    case 'pdf':
      return buffer.slice(0, 5).toString('ascii') === '%PDF-';

    case 'zip':
    case '3mf':
      // Standard PKZip archive header
      return slice[0] === 0x50 && slice[1] === 0x4b && (slice[2] === 0x03 || slice[2] === 0x05);

    case 'stl':
      // STL can be ASCII (starts with 'solid') or Binary (80 byte header + 4 byte uint32 count)
      if (strStart.startsWith('solid')) return true;
      return buffer.length >= 84;

    case 'obj':
      // OBJ is ASCII 3D mesh (starts with comments or vertex 'v ', 'vn ', 'vt ', 'f ', 'mtllib', 'o ', 'g ')
      return (
        strStart.startsWith('#') ||
        strStart.startsWith('v ') ||
        strStart.startsWith('vn ') ||
        strStart.startsWith('vt ') ||
        strStart.startsWith('f ') ||
        strStart.startsWith('o ') ||
        strStart.startsWith('g ') ||
        strStart.startsWith('mtllib')
      );

    case 'step':
    case 'stp':
      // STEP CAD file starts with 'ISO-10303-21;'
      return strStart.includes('iso-10303-21');

    default:
      return false;
  }
}

// Local storage directory outside static web root
const LOCAL_STORAGE_DIR = path.resolve(process.cwd(), 'server', 'storage', 'private_attachments');

function ensureLocalStorageDir(): string {
  if (!fs.existsSync(LOCAL_STORAGE_DIR)) {
    fs.mkdirSync(LOCAL_STORAGE_DIR, { recursive: true });
  }
  return LOCAL_STORAGE_DIR;
}

export class AttachmentService {
  /**
   * Process and save an uploaded file into private storage (Cloudinary authenticated or Local private disk).
   */
  async uploadFile(file: Express.Multer.File, options: { userId?: Types.ObjectId; ip: string }): Promise<IAttachment> {
    if (!file || !file.originalname) {
      throw new AppError('Tệp không hợp lệ', 400);
    }

    const rawExt = path.extname(file.originalname).replace('.', '').toLowerCase();
    const configItem = EXTENSION_CATEGORIES[rawExt];

    if (!configItem) {
      throw new AppError(
        `Định dạng .${rawExt} không được hỗ trợ. Chỉ chấp nhận ảnh (JPG, PNG, WEBP), PDF, file 3D (STL, OBJ, STEP, 3MF) và ZIP.`,
        400
      );
    }

    // Size limit verification
    if (file.size > configItem.maxSize) {
      const maxMb = Math.round(configItem.maxSize / (1024 * 1024));
      throw new AppError(`Tệp ${file.originalname} vượt quá dung lượng tối đa (${maxMb}MB).`, 400);
    }

    // Magic bytes verification
    const isValidContent = validateMagicBytes(file.buffer, rawExt);
    if (!isValidContent) {
      throw new AppError(`Tệp ${file.originalname} có nội dung không khớp với định dạng .${rawExt} hoặc chứa mã không an toàn.`, 400);
    }

    // Sanitize filename & generate unique stored filename
    const sanitizedOriginal = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    const uniqueHash = crypto.randomBytes(8).toString('hex');
    const storedFilename = `att_${Date.now()}_${uniqueHash}.${rawExt}`;

    const hasCloudinary = Boolean(
      config.cloudinary.cloudName &&
      config.cloudinary.apiKey &&
      config.cloudinary.apiSecret
    );

    let storageType: 'local_private' | 'cloudinary_authenticated' = 'local_private';
    let storagePath = '';
    let publicId: string | undefined;
    let secureUrl: string | undefined;

    if (hasCloudinary) {
      try {
        storageType = 'cloudinary_authenticated';
        const resourceType = configItem.category === AttachmentCategory.Image ? 'image' : 'raw';
        
        const uploadResult = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              folder: '3druby/attachments',
              type: 'authenticated', // PRIVATE storage - not publicly accessible
              resource_type: resourceType,
              public_id: `att_${Date.now()}_${uniqueHash}`,
            },
            (error, result) => {
              if (error) reject(error);
              else resolve(result!);
            }
          );
          stream.end(file.buffer);
        });

        publicId = uploadResult.public_id;
        storagePath = uploadResult.public_id;
        secureUrl = uploadResult.secure_url;
      } catch (err) {
        console.warn('[AttachmentService] Cloudinary authenticated upload failed, falling back to private disk:', err);
        storageType = 'local_private';
      }
    }

    if (storageType === 'local_private') {
      const dir = ensureLocalStorageDir();
      const localFilePath = path.join(dir, storedFilename);
      fs.writeFileSync(localFilePath, file.buffer);
      storagePath = localFilePath;
    }

    // Unlinked attachments expire after 24 hours (cleaned up by TTL index or sweep)
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const attachment = await Attachment.create({
      originalName: sanitizedOriginal,
      storageFilename: storedFilename,
      storageType,
      storagePath,
      publicId,
      secureUrl,
      mimeType: configItem.mime,
      extension: rawExt,
      category: configItem.category,
      size: file.size,
      uploadedBy: options.userId ?? null,
      ipAddress: options.ip || '',
      status: AttachmentStatus.Pending,
      expiresAt,
    });

    return attachment;
  }

  /**
   * Link pending attachments to a ContactRequest, updating their status to
   * Linked and clearing the expiration TTL.
   */
  async linkAttachments(
    attachmentIds: (string | Types.ObjectId)[],
    entityType: AttachmentEntity,
    entityId: Types.ObjectId,
    guestAccessToken?: string
  ): Promise<void> {
    if (!attachmentIds || attachmentIds.length === 0) return;

    await Attachment.updateMany(
      { _id: { $in: attachmentIds } },
      {
        $set: {
          status: AttachmentStatus.Linked,
          entityType,
          entityId,
          guestAccessToken: guestAccessToken || undefined,
        },
        $unset: {
          expiresAt: 1, // Remove TTL so linked files are not deleted
        },
      }
    );
  }

  /**
   * Generates a temporary authorized download URL or returns the local file path for streaming.
   */
  async getAuthorizedFile(
    attachmentId: string | Types.ObjectId
  ): Promise<{ type: 'local'; filePath: string; originalName: string; mimeType: string } | { type: 'redirect'; url: string }> {
    const attachment = await Attachment.findById(attachmentId);
    if (!attachment || attachment.status === AttachmentStatus.Deleted) {
      throw new AppError('Tệp đính kèm không tồn tại hoặc đã bị xóa', 404);
    }

    if (attachment.storageType === 'cloudinary_authenticated' && attachment.publicId) {
      const resourceType = attachment.category === AttachmentCategory.Image ? 'image' : 'raw';
      
      // Generate signed URL expiring in 15 minutes (900 seconds)
      const expiresAt = Math.floor(Date.now() / 1000) + 900;
      const signedUrl = cloudinary.url(attachment.publicId, {
        type: 'authenticated',
        resource_type: resourceType,
        sign_url: true,
        expires_at: expiresAt,
        secure: true,
      });

      return { type: 'redirect', url: signedUrl };
    }

    // Local private storage
    const filePath = attachment.storagePath;
    if (!fs.existsSync(filePath)) {
      throw new AppError('Tệp không tồn tại trên hệ thống lưu trữ', 404);
    }

    return {
      type: 'local',
      filePath,
      originalName: attachment.originalName,
      mimeType: attachment.mimeType,
    };
  }

  /**
   * Periodic cleanup sweeper for orphan pending files older than 24 hours.
   */
  async cleanupOrphanAttachments(): Promise<number> {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const orphans = await Attachment.find({
      status: AttachmentStatus.Pending,
      createdAt: { $lt: cutoff },
    });

    let cleanedCount = 0;
    for (const att of orphans) {
      try {
        if (att.storageType === 'local_private' && fs.existsSync(att.storagePath)) {
          fs.unlinkSync(att.storagePath);
        } else if (att.storageType === 'cloudinary_authenticated' && att.publicId) {
          const resourceType = att.category === AttachmentCategory.Image ? 'image' : 'raw';
          await cloudinary.uploader.destroy(att.publicId, { resource_type: resourceType, type: 'authenticated' });
        }
        await Attachment.deleteOne({ _id: att._id });
        cleanedCount++;
      } catch (err) {
        console.error(`[AttachmentService] Failed to clean orphan attachment ${att._id}:`, err);
      }
    }

    return cleanedCount;
  }
}

export const attachmentService = new AttachmentService();
