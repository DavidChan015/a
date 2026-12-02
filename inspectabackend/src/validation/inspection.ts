import { z } from 'zod';
import { ApiError } from '../http/api-error';
import type { InspectionSeverity, InspectionStatus } from '../models';

const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato YYYY-MM-DD')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  }, 'La fecha no es válida');

const inspectionSchema = z.object({
  nombreSitio: z.string().trim().min(5).max(60),
  tipoInspeccionId: z.coerce.number().int().positive(),
  fechaInspeccion: dateOnlySchema,
  estado: z.enum(['Conforme', 'No conforme']),
  severidad: z.preprocess(
    (value) => value === '' ? undefined : value,
    z.enum(['Baja', 'Media', 'Alta', 'Crítica']).optional(),
  ),
  observaciones: z.string().trim().optional(),
  requiereSeguimiento: z.union([z.boolean(), z.literal('true'), z.literal('false')]).transform((value) => value === true || value === 'true'),
  fechaSeguimiento: z.union([dateOnlySchema, z.literal(''), z.undefined()]).optional(),
}).superRefine((value, context) => {
  const today = new Date().toISOString().slice(0, 10);

  if (value.fechaInspeccion > today) {
    context.addIssue({
      code: 'custom',
      path: ['fechaInspeccion'],
      message: 'La fecha de inspección no puede ser futura.',
    });
  }

  if (value.estado === 'No conforme') {
    if (!value.severidad) {
      context.addIssue({
        code: 'custom',
        path: ['severidad'],
        message: 'La severidad es obligatoria para una inspección no conforme.',
      });
    }
    if (!value.observaciones || value.observaciones.trim().length < 20) {
      context.addIssue({
        code: 'custom',
        path: ['observaciones'],
        message: 'Las observaciones deben tener al menos 20 caracteres.',
      });
    }
  }

  if (value.estado === 'Conforme' && value.severidad) {
    context.addIssue({
      code: 'custom',
      path: ['severidad'],
      message: 'La severidad solo aplica a inspecciones no conformes.',
    });
  }

  if (value.requiereSeguimiento) {
    if (!value.fechaSeguimiento) {
      context.addIssue({
        code: 'custom',
        path: ['fechaSeguimiento'],
        message: 'Indica la fecha de seguimiento.',
      });
    } else if (value.fechaSeguimiento <= value.fechaInspeccion) {
      context.addIssue({
        code: 'custom',
        path: ['fechaSeguimiento'],
        message: 'La fecha de seguimiento debe ser posterior a la inspección.',
      });
    }
  } else if (value.fechaSeguimiento) {
    context.addIssue({
      code: 'custom',
      path: ['fechaSeguimiento'],
      message: 'No envíes una fecha de seguimiento si no se requiere seguimiento.',
    });
  }
});

export type ParsedInspection = {
  siteName: string;
  inspectionTypeId: number;
  inspectionDate: string;
  status: InspectionStatus;
  severity: InspectionSeverity | null;
  observations: string | null;
  requiresFollowUp: boolean;
  followUpDate: string | null;
};

export function parseInspectionInput(input: unknown): ParsedInspection {
  const value = inspectionSchema.parse(input);
  return {
    siteName: value.nombreSitio.trim(),
    inspectionTypeId: value.tipoInspeccionId,
    inspectionDate: value.fechaInspeccion,
    status: value.estado,
    severity: value.estado === 'No conforme' ? value.severidad ?? null : null,
    observations: value.estado === 'No conforme' ? value.observaciones?.trim() ?? null : null,
    requiresFollowUp: value.requiereSeguimiento,
    followUpDate: value.requiereSeguimiento ? value.fechaSeguimiento ?? null : null,
  };
}

export function validatePhotoCount(severity: InspectionSeverity | null, photoCount: number): void {
  const minimum = severity === 'Crítica' ? 2 : 1;
  if (photoCount < minimum || photoCount > 3) {
    throw new ApiError(
      422,
      'INVALID_PHOTO_COUNT',
      severity === 'Crítica'
        ? 'Una inspección crítica requiere 2 o 3 fotografías.'
        : 'La inspección requiere entre 1 y 3 fotografías.',
    );
  }
}
