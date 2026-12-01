import { Router, type Response } from 'express';
import multer from 'multer';
import { optionalAuth, type AuthRequest } from '../middleware/auth';
import { uploadLimiter } from '../config/rateLimit';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { successResponse } from '../utils/apiResponse';
import { attachmentService, FILE_LIMITS } from '../services/attachmentService';
import { Attachment, AttachmentStatus } from '../models/Attachment';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: FILE_LIMITS.MODEL3D_MAX_SIZE, // 50MB max individual file
    files: FILE_LIMITS.MAX_FILES_PER_REQUEST,
  },
});

const router = Router();

/**
 * Format bytes to human readable string (e.g. 18.4 MB)
 */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Upload one or multiple attachments (images, PDF, 3D STL/OBJ/STEP/3MF, ZIP)
 */
router.post(
  '/upload',
  uploadLimiter,
  optionalAuth,
  upload.array('files', FILE_LIMITS.MAX_FILES_PER_REQUEST),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      throw new AppError('Vui lòng chọn ít nhất một tệp để tải lên', 400);
    }

    const userId = req.user ? (req.user._id as any) : undefined;
    const ip = req.ip || req.socket.remoteAddress || '';

    const results = [];
    for (const file of files) {
      const att = await attachmentService.uploadFile(file, { userId, ip });
      results.push({
        _id: att._id,
        originalName: att.originalName,
        extension: att.extension,
        category: att.category,
        size: att.size,
        formattedSize: formatFileSize(att.size),
        createdAt: att.createdAt,
      });
    }

    return successResponse(
      res,
      { attachments: results },
      { message: `Tải lên ${results.length} tệp thành công`, status: 201 }
    );
  })
);

/**
 * Authorization helper to verify access to an attachment
 */
async function authorizeAttachmentAccess(req: AuthRequest, attachmentId: string) {
  const attachment = await Attachment.findById(attachmentId);
  if (!attachment || attachment.status === AttachmentStatus.Deleted) {
    throw new AppError('Tệp đính kèm không tồn tại hoặc đã bị xóa', 404);
  }

  // 1. Admin has full access to all attachments
  if (req.user?.role === 'admin') {
    return attachment;
  }

  // 2. Authenticated user who uploaded the file
  if (req.user && attachment.uploadedBy && attachment.uploadedBy.toString() === req.user._id.toString()) {
    return attachment;
  }

  // 3. Guest with valid guestAccessToken
  const token = req.query.token as string;
  if (token && attachment.guestAccessToken && token === attachment.guestAccessToken) {
    return attachment;
  }

  // 4. Pending attachment in the same session/IP (for newly uploaded files before submit)
  const clientIp = req.ip || req.socket.remoteAddress || '';
  if (attachment.status === AttachmentStatus.Pending && attachment.ipAddress === clientIp) {
    return attachment;
  }

  throw new AppError('Bạn không có quyền truy cập tệp này', 403);
}

/**
 * Download attachment (forces file download)
 */
router.get(
  '/:id/download',
  optionalAuth,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const attachment = await authorizeAttachmentAccess(req, req.params.id);
    const result = await attachmentService.getAuthorizedFile(attachment._id);

    if (result.type === 'redirect') {
      return res.redirect(result.url);
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    return res.download(result.filePath, result.originalName);
  })
);

/**
 * Preview attachment (inline rendering for images/PDFs)
 */
router.get(
  '/:id/preview',
  optionalAuth,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const attachment = await authorizeAttachmentAccess(req, req.params.id);
    const result = await attachmentService.getAuthorizedFile(attachment._id);

    if (result.type === 'redirect') {
      return res.redirect(result.url);
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(result.originalName)}"`);
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    return res.sendFile(result.filePath);
  })
);

export default router;
