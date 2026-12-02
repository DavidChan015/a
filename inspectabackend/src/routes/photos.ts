import path from 'node:path';
import { Router } from 'express';
import { asyncHandler } from '../http/async-handler';
import { ApiError } from '../http/api-error';
import { authenticatedUserId } from '../middleware/auth';
import { Inspection, Photo } from '../models';
import { env } from '../config/env';

export const photosRouter = Router();

photosRouter.get('/:filename', asyncHandler(async (req, res) => {
  const filename = req.params.filename;
  if (typeof filename !== 'string' || !/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(filename)) {
    throw new ApiError(404, 'PHOTO_NOT_FOUND', 'No se encontró la fotografía.');
  }

  const photo = await Photo.findOne({
    where: { url: `/uploads/${filename}` },
    include: [{
      model: Inspection,
      as: 'inspeccion',
      attributes: ['id', 'userId'],
    }],
  });

  if (!photo || !photo.inspeccion) {
    throw new ApiError(404, 'PHOTO_NOT_FOUND', 'No se encontró la fotografía.');
  }
  if (photo.inspeccion.userId !== authenticatedUserId(req)) {
    throw new ApiError(403, 'FORBIDDEN', 'No tienes permiso para acceder a esta fotografía.');
  }

  res.sendFile(path.join(env.uploadDirectory, filename));
}));
