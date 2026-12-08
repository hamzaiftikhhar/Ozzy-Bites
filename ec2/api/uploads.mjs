/**
 * Menu photo uploads — stored under DATA_DIR/uploads/menu, served at /uploads/menu/*.
 */
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import multer from 'multer';

const ALLOWED = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_BYTES = 2.5 * 1024 * 1024;

function sniffExt(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

export function ensureUploadDirs(dataDir) {
  const root = join(dataDir, 'uploads');
  const menu = join(root, 'menu');
  mkdirSync(menu, { recursive: true });
  return { root, menu };
}

export function createUploadMiddleware(menuDir) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_BYTES, files: 1 },
    fileFilter(_req, file, cb) {
      if (!ALLOWED[file.mimetype]) {
        return cb(new Error('Only JPEG, PNG, or WebP images are allowed.'));
      }
      cb(null, true);
    },
  }).single('photo');
}

export function persistMenuPhoto(file, menuDir) {
  if (!file?.buffer?.length) {
    const err = new Error('No image file received.');
    err.status = 422;
    err.code = 'validation_failed';
    throw err;
  }
  if (file.buffer.length > MAX_BYTES) {
    const err = new Error('Image must be 2.5 MB or smaller.');
    err.status = 422;
    err.code = 'validation_failed';
    throw err;
  }

  const sniffed = sniffExt(file.buffer);
  if (!sniffed) {
    const err = new Error('File is not a valid JPEG, PNG, or WebP image.');
    err.status = 422;
    err.code = 'validation_failed';
    throw err;
  }
  const ext = sniffed;
  const filename = `${randomUUID()}.${ext}`;
  const abs = join(menuDir, filename);
  writeFileSync(abs, file.buffer);
  return {
    url: `/uploads/menu/${filename}`,
    filename,
    bytes: file.buffer.length,
    mime: file.mimetype,
  };
}

export function removeUploadIfOwned(imageUrl, menuDir) {
  if (!imageUrl || typeof imageUrl !== 'string') return;
  const m = imageUrl.match(/^\/uploads\/menu\/([a-f0-9-]+\.(?:jpg|png|webp))$/i);
  if (!m) return;
  const abs = join(menuDir, m[1]);
  if (existsSync(abs)) {
    try {
      unlinkSync(abs);
    } catch {
      /* ignore */
    }
  }
}

export { ALLOWED, MAX_BYTES };
