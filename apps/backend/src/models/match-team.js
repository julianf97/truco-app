import { DataTypes } from 'sequelize';
import { TEAM_NUMBERS } from '../constants/constants.js';
import { sequelize } from '../db/index.js';

const MatchTeam = sequelize.define(
  'MatchTeam',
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

    engineTeamId: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        notEmpty: true,
      },
    },

    teamNumber: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      validate: {
        isIn: [Object.values(TEAM_NUMBERS)],
      },
    },

    score: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      validate: {
        min: 0,
      },
    },
  },
  {
    schema:
      process.env.DB_USE_TEST_SCHEMA === 'true'
        ? process.env.DB_TEST_SCHEMA
        : process.env.DB_SCHEMA,
    tableName: 'match_teams',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['match_id', 'team_number'],
      },
      {
        unique: true,
        fields: ['match_id', 'engine_team_id'],
      },
    ],
  },
);

export default MatchTeam;
