import { DataTypes } from 'sequelize';
import { SEAT_POSITIONS } from '../constants/constants.js';
import { sequelize } from '../db/index.js';

const MatchPlayer = sequelize.define(
  'MatchPlayer',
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

    matchTeamId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'match_teams',
        key: 'id',
      },
    },

    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
    },

    enginePlayerId: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        notEmpty: true,
      },
    },

    seatPosition: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      validate: {
        min: SEAT_POSITIONS.MIN,
        max: SEAT_POSITIONS.MAX,
      },
    },
  },
  {
    schema:
      process.env.DB_USE_TEST_SCHEMA === 'true'
        ? process.env.DB_TEST_SCHEMA
        : process.env.DB_SCHEMA,
    tableName: 'match_players',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['match_id', 'user_id'],
      },
      {
        unique: true,
        fields: ['match_id', 'seat_position'],
      },
      {
        unique: true,
        fields: ['match_id', 'engine_player_id'],
      },
    ],
  },
);

export default MatchPlayer;
