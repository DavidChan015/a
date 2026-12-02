import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../http/async-handler';
import { ApiError } from '../http/api-error';
import { authenticatedUserId } from '../middleware/auth';
import { User } from '../models';

export const profileRouter = Router();

const profileSchema = z.object({
  nombre_completo: z.string().trim().min(2).max(120),
  telefono: z.string().trim().max(30),
  cargo: z.string().trim().max(100),
  zona_asignada: z.string().trim().max(120),
});

function profileResponse(user: User) {
  return {
    id: user.id,
    email: user.email,
    nombre_completo: user.fullName,
    telefono: user.phone,
    cargo: user.position,
    zona_asignada: user.assignedZone,
  };
}

profileRouter.get('/', asyncHandler(async (req, res) => {
  const user = await User.findByPk(authenticatedUserId(req));
  if (!user) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'No se encontró el usuario.');
  }
  res.json(profileResponse(user));
}));

profileRouter.put('/', asyncHandler(async (req, res) => {
  const fields = profileSchema.parse(req.body);
  const user = await User.findByPk(authenticatedUserId(req));
  if (!user) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'No se encontró el usuario.');
  }

  await user.update({
    fullName: fields.nombre_completo,
    phone: fields.telefono,
    position: fields.cargo,
    assignedZone: fields.zona_asignada,
  });
  res.json(profileResponse(user));
}));
