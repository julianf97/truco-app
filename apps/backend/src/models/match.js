import { DataTypes } from 'sequelize';
import {
  MATCH_STATUSES,
  PLAYER_COUNTS,
  TARGET_SCORES,
  TURN_DURATIONS,
} from '../constants/constants.js';
import { sequelize } from '../db/index.js';

const Match = sequelize.define(
  'Match',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    engineMatchId: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
      validate: {
        notEmpty: true,
      },
    },

    // Semilla persistida: permite reconstruir exactamente los repartos al reiniciar.
    engineSeed: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 1,
      },
    },

    roomId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'rooms',
        key: 'id',
      },
    },

    status: {
      type: DataTypes.ENUM(...Object.values(MATCH_STATUSES)),
      allowNull: false,
      defaultValue: MATCH_STATUSES.PENDING,
    },

    // Authoritative version of the confirmed match state.
    stateVersion: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      validate: {
        min: 1,
      },
    },

    // Immutable per-match time budget used to calculate persisted turn deadlines.
    turnDurationSeconds: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      defaultValue: TURN_DURATIONS.THIRTY_SECONDS,
      validate: {
        isIn: [Object.values(TURN_DURATIONS)],
      },
    },

    playerCount: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      validate: {
        isIn: [Object.values(PLAYER_COUNTS)],
      },
    },

    targetScore: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      validate: {
        isIn: [Object.values(TARGET_SCORES)],
      },
    },

    florEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    puntaYHachaEnabled: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    winningTeamId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },

    startedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    finishedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    schema:
      process.env.DB_USE_TEST_SCHEMA === 'true'
        ? process.env.DB_TEST_SCHEMA
        : process.env.DB_SCHEMA,
    tableName: 'matches',
    timestamps: true,
    validate: {
      puntaYHachaRequiresSixPlayers() {
        if (this.puntaYHachaEnabled && this.playerCount !== PLAYER_COUNTS.SIX) {
          throw new Error('Punta y hacha requiere seis jugadores.');
        }
      },
    },
  },
);

export default Match;
