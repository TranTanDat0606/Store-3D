import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Types } from 'mongoose';
import { validateMagicBytes, FILE_LIMITS } from '../src/services/attachmentService';
import { Attachment, AttachmentCategory, AttachmentEntity, AttachmentStatus } from '../src/models/Attachment';

describe('Shared Attachment Engine & Security (Phase 1)', () => {
  describe('validateMagicBytes', () => {
    it('accepts valid JPEG magic bytes', () => {
      const jpgBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      assert.equal(validateMagicBytes(jpgBuf, 'jpg'), true);
      assert.equal(validateMagicBytes(jpgBuf, 'jpeg'), true);
    });

    it('accepts valid PNG magic bytes', () => {
      const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
      assert.equal(validateMagicBytes(pngBuf, 'png'), true);
    });

    it('accepts valid PDF magic bytes', () => {
      const pdfBuf = Buffer.from('%PDF-1.7 standard header');
      assert.equal(validateMagicBytes(pdfBuf, 'pdf'), true);
    });

    it('accepts valid ZIP and 3MF magic bytes', () => {
      const zipBuf = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
      assert.equal(validateMagicBytes(zipBuf, 'zip'), true);
      assert.equal(validateMagicBytes(zipBuf, '3mf'), true);
    });

    it('accepts valid ASCII STL header', () => {
      const asciiStl = Buffer.from('solid gundam_shield\n  facet normal 0 0 0\n endsolid');
      assert.equal(validateMagicBytes(asciiStl, 'stl'), true);
    });

    it('accepts valid Binary STL header (84+ bytes)', () => {
      const binaryStl = Buffer.alloc(100);
      assert.equal(validateMagicBytes(binaryStl, 'stl'), true);
    });

    it('accepts valid STEP CAD header', () => {
      const stepBuf = Buffer.from('ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(...);');
      assert.equal(validateMagicBytes(stepBuf, 'step'), true);
      assert.equal(validateMagicBytes(stepBuf, 'stp'), true);
    });

    it('REJECTS Windows PE/EXE/DLL executable disguised as .stl or .jpg (Anti-malware)', () => {
      // 'MZ' header
      const exeDisguisedAsStl = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
      assert.equal(validateMagicBytes(exeDisguisedAsStl, 'stl'), false);
      assert.equal(validateMagicBytes(exeDisguisedAsStl, 'jpg'), false);
    });

    it('REJECTS Linux ELF binary disguised as .zip or .pdf', () => {
      // \x7fELF header
      const elfDisguised = Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01]);
      assert.equal(validateMagicBytes(elfDisguised, 'zip'), false);
      assert.equal(validateMagicBytes(elfDisguised, 'pdf'), false);
    });

    it('REJECTS random unmatching content', () => {
      const garbage = Buffer.from('Some random plain text without proper header');
      assert.equal(validateMagicBytes(garbage, 'png'), false);
      assert.equal(validateMagicBytes(garbage, 'pdf'), false);
    });
  });

  describe('Capacity limits specification', () => {
    it('enforces expected max file limits', () => {
      assert.equal(FILE_LIMITS.IMAGE_MAX_SIZE, 10 * 1024 * 1024); // 10MB
      assert.equal(FILE_LIMITS.DOCUMENT_MAX_SIZE, 20 * 1024 * 1024); // 20MB
      assert.equal(FILE_LIMITS.MODEL3D_MAX_SIZE, 50 * 1024 * 1024); // 50MB
      assert.equal(FILE_LIMITS.ARCHIVE_MAX_SIZE, 50 * 1024 * 1024); // 50MB
      assert.equal(FILE_LIMITS.MAX_FILES_PER_REQUEST, 5);
    });
  });

  describe('Attachment Model Schema structure', () => {
    it('instantiates valid Attachment document structure', () => {
      const doc = new Attachment({
        originalName: 'ao_bing_spear.stl',
        storageFilename: 'att_12345_6789.stl',
        storageType: 'local_private',
        storagePath: '/server/storage/private_attachments/att_12345_6789.stl',
        mimeType: 'model/stl',
        extension: 'stl',
        category: AttachmentCategory.Model3D,
        size: 15420000,
        status: AttachmentStatus.Pending,
        expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
      });

      assert.equal(doc.category, '3d_model');
      assert.equal(doc.extension, 'stl');
      assert.equal(doc.status, 'pending');
      assert.ok(doc.expiresAt);
    });
  });
});
