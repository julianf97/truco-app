import { DataTypes } from 'sequelize';
import { MATCH_ACTION_TYPES } from '../constants/constants.js';
import { sequelize } from '../db/index.js';

const MatchAction = sequelize.define(
  'MatchAction',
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

    matchRoundId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'match_rounds',
        key: 'id',
      },
    },

    matchPlayerId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'match_players',
        key: 'id',
      },
    },

    actionType: {
      type: DataTypes.ENUM(...Object.values(MATCH_ACTION_TYPES)),
      allowNull: false,
    },

    payload: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },

    sequenceNumber: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 1,
      },
    },

    clientActionId: {
      type: DataTypes.UUID,
      allowNull: false,
    },
  },
  {
    schema:
      process.env.DB_USE_TEST_SCHEMA === 'true'
        ? process.env.DB_TEST_SCHEMA
        : process.env.DB_SCHEMA,
    tableName: 'match_actions',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['match_id', 'sequence_number'],
      },
      {
        unique: true,
        fields: ['match_id', 'client_action_id'],
      },
    ],
  },
);

export default MatchAction;
