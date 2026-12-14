import { DataTypes } from 'sequelize';
import { SEAT_POSITIONS, TEAM_NUMBERS } from '../constants/constants.js';
import { sequelize } from '../db/index.js';

const RoomPlayer = sequelize.define(
  'RoomPlayer',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    roomId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'rooms',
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

    teamNumber: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      validate: {
        isIn: [Object.values(TEAM_NUMBERS)],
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

    isReady: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    joinedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    schema:
      process.env.DB_USE_TEST_SCHEMA === 'true'
        ? process.env.DB_TEST_SCHEMA
        : process.env.DB_SCHEMA,
    tableName: 'room_players',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['room_id', 'user_id'],
      },
      {
        unique: true,
        fields: ['room_id', 'seat_position'],
      },
    ],
  },
);

export default RoomPlayer;
