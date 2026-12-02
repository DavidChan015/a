import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { Transaction } from 'sequelize';
import { env } from '../config/env';
import { sequelize } from '../db/database';
import { asyncHandler } from '../http/async-handler';
import { ApiError } from '../http/api-error';
import { authenticatedUserId } from '../middleware/auth';
import { uploadInspectionPhotos } from '../middleware/upload';
import { Inspection, InspectionStatus, InspectionType, Photo, User } from '../models';
import { parseInspectionInput, validatePhotoCount } from '../validation/inspection';

export const inspectionsRouter = Router();

function inspectionResponse(inspection: Inspection) {
  return {
    id: inspection.id,
    codigo: inspection.code,
    usuario_id: inspection.userId,
    tipo_inspeccion_id: inspection.inspectionTypeId,
    nombre_sitio: inspection.siteName,
    fecha_inspeccion: inspection.inspectionDate,
    estado: inspection.status,
    severidad: inspection.severity,
    observaciones: inspection.observations,
    requiere_seguimiento: inspection.requiresFollowUp,
    fecha_seguimiento: inspection.followUpDate,
    tipo_inspeccion: inspection.tipoInspeccion
      ? { id: inspection.tipoInspeccion.id, nombre: inspection.tipoInspeccion.name }
      : undefined,
    fotografias: (inspection.fotografias ?? []).map((photo) => ({ id: photo.id, url: photo.url })),
  };
}

const inspectionIncludes = [
  { model: InspectionType, as: 'tipoInspeccion', attributes: ['id', 'name'] },
  { model: Photo, as: 'fotografias', attributes: ['id', 'url'] },
];

inspectionsRouter.post(
  '/',
  uploadInspectionPhotos.array('fotos', 3),
  asyncHandler(async (req, res) => {
    const userId = authenticatedUserId(req);
    const input = parseInspectionInput(req.body);
    const files = Array.isArray(req.files) ? req.files : [];

    validatePhotoCount(input.severity, files.length);

    const inspectionType = await InspectionType.findByPk(input.inspectionTypeId);
    if (!inspectionType) {
      throw new ApiError(422, 'INVALID_INSPECTION_TYPE', 'El tipo de inspección seleccionado no existe.');
    }

    const created = await sequelize.transaction(async (transaction: Transaction) => {
      const user = await User.findByPk(userId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!user) {
        throw new ApiError(404, 'USER_NOT_FOUND', 'No se encontró el usuario autenticado.');
      }

      const sequence = user.lastInspectionNumber + 1;
      await user.update({ lastInspectionNumber: sequence }, { transaction });

      const inspection = await Inspection.create(
        {
          code: `INS-${env.PERSONAL_ID_SUFFIX}-${String(sequence).padStart(3, '0')}`,
          userId,
          ...input,
        },
        { transaction },
      );

      await Photo.bulkCreate(
        files.map((file) => ({
          inspectionId: inspection.id,
          url: `/uploads/${file.filename}`,
        })),
        { transaction },
      );

      return inspection;
    });

    req.uploadsPersisted = true;
    const inspection = await Inspection.findByPk(created.id, { include: inspectionIncludes });
    if (!inspection) {
      throw new ApiError(404, 'INSPECTION_NOT_FOUND', 'No se pudo recuperar la inspección creada.');
    }

    res.status(201).json(inspectionResponse(inspection));
  }),
);

inspectionsRouter.get('/', asyncHandler(async (req, res) => {
  const userId = authenticatedUserId(req);
  const status = req.query.estado;
  const where: { userId: number; status?: InspectionStatus } = { userId };

  if (status !== undefined) {
    if (status !== 'Conforme' && status !== 'No conforme') {
      throw new ApiError(422, 'INVALID_STATUS', 'El filtro estado debe ser Conforme o No conforme.');
    }
    where.status = status;
  }

  const inspections = await Inspection.findAll({
    where,
    include: inspectionIncludes,
    order: [['inspectionDate', 'DESC'], ['id', 'DESC']],
  });
  res.json(inspections.map(inspectionResponse));
}));

inspectionsRouter.get('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new ApiError(422, 'INVALID_ID', 'El identificador debe ser un entero positivo.');
  }

  const inspection = await Inspection.findByPk(id, { include: inspectionIncludes });
  if (!inspection) {
    throw new ApiError(404, 'INSPECTION_NOT_FOUND', 'No se encontró la inspección.');
  }
  if (inspection.userId !== authenticatedUserId(req)) {
    throw new ApiError(403, 'FORBIDDEN', 'No tienes permiso para acceder a esta inspección.');
  }

  res.json(inspectionResponse(inspection));
}));

inspectionsRouter.delete('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new ApiError(422, 'INVALID_ID', 'El identificador debe ser un entero positivo.');
  }

  const inspection = await Inspection.findByPk(id, {
    include: [{ model: Photo, as: 'fotografias', attributes: ['url'] }],
  });
  if (!inspection) {
    throw new ApiError(404, 'INSPECTION_NOT_FOUND', 'No se encontró la inspección.');
  }
  if (inspection.userId !== authenticatedUserId(req)) {
    throw new ApiError(403, 'FORBIDDEN', 'No tienes permiso para eliminar esta inspección.');
  }

  const photoPaths = (inspection.fotografias ?? []).map((photo) =>
    path.join(env.uploadDirectory, path.basename(photo.url)),
  );
  await inspection.destroy();

  for (const photoPath of photoPaths) {
    try {
      await fs.unlink(photoPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error('No se pudo eliminar una fotografía:', error);
      }
    }
  }

  res.status(204).end();
}));

