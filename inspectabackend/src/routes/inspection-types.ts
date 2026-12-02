import { Router } from 'express';
import { asyncHandler } from '../http/async-handler';
import { InspectionType } from '../models';

export const inspectionTypesRouter = Router();

inspectionTypesRouter.get('/', asyncHandler(async (_req, res) => {
  const types = await InspectionType.findAll({
    attributes: ['id', 'name'],
    order: [['name', 'ASC']],
  });

  res.json(types.map((type) => ({ id: type.id, nombre: type.name })));
}));
