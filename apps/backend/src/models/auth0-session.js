import { DataTypes } from 'sequelize';
import { sequelize } from '../db/index.js';

// Credentials are encrypted; the browser receives only the random cookie value.
const Auth0Session = sequelize.define(
  'Auth0Session',
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    tokenHash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    kind: { type: DataTypes.STRING(24), allowNull: false },
    encryptedData: { type: DataTypes.TEXT, allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    lastUsedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    revokedAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: 'auth0_sessions',
    timestamps: true,
    indexes: [{ fields: ['expires_at'] }],
  },
);
export default Auth0Session;
