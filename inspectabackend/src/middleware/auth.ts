import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { ApiError } from '../http/api-error';

export const requireAuth: RequestHandler = (req, _res, next) => {
  const authorization = req.header('authorization');
  const [scheme, token] = authorization?.split(' ') ?? [];

  if (scheme !== 'Bearer' || !token) {
    next(new ApiError(401, 'UNAUTHORIZED', 'Se requiere un token Bearer válido.'));
    return;
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    if (typeof payload === 'string' || typeof payload.sub !== 'string') {
      throw new Error('JWT subject inválido');
    }

    const userId = Number(payload.sub);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      throw new Error('JWT subject inválido');
    }

    req.userId = userId;
    next();
  } catch {
    next(new ApiError(401, 'UNAUTHORIZED', 'El token es inválido o ha expirado.'));
  }
};

export function authenticatedUserId(req: Express.Request): number {
  if (!req.userId) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Se requiere autenticación.');
  }
  return req.userId;
}
