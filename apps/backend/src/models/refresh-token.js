import { DataTypes } from 'sequelize';
import { sequelize } from '../db/index.js';

const RefreshToken = sequelize.define(
  'RefreshToken',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
    },

    tokenHash: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
      validate: {
        notEmpty: true,
      },
    },

    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },

    revokedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    schema:
      process.env.DB_USE_TEST_SCHEMA === 'true'
        ? process.env.DB_TEST_SCHEMA
        : process.env.DB_SCHEMA,
    tableName: 'refresh_tokens',
    timestamps: true,
    defaultScope: {
      attributes: {
        exclude: ['tokenHash'],
      },
    },
    scopes: {
      withTokenHash: {
        attributes: {
          include: ['tokenHash'],
        },
      },
    },
    indexes: [
      {
        fields: ['user_id', 'expires_at'],
      },
    ],
  },
);

export default RefreshToken;
