import { DataTypes } from 'sequelize';
import { ROUND_MODES, ROUND_STATUSES } from '../constants/constants.js';
import { sequelize } from '../db/index.js';

const MatchRound = sequelize.define(
  'MatchRound',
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

    roundNumber: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 1,
      },
    },

    mode: {
      type: DataTypes.ENUM(...Object.values(ROUND_MODES)),
      allowNull: false,
    },

    status: {
      type: DataTypes.ENUM(...Object.values(ROUND_STATUSES)),
      allowNull: false,
      defaultValue: ROUND_STATUSES.WAITING,
    },

    manoPlayerId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'match_players',
        key: 'id',
      },
    },

    dealerPlayerId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'match_players',
        key: 'id',
      },
    },

    winningTeamId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'match_teams',
        key: 'id',
      },
    },

    startedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    finishedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    // The server-owned deadline for the currently pending turn in this round.
    // It is presentation/scheduling metadata only: expiry never mutates the
    // game engine unless an explicit server timeout rule is introduced.
    turnDeadlineAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    schema:
      process.env.DB_USE_TEST_SCHEMA === 'true'
        ? process.env.DB_TEST_SCHEMA
        : process.env.DB_SCHEMA,
    tableName: 'match_rounds',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['match_id', 'round_number'],
      },
    ],
  },
);

export default MatchRound;
