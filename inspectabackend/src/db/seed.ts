import bcrypt from 'bcryptjs';
import { sequelize } from './database';
import { InspectionType, User } from '../models';

const inspectionTypes = [
  'Extintores',
  'Instalaciones Eléctricas',
  'Bodegas',
  'Maquinaria',
];

async function seed(): Promise<void> {
  const demoPassword = process.env.DEMO_PASSWORD;
  if (!demoPassword || demoPassword.length < 12) {
    throw new Error('Define DEMO_PASSWORD (mínimo 12 caracteres) en .env antes de cargar el seed.');
  }

  await sequelize.authenticate();
  const passwordHash = await bcrypt.hash(demoPassword, 12);

  await sequelize.transaction(async (transaction) => {
    for (const name of inspectionTypes) {
      await InspectionType.findOrCreate({
        where: { name },
        defaults: { name },
        transaction,
      });
    }

    const demoUsers = [
      {
        email: 'inspector1@inspecta.local',
        fullName: 'Inspector Uno',
        phone: '',
        position: 'Inspector',
        assignedZone: 'Zona Norte',
      },
      {
        email: 'inspector2@inspecta.local',
        fullName: 'Inspector Dos',
        phone: '',
        position: 'Inspector',
        assignedZone: 'Zona Sur',
      },
    ];

    for (const user of demoUsers) {
      await User.findOrCreate({
        where: { email: user.email },
        defaults: { ...user, passwordHash },
        transaction,
      });
    }
  });

  console.log('Seed completado: 2 usuarios de prueba y 4 tipos de inspección.');
}

seed()
  .catch((error: unknown) => {
    console.error('No se pudo completar el seed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sequelize.close();
  });
