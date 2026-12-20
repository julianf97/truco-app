import { DataTypes } from 'sequelize';
import { sequelize } from '../db/index.js';

const MatchEvent = sequelize.define(
  'MatchEvent',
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

    matchActionId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'match_actions',
        key: 'id',
      },
    },

    eventType: {
      type: DataTypes.STRING(64),
      allowNull: false,
      validate: {
        notEmpty: true,
      },
    },

    payload: {
      type: DataTypes.JSONB,
      allowNull: false,
    },

    sequenceNumber: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 1,
      },
    },

    stateVersion: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 1,
      },
    },
  },
  {
    schema:
      process.env.DB_USE_TEST_SCHEMA === 'true'
        ? process.env.DB_TEST_SCHEMA
        : process.env.DB_SCHEMA,
    tableName: 'match_events',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['match_id', 'sequence_number'],
      },
      {
        fields: ['match_id', 'match_action_id'],
      },
    ],
  },
);

export default MatchEvent;
