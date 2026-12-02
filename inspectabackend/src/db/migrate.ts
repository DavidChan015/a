import fs from 'node:fs/promises';
import path from 'node:path';
import { sequelize } from './database';

async function migrate(): Promise<void> {
  const migrationPath = path.join(__dirname, 'migrations', '001_init.sql');
  const sql = await fs.readFile(migrationPath, 'utf8');

  await sequelize.authenticate();
  await sequelize.query(sql);
  console.log('Migración 001_init.sql aplicada correctamente.');
}

migrate()
  .catch((error: unknown) => {
    console.error('No se pudo aplicar la migración:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sequelize.close();
  });
