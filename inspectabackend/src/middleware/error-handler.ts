import fs from 'node:fs/promises';
import type { ErrorRequestHandler } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { ApiError } from '../http/api-error';

export const errorHandler: ErrorRequestHandler = async (error: unknown, req, res, _next) => {
  const uploaded = Array.isArray(req.files) ? req.files : [];
  if (!req.uploadsPersisted) {
    for (const file of uploaded) {
      try {
        await fs.unlink(file.path);
      } catch (cleanupError) {
        if ((cleanupError as NodeJS.ErrnoException).code !== 'ENOENT') {
          console.error('No se pudo limpiar una carga fallida:', cleanupError);
        }
      }
    }
  }

  if (error instanceof ApiError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Los datos enviados no son válidos.',
        details: error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (error instanceof multer.MulterError) {
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'Cada fotografía debe pesar 5 MB o menos.'
      : error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE'
        ? 'Se permiten como máximo 3 fotografías en el campo fotos.'
        : error.code === 'LIMIT_FIELD_COUNT' || error.code === 'LIMIT_PART_COUNT' || error.code === 'LIMIT_FIELD_VALUE'
          ? 'El formulario contiene demasiados campos o un campo demasiado grande.'
          : 'No se pudo procesar la carga de fotografías.';
    res.status(422).json({ error: { code: error.code, message } });
    return;
  }

  if (error instanceof SyntaxError && 'body' in error) {
    res.status(422).json({
      error: {
        code: 'INVALID_JSON',
        message: 'El cuerpo de la solicitud contiene JSON inválido.',
      },
    });
    return;
  }

  console.error('Error no controlado en la API:', error);
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Ocurrió un error interno.',
    },
  });
};
