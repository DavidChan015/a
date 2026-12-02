import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { env } from './config/env';
import { errorHandler } from './middleware/error-handler';
import { requireAuth } from './middleware/auth';
import { asyncHandler } from './http/async-handler';
import { ApiError } from './http/api-error';
import { authRouter } from './routes/auth';
import { profileRouter } from './routes/profile';
import { inspectionTypesRouter } from './routes/inspection-types';
import { inspectionsRouter } from './routes/inspections';
import { photosRouter } from './routes/photos';

export const app = express();

app.use(cors({
  origin: env.corsOrigins,
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '1mb' }));
app.use('/auth', authRouter);
app.use('/perfil', requireAuth, profileRouter);
app.use('/tipos-inspeccion', requireAuth, inspectionTypesRouter);
app.use('/inspecciones', requireAuth, inspectionsRouter);
app.use('/uploads', requireAuth, photosRouter);

app.get('/health', asyncHandler(async (_req, res) => {
  res.json({ status: 'ok' });
}));

app.use((_req, _res, next) => {
  next(new ApiError(404, 'ROUTE_NOT_FOUND', 'La ruta solicitada no existe.'));
});

app.use(errorHandler);
