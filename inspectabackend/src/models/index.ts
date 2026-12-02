import {
  DataTypes,
  Model,
  Optional,
} from 'sequelize';
import { sequelize } from '../db/database';

interface UserAttributes {
  id: number;
  email: string;
  passwordHash: string;
  fullName: string;
  phone: string;
  position: string;
  assignedZone: string;
  lastInspectionNumber: number;
}

type UserCreationAttributes = Optional<
  UserAttributes,
  'id' | 'phone' | 'position' | 'assignedZone' | 'lastInspectionNumber'
>;

export class User extends Model<UserAttributes, UserCreationAttributes> implements UserAttributes {
  declare id: number;
  declare email: string;
  declare passwordHash: string;
  declare fullName: string;
  declare phone: string;
  declare position: string;
  declare assignedZone: string;
  declare lastInspectionNumber: number;
}

User.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    email: { type: DataTypes.STRING(254), allowNull: false, unique: true },
    passwordHash: { type: DataTypes.STRING(255), allowNull: false, field: 'password_hash' },
    fullName: { type: DataTypes.STRING(120), allowNull: false, field: 'nombre_completo' },
    phone: { type: DataTypes.STRING(30), allowNull: false, defaultValue: '', field: 'telefono' },
    position: { type: DataTypes.STRING(100), allowNull: false, defaultValue: '', field: 'cargo' },
    assignedZone: { type: DataTypes.STRING(120), allowNull: false, defaultValue: '', field: 'zona_asignada' },
    lastInspectionNumber: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'ultimo_correlativo',
    },
  },
  { sequelize, tableName: 'usuarios', timestamps: false },
);

interface InspectionTypeAttributes {
  id: number;
  name: string;
}

type InspectionTypeCreationAttributes = Optional<InspectionTypeAttributes, 'id'>;

export class InspectionType extends Model<InspectionTypeAttributes, InspectionTypeCreationAttributes>
  implements InspectionTypeAttributes {
  declare id: number;
  declare name: string;
}

InspectionType.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(100), allowNull: false, unique: true, field: 'nombre' },
  },
  { sequelize, tableName: 'tipos_inspeccion', timestamps: false },
);

export type InspectionStatus = 'Conforme' | 'No conforme';
export type InspectionSeverity = 'Baja' | 'Media' | 'Alta' | 'Crítica';

interface InspectionAttributes {
  id: number;
  code: string;
  userId: number;
  inspectionTypeId: number;
  siteName: string;
  inspectionDate: string;
  status: InspectionStatus;
  severity: InspectionSeverity | null;
  observations: string | null;
  requiresFollowUp: boolean;
  followUpDate: string | null;
}

type InspectionCreationAttributes = Optional<InspectionAttributes, 'id' | 'severity' | 'observations' | 'followUpDate'>;

export class Inspection extends Model<InspectionAttributes, InspectionCreationAttributes>
  implements InspectionAttributes {
  declare id: number;
  declare code: string;
  declare userId: number;
  declare inspectionTypeId: number;
  declare siteName: string;
  declare inspectionDate: string;
  declare status: InspectionStatus;
  declare severity: InspectionSeverity | null;
  declare observations: string | null;
  declare requiresFollowUp: boolean;
  declare followUpDate: string | null;
  declare tipoInspeccion?: InspectionType;
  declare fotografias?: Photo[];
}

Inspection.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    code: { type: DataTypes.STRING(32), allowNull: false, field: 'codigo' },
    userId: { type: DataTypes.INTEGER, allowNull: false, field: 'usuario_id' },
    inspectionTypeId: { type: DataTypes.INTEGER, allowNull: false, field: 'tipo_inspeccion_id' },
    siteName: { type: DataTypes.STRING(60), allowNull: false, field: 'nombre_sitio' },
    inspectionDate: { type: DataTypes.DATEONLY, allowNull: false, field: 'fecha_inspeccion' },
    status: { type: DataTypes.STRING(20), allowNull: false, field: 'estado' },
    severity: { type: DataTypes.STRING(20), allowNull: true, field: 'severidad' },
    observations: { type: DataTypes.TEXT, allowNull: true, field: 'observaciones' },
    requiresFollowUp: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'requiere_seguimiento' },
    followUpDate: { type: DataTypes.DATEONLY, allowNull: true, field: 'fecha_seguimiento' },
  },
  { sequelize, tableName: 'inspecciones', timestamps: false },
);

interface PhotoAttributes {
  id: number;
  inspectionId: number;
  url: string;
}

type PhotoCreationAttributes = Optional<PhotoAttributes, 'id'>;

export class Photo extends Model<PhotoAttributes, PhotoCreationAttributes> implements PhotoAttributes {
  declare id: number;
  declare inspectionId: number;
  declare url: string;
  declare inspeccion?: Inspection;
}

Photo.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    inspectionId: { type: DataTypes.INTEGER, allowNull: false, field: 'inspeccion_id' },
    url: { type: DataTypes.STRING(500), allowNull: false },
  },
  { sequelize, tableName: 'fotografias', timestamps: false },
);

User.hasMany(Inspection, { foreignKey: 'userId', as: 'inspecciones' });
Inspection.belongsTo(User, { foreignKey: 'userId', as: 'usuario' });
InspectionType.hasMany(Inspection, { foreignKey: 'inspectionTypeId', as: 'inspecciones' });
Inspection.belongsTo(InspectionType, { foreignKey: 'inspectionTypeId', as: 'tipoInspeccion' });
Inspection.hasMany(Photo, { foreignKey: 'inspectionId', as: 'fotografias', onDelete: 'CASCADE' });
Photo.belongsTo(Inspection, { foreignKey: 'inspectionId', as: 'inspeccion' });
