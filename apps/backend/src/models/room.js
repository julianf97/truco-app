import { DataTypes } from 'sequelize';
import {
  PLAYER_COUNTS,
  ROOM_STATUSES,
  ROOM_VISIBILITIES,
  TARGET_SCORES,
  TURN_DURATIONS,
} from '../constants/constants.js';
import { sequelize } from '../db/index.js';

const Room = sequelize.define(
  'Room',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
      validate: {
        notEmpty: true,
      },
    },

    code: {
      type: DataTypes.STRING(32),
      allowNull: false,
      unique: true,
      set(value) {
        this.setDataValue('code', value.trim().toUpperCase());
      },
      validate: {
        notEmpty: true,
      },
    },

    ownerId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
    },

    visibility: {
      type: DataTypes.ENUM(...Object.values(ROOM_VISIBILITIES)),
      allowNull: false,
      defaultValue: ROOM_VISIBILITIES.PUBLIC,
    },

    status: {
      type: DataTypes.ENUM(...Object.values(ROOM_STATUSES)),
      allowNull: false,
      defaultValue: ROOM_STATUSES.WAITING,
    },

    maxPlayers: {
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

    turnSeconds: {
      type: DataTypes.SMALLINT,
      allowNull: false,
      defaultValue: TURN_DURATIONS.THIRTY_SECONDS,
      validate: {
        isIn: [Object.values(TURN_DURATIONS)],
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

    passwordHash: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
  },
  {
    schema:
      process.env.DB_USE_TEST_SCHEMA === 'true'
        ? process.env.DB_TEST_SCHEMA
        : process.env.DB_SCHEMA,
    tableName: 'rooms',
    timestamps: true,
    defaultScope: {
      attributes: {
        exclude: ['passwordHash'],
      },
    },
    scopes: {
      withPasswordHash: {
        attributes: {
          include: ['passwordHash'],
        },
      },
    },
    validate: {
      puntaYHachaRequiresSixPlayers() {
        if (this.puntaYHachaEnabled && this.maxPlayers !== PLAYER_COUNTS.SIX) {
          throw new Error('Punta y hacha requiere seis jugadores.');
        }
      },
      privateRoomRequiresPassword() {
        if (
          this.visibility === ROOM_VISIBILITIES.PRIVATE &&
          !this.passwordHash
        ) {
          throw new Error(
            'Las salas privadas requieren una contraseña cifrada.',
          );
        }
      },
    },
  },
);

export default Room;
