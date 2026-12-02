import { app } from './app';
import { env } from './config/env';
import { sequelize } from './db/database';

async function start(): Promise<void> {
  await sequelize.authenticate();

  app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`Inspecta API escuchando en http://localhost:${env.PORT}`);
  });
}

start().catch((error: unknown) => {
  console.error('No se pudo iniciar Inspecta API:', error);
  process.exitCode = 1;
});
