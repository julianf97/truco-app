import { DataTypes } from 'sequelize';
import User from './user.js';
import { sequelize } from '../db/index.js';

const Auth0Identity = sequelize.define(
  'Auth0Identity',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: User, key: 'id' },
    },
    issuer: { type: DataTypes.STRING(255), allowNull: false },
    subject: { type: DataTypes.STRING(255), allowNull: false },
  },
  {
    tableName: 'auth0_identities',
    timestamps: true,
    indexes: [
      { unique: true, fields: ['issuer', 'subject'] },
      { fields: ['user_id'] },
    ],
  },
);
export default Auth0Identity;
