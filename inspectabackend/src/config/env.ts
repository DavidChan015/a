import 'dotenv/config';
import path from 'node:path';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('8h'),
  PERSONAL_ID_SUFFIX: z.string().regex(/^\d{4}$/),
  UPLOAD_DIR: z.string().default('uploads'),
  CORS_ORIGIN: z.string().default('http://localhost:8100,http://localhost:4200,http://localhost,https://localhost,capacitor://localhost'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Configuración de entorno inválida:', parsed.error.flatten().fieldErrors);
  throw new Error('Revisa las variables requeridas en el archivo .env');
}

export const env = {
  ...parsed.data,
  uploadDirectory: path.resolve(process.cwd(), parsed.data.UPLOAD_DIR),
  corsOrigins: parsed.data.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean),
};
