import { DataTypes } from 'sequelize';
import { sequelize } from '../db/index.js';

const MatchSnapshot = sequelize.define(
  'MatchSnapshot',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    matchId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'matches',
        key: 'id',
      },
    },

    version: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 1,
      },
    },

    engineVersion: {
      type: DataTypes.STRING(64),
      allowNull: false,
      validate: {
        notEmpty: true,
      },
    },

    sequenceNumber: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 0,
      },
    },

    state: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
  },
  {
    schema:
      process.env.DB_USE_TEST_SCHEMA === 'true'
        ? process.env.DB_TEST_SCHEMA
        : process.env.DB_SCHEMA,
    tableName: 'match_snapshots',
    timestamps: true,
    defaultScope: {
      attributes: {
        exclude: ['state'],
      },
    },
    scopes: {
      withState: {
        attributes: {
          include: ['state'],
        },
      },
    },
    indexes: [
      {
        unique: true,
        fields: ['match_id', 'version'],
      },
      {
        fields: ['match_id', 'sequence_number'],
      },
    ],
  },
);

export default MatchSnapshot;
