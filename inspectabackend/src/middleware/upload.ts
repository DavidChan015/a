import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { env } from '../config/env';
import { ApiError } from '../http/api-error';

fs.mkdirSync(env.uploadDirectory, { recursive: true });

const extensionsByMime: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export const uploadInspectionPhotos = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, env.uploadDirectory),
    filename: (_req, file, callback) => {
      callback(null, `${randomUUID()}${extensionsByMime[file.mimetype] ?? '.bin'}`);
    },
  }),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 3,
    fields: 8,
    fieldSize: 16 * 1024,
    parts: 11,
  },
  fileFilter: (_req, file, callback) => {
    if (!extensionsByMime[file.mimetype]) {
      callback(new ApiError(422, 'INVALID_PHOTO_TYPE', 'Solo se aceptan imágenes JPEG, PNG o WebP.'));
      return;
    }
    callback(null, true);
  },
});
